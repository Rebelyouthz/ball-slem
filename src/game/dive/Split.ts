import { sfx } from '../../audio/AudioEngine';
import { CEIL_SPIKE_H, H, SHAFT_L, SHAFT_R } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import type { GameSimulation } from '../GameSimulation';
import { hear, heard } from '../Moments';
import { strikeHits } from '../boss/Strikes';
import { feel, impulseSquish } from './Moves';
import { bleed, sprayAround } from './Slime';

/**
 * One in duplicate. The other half stays behind, jumps up and down and waves, and everything that wants to hurt
 * Vex goes for it instead. Then it runs home, if there is anything left of it.
 */
export interface Half {
  x: number;
  /** Goes with the rock, like everything else that lies in the shaft. */
  y: number;
  vx: number;
  vy: number;
  r: number;
  left: number;
  /** Seconds of the run home. Below zero: it has not begun. */
  home: number;
  hops: number;
}

export const SPLIT = { hold: 0.32, time: 4, wait: 11, burst: 104 } as const;

/** In a tunnel the saws are right behind, so there it runs on in front. */
const AHEAD = 230;

/** The office asked for two copies, and that is how he found out. A race is the same for everyone. */
export const canSplit = (sim: GameSimulation): boolean => heard('filed') && !sim.isDailyRun && !sim.race && !sim.school && !sim.home;

/** Where whoever hunts Vex thinks that Vex is. */
export function prey(sim: GameSimulation): { x: number; y: number; vx: number } {
  const h = sim.half;
  if (!h || h.home >= 0) return sim.player;
  seen.x = h.x;
  seen.y = h.y - sim.travel;
  seen.vx = h.vx;
  return seen;
}
const seen = { x: 0, y: 0, vx: 0 };

/** Holding on to the shield splits him. */
export function updateSplit(sim: GameSimulation, dt: number): void {
  const p = sim.player;
  if (p.splitCd > 0) p.splitCd -= dt;
  p.splitHold = input.isHeld('chrono') && canSplit(sim) ? p.splitHold + dt : 0;
  if (p.splitHold >= SPLIT.hold && p.splitHold - dt < SPLIT.hold && p.splitCd <= 0 && !sim.half && sim.mode === 'playing') split(sim);
  const h = sim.half;
  if (h) live(sim, h, dt);
}

function split(sim: GameSimulation): void {
  const p = sim.player;
  p.splitCd = SPLIT.wait;
  sim.half = { x: p.x, y: p.y + sim.travel, vx: sim.side ? AHEAD : -p.facing * 150, vy: -330, r: p.r * 0.82, left: SPLIT.time, home: -1, hops: 0 };
  p.vx += p.facing * 170;
  p.invulnTimer = Math.max(p.invulnTimer, 0.35);
  sim.freeze(0.05);
  impulseSquish(sim, 0.6, 1.5);
  sprayAround(sim, 16, 280, 3.4);
  feel(sim, 'goofy', 1.1);
  sfx.sound('rip', p.x, 0.9);
  sfx.sound('boing', p.x, 0.5, 1.2);
  input.rumble(0.5, 0.4, 130);
  fx.spawnShockwave(p.x, p.y, '#8dffd6', 104);
  fx.spawnText(p.x, p.y - 46, tr`I två exemplar`, '#8dffd6', 19);
}

function live(sim: GameSimulation, h: Half, dt: number): void {
  if (h.home >= 0) return run(sim, h, dt);
  h.left -= dt;
  h.vy += 1500 * dt;
  h.x += h.vx * dt;
  const before = h.y - sim.travel + h.r;
  h.y += h.vy * dt;
  let y = h.y - sim.travel;
  if (!sim.side && (h.x < SHAFT_L + h.r || h.x > SHAFT_R - h.r)) {
    h.x = Math.max(SHAFT_L + h.r, Math.min(SHAFT_R - h.r, h.x));
    h.vx *= -0.7;
  }
  if (h.vy > 0) for (const pl of sim.platforms) {
    if (pl.broken || h.x < pl.x - 4 || h.x > pl.x + pl.w + 4 || before > pl.y + 14 || y + h.r < pl.y) continue;
    // It never stands still: it wants to be seen.
    h.y = pl.y - h.r + sim.travel;
    y = pl.y - h.r;
    h.vy = -230 - (h.hops++ % 3) * 60;
    h.vx = sim.side ? AHEAD : (h.hops % 2 ? 1 : -1) * 46;
    sfx.playSquish(1.4, 0.07, h.x);
    break;
  }
  if (h.left <= 0 || y > H + 60) {
    h.home = 0;
    return;
  }
  if (y - h.r < CEIL_SPIKE_H && !sim.side) return burst(sim, h);
  for (const e of sim.enemies) if (!e.dead && !e.isHoloDummy && e.type !== 'gripen' && Math.hypot(e.x - h.x, e.y - y) < e.r + h.r) return burst(sim, h);
  for (const q of sim.projectiles) if (!q.fromPlayer && q.life > 0 && Math.hypot(q.x - h.x, q.y - y) < h.r + 9) {
    q.life = 0;
    return burst(sim, h);
  }
  const b = sim.activeBoss;
  if (b && b.sunk < 0.5 && Math.hypot(b.x - h.x, b.y - y) < b.r + h.r) return burst(sim, h);
  if (sim.arena) for (const s of sim.arena.strikes) if (s.alive && s.warn <= 0 && strikeHits(s, h.x, y, h.r)) return burst(sim, h);
}

/** Home as a string of slime, and into him again. */
function run(sim: GameSimulation, h: Half, dt: number): void {
  const p = sim.player;
  h.home += dt;
  const k = Math.min(1, dt * (6 + h.home * 26)), y = h.y - sim.travel;
  h.x += (p.x - h.x) * k;
  h.y = y + (p.y - y) * k + sim.travel;
  if (Math.random() < dt * 60) fx.spawnParticles(h.x, h.y - sim.travel, 1, '#3df28f', 60, 3.4, 200);
  if (h.home < 0.6 && Math.hypot(p.x - h.x, p.y - (h.y - sim.travel)) > p.r) return;
  sim.half = null;
  impulseSquish(sim, 1.35, 0.72);
  sfx.sound('suck', p.x, 0.7, 1.1);
  fx.spawnShockwave(p.x, p.y, '#8dffd6', 70, 0.22);
}

/** Half a death. Whoever stood close gets the rest of it. */
function burst(sim: GameSimulation, h: Half): void {
  const y = h.y - sim.travel;
  sim.half = null;
  sim.splits++;
  for (const e of sim.enemies) if (!e.dead && !e.isHoloDummy && e.type !== 'gripen' && Math.hypot(e.x - h.x, e.y - y) < SPLIT.burst + e.r) {
    e.hp -= sim.stats.stompDmg * 1.2;
    e.hurtTimer = 0.28;
  }
  sfx.sound('splat-big', h.x, 0.9, 1.1);
  sfx.sound('eye-pop', h.x, 0.6);
  fx.spawnShockwave(h.x, y, '#3df28f', SPLIT.burst);
  fx.spawnParticles(h.x, y, 34, '#3df28f', 330, 5, 560, false, null, Math.PI * 2);
  for (let i = 0; i < 4; i++) bleed(h.x, y, -Math.PI / 2, Math.PI * 1.5, '#3df28f', 0.7);
  fx.spawnText(h.x, y - 40, tr`Halva du dog`, '#8dffd6', 18);
  feel(sim, 'shock', 0.9);
  if (heard('halved')) return;
  hear('halved');
  sim.script.say('k17-10');
}
