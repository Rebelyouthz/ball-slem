import type { SkinPattern } from '../../rpg/catalog/Looks';
import { rgba } from '../GlowSprites';
import type { GelPalette } from './gel';

const TAU = Math.PI * 2;
/** The same spots every frame. */
const SPOTS = Array.from({ length: 22 }, (_, i) => {
  const a = i * 2.39996;
  const d = Math.sqrt((i + 0.6) / 22);
  return { x: Math.cos(a) * d, y: Math.sin(a) * d, s: 0.5 + ((i * 7) % 5) / 5, p: i * 1.7 };
});

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
}

/** A crooked line from the skin inwards, that never moves but glows. */
function crooked(ctx: CanvasRenderingContext2D, r: number, a: number, to: number, bend: number): void {
  const n = 4;
  for (let k = 0; k <= n; k++) {
    const d = 1.05 - (1.05 - to) * (k / n);
    const w = a + (k % 2 ? bend : -bend) * (1 - k / n) * 0.8;
    const x = Math.cos(w) * d * r;
    const y = Math.sin(w) * d * r;
    if (k === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
}

/** What floats inside a coloured gel. The caller has clipped to the body and put its middle at 0, 0. */
export function drawPattern(ctx: CanvasRenderingContext2D, kind: SkinPattern, r: number, time: number, gel: GelPalette): void {
  switch (kind) {
    case 'dots':
      for (const s of SPOTS) {
        const y = s.y * r + Math.sin(time * 0.9 + s.p) * 0.9;
        ctx.fillStyle = s.s > 0.8 ? 'rgba(255,255,255,0.62)' : rgba(gel.rim, 0.55);
        ctx.beginPath();
        ctx.arc(s.x * r, y, 0.7 + s.s * 1.1, 0, TAU);
        ctx.fill();
      }
      break;
    case 'comb': {
      ctx.strokeStyle = rgba(gel.rim, 0.42);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      const h = r * 0.34;
      for (let row = -3; row <= 3; row++) {
        for (let col = -3; col <= 3; col++) {
          const cx = (col + (row & 1) * 0.5) * h * 1.74;
          const cy = row * h * 1.5;
          for (let k = 0; k < 4; k++) {
            const a = Math.PI / 6 + (k * Math.PI) / 3;
            if (k === 0) ctx.moveTo(cx + Math.cos(a) * h, cy + Math.sin(a) * h);
            else ctx.lineTo(cx + Math.cos(a) * h, cy + Math.sin(a) * h);
          }
        }
      }
      ctx.stroke();
      break;
    }
    case 'swirl':
      ctx.lineCap = 'round';
      for (let k = 0; k < 4; k++) {
        ctx.strokeStyle = rgba(k % 2 ? gel.rim : gel.hi, 0.3);
        ctx.lineWidth = 3.4 - k * 0.5;
        ctx.beginPath();
        for (let i = 0; i <= 10; i++) {
          const x = (i / 5 - 1) * r * 1.1;
          const y = (k - 1.5) * r * 0.46 + Math.sin(i * 0.8 + time * 0.8 + k * 1.9) * r * 0.2;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
      break;
    case 'stripes':
      ctx.fillStyle = rgba(gel.outline, 0.82);
      for (let side = -1; side <= 1; side += 2) {
        for (let k = 0; k < 4; k++) {
          const y = (-0.72 + k * 0.44) * r;
          const tip = side * r * (0.34 + (k % 2) * 0.16);
          ctx.beginPath();
          ctx.moveTo(side * r * 1.2, y - r * 0.13);
          ctx.quadraticCurveTo(side * r * 0.75, y - r * 0.16, tip, y + r * 0.08);
          ctx.quadraticCurveTo(side * r * 0.75, y + r * 0.1, side * r * 1.2, y + r * 0.16);
          ctx.fill();
        }
      }
      break;
    case 'veins':
    case 'cracks': {
      const glow = 0.62 + 0.38 * Math.sin(time * 2.2);
      ctx.lineJoin = 'round';
      for (const [w, c] of [[3.6, rgba(gel.hi, 0.3 * glow)], [1.3, kind === 'veins' ? `rgba(255,226,150,${0.55 + 0.4 * glow})` : `rgba(255,120,130,${0.6 + 0.4 * glow})`]] as const) {
        ctx.strokeStyle = c;
        ctx.lineWidth = w;
        ctx.beginPath();
        for (let i = 0; i < 7; i++) crooked(ctx, r, i * 0.9 + 0.35, 0.52 + (i % 3) * 0.1, 0.16);
        ctx.stroke();
      }
      ctx.lineJoin = 'miter';
      break;
    }
    case 'frost':
      ctx.strokeStyle = 'rgba(255,255,255,0.72)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + 0.5;
        const x0 = Math.cos(a) * r;
        const y0 = Math.sin(a) * r;
        const long = r * (0.42 + (i % 3) * 0.1);
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0 - Math.cos(a) * long, y0 - Math.sin(a) * long);
        for (let k = 1; k < 4; k++) {
          const bx = x0 - Math.cos(a) * long * (k / 4);
          const by = y0 - Math.sin(a) * long * (k / 4);
          for (const t of [-0.75, 0.75]) {
            ctx.moveTo(bx, by);
            ctx.lineTo(bx - Math.cos(a + t) * long * 0.24, by - Math.sin(a + t) * long * 0.24);
          }
        }
      }
      ctx.stroke();
      break;
    case 'circuit':
      ctx.strokeStyle = rgba(gel.hi, 0.6);
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      for (let i = -3; i <= 3; i++) {
        const x = i * r * 0.27;
        const up = i % 2 === 0 ? -1 : 1;
        ctx.moveTo(x, up * r * 1.05);
        ctx.lineTo(x, up * r * 0.62);
        ctx.lineTo(x + r * 0.14 * Math.sign(i || 1), up * r * 0.46);
      }
      ctx.stroke();
      for (let i = -3; i <= 3; i++) {
        const up = i % 2 === 0 ? -1 : 1;
        const on = Math.max(0, Math.sin(time * 3.4 - i * 0.9));
        ctx.fillStyle = `rgba(230,255,250,${0.4 + 0.6 * on})`;
        ctx.beginPath();
        ctx.arc(i * r * 0.27 + r * 0.14 * Math.sign(i || 1), up * r * 0.46, 1.1 + on * 0.6, 0, TAU);
        ctx.fill();
      }
      break;
    case 'stars':
      for (const s of SPOTS) {
        // Turning slowly around the middle, like a sky.
        const a = time * 0.12;
        const x = (s.x * Math.cos(a) - s.y * Math.sin(a)) * r;
        const y = (s.x * Math.sin(a) + s.y * Math.cos(a)) * r;
        const lit = 0.45 + 0.55 * Math.sin(time * 2.4 + s.p);
        ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.65 * Math.max(0, lit)})`;
        ctx.beginPath();
        star(ctx, x, y, 0.9 + s.s * 1.7);
        ctx.fill();
      }
      break;
    case 'flakes':
      for (const s of SPOTS) {
        const turn = Math.cos(time * 1.3 + s.p);
        ctx.fillStyle = turn > 0.55 ? '#fffbe0' : rgba(gel.rim, 0.75);
        ctx.save();
        ctx.translate(s.x * r, s.y * r + Math.sin(time * 0.7 + s.p) * 1.1);
        ctx.rotate(s.p);
        ctx.scale(Math.max(0.15, Math.abs(turn)), 1);
        ctx.fillRect(-1.2 - s.s * 0.5, -0.8, 2.4 + s.s, 1.6);
        ctx.restore();
      }
      break;
  }
}
