import { sfx } from '../../audio/AudioEngine';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import type { GameSimulation } from '../GameSimulation';
import { letGo, type Swinger } from '../Swing';
import { feel, impulseSquish } from './Moves';
import { bigLanding, gelColor } from './Slime';
import { lens } from '../../rendering/LensGoo';

/**
 * Like on a swing in a playground: lean along as he passes the bottom, and every pass is faster than the one before.
 * The more of the arm he has got back, the more pushes there is room for.
 */
export const PUMP = { stick: 0.35, most: { 1: 2, 2: 3, 3: 5 }, speed: 74, throwing: 0.07, seconds: 0.42 } as const;
const HUES = ['#a9ffd8', '#8df3ff', '#c8f04f', '#ffd76a', '#ff9a3d', '#ff5fd2'] as const;

/** What the pushes add to the throw. */
export const pumped = (n: number): number => 1 + n * PUMP.throwing;

/** Through the bottom of the arc. `way` is where he is going and `push` where the stick is held. */
export function passBottom(sim: GameSimulation, push: number, way: number, level: 1 | 2 | 3): void {
  const p = sim.player;
  if (sim.race || sim.isDailyRun || Math.abs(push) < PUMP.stick) return;
  if (Math.sign(push) !== way) {
    // Against the swing: that is how one brakes.
    if (p.pumps > 0) p.pumps--;
    return;
  }
  if (p.pumps >= PUMP.most[level]) {
    sfx.sound('rope-creak', p.x, 0.3, 1.2);
    return;
  }
  const n = ++p.pumps, speed = Math.hypot(p.vx, p.vy) || 1;
  p.vx += (p.vx / speed) * PUMP.speed;
  p.vy += (p.vy / speed) * PUMP.speed;
  p.grappleTimer += PUMP.seconds;
  sfx.sound('stretch', p.x, 0.42, 0.85 + n * 0.14);
  sfx.playSwoosh(0.5 + n * 0.12, p.x);
  impulseSquish(sim, 1.12 + n * 0.03, 0.88);
  fx.spawnText(p.x, p.y + 46, n === PUMP.most[level] ? tr`Full fart!` : tr`Gunga ${n}`, HUES[n], 14 + n * 2);
  fx.spawnShockwave(p.x, p.y, HUES[n], 34 + n * 10, 0.2);
  fx.spawnParticles(p.x, p.y + p.r * 0.7, 3 + n * 2, '#5dff9a', 120 + n * 30, 3, 420, false, Math.atan2(-p.vy, -p.vx), 0.7);
  input.rumble(0.08 + n * 0.05, 0.2, 60);
  if (n >= 3) feel(sim, 'whee', 0.5);
}

/** Below this nobody has flown anywhere. */
const WORTH = 16;
/** How many metres off the rope is worth telling about, and paying for. */
export function touchDown(sim: GameSimulation): void {
  const p = sim.player, m = Math.round(p.flown / 26);
  p.flown = 0;
  p.pumps = 0;
  if (m < WORTH || sim.home || sim.school || sim.race) return;
  if (p.onGround) {
    bigLanding(sim, m);
    impulseSquish(sim, 1.3 + Math.min(0.4, m / 120), 0.66);
    sfx.sound(m > 40 ? 'splat-huge' : 'splat-big', p.x, 0.55);
    cam.addTrauma(Math.min(0.3, m / 180));
    if (m > 34) lens.splat(gelColor(), Math.min(0.7, m / 90));
  }
  const record = m > sim.farthest && sim.farthest > 0;
  sim.farthest = Math.max(sim.farthest, m);
  sim.score += m * (record ? 12 : 6);
  fx.spawnText(p.x, p.y - 62, record ? tr`${m} m i luften. Längst hittills!` : tr`${m} m i luften`, record ? '#ffd76a' : '#a9ffd8', record ? 20 : 15);
  if (!record) return;
  sfx.sound('streak', p.x, 0.6, 1.2);
  cam.kickZoom(1.03);
}

const ghost: Swinger = { x: 0, y: 0, vx: 0, vy: 0, grappleX: 0, grappleY: 0, lineLength: 0, lineTarget: 0 };
export const DOTS = 15;
/** Where he would fly if he let go right now, point by point. Filled again every time. */
export const arcX = new Float32Array(DOTS), arcY = new Float32Array(DOTS);
export function foresee(sim: GameSimulation, pull: number): boolean {
  const p = sim.player, { stats } = sim;
  ghost.x = p.x;
  ghost.y = p.y;
  ghost.vx = p.vx;
  ghost.vy = p.vy;
  ghost.grappleX = p.grappleX;
  ghost.grappleY = p.grappleY;
  const good = letGo(ghost, stats.jumpVel, stats.moveSpeed, stats.perks.ease, throwing(sim));
  for (let i = 0; i < DOTS; i++) {
    const t = (i + 1) * 0.055;
    arcX[i] = p.x + ghost.vx * t;
    arcY[i] = p.y + ghost.vy * t + pull * t * t * 0.5;
  }
  return good;
}

/** Everything that makes the throw harder. */
export const throwing = (sim: GameSimulation): number => (sim.stats.perks.mode.rope === 'rm_sling' ? 1.14 : 1) * pumped(sim.player.pumps);
