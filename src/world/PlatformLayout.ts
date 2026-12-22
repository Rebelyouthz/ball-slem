import { SHAFT_L, SHAFT_R } from '../core/Constants';
import type { Platform } from './ChunkGenerator';

/**
 * Keeps platforms apart.
 *
 * Every platform reserves the area it can ever cover. For a moving platform that is its whole
 * rail, not just where it happens to stand. Two reserved areas never intersect, so platforms
 * cannot slide through each other no matter when the player gets there.
 */

/** Air between neighbours on the same level. */
export const PLATFORM_GAP = 26;
/** Smallest top-to-top distance for platforms above each other. Vex (r ≈ 23) fits in between. */
export const PLATFORM_CLEARANCE = 84;
/** Smallest opening Vex can drop through. */
export const DROP_GAP = 62;

const WALL_MARGIN = 14;
const MAX_TRAVEL = 340;
const MIN_TRAVEL = 64;
/** A platform takes at least this long from end to end, so deep levels stay readable. */
const MIN_CROSSING_TIME = 1.15;

export const sweptLeft = (p: Platform): number => (p.type === 'moving' ? p.railMin : p.x);
export const sweptRight = (p: Platform): number => (p.type === 'moving' ? p.railMax : p.x + p.w);

/** True if the two platforms could ever touch, or leave too little air between them. */
export function platformsConflict(a: Platform, b: Platform): boolean {
  if (Math.abs(a.y - b.y) >= PLATFORM_CLEARANCE) return false;
  const gap = Math.abs(a.y - b.y) < a.h ? PLATFORM_GAP - 0.5 : 0;
  return sweptLeft(a) < sweptRight(b) + gap && sweptRight(a) + gap > sweptLeft(b);
}

/**
 * Gives each new moving platform its own stretch of rail between its neighbours.
 * `platforms[from..]` are the new ones; earlier entries are already settled.
 */
export function settlePlatforms(platforms: Platform[], from: number): void {
  for (let i = from; i < platforms.length; i++) {
    const p = platforms[i];
    if (p.type !== 'moving') continue;

    let lo = SHAFT_L + WALL_MARGIN;
    let hi = SHAFT_R - WALL_MARGIN;
    const mid = p.x + p.w / 2;

    for (let j = Math.max(0, from - 12); j < platforms.length; j++) {
      const o = platforms[j];
      if (o === p || Math.abs(o.y - p.y) >= PLATFORM_CLEARANCE) continue;
      // A mover later in the list has no rail yet: meet it halfway.
      const unsettled = o.type === 'moving' && j > i;
      const oMid = o.x + o.w / 2;
      if (oMid < mid) {
        const edge = unsettled ? (o.x + o.w + p.x) / 2 + PLATFORM_GAP / 2 : sweptRight(o) + PLATFORM_GAP;
        lo = Math.max(lo, edge);
      } else {
        const edge = unsettled ? (p.x + p.w + o.x) / 2 - PLATFORM_GAP / 2 : sweptLeft(o) - PLATFORM_GAP;
        hi = Math.min(hi, edge);
      }
    }

    const room = hi - lo - p.w;
    if (room < MIN_TRAVEL) {
      p.type = 'normal';
      p.vx = 0;
      continue;
    }

    const travel = Math.min(room, MAX_TRAVEL);
    // Centre the rail on the platform, then push it back inside the free stretch.
    const start = Math.max(lo, Math.min(hi - p.w - travel, p.x - travel / 2));
    p.railMin = start;
    p.railMax = start + travel + p.w;
    p.x = Math.max(p.railMin, Math.min(p.railMax - p.w, p.x));
    const maxSpeed = travel / MIN_CROSSING_TIME;
    p.vx = Math.sign(p.vx || 1) * Math.min(Math.abs(p.vx), maxSpeed);
  }
}

/** Speed factor that eases a moving platform in and out of its end stops. */
export function railEase(p: Platform): number {
  const toEnd = p.vx > 0 ? p.railMax - (p.x + p.w) : p.x - p.railMin;
  const fromEnd = p.vx > 0 ? p.x - p.railMin : p.railMax - (p.x + p.w);
  return Math.max(0.22, Math.min(1, Math.min(toEnd, fromEnd) / 36 + 0.22));
}

/** A long platform swings further at the ends, so it may tilt less before it reaches the next level. */
export function maxTilt(p: Platform): number {
  return Math.min(0.5, Math.asin(Math.min(1, 42 / (p.w / 2))));
}

/**
 * Finds a free height for a platform that appears during a boss fight.
 * Searches outwards from `y` and returns null if nothing within `reach` is free.
 */
export function findFreeY(platforms: readonly Platform[], p: Platform, reach = 260): number | null {
  const wanted = p.y;
  for (let off = 0; off <= reach; off += 14) {
    for (const y of off === 0 ? [wanted] : [wanted + off, wanted - off]) {
      p.y = y;
      if (!platforms.some((o) => !o.broken && platformsConflict(p, o))) {
        p.y = wanted;
        return y;
      }
    }
  }
  p.y = wanted;
  return null;
}
