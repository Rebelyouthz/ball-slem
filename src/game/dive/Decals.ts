import type { Platform } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';

const MOST_SPOTS = 24;
/** Closer than this, fresh goo joins the spot that is already there. */
const JOIN = 14;

export function addSurfaceDecal(plat: Pick<Platform, 'x' | 'w' | 'spots'>, wx: number, color: string): void {
  const rx = Math.max(12, Math.min(plat.w - 12, wx - plat.x));
  for (const s of plat.spots) {
    if (s.color !== color || Math.abs(s.rx - rx) >= JOIN) continue;
    s.w = Math.min(36, s.w + 2);
    if (s.maxDrip > 0) s.maxDrip = Math.min(26, s.maxDrip + 0.8);
    return;
  }
  if (plat.spots.length >= MOST_SPOTS) plat.spots.shift();
  const r = Math.random();
  plat.spots.push({
    rx,
    w: 18 + r * 10,
    drip: 0,
    maxDrip: r < 0.36 ? 0 : 3 + r * r * 19,
    lean: (Math.random() - 0.5) * 8,
    color,
  });
}

export function addWallDecal(sim: GameSimulation, side: 'L' | 'R', y: number, color: string, run = 0): void {
  // A stray splash on the other wall must not cut a sliding trail in two.
  for (let i = sim.wallDecals.length - 1; i >= 0; i--) {
    const last = sim.wallDecals[i];
    if (last.side !== side || last.color !== color || Math.abs(last.y - y) >= last.h / 2 + 6) continue;
    const top = Math.min(last.y - last.h / 2, y - 9);
    const bottom = Math.max(last.y + last.h / 2, y + 9);
    if (bottom - top < 64 || bottom - top <= last.h + 1e-6) {
      last.y = (top + bottom) / 2;
      last.h = bottom - top;
      last.run = Math.max(last.run, run);
      return;
    }
  }
  if (sim.wallDecals.length >= 60) sim.wallDecals.shift();
  sim.wallDecals.push({ side, y, h: 20 + Math.random() * 16, run: run * (0.5 + Math.random()), grain: Math.random(), bead: 0, color });
}
