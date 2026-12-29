import { sfx } from '../../audio/AudioEngine';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { achievements } from '../../platform/Achievements';
import { cam } from '../../rendering/Camera2D';
import { rpg } from '../../rpg/Progression';
import { grownShare } from '../../rpg/Growth';
import { PACK } from '../../rpg/Pack';
import { GOLD, SHARDS } from '../../rpg/Economy';
import { saveStore } from '../../rpg/SaveStore';
import { storyRewards } from '../../rpg/StoryAndRewards';
import { slimeware } from '../../slimeware/SlimewareSystem';
import type { GameSimulation } from '../GameSimulation';
import { feel } from './Moves';
import { HP } from '../../rpg/Vitality';

export function addFever(sim: GameSimulation, amount: number): void {
  if (rpg.feverTimer > 0) return;
  rpg.fever = Math.min(100, rpg.fever + amount * (1 + grownShare('heat')) * (rpg.hasSkill('e5') ? 1.65 : 1));
  if (rpg.fever >= 100) {
    achievements.unlock('ach_fever');
    sim.watch.fever(sim);
    rpg.fever = 100;
    rpg.feverTimer = rpg.hasRelic('rel_quantum') ? 9.2 : 7.4;
    sfx.playFeverFanfare();
    cam.addTrauma(0.7);
    cam.kickZoom(1.08);
    cam.flash('#fde047', 0.28);
    cam.chroma = 1.0;
    input.rumble(0.9, 0.8, 340);
    fx.spawnShockwave(sim.player.x, sim.player.y, '#fde047', 225);
    fx.spawnText(sim.player.x, sim.player.y - 46, 'Overdrive', '#fde047', 22);
    // Trigger Mitosis Clone automatically on Fever if Mitosis Wetware equipped.
    if (slimeware.computeStats().wetwareKind === 'mitosis') {
      spawnMitosisClone(sim);
    }
    bus.emit('hud:dirty', undefined);
  }
}

/** Nova jumps in too, and stays close for as long as somebody who is five days old can. */
export function bringNova(sim: GameSimulation): void {
  const p = sim.player;
  p.mitosisTimer = PACK.nova;
  p.cloneX = p.x - 54;
  p.cloneY = p.y - 40;
  p.cloneVx = p.cloneVy = 0;
  p.nova = true;
}

export function spawnMitosisClone(sim: GameSimulation): void {
  const p = sim.player;
  const hadClone = p.mitosisTimer > 0;
  if (!hadClone) {
    sim.chains.babysitter=true;
    sim.chains.muteUntil=0;
    p.nova = false;
  }
  p.mitosisTimer = Math.max(p.mitosisTimer, 5.2);
  if (!hadClone) {
    achievements.unlock('ach_mitosis');
    p.cloneX = p.x + (p.facing > 0 ? -42 : 42);
    p.cloneY = p.y - 8;
    p.cloneVx = -p.facing * 210;
    p.cloneVy = -260;
    fx.spawnShockwave(p.x, p.y, '#2ef79f', 110);
    fx.spawnText(p.x, p.y - 38, tr`Kloner`, '#2ef79f', 17);
    sfx.playSquish(1.35, 0.28, p.x);
  }
}

export function checkComboMilestones(sim: GameSimulation): void {
  const c = sim.combo;
  const p = sim.player;
  if (c >= 5 && sim.comboMilestoneTier < 1) {
    achievements.unlock('ach_combo5');
    sim.comboMilestoneTier = 1;
    feel(sim, 'triumph', 0.9);
    rpg.gems += 15;
    rpg.addPlasma(35);
    sfx.playComboMilestone(1);
    cam.kickZoom(1.065);
    cam.triggerShockwave(p.x, p.y);
    fx.spawnShockwave(p.x, p.y, '#38e8ff', 145);
    fx.spawnParticles(p.x, p.y, 24, '#38e8ff', 320, 4.5, 220, false, null, Math.PI * 2, true);
    fx.spawnText(p.x, p.y - 52, tr`x5: +15 kristaller`, '#38e8ff', 19);
    bus.emit('combat:milestone', { combo: c, label: 'x5', color: '#38e8ff' });
  }
  if (c >= 10 && sim.comboMilestoneTier < 2) {
    achievements.unlock('ach_combo10');
    sim.comboMilestoneTier = 2;
    feel(sim, 'triumph', 0.9);
    addFever(sim, 40);
    sim.runShardsEarned += SHARDS.combo;
    saveStore.addCoreShards(SHARDS.combo);
    sfx.playComboMilestone(2);
    cam.kickZoom(1.085);
    cam.chroma = 0.65;
    cam.triggerShockwave(p.x, p.y);
    fx.spawnShockwave(p.x, p.y, '#ffbe3b', 180);
    fx.spawnParticles(p.x, p.y, 32, '#ffbe3b', 360, 5, 240, false, null, Math.PI * 2, true);
    fx.spawnText(p.x, p.y - 54, tr`x10: +${SHARDS.combo} skärvor`, '#ffbe3b', 20);
    bus.emit('combat:milestone', { combo: c, label: 'x10', color: '#ffbe3b' });
  }
  if (c >= 18 && sim.comboMilestoneTier < 3) {
    achievements.unlock('ach_combo18');
    sim.comboMilestoneTier = 3;
    feel(sim, 'triumph', 0.9);
    rpg.heal(HP.combo);
    rpg.sp += 1;
    sfx.playComboMilestone(3);
    cam.kickZoom(1.1);
    cam.chroma = 0.85;
    cam.triggerShockwave(p.x, p.y);
    fx.spawnShockwave(p.x, p.y, '#2ef79f', 210);
    fx.spawnParticles(p.x, p.y, 40, '#2ef79f', 400, 5.4, 240, false, null, Math.PI * 2, true);
    fx.spawnText(p.x, p.y - 56, `x18: +${HP.combo} HP`, '#2ef79f', 21);
    bus.emit('combat:milestone', { combo: c, label: 'x18', color: '#2ef79f' });
  }
  if (c >= 25 && sim.comboMilestoneTier < 4) {
    achievements.unlock('ach_combo25');
    sim.comboMilestoneTier = 4;
    feel(sim, 'triumph', 0.9);
    rpg.heal(rpg.maxHp);
    sfx.playComboMilestone(4);
    sfx.playFeverFanfare();
    cam.flash('#fde047', 0.32);
    cam.kickZoom(1.12);
    cam.chroma = 1.0;
    cam.triggerShockwave(p.x, p.y);
    fx.spawnShockwave(p.x, p.y, '#f0abfc', 260);
    fx.spawnParticles(p.x, p.y, 55, '#fde047', 460, 6, 260, false, null, Math.PI * 2, true);
    fx.spawnText(p.x, p.y - 60, tr`x25: full hälsa`, '#fde047', 23);
    bus.emit('combat:milestone', { combo: c, label: 'x25', color: '#f0abfc' });
  }
  bus.emit('hud:dirty', undefined);
}

export function awardGold(sim: GameSimulation, rawBase: number): number {
  const diff = storyRewards.getDifficulty();
  const goldMult =
    (1 + saveStore.getMetaLevel('meta_gold') * GOLD.gene + saveStore.getBuildingBonus('refinery') / 100 + grownShare('nose') + (rpg.brings('refinery') ? PACK.gold : 0)) *
    (sim.riskOverloadActive ? 2.0 : 1.0) *
    diff.goldMult * (saveStore.great('gr_pocket') ? 2 : 1) * (sim.stats.fit.charm === 'mod_price' ? 1.2 : 1);
  const amt = Math.max(1, Math.round(rawBase * goldMult));
  rpg.runGoldEarned += amt;
  saveStore.addGold(amt);
  return amt;
}

export function spawnGoldCoins(sim: GameSimulation, x: number, y: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.4;
    const spd = 150 + Math.random() * 190;
    sim.pickups.push({
      x,
      y,
      kind: 'gold',
      anim: Math.random() * 16,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 60,
    });
  }
}

export function evaluateActiveContracts(sim: GameSimulation): void {
  const active = saveStore.getActiveContracts();
  for (const c of active) {
    const goal = c.dive;
    let ok = !!goal && sim.depth >= goal.depth && (
      goal.stat === 'depth' ||
      (goal.stat === 'chests' ? rpg.runChestsOpened : goal.stat === 'combo' ? sim.maxCombo :
        goal.stat === 'landings' ? sim.landings : sim.kills) >= goal.target
    );
    if (c.id === 'c_depth80' && sim.depth >= 80) ok = true;
    else if (c.id === 'c_kills5' && sim.kills >= 5) ok = true;
    else if (c.id === 'c_chest1' && rpg.runChestsOpened >= 1) ok = true;
    else if (c.id === 'c_depth200' && sim.depth >= 200) ok = true;
    else if (c.id === 'c_locked1' && rpg.runLockedChestsOpened >= 1) ok = true;
    else if (c.id === 'c_combo5' && sim.combo >= 5) ok = true;
    else if (c.id === 'c_depth600' && sim.depth >= 600) ok = true;
    else if (c.id === 'c_combo10' && sim.combo >= 10) ok = true;
    else if (c.id === 'c_depth1350' && sim.depth >= 1350) ok = true;

    if (ok) {
      const done = saveStore.tryCompleteContract(c.id);
      if (done) {
        rpg.runContractsDone.push(done);
        rpg.runGoldEarned += done.rewardGold;
        sim.runShardsEarned += done.rewardShards;
        sfx.playSkillUnlock();
        fx.spawnText(
          sim.player.x,
          sim.player.y - 54,
          tr`Kontrakt klart: ${done.title}`,
          '#2ef79f',
          18
        );
        bus.emit('hud:dirty', undefined);
      }
    }
  }
}

export function gainXP(sim: GameSimulation, amt: number): void {
  const diff = storyRewards.getDifficulty();
  const mast = 1 + saveStore.getBuildingBonus('mast') / 100 + grownShare('brain') + (rpg.brings('mast') ? PACK.xp : 0);
  rpg.xp += Math.round(amt * mast * diff.xpMult * (rpg.hasSkill('v4') ? 1.35 : 1) * (rpg.feverTimer > 0 ? 1.25 : 1));
  while (rpg.xp >= rpg.xpNext) {
    rpg.xp -= rpg.xpNext;
    levelUp(sim);
  }
  bus.emit('hud:dirty', undefined);
}

export function levelUp(sim: GameSimulation): void {
  rpg.level++;
  rpg.xpNext = Math.round(rpg.xpNext * 1.46);
  rpg.maxHp += HP.level;
  rpg.heal(HP.levelHeal);
  sfx.playSkillUnlock();
  cam.kickZoom(1.06);
  fx.spawnShockwave(sim.player.x, sim.player.y, '#2ef79f', 125);
  fx.spawnText(sim.player.x, sim.player.y - 40, tr`Nivå ${rpg.level}`, '#2ef79f', 19);
  // One draft per level. The UI queues them and rolls the cards when each one opens.
  feel(sim, 'triumph', 1.1);
  bus.emit('levelup:draft', { level: rpg.level });
}
