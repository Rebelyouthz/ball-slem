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
