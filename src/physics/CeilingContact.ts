import { sheetOffset, sheetX, sheetY } from '../core/SlimeDrops';
import type { Platform } from '../world/Entities';

/** The painted underside in body coordinates. The hop collider keeps its own clearance. */
export class CeilingContact {
  left = 0;
  right = 0;
  slope = 0;
  drag = 0;
  load = 0;
  private height = 0;
  private stride = 0;
  private lift = 0;

  sample(pl: Pick<Platform, 'x' | 'y' | 'h' | 'w' | 'angle' | 'broken' | 'surfaceVx'>, x: number, y: number, vx: number, timeLeft: number): this {
    const rx = sheetOffset(pl, x, pl.h);
    this.left = sheetX(pl, 0, pl.h) - x;
    this.right = sheetX(pl, pl.w, pl.h) - x;
    this.slope = Math.tan(pl.angle);
    this.height = sheetY(pl, rx, pl.h) - y;
    this.drag = Math.max(-1, Math.min(1, (vx - (pl.surfaceVx ?? 0)) / 165));
    this.load = Math.max(0, 1 - timeLeft / .6);
    // Phase follows distance on the rock. Reverse the crawl and the hands walk back.
    const phase = rx * Math.PI / 16;
    this.stride = Math.sin(phase) * 5;
    this.lift = Math.cos(phase);
    return this;
  }

  at(x: number): number {
    return this.height + this.slope * x;
  }

  handX(side: number, radius: number): number {
    return Math.max(this.left + 2, Math.min(this.right - 2, side * (radius * .78 - this.stride)));
  }

  handY(side: number, x: number): number {
    const release = Math.max(0, -side * this.lift);
    return this.at(x) + release * release * 6 * Math.abs(this.drag);
  }
}
