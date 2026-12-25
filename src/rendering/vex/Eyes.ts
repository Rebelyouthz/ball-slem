import { type Burst, EYE_R, LAST_LOOK } from '../../game/dive/Burst';
import type { GelPalette } from './gel';
import { TAU } from './shared';

/** What is left of Vex for a moment: two eyes that look left, right, and then at whoever plays. */
export function drawEyes(ctx: CanvasRenderingContext2D, b: Burst, gel: GelPalette): void {
  const left = LAST_LOOK - b.t;
  const look = left < 0.35 ? 0 : Math.sin(b.t * 9) > 0 ? 1 : -1;
  const shut = left < 0.2 && left > 0.1;
  const [a, z] = b.eyes;
  // Even the soul needs a moment to notice its body is missing.
  if (b.t > 0.22) ghost(ctx, b, gel);
  if (b.t < 0.43) {
    ctx.save();
    ctx.strokeStyle = gel.mid;
    ctx.lineWidth = 6 * (1 - b.t / 0.43);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(b.x, b.y + b.t * 160, z.x, z.y);
    ctx.stroke();
    ctx.restore();
  }
  for (const e of b.eyes) {
    const r = EYE_R;
    ctx.save();
    ctx.translate(e.x, e.y);
    const squash = e.still ? 0 : Math.max(0, 1 - b.t * 3);
    ctx.scale(1 + squash * 0.45, 1 - squash * 0.45);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fillStyle = shut ? gel.mid : '#f6fff9';
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = gel.outline;
    ctx.stroke();
    if (shut || (e === z && left > 0.25 && left < 0.37)) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, 0.5);
      ctx.quadraticCurveTo(0, 3.4, r * 0.7, 0.5);
      ctx.stroke();
    } else {
      if (!e.still) ctx.rotate(e.roll);
      const px = e.still ? look * 3 : 3.2;
      ctx.fillStyle = '#07130e';
      ctx.beginPath();
      ctx.arc(px, 0.4, 4.2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px - 1.4, -1.2, 1.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** A pocket-sized ghost tries to leave. Its halo drops over its eyes. */
function ghost(ctx: CanvasRenderingContext2D, b: Burst, gel: GelPalette): void {
  const t = (b.t - 0.22) / (LAST_LOOK - 0.22);
  const x = b.x + Math.sin(t * 7) * 14;
  const y = Math.max(98, b.y - 20 - 105 * t);
  const drop = Math.max(0, Math.min(1, (t - 0.58) * 7));
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha *= Math.min(0.9, t * 5, (1 - t) * 7);
  ctx.rotate(0.13 * Math.sin(t * 10));
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#e2fffc';
  ctx.fillStyle = gel.mid;
  ctx.beginPath();
  ctx.moveTo(-19, 13);
  ctx.bezierCurveTo(-27, -34, 24, -31, 19, 14);
  for (let i = 0; i < 3; i++) {
    const right = 19 - i * 12.67;
    ctx.quadraticCurveTo(right - 6, 3 + Math.sin(t * 19 + i) * 6, right - 12.67, 13);
  }
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#09202a';
  for (const sign of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(sign * 7, -6, 2.8, drop > 0.7 ? 0.9 : 4.6, 0, 0, TAU);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 3, drop > 0.6 ? 4 : 2, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#ffdb69';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, -30 + drop * drop * 26, 23, 5, drop * 0.3, 0, TAU);
  ctx.stroke();
  ctx.restore();
}
