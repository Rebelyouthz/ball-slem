import type { Projectile, RailBeam } from '../../game/dive/Types';
import { drawGlow } from '../GlowSprites';
import { drawStamp } from './WorldArt';

const TWO_PI = Math.PI * 2;
const GREEN = '#2ef79f';
const CYAN = '#38e8ff';
const VIOLET = '#c074ff';

/** Everything that is fired, by Vex and at Vex. */
export class ShotArt {
  beams(ctx: CanvasRenderingContext2D, list: readonly RailBeam[]): void {
    ctx.lineCap = 'round';
    for (const b of list) {
      const k = b.life / b.maxLife;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = k * 0.28;
      ctx.lineWidth = 32 * k;
      ctx.stroke();
      ctx.globalAlpha = k;
      ctx.lineWidth = 13 * k;
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5 * k;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.lineCap = 'butt';
  }

  /** `back` is how much of the last step the shots are drawn behind where they are. */
  projectiles(ctx: CanvasRenderingContext2D, list: readonly Projectile[], time: number, back: number, target?:Projectile): void {
    for (const pj of list) {
      const x = pj.fromX === undefined ? pj.x : pj.x + (pj.fromX - pj.x) * back;
      const y = pj.fromY === undefined ? pj.y : pj.y + (pj.fromY - pj.y) * back;
      // Keep the roof of a jumpable orb visible between the two gold brackets.
      if (pj === target) {
        const r = pj.kind === 'saw' ? 20 : pj.r + 6;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (const sign of [-1,1]) {
          const a = sign < 0 ? Math.PI : 0;
          ctx.moveTo(x + Math.cos(a-.86)*r, y + Math.sin(a-.86)*r);
          ctx.arc(x, y, r, a-.86, a+.86);
        }
        ctx.strokeStyle = '#281414';
        ctx.lineWidth = 5.2;
        ctx.stroke();
        ctx.strokeStyle = '#ffed78';
        ctx.lineWidth = 2.8;
        ctx.stroke();
        ctx.restore();
      }
      if (pj.kind === 'saw') {
        drawGlow(ctx, GREEN, x, y, 26, 0.5);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(time * 26 + pj.x * 0.01);
        drawStamp(ctx, 'saw_blade', 30, 0, 0);
        ctx.restore();
      } else if (pj.kind === 'graviton') {
        drawGlow(ctx, VIOLET, x, y, pj.r * 3, 0.8);
        ctx.fillStyle = '#090214';
        ctx.beginPath();
        ctx.arc(x, y, pj.r, 0, TWO_PI);
        ctx.fill();
        ctx.strokeStyle = '#e3c4ff';
        ctx.lineWidth = 2.6;
        ctx.stroke();
      } else if (pj.kind === 'smart' || (pj.kind === 'pellet' && pj.fromPlayer)) {
        // A streak along the direction of travel.
        const col = pj.kind === 'smart' ? CYAN : pj.color;
        const v = Math.hypot(pj.vx, pj.vy) || 1;
        const dx = pj.vx / v;
        const dy = pj.vy / v;
        drawGlow(ctx, col, x, y, 17, 0.6);
        ctx.strokeStyle = col;
        ctx.lineCap = 'round';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(x - dx * 17, y - dy * 17);
        ctx.lineTo(x + dx * 3, y + dy * 3);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - dx * 6, y - dy * 6);
        ctx.lineTo(x + dx * 4, y + dy * 4);
        ctx.stroke();
        ctx.lineCap = 'butt';
      } else if (pj.kind === 'cryo') {
        drawGlow(ctx, '#67e8f9', x, y, pj.r * 2.6, 0.7);
        ctx.fillStyle = '#0c4a5e';
        ctx.strokeStyle = '#a8f2ff';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(x, y, pj.r, 0, TWO_PI);
        ctx.fill();
        ctx.stroke();
        drawGlow(ctx, '#ffffff', x - 3, y - 3, pj.r * 0.7, 0.95);
        // The small roof means it can be jumped on.
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(x - 5, y - pj.r - 4);
        ctx.lineTo(x, y - pj.r - 8);
        ctx.lineTo(x + 5, y - pj.r - 4);
        ctx.stroke();
      } else {
        drawGlow(ctx, pj.color, x, y, pj.r * 3, 0.75);
        ctx.fillStyle = pj.color;
        ctx.beginPath();
        ctx.arc(x, y, pj.r, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(x, y, pj.r * 0.45, 0, TWO_PI);
        ctx.fill();
      }
    }
  }
}
