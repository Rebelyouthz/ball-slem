import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lay } from '../src/rendering/living/LivingPicture';
import { COVERS, type CoverPicture } from '../src/rendering/living/pictures';
import { PER_LEVEL, ROOMS } from '../src/rendering/living/rooms';
import { SCENES } from '../src/rendering/living/scenes';
import { SHARD, shatter } from '../src/rendering/living/shards';

const both = COVERS.flatMap((c) => [c.wide, c.tall]);
const rooms = Object.values(ROOMS);
const scenes = Object.values(SCENES);
const file = (name: string) => existsSync(`src/assets/art/scenes/${name}.webp`);

describe('living pictures', () => {
  it('has a painting, a map and a small copy for every front page', () => {
    for (const p of both) expect([p.id, file(p.id), file(`${p.id}-life`)]).toEqual([p.id, true, true]);
    for (const c of COVERS) expect(file(`cover-${c.name}-small`)).toBe(true);
  });

  it('has all the files for every room and every scene', () => {
    for (const p of rooms) expect([p.id, file(p.id), file(`${p.id}-life`), file(`${p.id}-more`)]).toEqual([p.id, true, true, true]);
    for (const p of scenes) expect([p.id, file(p.id), file(`${p.id}-life`), file(`${p.id}-small`)]).toEqual([p.id, true, true, true]);
  });

  it('keeps everything it adds inside the painting', () => {
    const inside = (v: number) => v >= -0.05 && v <= 1.05;
    for (const p of [...both, ...rooms, ...scenes]) {
      for (const [x, y, rx, ry] of p.eyes ?? []) expect(inside(x - rx) && inside(x + rx) && inside(y - ry) && inside(y + ry)).toBe(true);
      for (const [x0, y0, x1, y1] of p.boxes ?? []) expect(x0 >= 0 && y0 >= 0 && x1 <= 1 && y1 <= 1 && x0 < x1 && y0 < y1).toBe(true);
      for (const { at: [x, y] } of p.sprays) expect(inside(x) && inside(y)).toBe(true);
      // The shader has room for six eyes and two of them blinking apart.
      expect((p.eyes ?? []).length).toBeLessThanOrEqual(6);
      expect((p.eyes ?? []).every((e) => e[7] === 0 || e[7] === 1)).toBe(true);
    }
    for (const { logo: [x, y, w] } of both as CoverPicture[]) expect(inside(x) && inside(y) && w > 0.2 && w < 1).toBe(true);
  });

  it('lets every room grow two times, with sprays only from parts that exist', () => {
    for (const p of rooms) {
      expect(p.boxes).toHaveLength(PER_LEVEL * 2);
      for (const s of p.sprays) expect(s.part ?? 0).toBeLessThanOrEqual(PER_LEVEL * 2);
    }
  });

  it('covers every screen without showing an edge or stretching the painting', () => {
    for (const picture of [16 / 9, 9 / 16]) {
      for (const screen of [0.45, 0.75, 1, 1.5, 1.78, 2.4]) {
        for (const focus of [[0, 0], [0.5, 0.5], [1, 1]] as const) {
          const [sx, sy, x, y] = lay(picture, screen, focus);
          expect(x).toBeGreaterThan(0.01);
          expect(y).toBeGreaterThan(0.01);
          expect(x + sx).toBeLessThan(0.99);
          expect(y + sy).toBeLessThan(0.99);
          expect((sx * picture) / (sy * screen)).toBeCloseTo(1, 5);
        }
      }
    }
  });

  it('breaks into pieces that together are the whole pane', () => {
    for (const [x, y] of [[0, 0], [0.8, -0.7], [-0.95, 0.95]]) {
      const v = shatter(x, y, 0.5);
      let area = 0;
      for (let i = 0; i < v.length; i += SHARD * 3) {
        const at = (n: number) => [v[i + n * SHARD], v[i + n * SHARD + 1]];
        const [a, b, c] = [at(0), at(1), at(2)];
        area += Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
      }
      // At least the pane, which is 2 by 2. The outermost pieces may stick out.
      expect(area).toBeGreaterThan(3.99);
    }
  });
});
