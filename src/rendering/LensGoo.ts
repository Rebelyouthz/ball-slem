import { H, W } from '../core/Constants';

/**
 * What hits the glass in front of the camera: it slaps on, hangs there a moment and then runs down and lets go. A dozen
 * at the most, each stamped from a splat that is painted once for every colour.
 */
interface Splat { x: number; y: number; size: number; turn: number; age: number; life: number; run: number; color: string }
const MOST = 12, PX = 128, TAU = Math.PI * 2;
const { random, min, sin, cos, PI } = Math;

class Lens {
  private readonly splats: Splat[] = Array.from({ length: MOST }, () => ({ x: 0, y: 0, size: 0, turn: 0, age: 1, life: 0, run: 0, color: '' }));
  private readonly stamps = new Map<string, HTMLCanvasElement>();
  private cursor = 0;
  /** Off for those who have asked for less blood. */
  on = true;

  /** Three looks of one colour would be three times the memory. One, turned and mirrored, is enough. */
  private stampOf(color: string): HTMLCanvasElement | null {
    const had = this.stamps.get(color);
    if (had) return had;
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas'), g = (c.width = c.height = PX, c.getContext('2d'));
    if (!g) return null;
    const m = PX / 2;
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * TAU, r = m * (0.44 + 0.1 * sin(a * 3 + 1) + 0.07 * sin(a * 7) + 0.05 * sin(a * 11 + 2));
      g.lineTo(m + cos(a) * r, m + sin(a) * r);
    }
    g.fill();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + 0.3 * sin(i * 5), d = m * (0.62 + 0.26 * ((i * 7) % 5) / 5), r = m * (0.05 + 0.08 * ((i * 3) % 4) / 4);
      g.beginPath();
      g.ellipse(m + cos(a) * d, m + sin(a) * d, r * 1.7, r, a, 0, TAU);
      g.fill();
    }
    // Thick in the middle and wet on top.
    const deep = g.createRadialGradient(m, m * 1.1, m * 0.1, m, m, m * 0.62);
    deep.addColorStop(0, 'rgba(0,0,0,.42)');
    deep.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = deep;
    g.fillRect(0, 0, PX, PX);
    g.strokeStyle = 'rgba(255,255,255,.62)';
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(m, m, m * 0.33, PI * 1.08, PI * 1.45);
    g.stroke();
    this.stamps.set(color, c);
    return c;
  }

  /** `power` 0..1: how much of it, and how close to the middle it dares to come. */
  splat(color: string, power: number): void {
    if (!this.on) return;
    const n = 1 + Math.round(power * 3);
    for (let i = 0; i < n; i++) {
      const s = this.splats[this.cursor];
      this.cursor = (this.cursor + 1) % MOST;
      // Along the edges, so that nobody dies because of a stain.
      const a = random() * TAU, out = 0.78 + random() * 0.3 - power * 0.12;
      s.x = W / 2 + cos(a) * W * 0.5 * out;
      s.y = H / 2 + sin(a) * H * 0.5 * out;
      s.size = (54 + random() * 70) * (0.7 + power * 0.7);
      s.turn = random() * TAU;
      s.age = -i * 0.035;
      s.life = 1.5 + random() * 1.1;
      s.run = 26 + random() * 60;
      s.color = color;
    }
  }

  clear(): void {
    for (const s of this.splats) s.life = 0;
  }

  draw(ctx: CanvasRenderingContext2D, dt: number): void {
    for (const s of this.splats) {
      if (s.age >= s.life) continue;
      s.age += dt;
      const stamp = s.age < 0 ? null : this.stampOf(s.color);
      if (!stamp) continue;
      const t = s.age / s.life, slap = min(1, s.age * 17), big = s.size * (1.25 - 0.25 * slap), slide = t * t * s.run;
      ctx.globalAlpha = min(1, (1 - t) * 1.7) * 0.8;
      ctx.save();
      ctx.translate(s.x, s.y + slide);
      ctx.scale(1 - t * 0.14, 1 + t * 0.4);
      ctx.rotate(s.turn);
      ctx.drawImage(stamp, -big / 2, -big / 2, big, big);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}

export const lens = new Lens();
