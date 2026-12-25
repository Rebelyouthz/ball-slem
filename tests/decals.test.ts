import { describe, expect, it } from 'vitest';
import type { GameSimulation } from '../src/game/GameSimulation';
import { addSurfaceDecal, addWallDecal } from '../src/game/dive/Decals';
import type { Platform } from '../src/world/Entities';

const platform = (): Pick<Platform, 'x' | 'w' | 'spots'> => ({ x: 200, w: 220, spots: [] });

describe('goo on a platform', () => {
  it('grows one spot when it lands in the same place', () => {
    const pl = platform();
    for (let i = 0; i < 40; i++) addSurfaceDecal(pl, 300 + (i % 3), '#3df2a0');
    expect(pl.spots).toHaveLength(1);
    expect(pl.spots[0].w).toBeLessThanOrEqual(36);
  });

  it('keeps colours apart', () => {
    const pl = platform();
    addSurfaceDecal(pl, 300, '#3df2a0');
    addSurfaceDecal(pl, 300, '#b3122a');
    expect(pl.spots).toHaveLength(2);
  });

  it('never hangs outside the platform and never grows without end', () => {
    const pl = platform();
    for (let i = 0; i < 400; i++) addSurfaceDecal(pl, 150 + ((i * 37) % 340), i % 2 ? '#3df2a0' : `#${(i * 4099).toString(16).padStart(6, '0').slice(-6)}`);
    expect(pl.spots.length).toBeLessThanOrEqual(24);
    for (const s of pl.spots) {
      expect(s.rx).toBeGreaterThanOrEqual(12);
      expect(s.rx).toBeLessThanOrEqual(pl.w - 12);
    }
  });
});

describe('goo on a wall', () => {
  const sim = () => ({ wallDecals: [] }) as unknown as GameSimulation;

  it('draws one smear out while sliding, and starts a new one when it gets long', () => {
    const s = sim();
    for (let y = 100; y <= 220; y += 4) addWallDecal(s, 'L', y, '#3df2a0');
    expect(s.wallDecals.length).toBeGreaterThan(1);
    expect(s.wallDecals.length).toBeLessThan(6);
    for (const d of s.wallDecals) expect(d.h).toBeLessThan(64);
  });

  it('does not join the two walls', () => {
    const s = sim();
    addWallDecal(s, 'L', 100, '#3df2a0');
    addWallDecal(s, 'R', 100, '#3df2a0');
    expect(s.wallDecals).toHaveLength(2);
  });
});

import { drainWall, tipDown, tipOut, type WallSpot } from '../src/world/WallFilm';

describe('hanging beads', () => {
  function trail(): WallSpot {
    return { side: 'L', color: '#3df2a0', h: 26, y: 113, run: 55, grain: .35, bead: 0 };
  }

  it('detaches from the painted tip while keeping the top of the stain fixed', () => {
    const w = trail();
    let count = 0;
    drainWall(w, 10, (side, out, y, vx, vy) => {
      expect(side).toBe('L');
      expect(out).toBe(tipOut(w));
      expect(y).toBe(tipDown(w));
      expect(vx).toBeGreaterThan(0);
      expect(vy).toBeGreaterThan(0);
      count++;
    });
    expect(count).toBe(3);
    expect(w.y - w.h / 2).toBeCloseTo(100);
    expect(w.run).toBeCloseTo(0);
    drainWall(w, 1, () => count++);
    expect(count).toBe(3);
  });

  it('sheds at the same positions and launch speeds at 30, 60 and 120 Hz', () => {
    const runs = [30, 60, 120].map(hz => {
      const w = trail(), frames: number[] = [];
      for (let i = 0; i < hz * 4; i++) {
        drainWall(w, 1 / hz, (_, x, y, vx, vy) => frames.push(x, y, vx, vy));
      }
      return frames.map(v => v.toFixed(5));
    });
    expect(runs[0]).toHaveLength(12);
    expect(runs[0]).toEqual(runs[1]);
    expect(runs[0]).toEqual(runs[2]);
  });

  it('preserves the wet tip after a splash on the opposite wall and caps the pool', () => {
    const w = trail();
    const sim = { wallDecals: [w] } as GameSimulation;
    drainWall(w, .1, () => {});
    const bead = w.bead;
    addWallDecal(sim, 'R', 113, w.color);
    addWallDecal(sim, 'L', 123, w.color, 16);
    expect(sim.wallDecals).toHaveLength(2);
    expect(w.bead).toBe(bead);
    for (let i = 0; i < 80; i++) addWallDecal(sim, 'L', 300 + 80 * i, w.color);
    expect(sim.wallDecals).toHaveLength(60);
  });
});
