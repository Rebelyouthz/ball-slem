import type { Projectile, RailBeam } from '../../game/dive/Types';
import { interestCoin } from '../Interest';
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
  projectiles(ctx: CanvasRenderingContext2D, list: readonly Projectile[], time: number, back: number, target?:Projectile, bank = false, lamps = false, vexX = 0, vexY = 0): void {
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
        if (bank) bankCue(ctx, x, y, r, time);
        ctx.restore();
      }
      if (pj.signature) {
        signatureShot(ctx, pj, x, y);
      } else if (pj.kind === 'saw') {
        drawGlow(ctx, GREEN, x, y, 26, 0.5);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(time * 26 + pj.x * 0.01);
        drawStamp(ctx, 'saw_blade', 30, 0, 0);
        ctx.restore();
      } else if (pj.kind === 'hook' || pj.kind === 'snot') {
        const hook = pj.kind === 'hook';
        if (hook) {
          // The line it is on, all the way back.
          ctx.strokeStyle = 'rgba(20,14,10,.85)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(vexX, vexY);
          ctx.lineTo(x, y);
          ctx.stroke();
          ctx.strokeStyle = pj.color;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        } else drawGlow(ctx, pj.color, x, y, 22, 0.35);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(pj.vy, pj.vx));
        drawStamp(ctx, hook ? 'sp_hook' : 'sp_snot', hook ? 34 : 36, 0, 0);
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
        if (lamps) {
          // Air that burns behind it: long and thin, never a ring.
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(Math.atan2(dy, dx));
          ctx.globalCompositeOperation = 'lighter';
          drawGlow(ctx, col, -17, 0, 42, 0.5, 8);
          drawGlow(ctx, col, -5, 0, 20, 0.7, 5.5);
          drawGlow(ctx, '#ffffff', 0, 0, 9, 0.8, 3.6);
          ctx.restore();
        } else drawGlow(ctx, col, x, y, 17, 0.6);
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
        // Keep the edge readable over a flash or pale ice. The halo never hits.
        if (!pj.fromPlayer) {
          ctx.strokeStyle = '#391523';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(x, y, pj.r * 0.45, 0, TWO_PI);
        ctx.fill();
      }
    }
  }
}

/** Cosmetic shells on the same projectile simulation. Local +X is the direction of travel. */
function signatureShot(ctx: CanvasRenderingContext2D, shot: Projectile, x: number, y: number): void {
  drawGlow(ctx, shot.color, x, y, 22, .58);
  ctx.save();
  ctx.translate(x, y);
  const angle = Math.atan2(shot.vy, shot.vx);
  ctx.rotate(angle);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = shot.color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-22, 0);
  ctx.lineTo(-5, 0);
  ctx.moveTo(-14, 4);
  ctx.lineTo(-4, 3);
  ctx.stroke();
  ctx.strokeStyle = '#28152a';
  ctx.lineWidth = 2;
  if (shot.signature === 'interest') {
    ctx.rotate(-angle);
    interestCoin(ctx, angle, .8 - shot.life);
  } else if (shot.signature === 'tooth') {
    ctx.rotate(.26 * Math.sin(shot.life * 31));
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.bezierCurveTo(-16, -12, 1, -8, 4, -7);
    ctx.quadraticCurveTo(10, -6, 7, 0);
    ctx.bezierCurveTo(10, 9, 3, 8, -8, 6);
    ctx.quadraticCurveTo(-13, 4, -4, 1);
    ctx.closePath();
    ctx.fillStyle = '#ffefc0';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.ellipse(2, -3, 4, 2, -.25, 0, TWO_PI);
    ctx.fill();
  } else if (shot.signature === 'mail') {
    ctx.rotate(Math.sin(shot.life * 24) * .32);
    ctx.fillStyle = '#fff4bd';
    ctx.fillRect(-7, -5, 14, 10);
    ctx.strokeRect(-7, -5, 14, 10);
    ctx.beginPath();
    ctx.moveTo(-7, -5);
    ctx.lineTo(0, 1);
    ctx.lineTo(7, -5);
    ctx.stroke();
    ctx.fillStyle = '#fa2446';
    ctx.beginPath();
    ctx.arc(0, 1, 2.7, 0, TWO_PI);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(-15, -4);
    ctx.bezierCurveTo(14, -19, 16, 15, -11, 6);
    ctx.lineTo(-6, 2);
    ctx.closePath();
    ctx.fillStyle = '#a4f620';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(2, -2, 4.7, 3, .45, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#28152a';
    ctx.beginPath();
    ctx.arc(4, -2, 1.8, 0, TWO_PI);
    ctx.fill();
  }
  ctx.restore();
}

/** Inward chevrons outside the gold parry brackets, leaving the top open. */
export function bankCue(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, time: number) {
  const gap = r + 6 + 1.5 * Math.sin(time * 16);
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const dir of [-1, 1]) {
    const tip = x + dir * gap;
    ctx.moveTo(tip + dir * 4, y - 5);
    ctx.lineTo(tip, y);
    ctx.lineTo(tip + dir * 4, y + 5);
  }
  ctx.strokeStyle = '#03242e';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#67ffed';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.restore();
}
