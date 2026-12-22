import { drawGlow } from '../GlowSprites';
import { BAKE, WorldPicture, worldArt } from './WorldArt';

/** Creatures and bosses are put together from painted parts. This is how a part is drawn. */

export type Ctx = CanvasRenderingContext2D;

export const HURT = 'rgba(255,238,238,0.58)';

/** Portraits are drawn large, once, straight from the pictures, and without any light around them. */
let fine = false;

export const isPortrait = (): boolean => fine;

export function asPortrait(draw: () => void): void {
  fine = true;
  try {
    draw();
  } finally {
    fine = false;
  }
}

export function glow(ctx: Ctx, color: string, x: number, y: number, rx: number, alpha: number, ry = rx): void {
  if (!fine) drawGlow(ctx, color, x, y, rx, alpha, ry);
}

/** Copies a part so that (px, py), given in shares of its size, lands on the origin. `size` is its longer side. */
export function part(ctx: Ctx, id: WorldPicture, size: number, px = 0.5, py = 0.5, tint?: string): boolean {
  const s = fine ? worldArt.image(id) : worldArt.stamp(id, size, tint);
  if (!s) return false;
  const k = fine ? size / Math.max(s.width, s.height) : 1 / BAKE;
  const w = s.width * k;
  const h = s.height * k;
  ctx.drawImage(s, -w * px, -h * py, w, h);
  return true;
}
