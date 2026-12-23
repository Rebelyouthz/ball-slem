import { SHAFT_L, SHAFT_R } from '../../core/Constants';
import type { Gear } from '../../world/Entities';
import { drawGlow } from '../GlowSprites';
import { BAKE, makeCanvas, worldArt } from './WorldArt';

const TWO_PI = Math.PI * 2;
/** Room around the wheel in its baked picture. */
const RIM = 5;

/** Toothed wheels: the rail or chain they run on, a shadow, the wheel itself and the sparks where it bites. */
export class GearArt {
  private hot = new Map<number, HTMLCanvasElement>();
  private revision = -1;

  /** The wheel with red-hot teeth, so it never looks like the machines standing still far behind. */
  private wheel(r: number): HTMLCanvasElement | null {
    if (this.revision !== worldArt.revision) {
      this.revision = worldArt.revision;
      this.hot.clear();
    }
    const size = Math.round(r);
    const known = this.hot.get(size);
    if (known) return known;
    const img = worldArt.image('gear');
    if (!img) return null;
    const box = size * 2 + RIM * 2;
    const [c, g] = makeCanvas(box * BAKE, box * BAKE);
    g.scale(BAKE, BAKE);
    const d = size * 2.12;
    const at = (box - d) / 2;
    // A rim in the shape of the teeth: the picture in one colour, a little out in every direction.
    const [flat, f] = makeCanvas(c.width, c.height);
    f.scale(BAKE, BAKE);
    f.drawImage(img, at, at, d, d);
    f.globalCompositeOperation = 'source-in';
    const heat = f.createRadialGradient(box / 2, box / 2, size * 0.7, box / 2, box / 2, size * 1.05);
    heat.addColorStop(0, '#b3211a');
    heat.addColorStop(0.7, '#ff4a2a');
    heat.addColorStop(1, '#ffc27a');
    f.fillStyle = heat;
    f.fillRect(0, 0, box, box);
    for (let i = 0; i < 16; i++) g.drawImage(flat, Math.cos((i / 16) * TWO_PI) * 2.4, Math.sin((i / 16) * TWO_PI) * 2.4, box, box);
    g.drawImage(img, at, at, d, d);
    g.globalCompositeOperation = 'source-atop';
    const edge = g.createRadialGradient(box / 2, box / 2, size * 0.72, box / 2, box / 2, size * 1.04);
    edge.addColorStop(0, 'rgba(255,80,40,0)');
    edge.addColorStop(1, 'rgba(255,96,48,0.62)');
    g.fillStyle = edge;
    g.fillRect(0, 0, box, box);
    this.hot.set(size, c);
    return c;
  }

  /** Rails, chains and the slots in the rock: behind everything that moves. */
  tracks(ctx: CanvasRenderingContext2D, list: readonly Gear[]): void {
    for (const g of list) {
      if (g.kind === 'rail') {
        const l = Math.max(SHAFT_L, g.midX - g.reach - 10);
        const r = Math.min(SHAFT_R, g.midX + g.reach + 10);
        ctx.fillStyle = '#0a1117';
        ctx.fillRect(l, g.y - 3.5, r - l, 7);
        ctx.fillStyle = 'rgba(255,176,120,0.55)';
        ctx.fillRect(l, g.y - 3.5, r - l, 1.3);
        ctx.fillStyle = '#5b4a40';
        for (let x = l + 6; x < r; x += 22) ctx.fillRect(x, g.y - 1, 9, 2);
        ctx.fillStyle = '#74879a';
        for (const x of [l, r]) {
          ctx.beginPath();
          ctx.arc(x, g.y, 6, 0, TWO_PI);
          ctx.fill();
        }
      } else if (g.kind === 'swing') {
        const a = Math.atan2(g.y - g.midY, g.x - g.midX);
        const links = Math.round(g.chain / 9);
        ctx.fillStyle = '#74879a';
        ctx.beginPath();
        ctx.arc(g.midX, g.midY, 6, 0, TWO_PI);
        ctx.fill();
        for (let i = 0; i < links; i++) {
          const d = (i + 0.5) * 9;
          ctx.save();
          ctx.translate(g.midX + Math.cos(a) * d, g.midY + Math.sin(a) * d);
          ctx.rotate(a);
          ctx.strokeStyle = i % 2 ? '#93a5b3' : '#5d6e7b';
          ctx.lineWidth = i % 2 ? 2.2 : 3;
          ctx.beginPath();
          ctx.ellipse(0, 0, 5.6, i % 2 ? 1.2 : 3.2, 0, 0, TWO_PI);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
  }

  wheels(ctx: CanvasRenderingContext2D, list: readonly Gear[], time: number, back: number): void {
    for (const g of list) {
      const dx = g.fromX === undefined ? 0 : (g.fromX - g.x) * back;
      const dy = g.fromY === undefined ? 0 : (g.fromY - g.y) * back;
      const x = g.x + dx;
      const y = g.y + dy;
      drawGlow(ctx, '#ff5a2e', x, y, g.r + 16 + g.heat * 26, 0.34 + g.heat * 0.5 + 0.05 * Math.sin(time * 11 + g.midX));
      ctx.save();
      ctx.translate(x, y + 5);
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.arc(0, 0, g.r * 0.96, 0, TWO_PI);
      ctx.fill();
      ctx.translate(0, -5);
      ctx.save();
      ctx.rotate(g.angle);
      const wheel = this.wheel(g.r);
      if (wheel) ctx.drawImage(wheel, -wheel.width / BAKE / 2, -wheel.height / BAKE / 2, wheel.width / BAKE, wheel.height / BAKE);
      else this.plain(ctx, g.r);
      ctx.restore();
      // The light comes from the upper left however the wheel turns.
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255,214,170,${0.4 + g.heat * 0.4})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, g.r * 0.74, Math.PI * 1.06, Math.PI * 1.5);
      ctx.stroke();
      ctx.restore();
    }
  }

  /** Until the picture is there. */
  private plain(ctx: CanvasRenderingContext2D, r: number): void {
    const teeth = 12;
    ctx.fillStyle = '#6d6259';
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const a = (i / teeth) * Math.PI;
      const d = i % 2 ? r * 0.8 : r;
      ctx.lineTo(Math.cos(a - 0.09) * d, Math.sin(a - 0.09) * d);
      ctx.lineTo(Math.cos(a + 0.09) * d, Math.sin(a + 0.09) * d);
    }
    ctx.fill();
    ctx.fillStyle = '#2c2723';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, TWO_PI);
    ctx.fill();
  }
}
