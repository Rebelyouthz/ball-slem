import { ringShield } from './Rings';
import { traitDodges, traitHurt } from './Traits';
import { cardDeath, cardHurt, cardShield } from './Cards';
import { oddShield } from './Oddities';
import { note } from './Temper';
import { lens } from '../../rendering/LensGoo';
import type { Mood } from '../../rendering/vex/Face';
import { recordLook } from '../../rpg/LastLooks';
import { eligible } from './Stunts';
import { rindHP } from '../../rpg/Variants';
import { sfx } from '../../audio/AudioEngine';
import { softSlime } from '../../physics/SoftBodySlime';
import { CLEAR_H } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { achievements } from '../../platform/Achievements';
import { cam } from '../../rendering/Camera2D';
import { rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import { slimeware } from '../../slimeware/SlimewareSystem';
import type { GameSimulation } from '../GameSimulation';
import { killEnemy } from './Enemies';
import { feel, impulseSquish } from './Moves';
import { burstApart } from './Burst';
import { bleed, BLOOD, sprayAround } from './Slime';
import { endDive } from './Lump';
import { type EndId, endOf, recordEnd } from '../../rpg/Ends';
import { bite, FILM, hasFilm, hpAfter } from '../../rpg/Vitality';

export interface HitKind {
  /** Comes from inside Vex: neither scrap nor mirror can stop it. */
  inner?: boolean;
  /** From the ceiling or a gear: takes all there is, however much that was. */
  saw?: boolean;
  /** Share that gets through, after everything else. */
  ease?: number;
  /** The ground did it. No film holds for that: from high enough up it is the end. */
  fall?: boolean;
  /** Whose fault it was, for the report. */
  by?: string;
  look?: 'shot'|'short'|'soup';
  /** What it looks like in the Book of the Dead when it is the last hit. More than one: the least seen of them. */
  end?: EndId | readonly EndId[];
}

/** Seconds nothing hurts after a hit, and after the film broke, when there is only a sliver left. */
const SAFE = 1.05;
const SAFE_FILM = 1.5;

export function damagePlayer(sim: GameSimulation, rawAmount: number, knockY = 0, kind: HitKind = {}): boolean {
  const p = sim.player;
  if (p.invulnTimer > 0 || sim.mode !== 'playing' || sim.home || sim.school) return false;
  // Nobody is hurt in the sunken street. It is only embarrassing.
  if (sim.side?.street) return false;
  const stats = rpg.getStats();
  // Before there is a village there is no tank to come back to.
  if (sim.side?.slide) rawAmount = Math.min(rawAmount, 9, rpg.hp - 1);

  // Katamari Scrap-Armor absorbs 1 hit per 3 stacks.
  if (!kind.inner && p.katamariStacks >= 3) {
    p.katamariStacks -= 3;
    p.invulnTimer = 0.9;
    sfx.playArmorClang(p.x);
    fx.spawnShockwave(p.x, p.y, '#fbbf24', 120);
    fx.spawnText(p.x, p.y - 30, tr`Skrotet tog smällen`, '#fbbf24', 16);
    return false;
  }

  // Reactive Mirror-Chrome Implant reflects hit every 12s.
  if (!kind.inner && stats.sw.hasMirrorShield && p.mirrorShieldCd <= 0) {
    p.mirrorShieldCd = 12.0;
    p.invulnTimer = 1.15;
    if (knockY !== 0) p.vy = knockY;
    sfx.playExplosion(p.x, false);
    cam.addTrauma(0.5);
    cam.flash('#e879f9', 0.22);
    cam.chroma = 0.7;
    fx.spawnShockwave(p.x, p.y, '#e879f9', 170);
    fx.spawnText(p.x, p.y - 30, tr`Reflekterat`, '#e879f9', 17);
    for (const e of sim.enemies) {
      if (!e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 170) {
        e.hp -= 85;
        if (e.hp <= 0) killEnemy(sim, e, true);
      }
    }
    return false;
  }

  if (sim.mutations.stitched && !kind.inner && !kind.saw && !kind.fall && rawAmount > 0) {
    sim.mutations.stitched = false;
    p.invulnTimer = SAFE;
    sfx.playCrystalBreak(p.x);
    fx.spawnShockwave(p.x,p.y,'#ffbdda',92,.23);
    fx.spawnParticles(p.x,p.y,14,'#ff6587',175,4,270,true);
    fx.spawnText(p.x,p.y-47,tr`Hjärtat tog smällen`,'#ffa5ca',17);
    feel(sim,'phew',.78);
    return false;
  }

  if (!kind.saw && !kind.fall && !kind.inner && traitDodges(sim, stats)) {
    p.invulnTimer = SAFE;
    return false;
  }
  if (rpg.hasSkill('k7')) p.dashCdTimer = 0;
  sim.lastHurt = kind.by ?? sim.lastHurt;
  sim.lastEnd = endOf(kind, sim.depth, false);
  const before = rpg.hp;
  const wanted = rawAmount * stats.sw.damageTakenMult *
    sim.gear.wallDamage(sim.time,!!kind.fall,p.vy>0 && (p.wallStick!==0 || p.wallTouchTimer>0));
  // The saws take what they take. Everything else can be softened, also the hardest hits.
  const ease = oddShield(sim, !!kind.saw) * cardShield() * ringShield() * (stats.fit.charm === 'mod_price' ? 1.15 : 1) * (kind.ease ?? 1) * (stats.perks.mode.body === 'bm_tough' && !kind.saw ? 0.82 : 1);
  rpg.hp = kind.fall ? Math.max(0, Math.round(before - wanted * ease)) : hpAfter(before, wanted * ease, kind.saw ? Infinity : bite(sim.depth) * ease);
  if (rpg.heart.shield && !kind.inner && !kind.saw) {
    const absorbed = Math.min(before - rpg.hp, rpg.heart.shield);
    rpg.heart.shield -= absorbed;
    rpg.hp += absorbed;
    if (absorbed) fx.spawnShockwave(p.x, p.y, '#ff91a9', 56);
    if (before === rpg.hp) { p.invulnTimer = SAFE; return false; }
  }
  p.sinceHurt = 0;
  if (sim.arena) sim.arena.hits++;
  if (kind.fall) softSlime.wounds.ache();
  else softSlime.wounds.hit(Math.max(0, before - rpg.hp) / rpg.maxHp, !!kind.saw);
  sim.mutations.shed(sim, before);
  cardHurt(sim);
  traitHurt(sim, stats, before);
  const amount = before - rpg.hp;
  const filmBroke = rpg.hp > 0 && hasFilm(before) && !hasFilm(rpg.hp);
  p.invulnTimer = (filmBroke ? SAFE_FILM : SAFE) * (stats.perks.mode.body === 'bm_reflex' ? 1.5 : 1);
  // 4x [Krono] TIME-LORD Set-Bonus: Taking damage triggers 1.4s free Witch-Time.
  if (stats.setTimeLord) {
    p.chronoFieldTimer = Math.max(p.chronoFieldTimer, 1.4);
  }
  p.hurtAnim = kind.fall ? 0.22 : 0.48;
  sim.tricks.hurt();
  // First it hurts, then Vex either sees stars or wants to get even.
  if (!kind.fall) feel(sim, afterPain(sim, !!kind.saw, amount / rpg.maxHp), 1.35);
  lens.splat(BLOOD, Math.min(1, 0.15 + (amount / rpg.maxHp) * 1.6));
  cam.addTrauma(0.68);
  cam.flash('#ff2a55', 0.28);
  cam.chroma = 1.0;
  input.rumble(0.85, 0.6, 210);
  sim.freeze(0.075);
  sim.combo = 0;
  sim.comboMilestoneTier = 0;
  sfx.playHurt(p.x, amount / rpg.maxHp);
  impulseSquish(sim, 1.5, 0.56);
  sprayAround(sim, 18, 300, 3.4);
  bleed(p.x, p.y, -Math.PI / 2, 2.4, BLOOD, 0.7 + Math.min(1, amount / 40), p.vx * 0.3, 0);
  fx.spawnParticles(p.x, p.y, 20, '#ff3358', 260, 5, 520, true);
  fx.spawnText(p.x, p.y - (kind.fall ? 72 : 26), `−${Math.round(Math.min(amount, before))}`, '#ff3358', 17);
  if (knockY !== 0) p.vy = knockY;
  if (filmBroke) breakFilm(sim);

  if (rpg.hp <= 0) {
    const rind = rpg.hasSkill('v12') && !sim.mutations.rindUsed;
    const rescue = !rind && rpg.lives === 1 && rpg.beacon === 'ready' && eligible(sim) && !sim.fall && !sim.school;
    if (rescue) rpg.beacon = 'spent';
    else if (rind) sim.mutations.rindUsed = true;
    else rpg.lives--;
    if (rind || rpg.lives > 0) {
      rpg.hp = rescue ? Math.ceil(rpg.maxHp * .3) : rind ? rindHP(rpg.variant('v12')) : spareCoreHp();
      slimeware.overheat = 0;
      p.invulnTimer = 2.2;
      // Away from what killed: down when it was the ceiling, which also waits for a moment.
      const above = p.y < 195;
      p.y = Math.max(195, Math.min(CLEAR_H * 0.48, p.y));
      p.vy = above ? 260 : -310;
      if (sim.side) sim.side.grace = 1.8;
      if (above) sim.crusherGraceTimer = Math.max(sim.crusherGraceTimer, 1.4);
      fx.spawnShockwave(p.x, p.y, '#ff3358', 140);
      if (!rind) sim.mutations.comebackUntil = -1;
      if (rind) {
        sim.mutations.comebackUntil = sim.time + 5;
        sim.mutations.shards = { x: p.x + (sim.side?.gone ?? 0), y: p.y + sim.travel, at: sim.time };
        feel(sim, 'phew', 1.2);
        sfx.playCrystalBreak(p.x);
        fx.spawnParticles(p.x, p.y, 20, '#ff96d6', 230, 5, 460, false, null, Math.PI * 2, true);
      }
      fx.spawnText(p.x, p.y - 44, rescue ? tr`Kaelen fick igång hjärtat!` : rind ? tr`Nödhud · ${rpg.hp} HP` : tr`Reservkärnan gick åt`, '#ffbe3b', 20);
    } else {
      rpg.hp = 0;
      cardDeath(sim);
      sim.mode = 'gameover';
      sfx.isPlaying = false;
      if (sim.usesStoryStop) achievements.clearSuspendedRun();
      saveStore.data.runsPlayed++;
      if (sim.fall) sim.fall.finish(sim);
      else saveStore.recordRunStats(sim.depth, sim.score, sim.maxCombo);
      const end = endOf(kind, sim.depth);
      sim.finalEnd = eligible(sim) ? recordEnd(end) : { id: end, count: 0 };
      if (eligible(sim)) {
        sim.finalLook=recordLook(kind.saw?'saw':kind.fall?'pancake':kind.look??'pop',sim.depth);
        (saveStore.data.story.stage??={}).lastFace=sim.finalLook.id;
      }
      sim.watch.died(sim, kind, amount);
      sim.watch.over(sim, false);
      endDive(sim, true);
      saveStore.save();
      // The report comes when there is nothing left to see.
      burstApart(sim, kind.saw ? 'saw' : kind.fall ? 'pancake' : 'pop', end);
    }
  }
  bus.emit('hud:dirty', undefined);
  return true;
}

/** All that is left is a sliver. The world holds its breath so there is time to see it. */
function breakFilm(sim: GameSimulation): void {
  const p = sim.player;
  sim.freeze(0.13);
  sim.slowMoTimer = Math.max(sim.slowMoTimer, 0.42);
  if (!sim.player.stance) feel(sim, 'scared', 1.5);
  cam.kickZoom(1.09);
  cam.triggerShockwave(p.x, p.y);
  sfx.playCrystalBreak(p.x);
  input.rumble(1, 1, 320);
  fx.spawnShockwave(p.x, p.y, '#ff5a78', 150, 0.34);
  fx.spawnShockwave(p.x, p.y, '#ffffff', 84, 0.2);
  fx.spawnGibs(p.x, p.y, 9, '#7dffcf', '#1fae78');
  fx.spawnText(p.x, p.y - 58, tr`Hinnan sprack`, '#ff8c9c', 21);
}

/** What a spare core wakes Vex with. A better one brings back all of it. */
export function spareCoreHp(): number {
  return saveStore.getMetaLevel('meta_lives') >= 2 ? rpg.maxHp : Math.min(rpg.maxHp, Math.max(FILM.from, rpg.maxHp * 0.5));
}

/** Leave from the pause menu. A save from the last outpost, if there is one, can still be resumed. */
export function abandonRun(sim: GameSimulation): void {
  // With a save from an outpost the dive is not over, so nothing stays behind either.
  if (!sim.usesStoryStop || !achievements.loadSuspendedRun()) {
    sim.watch.over(sim, true);
    saveStore.data.runsPlayed++;
    endDive(sim, false);
  }
  saveStore.recordRunStats(sim.depth, sim.score, sim.maxCombo);
  saveStore.save();
  sfx.isPlaying = false;
  sim.mode = 'title';
}

/** How it feels a moment later. Never the same face twice in a row, and three blows close together make him furious. */
const SMALL = ['angry', 'wince', 'grit', 'shock', 'crosseyed'] as const, BIG = ['dizzy', 'shock', 'sob', 'dazed'] as const;
let blows = 0, lastBlow = -9, nth = 0;
function afterPain(sim: GameSimulation, saw: boolean, share: number): Mood {
  blows = sim.time >= lastBlow && sim.time - lastBlow < 6 ? blows + 1 : 1;
  lastBlow = sim.time;
  nth++;
  note(sim, 'blow');
  if (rpg.hp > 0 && rpg.hp < rpg.maxHp * 0.25) note(sim, 'brink', 1.5);
  if (blows >= 3) return 'rage';
  if (rpg.hp > 0 && rpg.hp < rpg.maxHp * 0.3) return nth % 2 ? 'brave' : 'panic';
  return saw || share > 0.3 ? BIG[nth % BIG.length] : SMALL[nth % SMALL.length];
}
