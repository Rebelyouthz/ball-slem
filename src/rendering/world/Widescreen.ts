import { H, LYING, UPRIGHT, W } from '../../core/Constants';
import type { GameSimulation } from '../../game/GameSimulation';
import type { GelPalette } from '../vex/gel';
import type { PlatformArt } from './PlatformArt';
import { cam } from '../Camera2D';
import type { Backdrop } from './Backdrop';
import type { CartArt } from './CartArt';
import type { HomeArt } from './HomeArt';
import type { TunnelArt } from './TunnelArt';
import { makeCanvas } from './WorldArt';

export function margin(w: number, h: number): number {
  return h > 0 ? Math.max(0, (w / h * LYING.h - LYING.w) / 2) : 0;
}

/** Two narrow, scenery-only surfaces. Neither actors, the HUD nor the
 * expensive light and slime buffers are ever copied or enlarged. */
export class Widescreen {
  private panels: CanvasRenderingContext2D[] = [];
  private width = 0;
  private height = 0;
  private edge = 0;

  constructor(private host: HTMLElement | null, private shaft: Backdrop, private home: HomeArt,
    private tunnel: TunnelArt, private cart: CartArt, private platforms: PlatformArt) {}

  draw(sim: GameSimulation, depth: number, lagX: number, scale: number, rx: number, ry: number, gel: GelPalette): void {
    if (!this.host) return;
    const edge = UPRIGHT || W !== LYING.w || sim.school || sim.mode === 'title' ? 0 : margin(innerWidth, innerHeight);
    const height = Math.round(H * Math.min(scale, 1.25));
    const width = Math.min(1200, Math.ceil(edge * height / H));
    if (edge !== this.edge || width !== this.width || height !== this.height) {
      this.edge = edge;
      this.width = width;
      this.height = height;
      this.host.classList.toggle('panorama', !!edge);
      if (edge && !this.panels.length) {
        for (let i = 0; i < 2; i++) {
          const [canvas, ctx] = makeCanvas(1, 1);
          this.host.append(canvas);
          this.panels.push(ctx);
        }
      }
      for (const ctx of this.panels) {
        ctx.canvas.width = width || 1;
        ctx.canvas.height = edge ? height : 1;
      }
    }
    if (!edge || document.documentElement.classList.contains('menu-open')) return;
    for (let i = 0; i < 2; i++) {
      const ctx = this.panels[i];
      const start = i ? W : -edge;
      ctx.save();
      ctx.setTransform(width / edge, 0, 0, height / H, -start * width / edge, 0);
      ctx.fillStyle = '#06101a';
      ctx.fillRect(start, 0, edge, H);
      if (sim.home || sim.side || sim.cart) {
        ctx.save();
        ctx.translate(W / 2 + cam.shakeX, H / 2 + cam.shakeY);
        ctx.scale(cam.zoom, cam.zoom);
        ctx.rotate(cam.rot);
        ctx.translate(-W / 2 + cam.offX + lagX, -H / 2 + cam.offY);
        const bleed = Math.ceil(edge) + 90;
        if (sim.home) this.home.scenery(ctx, sim.home, sim.time, lagX, bleed, i);
        else if (sim.side) this.tunnel.scenery(ctx, sim, sim.side, lagX, bleed);
        else if (sim.cart) this.cart.scenery(ctx, sim.cart, sim.time, bleed);
        if (sim.home) for (const pl of sim.platforms) {
          if (!pl.rock && pl.x + pl.w >= start - 60 && pl.x < start + edge + 60)
            this.platforms.draw(ctx, pl, 0, sim.time, null);
        }
        ctx.restore();
      } else this.shaft.outside(ctx, depth, sim.time, i, edge);
      if (sim.passage) this.tunnel.blink(ctx, sim, rx, ry, gel, edge);
      ctx.restore();
    }
  }
}
