import { sfx } from '../../audio/AudioEngine';
import { bus } from '../../core/EventBus';
import { H } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { can } from '../../rpg/Mastery';
import type { Enemy } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { hear, heard } from '../Moments';
import { feel, impulseSquish } from './Moves';
import { bleed } from './Slime';

/** Seconds between two, how fast it flies, how long nobody sees anything, and how far down one learns that it exists. */
export const GOO = { wait: 2.6, speed: 620, blind: 4.5, reach: 430, from: 45 } as const;

export interface GooBall {
  x: number;
  /** Goes with the rock. */
  y: number;
  vx: number;
  vy: number;
  left: number;
  spin: number;
  /** Whose face it is meant for, and seconds until it is there. */
  who: Enemy | null;
  due: number;
}

/** Stick down and shoot, with both feet on the ground. He gets it from where one gets such things. */
export function wantsGoo(sim: GameSimulation, moveY: number): boolean {
  return moveY > 0.6 && sim.player.onGround && !sim.belly && !sim.home && !sim.school && sim.player.gooCd <= 0 && can(sim, 'shoot') && input.consumePress('fire');
}

export function throwGoo(sim: GameSimulation): void {
  const p = sim.player;
  p.gooCd = GOO.wait;
  let x = p.x + p.facing * 260, y = p.y - 10, near: number = GOO.reach, who: Enemy | null = null;
  for (const e of sim.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (e.dead || e.isHoloDummy || d >= near || (e.blind ?? 0) > 1) continue;
    near = d;
    who = e;
    x = e.x;
    y = e.y - e.r * 0.3;
  }
  const b = sim.activeBoss;
  if (b && near === GOO.reach) [x, y] = [b.x, b.y - b.r * 0.4];
  // A lob: it comes down on whoever it is meant for.
  const t = Math.max(0.18, Math.hypot(x - p.x, y - p.y) / GOO.speed);
  sim.goo = { x: p.x - p.facing * p.r * 0.7, y: p.y + 4 + sim.travel, vx: (x - p.x) / t, vy: (y - p.y) / t - 0.5 * 1100 * t, left: 1.6, spin: 0, who, due: t };
  if (x !== p.x) p.facing = x > p.x ? 1 : -1;
  impulseSquish(sim, 1.35, 0.72);
  feel(sim, 'cheeky', 1);
  sfx.sound('vex-raspberry', p.x, 0.9);
  sfx.sound('squelch', p.x, 0.8, 1.2);
  fx.spawnParticles(p.x - p.facing * p.r, p.y + 8, 7, '#3df28f', 150, 3.4, 420, false, p.facing > 0 ? Math.PI : 0, 1);
  input.rumble(0.3, 0.3, 80);
}

export function updateGoo(sim: GameSimulation, dt: number): void {
  const p = sim.player;
  if (p.gooCd > 0) p.gooCd -= dt;
  if (!heard('goo') && !sim.home && !sim.side && !sim.race && !sim.isDailyRun && sim.mode === 'playing' && sim.depth > GOO.from && can(sim, 'shoot') && sim.enemies.some((e) => !e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 380)) {
    hear('goo');
    bus.emit('piece:grown', { name: tr`Slembollen`, what: tr`Spaken ner och skjut: en slemboll rakt i nyllet. Den ser ingenting på ett bra tag.`, color: '#8dffb8', art: 'sl_blob' });
  }
  const g = sim.goo;
  if (!g) return;
  g.left -= dt;
  g.spin += dt * 9;
  g.due -= dt;
  const face = g.who && !g.who.dead && sim.enemies.includes(g.who) ? g.who : null;
  if (face && g.due > dt) {
    // It keeps its arc, and comes down where the face is by then.
    g.vx = (face.x - g.x) / g.due;
    g.vy = (face.y - face.r * 0.3 + sim.travel - g.y) / g.due - 0.5 * 1100 * g.due;
  }
  g.vy += 1100 * dt;
  g.x += g.vx * dt;
  g.y += g.vy * dt;
  const y = g.y - sim.travel;
  if (Math.random() < dt * 50) fx.spawnParticles(g.x, y, 1, '#3df28f', 40, 3.4, 400);
  for (const e of sim.enemies) {
    if (e.dead || e.isHoloDummy || Math.hypot(e.x - g.x, e.y - y) > e.r + 13) continue;
    e.blind = GOO.blind;
    e.telegraphTimer = 0;
    e.hurtTimer = 0.2;
    fx.spawnText(e.x, e.y - 40, tr`Rakt i nyllet`, '#8dffb8', 18);
    return splat(sim, g, y);
  }
  const b = sim.activeBoss;
  if (b && b.sunk < 0.5 && Math.hypot(b.x - g.x, b.y - y) < b.r + 10) {
    b.stagger = Math.max(b.stagger, 0.6);
    fx.spawnText(b.x, b.y - b.r - 20, tr`Rakt i nyllet`, '#8dffb8', 20);
    return splat(sim, g, y);
  }
  if (g.vy > 0 && !(face && g.due > -0.1)) for (const pl of sim.platforms) if (!pl.broken && g.x > pl.x && g.x < pl.x + pl.w && y > pl.y - 9 && y < pl.y + 14) return splat(sim, g, y);
  if (g.left <= 0 || y > H + 80) sim.goo = null;
}

function splat(sim: GameSimulation, g: GooBall, y: number): void {
  sim.goo = null;
  sfx.sound('snot-hit', g.x, 1);
  sfx.sound('splat-small', g.x, 0.7, 0.9);
  fx.spawnParticles(g.x, y, 14, '#3df28f', 230, 4.4, 480, false, null, Math.PI * 2);
  bleed(g.x, y, -Math.PI / 2, Math.PI * 1.6, '#3df28f', 0.5);
}
