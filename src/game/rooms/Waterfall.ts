import { sfx } from '../../audio/AudioEngine';
import { SHAFT_L, SHAFT_R, SHAFT_W, W } from '../../core/Constants';
import type { SeededRNG } from '../../core/SeededRNG';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import type { DifficultyId } from '../../rpg/catalog/Difficulty';
import { slimeware } from '../../slimeware/SlimewareSystem';
import { chunkDirector, makePlatform } from '../../world/ChunkGenerator';
import { coverWith } from '../../world/Ground';
import type { GameSimulation } from '../GameSimulation';
import { feel } from '../dive/Moves';

/** Water that comes down through the sunken town. It carries Vex along, faster than the saws and without any harm. */
export interface Waterfall {
  /** Middle of it. */
  x: number;
  half: number;
  y: number;
  h: number;
  /** Vex is in it. */
  ridden: boolean;
  /** Has been ridden before, so it is only praised once. */
  praised: boolean;
  /** px ridden this time. */
  slid: number;
}

const HEIGHT = 470;
const HALF = 46;
/** px per second the water goes, and how fast it takes hold. */
const PACE = 640;
const GRIP = 3.4;

/** A column of water with ledges on both sides, and a pool where it ends. */
export function buildWaterfall(sim: GameSimulation, rng: SeededRNG, top: number, depth: number, diff: DifficultyId): number {
  const x = W / 2 + rng.range(-0.12, 0.12) * SHAFT_W;
  const y = top + 24;
  sim.rooms.falls.push({ x, half: HALF, y, h: HEIGHT, ridden: false, praised: false, slid: 0 });
  const room = HALF + 26;
  let left = rng.chance(0.5);
  for (let i = 0; i < 4; i++, left = !left) {
    const free = left ? x - room - SHAFT_L : SHAFT_R - x - room;
    const w = Math.max(92, Math.min(210, free * rng.range(0.62, 0.86)));
    const px = left ? x - room - w - rng.range(0, Math.max(0, free - w) * 0.6) : x + room + rng.range(0, Math.max(0, free - w) * 0.6);
    const ledge = makePlatform(rng, px, top + 40 + i * 104, w, i === 2 ? 'crumble' : 'normal', depth, diff);
    ledge.hasLaserGate = false;
    sim.platforms.push(ledge);
    if (i === 1 || (i === 3 && depth > 1200)) sim.enemies.push(chunkDirector.makeEnemy('beetle', px + w / 2, ledge.y - 21, depth, diff, ledge, rng));
  }
  for (let i = 0; i < 5; i++) sim.pickups.push({ x: x + Math.sin(i * 1.4) * 22, y: y + 70 + i * 74, kind: i === 4 && rng.chance(0.5) ? 'gold' : 'gem', anim: i * 2 });
  const w = Math.min(300, SHAFT_W * 0.44);
  const pool = makePlatform(rng, x - w / 2, y + HEIGHT, w, 'normal', depth, diff);
  coverWith(rng, pool, 'water', depth);
  sim.platforms.push(pool);
  return pool.y + 122;
}

export function updateFalls(sim: GameSimulation, dt: number): void {
  const p = sim.player;
  for (const f of sim.rooms.falls) {
    const inside = Math.abs(p.x - f.x) < f.half && p.y > f.y && p.y < f.y + f.h && !p.onGround;
    if (!inside) {
      f.ridden = false;
      f.slid = 0;
      continue;
    }
    if (!f.ridden) {
      f.ridden = true;
      sfx.playNoise(0.4, 1100, 0.2, 'bandpass', p.x);
      fx.spawnParticles(p.x, p.y, 16, '#cfeaff', 240, 3.4, 500, false, null, Math.PI * 2);
      feel(sim, 'whee', 0.9);
    }
    // The rope and a jump upwards still work, they are only heavier.
    if (p.vy < PACE) p.vy += (PACE - p.vy) * Math.min(1, dt * GRIP);
    p.vx += (f.x - p.x) * dt * 5;
    p.drop = 0;
    slimeware.coolOverheat(20 * dt);
    f.slid += Math.max(0, p.vy) * dt;
    if (!f.praised && f.slid > 300) {
      f.praised = true;
      fx.spawnText(p.x, p.y - 44, tr`Vattenrutschbana`, '#a5d8ff', 18);
    }
    if (Math.random() < 40 * dt) fx.spawnParticles(p.x + (Math.random() - 0.5) * p.r * 2, p.y - p.r, 1, '#e4f4ff', 150, 2.8, 420, false, -Math.PI / 2, 1.6);
  }
}
