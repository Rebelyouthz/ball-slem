import { GRAVITY } from './Gravity';
import { releaseIsPerfect } from './Tricks';

/** Hanging from the gel line: it reels in a little, and then Vex swings on it, all the way around if the speed is there. */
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

/** Long enough for two or three swings, or a few full turns. */
export const SWING_SECONDS = 3;
/** How far the line can be thrown. */
export const LINE_REACH = 340;
/** On the line Vex weighs less, so the arcs get wide. */
const PULL = GRAVITY * 0.62;
const REEL = 620;
const SHORTEST = 84;
const TOP_SPEED = 1000;
/** The gel pulls along by itself, and harder when the stick is held the same way. */
const PUMP = 380;
const PUSH = 1080;

export function throwLine(p: Swinger, x: number, y: number): void {
  p.grappleX = x;
  p.grappleY = y;
  p.lineLength = Math.hypot(x - p.x, y - p.y);
  p.lineTarget = Math.max(SHORTEST, p.lineLength * 0.66);
}

/**
 * `push` is -1..1 and swings harder that way. Returns the speed along the arc, positive to the right
 * under the anchor. No speed is lost when the line goes tight: whatever pointed outwards is turned
 * along the arc instead, so a long fall becomes a big swing.
 */
export function stepSwing(p: Swinger, dt: number, push: number): number {
  const dx = p.grappleX - p.x;
  const dy = p.grappleY - p.y;
  const d = Math.hypot(dx, dy) || 1;
  const ux = dx / d;
  const uy = dy / d;
  // Along the arc, to the right at the bottom.
  const tx = -uy;
  const ty = ux;
  if (p.lineLength > p.lineTarget) p.lineLength = Math.max(p.lineTarget, p.lineLength - REEL * dt);

  p.vy += PULL * dt;
  let along = p.vx * tx + p.vy * ty;
  let inward = p.vx * ux + p.vy * uy;
  const over = d - p.lineLength;
  if (over > 0) {
    // The line only pulls. A slack line does nothing.
    if (inward < 0) {
      along = Math.sign(along || push || 1) * Math.hypot(along, inward);
      inward = 0;
    }
    inward = Math.max(inward, Math.min(900, over * 16));
  }
  // Pushing works where there is something to push against: under the anchor. Held one way all the
  // time it still builds up, because it helps more on the way there than it costs on the way back.
  const under = Math.max(0, -uy);
  const way = Math.abs(along) > 30 ? Math.sign(along) : 0;
  const against = way !== 0 && push * way < 0;
  along += (push * PUSH * (against ? 0.3 : 1) + way * PUMP) * under * dt;
  along = Math.max(-TOP_SPEED, Math.min(TOP_SPEED, along));
  p.vx = tx * along + ux * inward;
  p.vy = ty * along + uy * inward;
  return along;
}

export function perfectWindow(p: Pick<Swinger,'x'|'y'|'vx'|'vy'|'grappleX'|'grappleY'>, ease:number): boolean {
  return releaseIsPerfect(p.x - p.grappleX, p.y - p.grappleY, p.vx, p.vy, ease);
}

/** Lets go. Vex leaves along the arc with all the speed, and good timing adds a lot to it. `ease` forgives, `sling` throws harder. */
export function letGo(p: Swinger, jumpVel: number, moveSpeed: number, ease = 0, sling = 1): boolean {
  const perfect = perfectWindow(p, ease);
  const more = (perfect ? 1.28 : 1.08) * sling;
  p.vx *= more;
  p.vy = Math.min(p.vy * more, -jumpVel * (perfect ? 1.08 : 0.8));
  if (perfect) p.vx = Math.sign(p.vx) * Math.max(Math.abs(p.vx), moveSpeed * 1.5);
  p.vx = Math.max(-1080 * sling, Math.min(1080 * sling, p.vx));
  return perfect;
}

export interface Anchor {
  x: number;
  y: number;
}

/** How good a place is to throw the line to, lower is better: near, above, and the way Vex is heading. */
export function anchorCost(p: { x: number; y: number }, a: Anchor, way: number, reach = LINE_REACH): number {
  const dx = a.x - p.x;
  const dy = a.y - p.y;
  const d = Math.hypot(dx, dy);
  if (d > reach || d < 30 || dy > -22) return Infinity;
  // Best is up at an angle: straight above there is nothing to swing from.
  const ahead = way ? (dx * way) / d : Math.abs(dx) / d;
  return Math.abs(d - 170) * 0.7 - ahead * 150 + (dy > -60 ? 60 : 0);
}
