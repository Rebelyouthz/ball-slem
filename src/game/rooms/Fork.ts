import { SHAFT_L, SHAFT_R, W } from '../../core/Constants';
import type { SeededRNG } from '../../core/SeededRNG';
import type { DifficultyId } from '../../rpg/catalog/Difficulty';
import { chunkDirector, makePlatform } from '../../world/ChunkGenerator';
import type { EnemyType, PlatformType } from '../../world/Entities';
import { GEARS_FROM, makeGear } from '../../world/Gears';
import type { GameSimulation } from '../GameSimulation';
import { Divider, laneWidth } from './Divider';

/** Two ways down with a wall between them. One is dangerous and full of gold, the other calm and healing. */
export interface Fork {
  /** The dangerous side. */
  danger: 'L' | 'R';
  /** Where the signs hang. */
  y: number;
}

const ROWS = 9;
const ROW = 116;

/** What hurts in each zone. */
const NASTY: readonly PlatformType[] = ['crumble', 'ice', 'poison', 'lava', 'lava', 'lava'];

/** Returns where the shaft goes on below it. */
export function buildFork(sim: GameSimulation, rng: SeededRNG, top: number, depth: number, diff: DifficultyId): number {
  const danger = rng.chance(0.5) ? 'L' : 'R';
  const wall: Divider = { x: W / 2, y: top + 70, h: ROWS * ROW + 40, half: 13, kind: 'rock' };
  sim.rooms.dividers.push(wall);
  sim.rooms.forks.push({ danger, y: top + 34 });

  const lane = laneWidth();
  const zone = Math.min(NASTY.length - 1, depth < 350 ? 0 : depth < 800 ? 1 : depth < 1350 ? 2 : 3);
  for (const side of ['L', 'R'] as const) {
    const wild = side === danger;
    const from = side === 'L' ? SHAFT_L : W / 2 + 16;
    let left = rng.chance(0.5);
    for (let i = 0; i < ROWS; i++) {
      const y = top + 120 + i * ROW + rng.range(0, 14);
      const last = i === ROWS - 1;
      const w = lane * (last ? 0.62 : wild ? rng.range(0.4, 0.5) : rng.range(0.5, 0.6));
      const x = left ? from + 10 : from + lane - w - 10;
      const type: PlatformType = last || i === 0 ? 'normal' : wild ? (rng.chance(0.42) ? NASTY[zone] : rng.chance(0.3) ? 'crumble' : 'normal') : 'normal';
      const pl = makePlatform(rng, x, y, w, type, depth, diff);
      if (!wild) pl.hasLaserGate = false;
      sim.platforms.push(pl);
      const free = left ? x + w + (lane - w) / 2 : from + (lane - w) / 2;

      if (last) {
        sim.worldProps.push({ type: wild ? 'chest_gold' : 'chest_wood', x: x + w / 2, y: y - 22, plat: pl, broken: false, fuse: 0, lit: false });
      } else if (wild) {
        // Gold hangs in the gap, where the way goes on.
        if (i % 2 === 1) for (let k = 0; k < 2; k++) sim.pickups.push({ x: free, y: y - 18 + k * 34, kind: 'gold', anim: k * 3 });
        // A gear in the outer wall, twice, where the way down goes along it.
        const outer = side === 'L' ? !left : left;
        if (outer && (i === 2 || i === 3 || i === 6 || i === 7) && depth > GEARS_FROM.wall) sim.gears.push(makeGear(rng, 'wall', side === 'L' ? SHAFT_L : SHAFT_R, y + 4, rng.range(38, 48)));
        if (i === 3) sim.pickups.push({ x: x + w / 2, y: y - 30, kind: 'key', anim: 0 });
        if (type !== 'lava' && type !== 'poison' && rng.chance(0.5)) {
          const foe: EnemyType = depth > 950 && rng.chance(0.3) ? 'mech' : depth > 360 && rng.chance(0.4) ? 'crawler' : 'spider';
          sim.enemies.push(chunkDirector.makeEnemy(foe, x + w / 2, y - 21, depth, diff, pl, rng));
        } else if (i % 3 === 2) {
          sim.enemies.push(chunkDirector.makeEnemy(depth > 800 ? 'spore' : 'bat', free, y - 46, depth, diff, null, rng));
        }
      } else {
        if (i % 3 === 1) sim.pickups.push({ x: free, y: y - 10, kind: 'gem', anim: i * 2 });
        if (i === 4) sim.pickups.push({ x: x + w / 2, y: y - 30, kind: 'heal', anim: 0 });
      }
      left = !left;
    }
  }
  sim.lanterns.push({ ax: SHAFT_L + (SHAFT_R - SHAFT_L) * 0.25, ay: top - 10, len: 40, angle: 0.1, angVel: 0, color: danger === 'L' ? '#f97316' : '#2ef79f' });
  sim.lanterns.push({ ax: SHAFT_L + (SHAFT_R - SHAFT_L) * 0.75, ay: top - 10, len: 40, angle: -0.1, angVel: 0, color: danger === 'R' ? '#f97316' : '#2ef79f' });
  return wall.y + wall.h + 96;
}
