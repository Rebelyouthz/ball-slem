import type { Cart } from '../../game/cart/Cart';
import { overhead } from '../../game/cart/Lamps';
import { BAKE, makeCanvas, worldArt, type WorldPicture } from './WorldArt';

type Ctx = CanvasRenderingContext2D;
const { max, min, abs } = Math;

interface Shades {
  dark: HTMLCanvasElement;
  ahead: HTMLCanvasElement;
  behind: HTMLCanvasElement;
  shadow: HTMLCanvasElement;
}

/**
 * Light that travels over the cart. Every picture is painted once in the dark, once lit from ahead and once from behind, and
 * then it is only a matter of how much of each is seen. The shadow falls away from the lamp, and turns as it passes.
 */
export class RideLight {
  private shades = new Map<WorldPicture, Shades>();
  private revision = -1;
  readonly now = { light: 0, from: 0, side: 0 };

  update(c: Cart, time: number): void {
    overhead(c, time, this.now);
  }

  /** `size` is the height of the picture. It stands with its lower edge on the ground at 0,0. */
  draw(ctx: Ctx, id: WorldPicture, size: number, up: number): boolean {
    const s = this.of(id, size);
    if (!s) return false;
    const w = s.dark.width / BAKE, h = s.dark.height / BAKE;
    const { light, from } = this.now;
    this.shadow(ctx, s.shadow, w, h, up);
    ctx.drawImage(s.dark, -w / 2, -h, w, h);
    const front = min(1, max(0, 0.5 + from * 0.7));
    ctx.globalAlpha = light * front;
    if (ctx.globalAlpha > 0.01) ctx.drawImage(s.ahead, -w / 2, -h, w, h);
    ctx.globalAlpha = light * (1 - front);
    if (ctx.globalAlpha > 0.01) ctx.drawImage(s.behind, -w / 2, -h, w, h);
    ctx.globalAlpha = 1;
    return true;
  }

  private shadow(ctx: Ctx, img: HTMLCanvasElement, w: number, h: number, up: number): void {
    const { light, from, side } = this.now;
    // Under it there is always one. The higher it flies, the further away and the softer.
    const air = min(1, up / 130);
    ctx.fillStyle = `rgba(0,0,0,${0.5 * (1 - air * 0.6)})`;
    ctx.beginPath();
    ctx.ellipse(0, up - 6, w * (0.5 - air * 0.12), 15 - air * 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (light < 0.02) return;
    ctx.save();
    ctx.translate(0, up - 10);
    ctx.globalAlpha = 0.85 * Math.min(1, light * 1.6) * (1 - air * 0.45);
    // A lamp ahead throws it towards us, one behind throws it in among the tracks.
    const long = max(0.2, abs(from)) * 0.8;
    ctx.transform(1, 0, side * 0.55 * (from > 0 ? 1 : -1), from > 0 ? -long : long, 0, 0);
    ctx.drawImage(img, -w * 0.56, -h, w * 1.12, h);
    ctx.restore();
  }

  private of(id: WorldPicture, size: number): Shades | null {
    if (this.revision !== worldArt.revision) {
      this.revision = worldArt.revision;
      this.shades.clear();
    }
    const known = this.shades.get(id);
    if (known) return known;
    const img = worldArt.stamp(id, size);
    if (!img) return null;
    const { width: w, height: h } = img;
    const shade = (paint: (g: Ctx) => void): HTMLCanvasElement => {
      const [c, g] = makeCanvas(w, h);
      g.drawImage(img, 0, 0);
      paint(g);
      // Only what was there before.
      g.globalCompositeOperation = 'destination-in';
      g.drawImage(img, 0, 0);
      return c;
    };
    const fill = (g: Ctx, how: GlobalCompositeOperation, stops: readonly [number, string][], round = false): void => {
      const l = round ? g.createRadialGradient(w * 0.5, h * 0.06, 0, w * 0.5, h * 0.06, h * 0.72) : g.createLinearGradient(0, 0, 0, h);
      for (const [at, color] of stops) l.addColorStop(at, color);
      g.globalCompositeOperation = how;
      g.fillStyle = l;
      g.fillRect(0, 0, w, h);
    };
    const s: Shades = {
      // Deep green jelly and cold iron.
      dark: shade((g) => fill(g, 'multiply', [[0, '#7fb0a8'], [0.42, '#64898a'], [0.62, '#5d6d76'], [1, '#3b4750']])),
      ahead: shade((g) => {
        fill(g, 'multiply', [[0, '#ffffff'], [0.4, '#c9bda8'], [0.75, '#6b5f58'], [1, '#3a3438']]);
        fill(g, 'soft-light', [[0, 'rgba(255,214,140,0.95)'], [0.55, 'rgba(255,190,110,0.35)'], [1, 'rgba(255,190,110,0)']], true);
      }),
      behind: shade((g) => {
        fill(g, 'multiply', [[0, '#d9d2c2'], [0.6, '#d8c9b2'], [1, '#8d8078']]);
        fill(g, 'soft-light', [[0, 'rgba(255,196,120,0.3)'], [1, 'rgba(255,196,120,0.5)']]);
      }),
      shadow: soft(img),
    };
    this.shades.set(id, s);
    return s;
  }
}

/** A black shape with soft edges: made tiny, and big again. */
function soft(img: HTMLCanvasElement): HTMLCanvasElement {
  const w = max(8, Math.round(img.width / 14)), h = max(8, Math.round(img.height / 14));
  const [c, g] = makeCanvas(w + 2, h + 2);
  g.drawImage(img, 1, 1, w, h);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#000';
  g.fillRect(0, 0, w + 2, h + 2);
  return c;
}
