import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as stage from '../src/core/Constants';
import { LYING, setStage } from '../src/core/Constants';
import { SeededRNG } from '../src/core/SeededRNG';
import { uprightShape } from '../src/core/StageFit';
import type { DifficultyId } from '../src/rpg/catalog/Difficulty';
import { ChunkDirector } from '../src/world/ChunkGenerator';
import type { Platform } from '../src/world/Entities';
import { DROP_GAP, platformsConflict, sweptLeft, sweptRight } from '../src/world/PlatformLayout';

/** What is left for the shaft below the numbers: small phone, large phone, tablet. */
const SCREENS: readonly (readonly [number, number])[] = [[375, 552], [393, 701], [430, 780], [820, 1034]];

describe('the upright stage', () => {
  afterAll(() => setStage(LYING));

  it('fills the box it is given without stretching the picture', () => {
    for (const [w, h] of SCREENS) {
      const s = uprightShape(w, h);
      expect(s.h / s.w).toBeCloseTo(h / w, 1);
      expect(s.upright).toBe(true);
    }
  });

  it('keeps Vex and the bridge above the thumbs', () => {
    for (const [w, h] of SCREENS) {
      setStage(uprightShape(w, h));
      expect(stage.DEPTH_LINE).toBeLessThan(stage.CLEAR_H - 60);
      expect(stage.BRIDGE_LINE).toBeLessThanOrEqual(stage.CLEAR_H - 90);
      expect(stage.DEPTH_LINE).toBeGreaterThan(300);
    }
  });

  it('goes back to exactly what it was when the phone is turned again', () => {
    setStage(LYING);
    const before = { ...stage };
    setStage(uprightShape(393, 701));
    expect(stage.W).not.toBe(before.W);
    setStage(LYING);
    expect({ ...stage }).toEqual(before);
  });
});

describe('shafts generated for an upright phone', () => {
  const worlds: { seed: string; platforms: Platform[] }[] = [];
  beforeAll(() => {
    setStage(uprightShape(393, 701));
    for (let s = 0; s < 90; s++) {
      const rng = new SeededRNG(`UP-${s}`);
      const director = new ChunkDirector();
      const platforms: Platform[] = [];
      const diff = (['standard', 'hard', 'very_hard'] as DifficultyId[])[s % 3];
      let y = 565;
      for (let i = 0; i < 160; i++) y = director.spawnNextChunk(rng, y, i * (s % 2 ? 4.4 : 20), diff, platforms, [], [], [], [], [], []);
      worlds.push({ seed: `UP-${s}`, platforms });
    }
  });
  afterAll(() => setStage(LYING));

  it('never lets two platforms touch', () => {
    for (const { seed, platforms } of worlds) {
      for (let i = 0; i < platforms.length; i++) {
        for (let j = i + 1; j < Math.min(platforms.length, i + 12); j++) {
          if (platformsConflict(platforms[i], platforms[j])) throw new Error(`${seed}: ${platforms[i].type} at ${platforms[i].y | 0} hits ${platforms[j].type}`);
        }
      }
    }
  });

  it('keeps everything between the walls and always leaves a way down', () => {
    for (const { platforms } of worlds) {
      for (const p of platforms) {
        expect(sweptLeft(p)).toBeGreaterThanOrEqual(stage.SHAFT_L);
        expect(sweptRight(p)).toBeLessThanOrEqual(stage.SHAFT_R);
        let edge = stage.SHAFT_L;
        let widest = 0;
        for (const o of platforms.filter((q) => Math.abs(q.y - p.y) < 24).sort((a, b) => a.x - b.x)) {
          widest = Math.max(widest, o.x - edge);
          edge = o.x + o.w;
        }
        expect(Math.max(widest, stage.SHAFT_R - edge)).toBeGreaterThan(DROP_GAP);
      }
    }
  });
});
