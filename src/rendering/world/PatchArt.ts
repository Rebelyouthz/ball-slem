import type { Patch, Platform } from '../../world/Entities';
import { WATER } from '../../game/dive/Ground';
import { spikeRise } from '../../world/Ground';
import { drawGlow, flicker } from '../GlowSprites';
import { layStrip } from './PlatformArt';
import { BAKE, makeCanvas, worldArt } from './WorldArt';

const TWO_PI = Math.PI * 2;
/** Height of a spike above the deck. */
const TALL = 25;
const LIP = 7;

const HOT = { lava: ['#ff7a1c', '#ffe08a'], poison: ['#b8ff2e', '#e6ff8a'] } as const;

/** What lies on a deck: spikes, a pool of lava or acid, or a trough of water. Drawn in the space of the ledge. */
export class PatchArt {
  private cache = new Map<string, HTMLCanvasElement>();
  private revision = -1;

  private baked(key: string, make: () => HTMLCanvasElement): HTMLCanvasElement {
    if (this.revision !== worldArt.revision) {
      this.revision = worldArt.revision;
      this.cache.clear();
    }
    let c = this.cache.get(key);
    if (!c) {
      if (this.cache.size > 60) this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(key, (c = make()));
    }
    return c;
  }

  /** (0, 0) is the middle of the ledge. */
  draw(ctx: CanvasRenderingContext2D, pl: Platform, hw: number, hh: number, time: number): void {
    const p = pl.patch!;
    const x = -hw + p.rx;
    if (p.kind === 'spikes') this.spikes(ctx, p, x, -hh, time);
    else if (p.kind === 'water') this.trough(ctx, p, x, -hh, false, time);
    else this.pool(ctx, p, p.kind, x, -hh, time);
  }

  /** The part of the water that is in front of Vex. */
  front(ctx: CanvasRenderingContext2D, pl: Platform, time: number): void {
    const p = pl.patch;
    if (p?.kind !== 'water') return;
    ctx.save();
    ctx.translate(pl.x + p.rx, pl.y);
    if (pl.angle) ctx.rotate(pl.angle);
    this.trough(ctx, p, 0, 0, true, time);
    ctx.restore();
  }

  private spikes(ctx: CanvasRenderingContext2D, p: Patch, x: number, top: number, time: number): void {
    const rise = spikeRise(p);
    const w = Math.round(p.w);
    const img = worldArt.image('pl_spikes');
    const sprite = this.baked(`s${w}`, () => {
      const [c, g] = makeCanvas(w * BAKE, (TALL + 8) * BAKE);
      g.scale(BAKE, BAKE);
      if (img) {
        // Whole copies side by side, squeezed a little so the row ends with a whole spike.
        const one = ((TALL + 8) * img.width) / img.height;
        const n = Math.max(1, Math.round(w / one));
        for (let i = 0; i < n; i++) g.drawImage(img, (i * w) / n, 0, w / n + 0.4, TALL + 8);
        return c;
      }
      const n = Math.max(2, Math.round(w / 15));
      const s = w / n;
      for (let i = 0; i < n; i++) {
        const steel = g.createLinearGradient(i * s, 0, (i + 1) * s, 0);
        steel.addColorStop(0, '#dbe6ee');
        steel.addColorStop(0.45, '#8a9aa8');
        steel.addColorStop(1, '#333f4a');
        g.fillStyle = steel;
        g.beginPath();
        g.moveTo(i * s + 1.5, TALL);
        g.lineTo((i + 0.5) * s, 0);
        g.lineTo((i + 1) * s - 1.5, TALL);
        g.fill();
      }
      g.fillStyle = '#2a333b';
      g.fillRect(0, TALL, w, 8);
      return c;
    });
    // The slot they come out of.
    ctx.fillStyle = 'rgba(4,7,10,0.85)';
    ctx.fillRect(x - 2, top - 1, w + 4, 5);
    if (rise > 0.8) drawGlow(ctx, '#ff3358', x + w / 2, top - 8, w / 2 + 14, 0.26 + 0.08 * Math.sin(time * 9), 22);
    else if (rise > 0.05) drawGlow(ctx, '#ffb24a', x + w / 2, top - 4, w / 2 + 12, 0.55, 14);
    if (rise > 0.02) {
      const shown = TALL * rise + 3;
      // A rattle before they come.
      const dx = rise < 0.3 ? Math.sin(time * 90) * 1.1 : 0;
      ctx.drawImage(sprite, 0, 0, sprite.width, shown * BAKE, x + dx, top + 3 - shown, w, shown);
    }
    ctx.fillStyle = rise > 0.05 ? '#ff8c5a' : 'rgba(255,178,74,0.55)';
    for (let i = x + 6; i < x + w - 4; i += 15) ctx.fillRect(i, top + 5, 6, 2);
  }

  private pool(ctx: CanvasRenderingContext2D, p: Patch, kind: 'lava' | 'poison', x: number, top: number, time: number): void {
    const w = Math.round(p.w);
    const [glow, light] = HOT[kind];
    const sprite = this.baked(`${kind}${w}`, () => {
      const [c, g] = makeCanvas(w * BAKE, 20 * BAKE);
      g.scale(BAKE, BAKE);
      const img = worldArt.image(kind === 'lava' ? 'pl_lava' : 'pl_poison');
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(w, 0);
      g.quadraticCurveTo(w - 3, 18, w - 16, 19);
      g.lineTo(16, 19);
      g.quadraticCurveTo(3, 18, 0, 0);
      g.clip();
      if (img) layStrip(g, img, -18, -3, w + 36, 34);
      else {
        g.fillStyle = glow;
        g.fillRect(0, 0, w, 20);
      }
      const deep = g.createLinearGradient(0, 2, 0, 20);
      deep.addColorStop(0, 'rgba(0,0,0,0)');
      deep.addColorStop(1, 'rgba(0,0,0,0.5)');
      g.fillStyle = deep;
      g.fillRect(0, 0, w, 20);
      return c;
    });
    ctx.drawImage(sprite, x, top - 1, w, 20);
    drawGlow(ctx, glow, x + w / 2, top - 2, w / 2 + 22, 0.4 + 0.14 * flicker(time * 0.8, x), 26);
    for (let i = 0; i < 3; i++) {
      const at = time * 0.6 + i * 0.37 + p.rx * 0.01;
      const k = at % 1;
      const bx = x + w / 2 + Math.sin(i * 2.4 + Math.floor(at) * 1.9) * (w / 2 - 14);
      const r = k < 0.8 ? 1.2 + k * 4 : 4.4 + (k - 0.8) * 26;
      ctx.globalAlpha = k < 0.8 ? 0.95 : (1 - k) * 4;
      ctx.fillStyle = k < 0.8 ? light : glow;
      ctx.beginPath();
      ctx.ellipse(bx, top + 2, r, k < 0.8 ? r * 0.8 : r * 0.28, 0, 0, TWO_PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Steam or fumes tell from afar that this end is no place to land.
    for (let i = 0; i < 2; i++) {
      const k = (time * 0.4 + i * 0.5 + p.rx * 0.02) % 1;
      drawGlow(ctx, glow, x + w * (0.3 + i * 0.4) + Math.sin(time + i) * 5, top - 8 - k * 38, 12 + k * 14, Math.sin(k * Math.PI) * 0.22, 14 + k * 16);
    }
  }

  private trough(ctx: CanvasRenderingContext2D, p: Patch, x: number, top: number, near: boolean, time: number): void {
    const { w } = p;
    const line = top - WATER;
    const wave = (u: number) => line + Math.sin(u * 0.045 + time * 2.4 + p.rx) * 1.8 + Math.sin(u * 0.11 - time * 3.3) * 0.9;
    ctx.beginPath();
    ctx.moveTo(x, wave(0));
    for (let u = 12; u < w; u += 12) ctx.lineTo(x + u, wave(u));
    ctx.lineTo(x + w, wave(w));
    ctx.lineTo(x + w, top + 1);
    ctx.lineTo(x, top + 1);
    ctx.closePath();
    if (!near) {
      ctx.fillStyle = 'rgba(9,46,74,0.86)';
      ctx.fill();
      drawGlow(ctx, '#38bdf8', x + w / 2, top - WATER * 0.4, w / 2, 0.24, 26);
      return;
    }
    const g = ctx.createLinearGradient(0, line, 0, top);
    g.addColorStop(0, 'rgba(125,222,255,0.5)');
    g.addColorStop(0.25, 'rgba(46,150,210,0.42)');
    g.addColorStop(1, 'rgba(8,58,104,0.62)');
    ctx.fillStyle = g;
    ctx.fill();
    // Light playing on the surface, and bubbles.
    ctx.beginPath();
    ctx.moveTo(x, wave(0));
    for (let u = 12; u < w; u += 12) ctx.lineTo(x + u, wave(u));
    ctx.lineTo(x + w, wave(w));
    ctx.strokeStyle = '#d6f6ff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(225,248,255,0.55)';
    ctx.beginPath();
    for (let i = 0; i < Math.round(w / 26); i++) {
      const k = (time * (0.3 + (i % 3) * 0.1) + i * 0.37) % 1;
      const bx = x + 8 + ((i * 53.7) % (w - 16));
      const by = top - k * (WATER - 5);
      const r = 0.9 + (i % 3) * 0.6;
      ctx.moveTo(bx + r, by);
      ctx.arc(bx, by, r, 0, TWO_PI);
    }
    ctx.fill();
    for (const side of [-1, 1]) {
      const lx = side < 0 ? x - LIP : x + w;
      const steel = ctx.createLinearGradient(lx, 0, lx + LIP, 0);
      steel.addColorStop(0, '#8ba3b2');
      steel.addColorStop(0.4, '#4b5f6d');
      steel.addColorStop(1, '#1a252d');
      ctx.fillStyle = steel;
      ctx.beginPath();
      ctx.roundRect(lx, line - 5, LIP, WATER + 10, 2.5);
      ctx.fill();
      ctx.fillStyle = 'rgba(214,240,250,0.8)';
      ctx.fillRect(lx + 1, line - 5, LIP - 2, 1.4);
    }
  }
}
