import { TAU } from './shared';

/**
 * Shapes made of gel. Every one of them is added to the current path, all turning the same way, so
 * any number can be filled as one: first wider and dark, then in colour. Where they overlap they
 * melt together, outline and all.
 */

/** A canvas or a path that is kept. */
type Pen = Pick<CanvasRenderingContext2D, 'moveTo' | 'bezierCurveTo' | 'arc' | 'closePath' | 'ellipse'>;

/** A thread from (x0, y0) to (x1, y1) that is thinner in the middle and round at the far end. Widths are half widths. */
export function limb(
  ctx: Pen,
  x0: number,
  y0: number,
  w0: number,
  x1: number,
  y1: number,
  w1: number,
  waist: number,
  bendX = 0,
  bendY = 0
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const nx = dy / len;
  const ny = -dx / len;
  const ax = x0 + dx * 0.36 + bendX;
  const ay = y0 + dy * 0.36 + bendY;
  const bx = x0 + dx * 0.72 + bendX;
  const by = y0 + dy * 0.72 + bendY;
  ctx.moveTo(x0 + nx * w0, y0 + ny * w0);
  ctx.bezierCurveTo(ax + nx * waist, ay + ny * waist, bx + nx * waist, by + ny * waist, x1 + nx * w1, y1 + ny * w1);
  const a = Math.atan2(ny, nx);
  ctx.arc(x1, y1, w1, a, a + Math.PI);
  ctx.bezierCurveTo(bx - nx * waist, by - ny * waist, ax - nx * waist, ay - ny * waist, x0 - nx * w0, y0 - ny * w0);
  ctx.closePath();
}

/** A drop in flight, drawn out along the way it goes. */
export function drop(ctx: Pen, x: number, y: number, r: number, vx: number, vy: number): void {
  const speed = Math.sqrt(vx * vx + vy * vy);
  const k = Math.min(0.85, speed / 620);
  const a = speed > 1 ? Math.atan2(vy, vx) : 0;
  const long = r * (1 + k);
  ctx.moveTo(x + Math.cos(a) * long, y + Math.sin(a) * long);
  ctx.ellipse(x, y, long, r / (1 + k * 0.55), a, 0, TAU);
}
