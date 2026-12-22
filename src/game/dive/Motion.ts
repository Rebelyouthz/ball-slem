import type { Platform } from '../../world/ChunkGenerator';

/**
 * The rules for how Vex moves, as plain functions without the rest of the game,
 * so each one can be tested and tuned by itself.
 */

/** Vex runs this much faster than the plain speed number says. */
export const RUN_TOP = 1.65;
/** How fast speed above the top fades, per second. Slower in the air, so a good roll or throw pays off. */
const FADE_GROUND = 8;
const FADE_AIR = 3.5;

/** New sideways speed while the stick is held. `push` is -1..1 and also sets how fast a light push runs. */
export function accelerate(vx: number, push: number, top: number, accel: number, dt: number, grounded: boolean): number {
  const dir = Math.sign(push);
  const along = vx * dir;
  const target = top * Math.min(1, Math.abs(push));
  if (along >= target) return dir * (along - (along - target) * Math.min(1, dt * (grounded ? FADE_GROUND : FADE_AIR)));
  // Turning around brakes harder than speeding up, so a change of mind is felt at once.
  return dir * Math.min(target, along + accel * Math.abs(push) * (along < 0 ? 1.65 : 1) * dt);
}

/** How far outside the edge Vex may touch down and still be caught. */
const CATCH = 8;
/** Speed Vex climbs in from an edge with, px/s. */
const CLIMB = 300;

export interface Footing {
  /** False: this platform does not carry Vex, let the fall go on. */
  holds: boolean;
  /** How far to move Vex sideways this step to get up from the edge. */
  shift: number;
}

const footing: Footing = { holds: false, shift: 0 };

/**
 * What happens at the edge of a platform. Steering outwards rolls off it. Otherwise the edge
 * catches Vex, who climbs in. Refills one shared object, because it runs 360 times a second.
 */
export function findFooting(
  p: { x: number; vx: number; r: number },
  pl: Pick<Platform, 'x' | 'w'>,
  push: number,
  slippery: boolean,
  dt: number
): Footing {
  const right = pl.x + pl.w;
  const side = p.x < pl.x ? -1 : p.x > right ? 1 : 0;
  footing.shift = 0;
  if (side === 0) {
    footing.holds = true;
    return footing;
  }
  const over = side < 0 ? pl.x - p.x : p.x - right;
  const leaving = push * side > 0.1 || (slippery && p.vx * side > 40);
  footing.holds = !leaving && over < p.r * 0.72 + CATCH;
  if (footing.holds) footing.shift = -side * Math.min(over, CLIMB * dt);
  return footing;
}

/** How hard a landing was, 0..1. */
export const impactOf = (vy: number): number => Math.max(0, Math.min(1, (vy - 130) / 850));

const SLIP = 26;

/**
 * Moves Vex at once, but lets the picture glide there over a few frames. For every small jump
 * the rules need: up on a ledge, off an enemy's head, away from the saws.
 */
export function shiftTo(p: { x: number; y: number; slipX: number; slipY: number }, x: number, y: number): void {
  p.slipX = Math.max(-SLIP, Math.min(SLIP, p.slipX + p.x - x));
  p.slipY = Math.max(-SLIP, Math.min(SLIP, p.slipY + p.y - y));
  p.x = x;
  p.y = y;
}
