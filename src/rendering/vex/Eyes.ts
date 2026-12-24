import { type Burst, EYE_R, LAST_LOOK } from '../../game/dive/Burst';
import type { GelPalette } from './gel';
import { TAU } from './shared';

/** What is left of Vex for a moment: two eyes that look left, right, and then at whoever plays. */
export function drawEyes(ctx: CanvasRenderingContext2D, b: Burst, gel: GelPalette): void {
  const left = LAST_LOOK - b.t;
  const look = left < 0.35 ? 0 : Math.sin(b.t * 9) > 0 ? 1 : -1;
  const shut = left < 0.2 && left > 0.1;
  for (const e of b.eyes) {
    const r = EYE_R;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fillStyle = shut ? gel.mid : '#f6fff9';
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = gel.outline;
    ctx.stroke();
    if (shut) {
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
