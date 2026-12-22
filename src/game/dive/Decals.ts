import type { Platform } from '../../world/ChunkGenerator';
import type { GameSimulation } from '../GameSimulation';

export function addSurfaceDecal(plat: Platform, wx: number, color: string, isBlood: boolean): void {
  if (!plat || !plat.slimeSpots) return;
  const rx = Math.max(8, Math.min(plat.w - 8, wx - plat.x));
  const arr = isBlood ? plat.bloodSpots : plat.slimeSpots;
  if (arr.length > 28) arr.shift();
  if (!isBlood && arr.some((s) => Math.abs(s.rx - rx) < 6)) return;
  arr.push({ rx, w: 8 + Math.random() * 11, drip: 3, maxDrip: 8 + Math.random() * 14, color });
}

export function addWallDecal(sim: GameSimulation, side: 'L' | 'R', y: number, color: string): void {
  if (sim.wallDecals.length > 85) sim.wallDecals.shift();
  sim.wallDecals.push({ side, y, h: 12 + Math.random() * 20, color });
}
