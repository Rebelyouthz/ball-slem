import { sfx } from '../../audio/AudioEngine';
import { fx } from '../../core/ParticlePool';
import { input } from '../../input/InputManager';
import type { GameSimulation } from '../GameSimulation';
import { didMove } from '../../rpg/Mastery';
import { feel, impulseSquish } from './Moves';
import { spill, sprayAround } from './Slime';
import type { Stats } from './Types';

/** Flat on the ground for a moment: under grates, shots and feet. */
export const PUDDLE = { time: 0.95, wait: 1.25, pace: 1.42 } as const;

/** Lets go of everything. */
export function pour(sim: GameSimulation, stats: Stats, moveX: number): void {
  const p = sim.player;
  p.puddle = PUDDLE.time;
  p.puddleCd = PUDDLE.time + PUDDLE.wait;
  p.dashTimer = 0;
  p.jumpBuffer = 0;
  const way = Math.abs(moveX) > 0.2 ? Math.sign(moveX) : Math.abs(p.vx) > 60 ? Math.sign(p.vx) : 0;
  if (way) p.vx = way * Math.max(Math.abs(p.vx), stats.moveSpeed * 1.5);
  impulseSquish(sim, 1.7, 0.45);
  sprayAround(sim, 10, 190, 3);
  feel(sim, 'content', PUDDLE.time);
  didMove(sim, 'puddle');
  sfx.sound('squelch', p.x, 0.8, 0.85);
  input.rumble(0.3, 0.2, 90);
  fx.spawnParticles(p.x, p.y + p.r * 0.7, 10, '#3df28f', 190, 3.4, 300, false, -Math.PI / 2, 2.6);
}

export function flow(sim: GameSimulation, dt: number): void {
  const p = sim.player;
  p.puddle -= dt;
  // Feet, shots and claws go over it. The saws in the ceiling do not reach down here anyway.
  p.invulnTimer = Math.max(p.invulnTimer, 0.05);
  if (p.onGround && p.groundPlat && Math.random() < dt * 26) spill(p.groundPlat, p.x, '#3df28f');
  // Over an edge there is no ground to be a puddle on. And nobody gets up inside a grate.
  if (!p.onGround) p.puddle = Math.min(p.puddle, 0.06);
  if (p.puddle <= 0) {
    if (sim.rooms.dividers.some((d) => d.low && Math.abs(d.x - p.x) < d.half + p.r)) p.puddle = 0.05;
    else rise(sim);
  }
}

/** Up again, and round. */
export function rise(sim: GameSimulation): void {
  const p = sim.player;
  p.puddle = 0;
  impulseSquish(sim, 0.72, 1.4);
  sfx.sound('suck', p.x, 0.5, 1.2);
}
