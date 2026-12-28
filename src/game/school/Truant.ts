import { sfx } from '../../audio/AudioEngine';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { type MoveId, MOVES, moveById, stageOf } from '../../rpg/Mastery';
import { saveStore } from '../../rpg/SaveStore';
import type { GameSimulation } from '../GameSimulation';

/** How far down nobody asks, metres more for each move, and how far away everything that bites has to be. */
export const TRUANT = { from: 140, step: 35, quiet: 270 } as const;

/** The move he carries about but has never even tried in the school, if he is deep enough for it to matter. */
export function missed(depth: number): MoveId | null {
  const { limbs } = saveStore.data;
  if (!limbs || depth < TRUANT.from) return null;
  return MOVES.find((m, i) => limbs.includes(m.id) && stageOf(m.id) === 0 && depth >= TRUANT.from + i * TRUANT.step)?.id ?? null;
}

/** Once in every dive the school comes looking for him, as soon as he stands still somewhere safe. */
export function fetchTruant(sim: GameSimulation): void {
  const p = sim.player;
  if (sim.fetched || !p.onGround || sim.limb || sim.home || sim.side || sim.passage || sim.arena || sim.wreck || sim.cart || sim.school || sim.race || sim.isDailyRun) return;
  if (sim.mode !== 'playing' || sim.checkpointPhase !== 'none' || p.y < 135 || p.stun > 0) return;
  const id = missed(sim.depth);
  if (!id || sim.enemies.some((e) => !e.dead && Math.hypot(e.x - p.x, e.y - p.y) < TRUANT.quiet) || sim.projectiles.some((q) => !q.fromPlayer)) return;
  sim.fetched = true;
  // Nothing moves until the white has come. Afterwards he is back on the very same spot.
  sim.limb = { id, plat: null, dx: 0, up: 0, t: -99 };
  sim.freeze(0.4);
  sfx.sound('bell', p.x, 1, 0.9);
  fx.spawnText(p.x, p.y - 76, tr`Skolan har letat efter dig`, '#ffd76a', 22);
  fx.spawnText(p.x, p.y - 50, moveById(id).name, moveById(id).color, 19);
  bus.emit('limb:found', { id });
}
