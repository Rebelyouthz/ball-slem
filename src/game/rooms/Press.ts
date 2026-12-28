import { sfx } from '../../audio/AudioEngine';
import { SHAFT_L, SHAFT_R } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import type { SeededRNG } from '../../core/SeededRNG';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import { knows } from '../../rpg/Mastery';
import { saveStore } from '../../rpg/SaveStore';
import { stepsDone } from '../../rpg/Story';
import type { DifficultyId } from '../../rpg/catalog/Difficulty';
import { makePlatform } from '../../world/ChunkGenerator';
import type { Platform } from '../../world/Entities';
import { damagePlayer } from '../dive/Damage';
import { feel, impulseSquish } from '../dive/Moves';
import { spawnGoldCoins } from '../dive/Rewards';
import { sprayAround } from '../dive/Slime';
import type { GameSimulation } from '../GameSimulation';
import { hear, heard } from '../Moments';

/**
 * The Squeeze. The only way on is a passage with a press in it, and the press is up for less time than it
 * takes to walk through. It counts to three before it opens: whoever dashes on three gets past.
 */
export interface Press {
  floor: Platform;
  roof: Platform;
  /** Where the hole is: -1 left, 1 right. */
  side: -1 | 1;
  x: number;
  /** 0: down on the floor. 1: up under the roof. */
  up: number;
  /** Seconds into the round. */
  t: number;
  /** 0 to 3, what the lamps show. */
  count: number;
  calm: number;
  /** Vex has been seen in front of it. */
  met: boolean;
  /** Slime that has stuck to the bottom of it. */
  goo: number;
  shake: number;
  done: boolean;
}

export const PRESS = { from: 66, half: 40, high: 118 } as const;
const BEAT = 0.52;
const WAIT = BEAT * 3;
const RISE = 0.07;
const SLAM = 0.06;
/** Seconds it stays up. Every miss makes it a little kinder. */
const HOLD = 0.27;
const KINDER = 0.13;
const ENTRY = 128;

const missed = (): number => saveStore.data.squeezed ?? 0;
export const holdTime = (): number => HOLD + Math.min(3, missed()) * KINDER;

/** Once, on the way down, as soon as there is something to dash with. */
export const pressAhead = (sim: GameSimulation, depth: number): boolean =>
  !!saveStore.data.limbs && depth >= PRESS.from && knows('dash') && !heard('squeeze') && stepsDone() < 2 && !sim.isDailyRun && !sim.race && !sim.rooms.presses?.length;

export function buildPress(sim: GameSimulation, rng: SeededRNG, top: number, depth: number, diff: DifficultyId): number {
  const side = rng.chance(0.5) ? 1 : -1;
  const y = top + 236;
  const plain = (x: number, at: number, w: number): Platform => {
    const p = makePlatform(rng, x, at, w, 'normal', depth, diff);
    p.hasLaserGate = false;
    p.patch = undefined;
    p.tilts = false;
    sim.platforms.push(p);
    return p;
  };
  const w = SHAFT_R - SHAFT_L - ENTRY;
  const floor = plain(side > 0 ? SHAFT_L : SHAFT_L + ENTRY, y, w);
  const roof = plain(side > 0 ? SHAFT_L + ENTRY : SHAFT_L, y - PRESS.high - 24, w);
  (sim.rooms.presses ??= []).push({ floor, roof, side, x: (SHAFT_L + SHAFT_R) / 2 + side * 8, up: 0, t: 0, count: 0, calm: 16, met: false, goo: 0, shake: 0, done: false });
  return y + 120;
}

export function updatePress(sim: GameSimulation, g: Press, dt: number): void {
  const p = sim.player;
  const y = g.floor.y;
  if (y > 1500) return;
  g.shake = Math.max(0, g.shake - dt * 4);
  // How far past the middle Vex is, along the way through.
  const past = (p.x - g.x) * g.side;
  const inside = p.y < y + 4 && p.y > y - PRESS.high;
  if (inside && !g.met && past < 0) {
    g.met = true;
    g.t = 0;
    void sfx.recorded('one-905', { near: true });
  }
  const hold = holdTime();
  const before = g.count;
  // The third miss and on: time itself waits a little.
  const slow = missed() >= 2 && g.t > WAIT && g.t < WAIT + RISE + hold && inside && past < PRESS.half ? 0.5 : 1;
  g.t += dt * slow;
  const t = g.t - WAIT;
  g.count = g.t < WAIT ? 1 + Math.min(2, Math.floor(g.t / BEAT)) : 0;
  if (g.count !== before && g.count && Math.abs(p.y - y) < 420) sfx.sound('ratchet', g.x, 0.5, 0.85 + g.count * 0.14);
  const was = g.up;
  if (t < 0) g.up = 0;
  else if (t < RISE) g.up = t / RISE;
  else if (t < RISE + hold) g.up = 1;
  else if (t < RISE + hold + SLAM) g.up = 1 - (t - RISE - hold) / SLAM;
  else {
    g.up = 0;
    g.t = 0;
  }
  if (was > 0 && g.up === 0) bang(g, y);
  if (!inside || g.done) {
    if (!g.done && past > 0 && p.y > y + 20) through(sim, g);
    return;
  }
  const reach = PRESS.half + p.r * 0.86;
  if (Math.abs(p.x - g.x) >= reach) {
    if (past >= reach) through(sim, g);
    return;
  }
  // Room under it for a drop of jelly that ducks.
  if (g.up > 0.42) return;
  const coming = was > g.up || (was > 0 && g.up === 0);
  if (coming && Math.abs(past) < reach * 0.92 && p.invulnTimer <= 0) return crush(sim, g, y);
  // It is a wall when it is down. Whoever dashes too late is pushed out where the way is shortest.
  const out = past < 0 ? -1 : 1;
  p.x = g.x + g.side * out * reach;
  if (p.vx * g.side * out < 0) p.vx = 0;
}

function bang(g: Press, y: number): void {
  g.shake = 1;
  sfx.sound('hammers', g.x, 0.9, 0.7, 0.05, 'impact');
  cam.addTrauma(0.2);
  fx.spawnParticles(g.x - PRESS.half, y - 2, 5, '#cbd5e1', 170, 4, 240, false, Math.PI, 0.7);
  fx.spawnParticles(g.x + PRESS.half, y - 2, 5, '#cbd5e1', 170, 4, 240, false, 0, 0.7);
}

function crush(sim: GameSimulation, g: Press, y: number): void {
  const p = sim.player;
  saveStore.data.squeezed = missed() + 1;
  saveStore.saveSoon();
  g.goo = Math.min(1, g.goo + 0.4);
  p.y = y - p.r;
  impulseSquish(sim, 1.9, 0.2);
  sprayAround(sim, 26, 420, 5);
  sfx.sound('squelch', p.x, 1);
  sim.freeze(0.14);
  input.rumble(1, 1, 320);
  fx.spawnText(p.x, y - PRESS.high - 40, missed() > 1 ? tr`Dasha på TRE` : tr`Klämd`, '#ffd76a', 24);
  feel(sim, 'dizzy', 1.6);
  damagePlayer(sim, 40, 0, { saw: true, by: tr`Klämman`, end: 'press' });
  // Out on the side Vex came from, thinner and wiser.
  p.x = g.x - g.side * (PRESS.half + p.r + 6);
  p.vx = -g.side * 240;
  p.vy = -180;
}

function through(sim: GameSimulation, g: Press): void {
  g.done = true;
  if (heard('squeeze')) return;
  hear('squeeze');
  const p = sim.player;
  feel(sim, 'joy', 2);
  sim.slowMoTimer = 0.3;
  cam.kickZoom(1.08);
  sfx.jingle('new-move');
  fx.spawnText(p.x, p.y - 60, tr`Genom Klämman`, '#7dffc6', 28);
  fx.spawnShockwave(p.x, p.y, '#7dffc6', 170);
  spawnGoldCoins(sim, p.x, p.y - 20, 8);
}
