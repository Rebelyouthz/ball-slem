import { flares } from '../../core/Flares';
import { drawGlow } from '../GlowSprites';

const { sin, cos, abs, PI } = Math;
/** Repeatable, so the flame is the same through its few frames and never the same as the one before. */
const roll = (seed: number, i: number): number => {
  const v = sin(seed * 0.0137 + i * 91.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Tongues of fire out of the barrel, longest in the middle. Gone in four frames, and the light stays a little longer. */
export function drawMuzzle(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number): void {
  const { flame, level, color, power, seed } = flares.muzzle;
  if (level < 0.04) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalCompositeOperation = 'lighter';
  // Hot air in front of the gun, stretched the way the shot went.
  drawGlow(ctx, color, 26, 0, 64 * power, 0.5 * level, 22 * power);
  if (flame > 0) {
    const grow = 0.55 + 0.45 * sin(flame * PI * 0.85 + 0.4);
    const n = 6;
    for (const [size, tint, alpha] of [[1, color, 0.8], [0.62, color, 0.8], [0.34, '#fff1cd', 0.95]] as const) {
      ctx.fillStyle = tint;
      ctx.globalAlpha = alpha * Math.min(1, flame * 1.6);
      for (let i = 0; i < n; i++) {
        const off = (i / (n - 1) - 0.5) * 2, a = off * 0.7 + (roll(seed, i) - 0.5) * 0.3;
        const long = (46 - abs(off) * 27) * (0.65 + roll(seed, i + 9) * 0.6) * size * grow * power, wide = (7.5 - abs(off) * 3) * size;
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(-3, -wide * 0.4);
        ctx.quadraticCurveTo(long * 0.35, -wide, long, (roll(seed, i + 20) - 0.5) * 6);
        ctx.quadraticCurveTo(long * 0.35, wide, -3, wide * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    // Two or three sparks that got out first.
    ctx.globalAlpha = flame;
    ctx.fillStyle = '#fff3cf';
    for (let i = 0; i < 4; i++) {
      const a = (roll(seed, i + 40) - 0.5) * 1.1, d = 26 + (1 - flame) * 60 * (0.6 + roll(seed, i + 50));
      ctx.fillRect(cos(a) * d, sin(a) * d, 4 + flame * 5, 1.5);
    }
  }
  ctx.restore();
}
