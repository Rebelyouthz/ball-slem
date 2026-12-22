import { describe, expect, it } from 'vitest';
import { SHAFT_L, SHAFT_R } from '../src/core/Constants';
import { SeededRNG } from '../src/core/SeededRNG';
import { ChunkDirector, makePlatform } from '../src/world/ChunkGenerator';
import type { Enemy, FallingIcicle, Lantern, Pickup, Platform, SecretWallRoom, WorldProp } from '../src/world/Entities';
import { DROP_GAP, findFreeY, platformsConflict, railEase, sweptLeft, sweptRight } from '../src/world/PlatformLayout';
import type { DifficultyId } from '../src/rpg/catalog/Difficulty';

function generate(seed: string, diff: DifficultyId, chunks: number, depthPerChunk: number) {
  const rng = new SeededRNG(seed);
  const director = new ChunkDirector();
  const platforms: Platform[] = [];
  const props: WorldProp[] = [];
  const lanterns: Lantern[] = [];
  const pickups: Pickup[] = [];
  const enemies: Enemy[] = [];
  const secrets: SecretWallRoom[] = [];
  const icicles: FallingIcicle[] = [];
  let y = 565;
  for (let i = 0; i < chunks; i++) {
    y = director.spawnNextChunk(rng, y, i * depthPerChunk, diff, platforms, props, lanterns, pickups, enemies, secrets, icicles);
  }
  return { platforms, props, lanterns, pickups, height: y };
}

const RUNS: [string, DifficultyId][] = [];
for (let s = 0; s < 120; s++) {
  RUNS.push([`SEED-${s}`, (['standard', 'hard', 'very_hard'] as const)[s % 3]]);
}

describe('generated shafts', () => {
  const worlds = RUNS.map(([seed, diff], i) => ({ seed, ...generate(seed, diff, 160, i % 2 ? 4.4 : 20) }));

  it('never lets two platforms touch, wherever the moving ones are', () => {
    for (const w of worlds) {
      for (let i = 0; i < w.platforms.length; i++) {
        for (let j = i + 1; j < Math.min(w.platforms.length, i + 12); j++) {
          const a = w.platforms[i];
          const b = w.platforms[j];
          if (platformsConflict(a, b)) {
            throw new Error(`${w.seed}: ${a.type}@${a.x | 0},${a.y | 0} hits ${b.type}@${b.x | 0},${b.y | 0}`);
          }
        }
      }
    }
  });

  it('keeps every platform and its rail inside the shaft', () => {
    for (const w of worlds) {
      for (const p of w.platforms) {
        expect(sweptLeft(p)).toBeGreaterThanOrEqual(SHAFT_L);
        expect(sweptRight(p)).toBeLessThanOrEqual(SHAFT_R);
        if (p.type === 'moving') expect(p.railMax - p.railMin).toBeGreaterThan(p.w);
      }
    }
  });

  it('always leaves an opening to drop through', () => {
    for (const w of worlds) {
      for (const p of w.platforms) {
        const level = w.platforms.filter((o) => Math.abs(o.y - p.y) < 24).sort((a, b) => a.x - b.x);
        let edge = SHAFT_L;
        let widest = 0;
        for (const o of level) {
          widest = Math.max(widest, o.x - edge);
          edge = o.x + o.w;
        }
        widest = Math.max(widest, SHAFT_R - edge);
        expect(widest).toBeGreaterThan(DROP_GAP);
      }
    }
  });

  it('hangs lanterns in free air', () => {
    for (const w of worlds) {
      for (const l of w.lanterns) {
        const bottom = l.ay + l.len + 14;
        for (const p of w.platforms) {
          const apart = p.y > bottom || p.y + p.h < l.ay || sweptRight(p) < l.ax - 26 || sweptLeft(p) > l.ax + 26;
          if (!apart) throw new Error(`${w.seed}: lantern ${l.ax | 0},${l.ay | 0} hits ${p.type}@${p.x | 0},${p.y | 0}`);
        }
      }
    }
  });

  it('never puts a pickup inside a chest or crate', () => {
    for (const w of worlds) {
      for (const pr of w.props) {
        for (const pk of w.pickups) {
          if (Math.abs(pr.y - pk.y) < 24) expect(Math.abs(pr.x - pk.x)).toBeGreaterThan(24);
        }
      }
    }
  });
});

describe('platform helpers', () => {
  const rng = new SeededRNG('helpers');

  it('moves an arena platform to a free height, or gives up', () => {
    const existing = [makePlatform(rng, 500, 400, 200, 'normal', 0)];
    const extra = makePlatform(rng, 520, 400, 180, 'normal', 0);
    const y = findFreeY(existing, extra)!;
    extra.y = y;
    expect(platformsConflict(extra, existing[0])).toBe(false);
    const wall = Array.from({ length: 30 }, (_, i) => makePlatform(rng, 100, i * 60, 1000, 'normal', 0));
    expect(findFreeY(wall, makePlatform(rng, 520, 900, 180, 'normal', 0))).toBeNull();
  });

  it('slows a moving platform near its end stops but never stops it', () => {
    const p = makePlatform(rng, 200, 100, 100, 'moving', 0);
    p.railMin = 100;
    p.railMax = 500;
    p.vx = 80;
    expect(railEase(p)).toBe(1);
    p.x = 400;
    expect(railEase(p)).toBeGreaterThan(0.2);
    expect(railEase(p)).toBeLessThan(0.5);
  });
});
