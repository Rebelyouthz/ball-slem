import { sfx } from '../../audio/AudioEngine';
import { SHAFT_L, SHAFT_R } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import { softSlime } from '../../physics/SoftBodySlime';
import type { GameSimulation } from '../GameSimulation';
import { splashAll, spill, updateSlime } from './Slime';

/** The end of a dive: Vex bursts, the slime runs down, and two eyes are left looking around. */
export interface Burst {
  /** Seconds since it burst. */
  t: number;
  eyes: Eye[];
  cause: 'saw' | 'pancake' | 'pop';
  x: number;
  y: number;
}
export interface Eye {
  x: number;
  y: number;
  vx: number;
  vy: number;
  roll: number;
  still: boolean;
}

/** Seconds until the report. Long enough to be seen, short enough to try again. */
export const LAST_LOOK = 1.45;
export const EYE_R = 9;

export function burstApart(sim: GameSimulation, cause: Burst['cause'] = 'pop'): void {
  const p = sim.player;
  const eye = (side: number): Eye => ({ x: p.x + side * 9, y: p.y - 4, vx: side * (50 + Math.random() * 40) + p.vx * 0.15, vy: -330 - Math.random() * 60, roll: 0, still: false });
  const eyes = [eye(-1), eye(1)];
  if (cause === 'saw') {
    // The blade spits one eye out after the other.
    eyes[0].vy = 165;
    eyes[1].vy = 310;
    eyes[1].vx *= 1.8;
  } else if (cause === 'pancake') {
    for (const e of eyes) {
      e.vy *= 0.53;
      e.vx *= 1.6;
    }
  }
  sim.burst = { t: 0, eyes, cause, x: p.x, y: p.y };
  p.grappleActive = false;
  splashAll(sim, cause);
  fx.spawnShockwave(p.x, p.y, '#b8ffe0', 170, 0.4);
  cam.addTrauma(0.7);
  cam.kickZoom(1.12);
  input.rumble(1, 1, 420);
  sfx.playSquish(0.5, 0.5, p.x);
  sfx.playNoise(0.42, 480, 0.34, 'bandpass', p.x);
}

/** The world stands still, only what is liquid goes on. */
export function updateBurst(sim: GameSimulation, dt: number): void {
  const b = sim.burst;
  sim.scrolled = 0;
  sim.stepTime = 0;
  if (!b) return;
  const before = b.t;
  b.t += dt;
  // Slow at first, so there is time to see it happen.
  const step = dt * (b.t < 0.32 ? 0.4 : 1);
  for (const e of b.eyes) roll(sim, e, step);
  if (before < 0.62 && b.t >= 0.62) sfx.playSquish(1.9, 0.07, b.eyes[0].x);
  fx.update(step, sim.platforms, spill);
  updateSlime(sim, step);
  softSlime.updateMembrane(step, sim.slimeStateAt(sim.player.x, sim.player.y));
  cam.update(dt, sim.player.x, 0, true, 0);
  if (before < LAST_LOOK && b.t >= LAST_LOOK) bus.emit('screen:changed', { top: 'gameover' });
}

function roll(sim: GameSimulation, e: Eye, dt: number): void {
  if (e.still) return;
  const was = e.y;
  e.vy += 1250 * dt;
  e.x += e.vx * dt;
  e.y += e.vy * dt;
  e.roll += (e.vx / EYE_R) * dt;
  if (e.x < SHAFT_L + EYE_R || e.x > SHAFT_R - EYE_R) {
    e.x = Math.max(SHAFT_L + EYE_R, Math.min(SHAFT_R - EYE_R, e.x));
    e.vx *= -0.5;
  }
  if (e.vy <= 0) return;
  for (const pl of sim.platforms) {
    // They float on the slime rather than sink into it.
    const top = pl.y - EYE_R - (pl.sheet ? 8 : 0);
    if (pl.broken || was > top + 2 || e.y < top || e.x < pl.x || e.x > pl.x + pl.w) continue;
    e.y = top;
    e.vx *= 0.6;
    if (e.vy < 120) {
      e.still = true;
      e.roll = 0;
    }
    e.vy *= -0.42;
    return;
  }
}
