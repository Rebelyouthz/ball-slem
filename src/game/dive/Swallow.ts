import { sfx } from '../../audio/AudioEngine';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import { grown } from '../../rpg/Mastery';
import { rpg } from '../../rpg/Progression';
import type { Enemy } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { hear, heard } from '../Moments';
import { killEnemy } from './Enemies';
import { feel, impulseSquish } from './Moves';
import { sprayAround } from './Slime';

/** How close, how long before it is digested, how hard it is spat, and what it does to whoever is hit. */
export const GULP = { reach: 74, keep: 10, speed: 760, hit: 2.6, burst: 86, heal: 5 } as const;

export interface Belly {
  who: Enemy;
  left: number;
}
export interface Spat {
  who: Enemy;
  vx: number;
  vy: number;
  left: number;
}

/** Whoever sees stars and is close enough to be food. */
export function dizzyHere(sim: GameSimulation): Enemy | null {
  if (sim.belly || !grown(sim, 'mouth', 'echoed')) return null;
  const p = sim.player;
  let best: Enemy | null = null, near = Infinity;
  for (const e of sim.enemies) {
    if (e.dead || e.flippedTimer <= 0 || e.isHoloDummy || e.type === 'gripen' || e.latched || e.hijacked || e === sim.spat?.who) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y) - e.r - p.r;
    if (d < GULP.reach && d < near) {
      near = d;
      best = e;
    }
  }
  return best;
}

export function swallow(sim: GameSimulation, e: Enemy): void {
  const p = sim.player;
  sim.enemies.splice(sim.enemies.indexOf(e), 1);
  sim.belly = { who: e, left: GULP.keep };
  sim.freeze(0.05);
  impulseSquish(sim, 1.45, 0.7);
  feel(sim, 'puffed', 1.2);
  sfx.sound('vex-gulp', p.x, 1);
  sfx.sound('suck', e.x, 0.8, 0.9);
  input.rumble(0.4, 0.5, 110);
  for (let i = 0; i < 14; i++) {
    const k = i / 14;
    fx.spawnParticles(e.x + (p.x - e.x) * k, e.y + (p.y - e.y) * k, 1, '#3df28f', 70, 4, 60);
  }
  fx.spawnText(p.x, p.y - 48, tr`Svalde`, '#8dffb8', 18);
  if (heard('ate')) return;
  hear('ate');
  sim.script.say('k12-23', 'k12-24');
}

/** Out again, faster than it went in. */
export function spit(sim: GameSimulation): boolean {
  const { belly, player: p } = sim;
  if (!belly) return false;
  const e = belly.who, a = p.aimAngle;
  sim.belly = null;
  e.x = p.x + Math.cos(a) * (p.r + e.r);
  e.y = p.y + Math.sin(a) * (p.r + e.r);
  e.fromX = e.fromY = undefined;
  e.plat = null;
  e.flippedTimer = 3;
  sim.enemies.push(e);
  sim.spat = { who: e, vx: Math.cos(a) * GULP.speed, vy: Math.sin(a) * GULP.speed, left: 1.1 };
  p.vx -= Math.cos(a) * 240;
  p.vy -= Math.sin(a) * 240;
  p.invulnTimer = Math.max(p.invulnTimer, 0.3);
  p.fireCdTimer = Math.max(p.fireCdTimer, 0.3);
  impulseSquish(sim, 0.7, 1.4);
  feel(sim, 'fierce', 0.7);
  sfx.sound('vex-spit', p.x, 1);
  sfx.sound('snot', p.x, 0.7);
  cam.kickDir(-Math.cos(a) * 9, -Math.sin(a) * 9);
  input.rumble(0.6, 0.5, 120);
  sprayAround(sim, 8, 260, 3);
  return true;
}

export function updateSwallow(sim: GameSimulation, dt: number): void {
  const b = sim.belly;
  if (b && (b.left -= dt) <= 0) {
    // Nobody came to get it. It is lunch.
    sim.belly = null;
    rpg.heal(GULP.heal);
    sfx.sound('vex-burp', sim.player.x, 1);
    feel(sim, 'content', 1.4);
    fx.spawnText(sim.player.x, sim.player.y - 46, `+${GULP.heal} HP`, '#8bffbf', 17);
  }
  const s = sim.spat;
  if (!s) return;
  const e = s.who;
  if (!sim.enemies.includes(e)) {
    sim.spat = null;
    return;
  }
  s.left -= dt;
  s.vy += 420 * dt;
  e.x += s.vx * dt;
  e.y += s.vy * dt;
  e.baseY = e.y;
  if (Math.random() < dt * 70) fx.spawnParticles(e.x, e.y, 1, '#3df28f', 60, 4, 300);
  let stops = s.left <= 0 || e.dead;
  for (const o of sim.enemies) if (o !== e && !o.dead && !o.isHoloDummy && Math.hypot(o.x - e.x, o.y - e.y) < o.r + e.r + 4) stops = true;
  if (s.vy > 160) for (const pl of sim.platforms) if (!pl.broken && e.x > pl.x && e.x < pl.x + pl.w && e.y + e.r > pl.y && e.y < pl.y + 10) stops = true;
  if (stops) land(sim, e);
}

function land(sim: GameSimulation, e: Enemy): void {
  sim.spat = null;
  for (const o of [...sim.enemies]) {
    if (o === e || o.dead || o.isHoloDummy || o.type === 'gripen' || Math.hypot(o.x - e.x, o.y - e.y) > GULP.burst + o.r) continue;
    o.hp -= sim.stats.stompDmg * GULP.hit;
    o.hurtTimer = 0.28;
    if (o.hp <= 0) killEnemy(sim, o, true);
  }
  sfx.sound('splat-huge', e.x, 0.9);
  cam.addTrauma(0.35);
  fx.spawnShockwave(e.x, e.y, '#8dffb8', GULP.burst);
  fx.spawnParticles(e.x, e.y, 26, '#3df28f', 320, 5, 520, false, null, Math.PI * 2);
  if (!e.dead) killEnemy(sim, e, true);
}
