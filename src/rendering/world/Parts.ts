import { drawGlow } from '../GlowSprites';
import { BAKE, WorldPicture, worldArt } from './WorldArt';

/** Creatures and bosses are put together from painted parts. This is how a part is drawn. */

export type Ctx = CanvasRenderingContext2D;

export const HURT = 'rgba(255,238,238,0.58)';
/** Something as big as a boss lights up the whole room when it flashes, so it flashes less. */
export const HURT_BIG = 'rgba(255,238,238,0.3)';
const FLASH = 0.055;
const REST = 0.3;

/**
 * Whether what was hit is white right now. A quick weapon hits many times a second, and without a rest in between
 * the thing would be nothing but white for as long as somebody shoots at it.
 */
export function flashing(who: { hurtTimer: number; flashAt?: number }, time: number): boolean {
  const since = time - (who.flashAt ?? -9);
  if (since >= 0 && since < FLASH) return true;
  if (who.hurtTimer <= 0.17 || (since >= 0 && since < REST)) return false;
  who.flashAt = time;
  return true;
}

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
