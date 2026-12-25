import { lookEntry, type LookId } from '../../rpg/LastLooks';
import { saveStore } from '../../rpg/SaveStore';
import { post } from './Letters';
import { sfx } from '../../audio/AudioEngine';
import { bus } from '../../core/EventBus';
import { DEPTH_LINE, H } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { slime } from '../../core/SlimeDrops';
import { tr } from '../../i18n';
import { cam } from '../../rendering/Camera2D';
import { earnGrowth, growthNeed, growthOffer } from '../../rpg/Growth';
import { rpg } from '../../rpg/Progression';
import { fetchLump, leaveLump, lump, recovered } from '../../rpg/Remains';
import { heartHeal } from '../../rpg/Vitality';
import { radio } from '../../rpg/Story';
import type { Platform, WorldProp } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { feel, impulseSquish } from './Moves';
import { burstRing } from './Slime';

/** The lump from an earlier dive, in this one. */
export interface LumpHere {
  /** Metres where it should lie. */
  at: number;
  face?: LookId;
  gold: number;
  /** On its ledge, once that has been built. */
  prop: WorldProp | null;
}

/** How a dive ended, for the report. */
export interface Ending {
  /** Gold that stayed in the shaft. */
  left: number;
  /** There is something to choose in the tank. */
  grew: boolean;
  /** Metres that were missing for that. */
  short: number;
}

/** Whether this dive will pass the old lump. */
export function lumpAhead(from: number): LumpHere | null {
  const l = lump();
  return l && l.depth >= from ? { at: l.depth, face: lookEntry(l.face)?.def.id, gold: l.gold, prop: null } : null;
}

/** Vex is gone. Some of the gold stays, and what is left at home grows. */
export function endDive(sim: GameSimulation, died: boolean): Ending {
  // In an arena it would lie behind the boss. It is thrown back up over the edge.
  const depth = sim.arena ? sim.depth - 14 : sim.depth;
  if (!sim.isDailyRun && !sim.race) saveStore.data.recentDive={level:rpg.level,depth:Math.floor(sim.depth),cards:[...rpg.unlockedSkills]};
  if (died) post(sim, 'death');
  const left = sim.isDailyRun || sim.race ? 0 : leaveLump(depth, rpg.runGoldEarned, died ? sim.finalLook?.id : undefined);
  const metres = sim.depth - sim.startDepth;
  const grew = died && earnGrowth(metres);
  return (sim.ending = { left, grew, short: died && !grew && !growthOffer() ? Math.max(0, Math.ceil(growthNeed() - metres)) : 0 });
}

const calm = (pl: Platform): boolean =>
  !pl.broken && !pl.patch && !pl.hasLaserGate && !pl.tilts && !pl.rock && pl.w >= 96 && (pl.type === 'normal' || pl.type === 'ice') && pl.vx === 0;

/** Puts it on the first quiet ledge from its depth and down, always before that ledge comes into view. */
export function placeLump(sim: GameSimulation): void {
  const l = sim.lump;
  if (!l || sim.side || sim.arena || sim.checkpointPhase !== 'none') return;
  if (l.prop) {
    if (sim.worldProps.includes(l.prop)) return;
    if (l.prop.y < 40) {
      sim.lump = null;
      radio('kaelen', tr`Där låg du kvar, med ${l.gold} guld i. Ta dig dit nästa gång.`);
      return;
    }
    // An outpost or an arena took its ledge. It turns up on the next one.
    l.prop = null;
  }
  const from = Math.max(H + 30, DEPTH_LINE + (l.at - sim.depth) * 26);
  let best: Platform | null = null;
  for (const pl of sim.platforms) {
    if (pl.y < from || (best && pl.y >= best.y) || !calm(pl) || sim.worldProps.some((o) => o.plat === pl)) continue;
    best = pl;
  }
  if (!best) return;
  l.prop = { type: 'remains', face:l.face, x: best.x + best.w * (best.w > 200 ? 0.66 : 0.5), y: best.y - 22, plat: best, broken: false, fuse: 0, lit: false };
  sim.worldProps.push(l.prop);
}

/** Two of the same kind become one again. */
export function takeLump(sim: GameSimulation, pr: WorldProp): void {
  if (pr.broken || sim.isDailyRun || sim.race || sim.lump?.prop!==pr) return;
  pr.broken = true;
  sim.lump = null;
  const p = sim.player;
  const face=lookEntry(lump()?.face)?.def;
  const gold = fetchLump();
  if (!gold) return;
  const before=rpg.hp;
  rpg.heal(heartHeal(before));
  const hp=Math.round(rpg.hp-before);
  if(face) {
    const first=recovered(face.id)===1;
    fx.spawnShockwave(pr.x,pr.y-26,face.tint,90);
    fx.spawnText(pr.x,pr.y-76,first ? tr`${face.title} · +1 profilpoäng` : face.title,face.tint,21);
    sfx.react(face.mood,pr.x);
  }
  p.invulnTimer = Math.max(p.invulnTimer, 0.6);
  feel(sim, 'yum', 1.3);
  impulseSquish(sim, 1.35, 0.72);
  burstRing(pr.x, pr.y, 16, 300);
  for (let i = 0; i < 14; i++) slime.spawn(pr.x, pr.y, (p.x - pr.x) * 3 + (Math.random() - 0.5) * 320, -120 - Math.random() * 260, 2.4 + Math.random() * 2.6);
  fx.spawnParticles(pr.x, pr.y, 26, '#ffd75e', 300, 4, 420, false, -Math.PI / 2, 2.4, true);
  fx.spawnShockwave(pr.x, pr.y, '#2ef79f', 150);
  fx.spawnText(pr.x, pr.y - 40, hp===0 ? tr`Hel igen · +${gold} guld` : tr`Hel igen: +${gold} guld, +${hp} HP`, '#ffe28a', 20);
  cam.kickZoom(1.07);
  cam.addTrauma(0.25);
  sim.freeze(0.05);
  sim.slowMoTimer = Math.max(sim.slowMoTimer, 0.2);
  sfx.playSquish(0.8, 0.5, pr.x);
  sfx.playDopamineReward('epic');
  bus.emit('hud:dirty', undefined);
}
