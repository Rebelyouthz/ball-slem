import { GRAVITY } from './Gravity';
import { releaseIsPerfect } from './Tricks';

/** Hanging from the gel line: it reels in a little, then Vex swings on it like a pendulum. */
export interface Swinger {
  x: number;
  y: number;
  vx: number;
  vy: number;
  grappleX: number;
  grappleY: number;
  lineLength: number;
  lineTarget: number;
}

export const SWING_SECONDS = 1.7;
const PULL = GRAVITY * 0.96;
const REEL = 560;
const SHORTEST = 88;
const TOP_SPEED = 860;

export function throwLine(p: Swinger, x: number, y: number): void {
  p.grappleX = x;
  p.grappleY = y;
  p.lineLength = Math.hypot(x - p.x, y - p.y);
  p.lineTarget = Math.max(SHORTEST, p.lineLength * 0.62);
}

/** `push` is -1..1 and swings harder that way. Returns the speed along the arc. */
export function stepSwing(p: Swinger, dt: number, push: number): number {
  const dx = p.grappleX - p.x;
  const dy = p.grappleY - p.y;
  const d = Math.hypot(dx, dy) || 1;
  const ux = dx / d;
  const uy = dy / d;
  if (p.lineLength > p.lineTarget) p.lineLength = Math.max(p.lineTarget, p.lineLength - REEL * dt);

  p.vy += PULL * dt;
  p.vx += -uy * push * 1150 * dt;
  p.vy += ux * push * 1150 * dt;

  // The line only pulls. A slack line does nothing.
  const over = d - p.lineLength;
  if (over > 0) {
    const inward = p.vx * ux + p.vy * uy;
    const need = Math.min(900, over * 16);
    if (inward < need) {
      p.vx += ux * (need - inward);
      p.vy += uy * (need - inward);
    }
  }
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > TOP_SPEED) {
    p.vx *= TOP_SPEED / speed;
    p.vy *= TOP_SPEED / speed;
  }
  return -uy * p.vx + ux * p.vy;
}

/** Lets go. Good timing keeps the speed of the swing and adds some. */
export function letGo(p: Swinger, jumpVel: number, moveSpeed: number): boolean {
  const perfect = releaseIsPerfect(p.x - p.grappleX, p.y - p.grappleY, p.vx, p.vy);
  p.vy = Math.min(p.vy, -jumpVel * (perfect ? 1.08 : 0.86));
  if (perfect) p.vx = Math.sign(p.vx) * Math.max(Math.abs(p.vx) * 1.15, moveSpeed * 1.25);
  return perfect;
}
