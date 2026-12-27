import { picture } from '../../ui/ceremony/Pictures';
import type { Limb } from './shots';

const DROPS = 90;
const LIMBS = 8;
const BLADE = 0.42;
/** Painted splashes for the big ones. The small ones are round drops anyway. */
const SPLASH = ['sl_spl_1', 'sl_spl_2', 'sl_spl_fan', 'sl_spl_run', 'sl_spl_hand'] as const;

interface Drop { x: number; y: number; r: number; run: number; from: number; age: number; life: number; dark: number }
interface Loose { id: Limb; x: number; y: number; vx: number; vy: number; turn: number; spin: number; size: number; near: number; age: number }

/** What lands on the glass in front of the film: slime that runs down, loose limbs, and a saw blade that is far too close. */
export class Glass {
  readonly canvas = document.createElement('canvas');
  private ctx = this.canvas.getContext('2d')!;
  private drops: Drop[] = Array.from({ length: DROPS }, () => ({ x: 0, y: 0, r: 0, run: 0, from: 0, age: 0, life: 0, dark: 0 }));
  private limbs: Loose[] = Array.from({ length: LIMBS }, () => ({ id: 'film_arm', x: 0, y: 0, vx: 0, vy: 0, turn: 0, spin: 0, size: 0, near: 0, age: 9 }));
  private nextDrop = 0;
  private nextLimb = 0;
  private blade = 9;
  private w = 0;
  private h = 0;
  private dirty = false;

  warm(): void {
    for (const id of ['film_arm', 'film_foot', 'film_foot2', 'film_whistle', 'film_horn', 'saw_blade', ...SPLASH]) picture(id);
  }

  clear(): void {
    for (const d of this.drops) d.life = 0;
    for (const l of this.limbs) l.age = 9;
    this.blade = 9;
  }

  /** Places are shares of the frame. */
  splat(n: number, x = 0.5, y = 0.5): void {
    for (let i = 0; i < n; i++) {
      const d = this.drops[this.nextDrop++ % DROPS];
      const a = Math.random() * Math.PI * 2;
      const far = 0.08 + Math.random() ** 0.6 * 0.62;
      const r = 0.004 + Math.random() ** 2.4 * 0.034;
      Object.assign(d, { x: x + Math.cos(a) * far, y: y + Math.sin(a) * far * 0.8, r, run: 0, from: Math.random() * 0.3, age: -far * 0.16, life: 2.2 + Math.random() * 1.6, dark: Math.random() });
      d.from = d.y;
    }
  }

  limb(id: Limb, x: number, y: number): void {
    const l = this.limbs[this.nextLimb++ % LIMBS];
    const side = this.nextLimb % 2 ? 1 : -1;
    Object.assign(l, { id, x, y, vx: side * (0.25 + Math.random() * 0.3), vy: -0.85 - Math.random() * 0.25, turn: Math.random() * 6, spin: side * (5 + Math.random() * 6), size: id === 'film_whistle' ? 0.13 : 0.24, near: 0.5, age: 0 });
  }

  cut(): void {
    this.blade = 0;
  }

  draw(dt: number, w: number, h: number): void {
    const { ctx, canvas } = this;
    if (w !== this.w || h !== this.h) {
      const k = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(w * k);
      canvas.height = Math.round(h * k);
      this.w = w;
      this.h = h;
    }
    const W = canvas.width;
    const H = canvas.height;
    const busy = this.blade < BLADE || this.drops.some((d) => d.life > 0) || this.limbs.some((l) => l.age < 2.4);
    if (busy || this.dirty) ctx.clearRect(0, 0, W, H);
    this.dirty = busy;
    if (!busy) return;
    for (const l of this.limbs) {
      if (l.age >= 2.4) continue;
      l.age += dt;
      l.vy += 1.9 * dt;
      l.x += l.vx * dt;
      l.y += l.vy * dt;
      l.turn += l.spin * dt;
      // They come right at whoever is watching.
      l.near += dt * 1.1;
      const pic = picture(l.id);
      if (!pic) continue;
      const s = (l.size * H * l.near) / Math.max(pic.naturalWidth, pic.naturalHeight);
      ctx.setTransform(Math.cos(l.turn) * s, Math.sin(l.turn) * s, -Math.sin(l.turn) * s, Math.cos(l.turn) * s, l.x * W, l.y * H);
      ctx.drawImage(pic, -pic.naturalWidth / 2, -pic.naturalHeight / 2);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const d of this.drops) {
      if (d.life <= 0) continue;
      d.age += dt;
      if (d.age < 0) continue;
      d.life -= dt;
      if (d.life <= 0) continue;
      const r = d.r * H * Math.min(1, d.age * 16) * Math.min(1, d.life * 2);
      // The heavy ones start to run, and get thinner on the way.
      if (d.r > 0.014 && d.age > 0.35) d.run += dt * (d.r * 5) * (0.6 + 0.4 * Math.sin(d.age * 5 + d.dark * 9));
      const pic = d.r > 0.0105 ? picture(SPLASH[Math.floor(d.dark * 0.999 * SPLASH.length)]) : null;
      if (pic) {
        // It hits the glass, spreads, and then slides down a little.
        const hit = 1 + 0.35 * Math.exp(-d.age * 9) * Math.cos(d.age * 30);
        const size = (r * 9 * hit) / Math.max(pic.naturalWidth, pic.naturalHeight);
        const a = d.dark < 0.4 ? d.dark * 40 : (d.dark - 0.7) * 0.9;
        ctx.setTransform(Math.cos(a) * size, Math.sin(a) * size, -Math.sin(a) * size, Math.cos(a) * size * (1 + d.run * 2), d.x * W, (d.from + d.run * 0.6) * H);
        ctx.globalAlpha = Math.min(1, d.life * 2);
        ctx.drawImage(pic, -pic.naturalWidth / 2, -pic.naturalHeight / 2);
        ctx.globalAlpha = 1;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        continue;
      }
      const x = d.x * W;
      const y = (d.from + d.run) * H;
      const top = d.from * H;
      const fill = d.dark < 0.5 ? '#1fbf6f' : '#2ddb80';
      if (y - top > r) {
        ctx.beginPath();
        ctx.moveTo(x - r * 0.55, top);
        ctx.quadraticCurveTo(x - r * 0.18, (top + y) / 2, x - r * 0.9, y);
        ctx.lineTo(x + r * 0.9, y);
        ctx.quadraticCurveTo(x + r * 0.18, (top + y) / 2, x + r * 0.55, top);
        ctx.arc(x, top, r * 0.55, 0, Math.PI, true);
        ctx.fillStyle = 'rgba(31,170,104,.62)';
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, r * 0.14);
      ctx.strokeStyle = '#04291a';
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x - r * 0.32, y - r * 0.38, r * 0.3, r * 0.17, -0.7, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(235,255,244,.85)';
      ctx.fill();
    }
    if (this.blade < BLADE) {
      this.blade += dt;
      const k = this.blade / BLADE;
      const pic = picture('saw_blade');
      if (pic) {
        const size = H * (1.1 + k * 0.7);
        const x = W * (1.35 - k * 0.95);
        ctx.translate(x, H * 0.5);
        ctx.rotate(-this.blade * 34);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(pic, -size / 2, -size / 2, size, size);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      }
    }
  }
}
