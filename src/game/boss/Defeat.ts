import { graftLevel, partsNeeded, partsOf, takePart } from '../../rpg/BossParts';
import { eligible } from '../dive/Stunts';
import { feat } from '../../rpg/Emblems';
import { ceiling } from '../../rpg/Ceiling';
import { sfx } from '../../audio/AudioEngine';
import { bus } from '../../core/EventBus';
import { W } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { achievements } from '../../platform/Achievements';
import { cam } from '../../rendering/Camera2D';
import { earnGrowth } from '../../rpg/Growth';
import { rpg } from '../../rpg/Progression';
import { STORY } from '../../rpg/catalog/Story';
import { stepsDone } from '../../rpg/Story';
import { saveStore } from '../../rpg/SaveStore';
import { SHARDS } from '../../rpg/Economy';
import { storyRewards } from '../../rpg/StoryAndRewards';
import { slimeware } from '../../slimeware/SlimewareSystem';
import type { BossEntity } from '../../world/Entities';
import { addFever, gainXP, spawnGoldCoins } from '../dive/Rewards';
import type { GameSimulation } from '../GameSimulation';
import { announceBossLoot } from '../RunRewards';
import { endFight } from './Arena';
import { begs, updatePlea } from './Plea';

const BOSS_ACHIEVEMENTS = ['ach_boss1', 'ach_boss2', 'ach_boss3', 'ach_boss4', 'ach_boss5', 'ach_omega'];
const BOSS_CONTRACTS = ['c_boss1', 'c_boss2'];
/** How long a beaten boss burns before it blows up. */
const WRECK_TIME = 1.25;

/** The last hit. What was won is saved at once, but no card or chest covers the wreck before it has blown up. */
export function beatBoss(sim: GameSimulation, b: BossEntity): void {
  sim.activeBoss = null;
  sim.wreck = b;
  if (begs(sim, b)) b.plea = { t: 0, asked: false, bore: 0 };
  const fight = { time: sim.arena?.stage === 'fight' ? sim.arena.timer : 0, hits: sim.arena?.hits ?? 0, mult: sim.arena?.mult ?? 1 };
  endFight(sim);
  b.beams = b.acidLevel = b.sunk = 0;
  b.ladle = undefined;
  b.cryoWebs.length = 0;
  for (const c of b.clonePositions) c.alive = false;
  b.dying = WRECK_TIME;
  b.stateTimer = 0;
  b.vx = 0;
  for (const pj of sim.projectiles) if (!pj.fromPlayer) pj.life = 0;
  sfx.playExplosion(b.x, false);
  sfx.boss(b.tier, 'die', b.x);
  cam.addTrauma(0.7);
  cam.flash('#fff3cf', 0.3);
  cam.chroma = 1.0;
  input.rumble(0.8, 0.8, 260);
  sim.freeze(0.11);
  sim.slowMoTimer = 0.5;
  fx.spawnShockwave(b.x, b.y, '#fff3cf', 190, 0.3);

  if (BOSS_ACHIEVEMENTS[b.tier]) achievements.unlock(BOSS_ACHIEVEMENTS[b.tier]);
  if (eligible(sim)) {
    if (sim.tricks.current && !sim.player.onGround) feat('ms-slutnumret');
    if (b.tier === 5) for (const id of ['mj-klart', 'mj-engangtill']) feat(id);
  }
  const contract = BOSS_CONTRACTS[b.tier] && saveStore.tryCompleteContract(BOSS_CONTRACTS[b.tier]);
  if (contract) rpg.runContractsDone.push(contract);

  const diff = storyRewards.getDifficulty();
  const shards = Math.round(SHARDS.boss(b.tier) * rpg.getStats().sw.shardRewardMult * diff.shardMult);
  sim.runShardsEarned += shards;
  saveStore.addCoreShards(shards);
  const low = ceiling();
  saveStore.data.highestBossCleared = Math.max(saveStore.data.highestBossCleared || 0, b.tier + 1);
  // Every other boss gives a spare life. After the others Vex is at least whole again.
  const life = b.tier % 2 === 1 && rpg.gainLife();
  rpg.heal(rpg.maxHp);
  rpg.sp += 2;
  rpg.gems += 55;
  sim.score += 1800 + b.tier * 600;
  addFever(sim, 65);
  // Something is always left of them.
  const got = sim.race || sim.isDailyRun ? 0 : diff.id === 'standard' ? 1 : 2;
  const first = partsOf(b.tier) === 0 && graftLevel(b.tier) === 0;
  const part = got ? takePart(b.tier, got) : null;
  const relic = rpg.grantRandomRelic(true);
  const blueprint = slimeware.discoverRandomBlueprint();
  if (blueprint) rpg.runBlueprintsFound.push(blueprint.name);
  saveStore.save();

  fx.spawnText(b.x, b.y - 32, tr`${b.name} besegrad`, '#fde047', 21);
  bus.emit('boss:defeated', undefined);

  bus.emit('hud:dirty', undefined);
  b.whenGone = () => {
    if (endsTheStory(sim, b)) return;
    bus.emit('boss:won', { name: b.name, ...fight, part, got, first, shards, have: partsOf(b.tier), need: partsNeeded(b.tier), level: graftLevel(b.tier) });
    rpg.rollRelicDraftChoices(3, true);
    if (ceiling() > low && !sim.isDailyRun) bus.emit('ceiling:raised', { from: low, to: ceiling() });
    if (relic) announceBossLoot(b.name, relic, shards, blueprint, life);
    rpg.cards.boss=true;
    gainXP(sim, 180 + b.tier * 60);
    bus.emit('comms:show', {
      who: 'kaelen', speaker: 'Dr Kaelen',
      avatar: 'DK',
      text: tr`Snyggt, Vex! Vid nästa utpost väntar en relik till.`,
      dur: 5.5,
      tone: 'kaelen',
    });
  };
}

/** The overseer, the first time. After that the dive goes on for ever. */
function endsTheStory(sim: GameSimulation, b: BossEntity): boolean {
  return b.tier === 5 && sim.endlessLoopCount === 0;
}

/** Small explosions run over the hull while it sinks, then all of it goes. */
export function updateWreck(sim: GameSimulation, wDt: number): void {
  const b = sim.wreck;
  if (!b) return;
  b.fromX = b.x;
  b.fromY = b.y;
  // Nothing may hurt Vex between the win and the report.
  sim.player.invulnTimer = Math.max(sim.player.invulnTimer, 0.8);
  if (b.plea) {
    if (updatePlea(sim, b, wDt)) return;
    sim.wreck = null;
    b.whenGone?.();
    if (endsTheStory(sim, b)) {
      win(sim);
      bus.emit('story:credits', undefined);
      bus.emit('screen:changed', { top: 'victory' });
    }
    return;
  }
  b.dying -= wDt;
  // It sinks until it lies on the floor.
  const rest = sim.arena ? sim.arena.floor.y - b.r * 0.7 : Infinity;
  b.y = Math.min(Math.max(b.y, rest), b.y + (40 + (WRECK_TIME - b.dying) * 170) * wDt);
  b.tilt += b.face * 0.22 * wDt;
  if (b.hurtTimer > 0) b.hurtTimer -= wDt;
  b.stateTimer -= wDt;
  if (b.stateTimer <= 0 && b.dying > 0) {
    // Closer and closer together.
    b.stateTimer = 0.06 + b.dying * 0.11;
    const x = b.x + (Math.random() - 0.5) * 120;
    const y = b.y + (Math.random() - 0.5) * 100;
    b.hurtTimer = 0.2;
    fx.spawnShockwave(x, y, '#ffbe3b', 62, 0.22);
    fx.spawnParticles(x, y, 12, '#ffd27a', 260, 4.2, 260, false, null, Math.PI * 2, true);
    fx.spawnGibs(x, y, 3, '#64748b', '#f97316');
    sfx.playExplosion(x, false);
    cam.addTrauma(0.2);
  }
  if (b.dying <= 0) blowUp(sim, b);
}

function blowUp(sim: GameSimulation, b: BossEntity): void {
  sim.wreck = null;
  sfx.playExplosion(b.x, true);
  sfx.sound('boss-win', W / 2, .9, 1, 1, 'impact', .35);
  sfx.jingle('gold-rain', .5, .5);
  cam.addTrauma(1.0);
  cam.flash('#fde047', 0.36);
  cam.chroma = 1.0;
  cam.triggerShockwave(b.x, b.y);
  input.rumble(1.0, 1.0, 500);
  fx.spawnShockwave(b.x, b.y, '#ffbe3b', 280);
  fx.spawnShockwave(b.x, b.y, '#ffffff', 150, 0.24);
  fx.spawnGibs(b.x, b.y, 34, '#64748b', '#f97316');
  fx.spawnParticles(b.x, b.y, 80, '#fde047', 460, 6.2, 380, false, null, Math.PI * 2, true);
  spawnGoldCoins(sim, b.x, b.y, 10 + b.tier * 3);
  b.whenGone?.();

  if (!endsTheStory(sim, b)) return;
  win(sim);
  // Without the code he only builds himself another body.
  if (stepsDone() <= STORY.findIndex((s) => s.id === 'overseer')) bus.emit('story:found', { id: 'not-yet' });
  bus.emit('screen:changed', { top: 'victory' });
}

function win(sim: GameSimulation): void {
  saveStore.data.runsPlayed++;
  saveStore.data.victories++;
  if (saveStore.data.activeHeatLevel > 0) achievements.unlock('ach_heat1');
  saveStore.data.maxHeatCleared = Math.max(saveStore.data.maxHeatCleared, saveStore.data.activeHeatLevel + 1);
  saveStore.save();
  sim.mode = 'victory';
  sim.ending = { left: 0, grew: earnGrowth(sim.depth - sim.startDepth), short: 0 };
}
