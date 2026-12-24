import { type BackSplat, backSplats, SPLAT_LIFE } from '../../core/BackSplats';
import { H } from '../../core/Constants';
import type { GelPalette } from '../vex/gel';
import { limb } from '../vex/ooze';
import { TAU } from '../vex/shared';
import { BAKE, makeCanvas } from '../world/WorldArt';

/** Every splat is painted once, when it lands, on a canvas that belongs to its place in the row. */
interface Print {
  id: number;
  canvas: HTMLCanvasElement;
  mid: string;
}
const prints: (Print | undefined)[] = [];
/** Units from the middle of a print to its edge, for a splat with radius 20. */
const EDGE = 56;
const SIZE = 20;

/** Small noise that belongs to a splat, always the same for the same one. */
const grain = (id: number, i: number): number => {
  const v = Math.sin(id * 127.1 + i * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

function paint(s: BackSplat, gel: GelPalette, old?: HTMLCanvasElement): HTMLCanvasElement {
  const px = Math.ceil(EDGE * 2 * BAKE);
  const [canvas, g] = old && old.width === px ? [old, old.getContext('2d')!] : makeCanvas(px, px);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, px, px);
  g.setTransform(BAKE, 0, 0, BAKE, EDGE * BAKE, EDGE * BAKE);
  /** The heap, the fingers it was thrown out in, and what let go of them. */
  const shape = (e: number) => {
    g.beginPath();
    const arms = 7 + Math.floor(grain(s.id, 0) * 4);
    g.ellipse(0, 0, SIZE * 0.78 + e, SIZE * 0.7 + e, grain(s.id, 1) * 3, 0, TAU);
    for (let i = 0; i < arms; i++) {
      const a = ((i + grain(s.id, i + 2) * 0.7) / arms) * TAU;
      const far = SIZE * (0.95 + grain(s.id, i + 20) * 1.15);
      const fat = 2.2 + grain(s.id, i + 40) * 3.4;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      limb(g, cos * SIZE * 0.5, sin * SIZE * 0.5, fat * 1.9 + e, cos * far, sin * far, fat + e, fat * 0.62 + e);
      if (grain(s.id, i + 60) > 0.45) {
        const out = far + 7 + grain(s.id, i + 80) * 10;
        g.moveTo(cos * out + fat, sin * out);
        g.arc(cos * out, sin * out, fat * 0.55 + e, 0, TAU);
      }
    }
  };
  g.fillStyle = gel.outline;
  shape(1.5);
  g.fill();
  const body = g.createRadialGradient(-5, -7, 2, 0, 0, SIZE * 1.9);
  body.addColorStop(0, gel.hi);
  body.addColorStop(0.35, gel.mid);
  body.addColorStop(1, gel.deep);
  g.fillStyle = body;
  shape(0);
  g.fill();
  g.strokeStyle = gel.rim;
  g.globalAlpha = 0.8;
  g.lineCap = 'round';
  g.lineWidth = 2.2;
  g.beginPath();
  g.arc(0, 1, SIZE * 0.58, Math.PI * 1.08, Math.PI * 1.42);
  g.stroke();
  g.globalAlpha = 1;
  return canvas;
}

/** Far behind everything, so it is dimmer than the slime that lies on the ledges. */
export function drawBackSplats(ctx: CanvasRenderingContext2D, gel: GelPalette): void {
  backSplats.all.forEach((s, i) => {
    if (s.life <= 0 || s.y < -90 || s.y > H + 60) return;
    let p = prints[i];
    if (!p || p.id !== s.id) p = prints[i] = { id: s.id, canvas: paint(s, gel, p?.canvas), mid: gel.mid };
    const age = SPLAT_LIFE - s.life;
    const k = (s.r / SIZE) * (1 - Math.exp(-age * 26) * 0.55);
    ctx.globalAlpha = 0.6 * Math.min(1, s.life / 2.5);
    if (s.run > 3) {
      ctx.fillStyle = p.mid;
      ctx.beginPath();
      for (let n = 0; n < 3; n++) {
        const x = s.x + (n - 1 + (grain(s.id, n + 100) - 0.5) * 0.7) * s.r * 0.62;
        const fat = 1.6 + grain(s.id, n + 110) * 2;
        limb(ctx, x, s.y + s.r * 0.3, fat * 1.7, x, s.y + s.r * 0.6 + s.run * (0.45 + grain(s.id, n + 120) * 0.75), fat, fat * 0.6);
      }
      ctx.fill();
    }
    ctx.drawImage(p.canvas, s.x - EDGE * k, s.y - EDGE * k, EDGE * 2 * k, EDGE * 2 * k);
  });
  ctx.globalAlpha = 1;
}
