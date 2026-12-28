import { firstTime } from './AirTricks';
import { post } from './Letters';
import { sfx } from '../../audio/AudioEngine';
import { fx } from '../../core/ParticlePool';
import { midway, tr } from '../../i18n';
import { softSlime } from '../../physics/SoftBodySlime';
import { cam } from '../../rendering/Camera2D';
import type { Mood } from '../../rendering/vex/Face';
import { TIER_COLORS } from '../../rendering/vex/shared';
import { rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import type { GameSimulation } from '../GameSimulation';
import { fallTime } from '../Gravity';
import type { TrickResult, TrickTrigger } from '../Tricks';

export function impulseSquish(sim: GameSimulation, sx: number, sy: number): void {
  const p = sim.player;
  p.squishX = sx;
  p.squishY = sy;
  p.squishVx = (sx - 1) * 2.2;
  p.squishVy = (sy - 1) * 2.2;
  softSlime.jelly.squash(sx, sy);
}

const ON_HAND: readonly TrickTrigger[] = ['roll', 'dash', 'swing', 'loop'];

/** Seconds until Vex comes down on something, if nothing more happens. */
export function airTime(sim: GameSimulation, vy = sim.player.vy): number {
  const p = sim.player;
  // Where the jump is going, more or less.
  const x = p.x + p.vx * 0.3;
  let top = Infinity;
  for (const o of sim.platforms) {
    if (o.broken || o.slack || o.y < p.y + p.r - 4 || x < o.x - p.r || x > o.x + o.w + p.r) continue;
    if (o.y < top) top = o.y;
  }
  return top === Infinity ? 1.3 : fallTime(top - p.y - p.r, vy);
}

/** Something happened that a move fits. Picks one, pays for it and shows its name. */
export function trick(sim: GameSimulation, trigger: TrickTrigger, perfect = false, steps = 1, room = ON_HAND.includes(trigger) ? Infinity : airTime(sim)): TrickResult | null {
  const p = sim.player;
  sim.tricks.room = room;
  const res = sim.tricks.start(trigger, Math.abs(p.vx) > 40 ? p.vx : p.facing, perfect, steps);
  if (!res) return null;
  const { trick } = res;
  p.flipTimer = trick.time;
  post(sim, 'trick');
  if (!sim.school && saveStore.recordTrick(trick.id) && !ON_HAND.includes(trigger)) firstTime(sim, trick);
  sim.mutations.addTrick(sim, trick.id);
  sim.score += res.points * (rpg.feverTimer > 0 ? 2 : 1);
  sfx.playTrick(trick.tier, perfect, p.x);
  // A stomp already says what happened where the enemy was.
  if ((trick.tier > 0 || perfect) && trigger !== 'stomp' && trigger !== 'perfect' && trigger !== 'dash') {
    // Below: Vex is on the way up and would cover it.
    fx.spawnText(p.x, p.y + 52, perfect ? tr`Perfekt ${midway(trick.name)}` : trick.name, TIER_COLORS[trick.tier], 14 + trick.tier * 2);
  }
  // Good movement keeps a chain alive, but never starts one.
  if (sim.combo > 0) sim.comboTimer = Math.min(sim.stats.comboDur, sim.comboTimer + 0.5 + trick.tier * 0.25);
  if (trick.tier === 3) cam.kickZoom(1.03);
  return res;
}

/** Shows a feeling on Vex's face for a while. */
export function feel(sim: GameSimulation, mood: Mood, seconds: number): void {
  sim.player.mood = mood;
  sim.player.moodTimer = seconds;
}
