import type { JellyBody } from '../physics/JellyBody';
import type { GelPalette } from '../rendering/vex/gel';
import { drop, limb } from '../rendering/vex/ooze';
import { TAU } from '../rendering/vex/shared';
import type { Platform } from '../world/Entities';

/**
 * Loose slime: drops in the air, the threads between them, and strands that hold on to Vex until
 * they snap. Everything lives in fixed arrays that are reused, and everything is painted in four
 * fills no matter how much there is of it.
 */
const GRAVITY = 1180;
const DARK = 1.5;
/** Drops smaller than this land without splashing. */
const SPLASHES = 2.7;

export type Landing = Pick<Platform, 'x' | 'y' | 'w' | 'broken'>;

export interface SlimeWorld<P extends Landing> {
  platforms: readonly P[];
  wallL: number;
  wallR: number;
  /** A drop landed. `speed` is how fast it fell. */
  onFloor(plat: P, x: number, r: number, speed: number): void;
  onWall(side: 'L' | 'R', y: number, r: number): void;
}

const STRANDS = 18;

export class SlimeDrops {
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly vx: Float32Array;
  readonly vy: Float32Array;
  readonly r: Float32Array;
  readonly life: Float32Array;
  /** Index of the drop this one still hangs together with, or -1. */
  private link: Int16Array;
  private cursor = 0;
  /** How many were alive after the latest step. */
  alive = 0;

  // Strands from a fixed place to a point on Vex's skin.
  private sOn = new Uint8Array(STRANDS);
  private sPlat: (Landing | null)[] = new Array(STRANDS).fill(null);
  private sX = new Float32Array(STRANDS);
  private sY = new Float32Array(STRANDS);
  private sSkin = new Float32Array(STRANDS);
  private sW = new Float32Array(STRANDS);
  private sMax = new Float32Array(STRANDS);
  private sAge = new Float32Array(STRANDS);
  /** 0 while it holds, then 0..1 while both ends pull back. */
  private sSnap = new Float32Array(STRANDS);
  private sBodyX = new Float32Array(STRANDS);
  private sBodyY = new Float32Array(STRANDS);
  private sCursor = 0;

  constructor(readonly capacity: number) {
    this.x = new Float32Array(capacity);
    this.y = new Float32Array(capacity);
    this.vx = new Float32Array(capacity);
    this.vy = new Float32Array(capacity);
    this.r = new Float32Array(capacity);
    this.life = new Float32Array(capacity);
    this.link = new Int16Array(capacity).fill(-1);
  }

  clear(): void {
    this.life.fill(0);
    this.link.fill(-1);
    this.sOn.fill(0);
    this.sPlat.fill(null);
    this.alive = 0;
  }

  /** Returns the index, so the next drop can hang on to this one. */
  spawn(x: number, y: number, vx: number, vy: number, r: number, link = -1, life = 1.7): number {
    const i = this.cursor;
    this.cursor = (i + 1) % this.capacity;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.r[i] = r;
    this.life[i] = life;
    this.link[i] = link === i ? -1 : link;
    return i;
  }

  /** Glues a point of Vex's skin to a place. On a platform the strand moves along with it. */
  strand(x: number, y: number, skin: number, width: number, reach: number, plat: Landing | null): void {
    const i = this.sCursor;
    this.sCursor = (i + 1) % STRANDS;
    this.sOn[i] = 1;
    this.sPlat[i] = plat;
    this.sX[i] = plat ? x - plat.x : x;
    this.sY[i] = y;
    this.sSkin[i] = skin;
    this.sW[i] = width;
    this.sMax[i] = reach;
    this.sAge[i] = 0;
    this.sSnap[i] = 0;
  }

  /** The world moved up. */
  scroll(by: number, left = 0): void {
    for (let i = 0; i < this.capacity; i++) {
      this.y[i] -= by;
      this.x[i] -= left;
    }
    for (let i = 0; i < STRANDS; i++) {
      if (!this.sPlat[i]) {
        this.sY[i] -= by;
        this.sX[i] -= left;
      }
      if (this.sSnap[i] > 0) {
        this.sBodyY[i] -= by;
        this.sBodyX[i] -= left;
      }
    }
  }

  update<P extends Landing>(dt: number, world: SlimeWorld<P> | null, floor = Infinity): void {
    let alive = 0;
    const { x, y, vx, vy, r, life, link } = this;
    for (let i = 0; i < this.capacity; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      if (life[i] <= 0) continue;
      alive++;
      const before = y[i];
      vy[i] += GRAVITY * dt;
      vx[i] *= 1 - dt * 0.7;
      // Two drops on one thread pull at each other until it breaks.
      const o = link[i];
      if (o >= 0) {
        const dx = x[o] - x[i];
        const dy = y[o] - y[i];
        const far = Math.sqrt(dx * dx + dy * dy);
        if (life[o] <= 0 || far > 5 + (r[i] + r[o]) * 3) link[i] = -1;
        else if (far > 5) {
          const pull = (far - 5) * 60 * dt;
          vx[i] += (dx / far) * pull;
          vy[i] += (dy / far) * pull;
          vx[o] -= (dx / far) * pull;
          vy[o] -= (dy / far) * pull;
        }
      }
      x[i] += vx[i] * dt;
      y[i] += vy[i] * dt;
      if (y[i] >= floor) {
        life[i] = 0;
        continue;
      }
      if (!world) continue;
      if (x[i] < world.wallL + 1 || x[i] > world.wallR - 1) {
        world.onWall(x[i] < world.wallL + 1 ? 'L' : 'R', y[i], r[i]);
        life[i] = 0;
        continue;
      }
      if (vy[i] <= 0) continue;
      for (let k = 0; k < world.platforms.length; k++) {
        const p = world.platforms[k];
        if (p.broken || y[i] < p.y || before > p.y + 3 || x[i] < p.x - 2 || x[i] > p.x + p.w + 2) continue;
        world.onFloor(p, x[i], r[i], vy[i]);
        if (r[i] > SPLASHES && vy[i] > 230) {
          const n = 2 + (r[i] > 3.6 ? 1 : 0);
          for (let c = 0; c < n; c++) {
            const side = c === 0 ? -1 : c === 1 ? 1 : Math.random() - 0.5;
            this.spawn(x[i], p.y - 1, vx[i] * 0.3 + side * (40 + Math.random() * 70), -60 - Math.random() * 90, r[i] * 0.38, -1, 0.8);
          }
        }
        life[i] = 0;
        break;
      }
    }
    this.alive = alive;
  }

  /** Stretches the strands after Vex, and snaps the ones that are too long. */
  pull(dt: number, bodyX: number, bodyY: number, jelly: JellyBody): void {
    for (let i = 0; i < STRANDS; i++) {
      if (!this.sOn[i]) continue;
      this.sAge[i] += dt;
      if (this.sSnap[i] > 0) {
        this.sSnap[i] += dt / 0.2;
        if (this.sSnap[i] >= 1) {
          this.sOn[i] = 0;
          this.sPlat[i] = null;
        }
        continue;
      }
      const plat = this.sPlat[i];
      const ax = plat ? plat.x + this.sX[i] : this.sX[i];
      const ay = plat ? plat.y : this.sY[i];
      const bx = (this.sBodyX[i] = bodyX + jelly.skinX(this.sSkin[i]));
      const by = (this.sBodyY[i] = bodyY + jelly.skinY(this.sSkin[i]));
      const far = Math.hypot(bx - ax, by - ay);
      if (far < this.sMax[i] && this.sAge[i] < 0.6 && !plat?.broken) continue;
      this.sSnap[i] = 0.001;
      const w = this.sW[i];
      const first = this.spawn(ax + (bx - ax) * 0.4, ay + (by - ay) * 0.4, (Math.random() - 0.5) * 60, -30 - Math.random() * 50, w * 0.62);
      this.spawn(ax + (bx - ax) * 0.62, ay + (by - ay) * 0.62, (Math.random() - 0.5) * 60, -90 - Math.random() * 60, w * 0.5, first);
    }
  }

  /** Whether there is anything to draw. */
  get any(): boolean {
    return this.alive > 0 || this.sOn.includes(1);
  }

  /** Adds every drop, thread and strand to the current path, each `e` wider than it is. `back`: seconds before the latest step that the picture shows. */
  shapes(ctx: CanvasRenderingContext2D, e: number, back: number, bodyX: number, bodyY: number, jelly: JellyBody | null): void {
    const { x, y, vx, vy, r, life, link, capacity } = this;
    for (let i = 0; i < capacity; i++) {
      if (life[i] <= 0) continue;
      const px = x[i] - vx[i] * back;
      const py = y[i] - vy[i] * back;
      const size = r[i] * Math.min(1, life[i] * 5);
      drop(ctx, px, py, size + e, vx[i], vy[i]);
      const o = link[i];
      if (o < 0 || life[o] <= 0) continue;
      const ox = x[o] - vx[o] * back;
      const oy = y[o] - vy[o] * back;
      const far = Math.hypot(ox - px, oy - py);
      if (far < 2) continue;
      // Thick while they are close, a hair just before it breaks.
      const thin = 1 - far / (5 + (r[i] + r[o]) * 3);
      limb(ctx, px, py, size * 0.9 + e, ox, oy, r[o] * 0.9 + e, 0.4 + Math.min(size, r[o]) * Math.max(0, thin) * 1.1 + e);
    }
    if (jelly) for (let i = 0; i < STRANDS; i++) if (this.sOn[i]) this.drawStrand(ctx, i, e, bodyX, bodyY, jelly);
  }

  /** Painted straight on to the scene, for screens without a graphics card. */
  draw(ctx: CanvasRenderingContext2D, gel: GelPalette, back: number, bodyX: number, bodyY: number, jelly: JellyBody | null): void {
    if (!this.any) return;
    const { x, y, vx, vy, r, life, capacity } = this;
    ctx.save();
    for (let pass = 0; pass < 2; pass++) {
      ctx.fillStyle = pass === 0 ? gel.outline : gel.hi;
      ctx.beginPath();
      this.shapes(ctx, pass === 0 ? DARK : 0, back, bodyX, bodyY, jelly);
      ctx.fill();
    }
    if (jelly) this.sheen(ctx, gel, bodyX, bodyY, jelly);
    // Shade below and to the right, light above and to the left.
    ctx.fillStyle = gel.mid;
    ctx.beginPath();
    for (let i = 0; i < capacity; i++) {
      if (life[i] <= 0.12 || r[i] < 2) continue;
      const s = r[i];
      const px = x[i] - vx[i] * back + s * 0.26;
      const py = y[i] - vy[i] * back + s * 0.3;
      ctx.moveTo(px + s * 0.62, py);
      ctx.arc(px, py, s * 0.62, 0, TAU);
    }
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.beginPath();
    for (let i = 0; i < capacity; i++) {
      if (life[i] <= 0.12 || r[i] < 1.5) continue;
      const s = r[i];
      const px = x[i] - vx[i] * back - s * 0.34;
      const py = y[i] - vy[i] * back - s * 0.36;
      ctx.moveTo(px + s * 0.27, py);
      ctx.arc(px, py, s * 0.27, 0, TAU);
    }
    ctx.fill();
    ctx.restore();
  }

  /** A line of light down the side of every strand that holds. */
  private sheen(ctx: CanvasRenderingContext2D, gel: GelPalette, bodyX: number, bodyY: number, jelly: JellyBody): void {
    ctx.strokeStyle = gel.rim;
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.1;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    for (let i = 0; i < STRANDS; i++) {
      if (!this.sOn[i] || this.sSnap[i] > 0) continue;
      const plat = this.sPlat[i];
      const ax = plat ? plat.x + this.sX[i] : this.sX[i];
      const ay = plat ? plat.y : this.sY[i];
      const bx = bodyX + jelly.skinX(this.sSkin[i]) * 0.9;
      const by = bodyY + jelly.skinY(this.sSkin[i]) * 0.9;
      const side = this.sW[i] * 0.32;
      ctx.moveTo(ax - side * 2 + (bx - ax) * 0.16, ay + (by - ay) * 0.16);
      ctx.quadraticCurveTo(ax + (bx - ax) * 0.5 - side * 0.4, ay + (by - ay) * 0.5, ax + (bx - ax) * 0.84 - side, ay + (by - ay) * 0.84);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  private drawStrand(ctx: CanvasRenderingContext2D, i: number, e: number, bodyX: number, bodyY: number, jelly: JellyBody): void {
    const plat = this.sPlat[i];
    const ax = plat ? plat.x + this.sX[i] : this.sX[i];
    const ay = (plat ? plat.y : this.sY[i]) + 1;
    const w = this.sW[i];
    const t = this.sSnap[i];
    // The end on the body starts a little inside it, which hides the joint.
    const bx = bodyX + jelly.skinX(this.sSkin[i]) * 0.8;
    const by = bodyY + jelly.skinY(this.sSkin[i]) * 0.8;
    if (t <= 0) {
      const far = Math.hypot(bx - ax, by - ay);
      const thin = Math.max(0.16, 1 - far / this.sMax[i]);
      const sag = plat ? 0 : far * 0.12;
      limb(ctx, ax, ay, w * 1.7 + e, bx, by, w + e, w * thin * 0.85 + e, 0, sag);
      // A bead that slides down the thread.
      const k = 0.62 - ((this.sAge[i] * 1.6) % 0.5);
      const s = w * (0.45 + thin * 0.3) + e;
      const qx = ax + (bx - ax) * k;
      const qy = ay + (by - ay) * k + sag * 0.8;
      ctx.moveTo(qx + s, qy);
      ctx.arc(qx, qy, s, 0, TAU);
      return;
    }
    const left = (1 - t) * (1 - t) * 0.44;
    const dx = this.sBodyX[i] - ax;
    const dy = this.sBodyY[i] - ay;
    limb(ctx, ax, ay, w * 1.7 * (1 - t) + e, ax + dx * left, ay + dy * left, w * 0.75 * (1 - t * 0.4) + e, w * 0.45 + e);
    limb(ctx, bx, by, w * (1 - t) + e, bx - dx * left, by - dy * left, w * 0.7 * (1 - t * 0.4) + e, w * 0.4 + e);
  }
}

/** Everything that drips in the shaft. */
export const slime = new SlimeDrops(420);
