import { H, W } from '../../core/Constants';
import type { SlimeDrops } from '../../core/SlimeDrops';
import { JellyBody, RING } from '../../physics/JellyBody';
import type { SlimeSheet } from '../../world/SlimeSheet';
import { drop, limb } from '../vex/ooze';
import { GOO_SCALE } from './GooPass';
import { tipOut, tipDown, tipRadius, type WallSpot } from '../../world/WallFilm';
import { INKS, inkOf } from '../../world/Inks';
import { sheetPath } from './Stains';

/** Every cell in its own colour, and soft where two liquids meet. Made anew only when something has moved. */
const tints = new WeakMap<SlimeSheet, { key: string; fill: CanvasGradient }>();
function tint(ctx: CanvasRenderingContext2D, sheet: SlimeSheet): CanvasGradient {
  const { n, ink, width } = sheet;
  let key = `${width}`;
  for (let i = 0; i < n; i++) if (!i || ink[i] !== ink[i - 1]) key += `,${i}:${ink[i]}`;
  const have = tints.get(sheet);
  if (have?.key === key) return have.fill;
  const fill = ctx.createLinearGradient(0, 0, width, 0);
  for (let i = 0; i < n; i++) {
    if (i && i < n - 1 && ink[i] === ink[i - 1] && ink[i] === ink[i + 1]) continue;
    fill.addColorStop((i + 0.5) / n, INKS[ink[i]]);
  }
  tints.set(sheet, { key, fill });
  return fill;
}

/** The blur eats a little of every edge, so shapes are drawn this much bigger. */
const GROW = 1.7;
const { max, min, abs } = Math;

/** Where Vex touches the floor. */
export interface Footing {
  x: number;
  /** Height of the floor. */
  y: number;
  r: number;
  vx: number;
  left: number;
  right: number;
  angle?: number;
}

/**
 * All the loose slime of a frame as one flat shape. What it looks like is decided on the graphics
 * card (see `GooPass`), where shapes that are close to each other flow together.
 */
export class GooField {
  readonly canvas = document.createElement('canvas');
  readonly ctx: CanvasRenderingContext2D;
  /** Something in this frame has another colour than Vex, so the colours have to be read as well. */
  inked = false;

  constructor() {
    this.resize();
    this.ctx = this.canvas.getContext('2d')!;
  }

  resize(): void {
    this.canvas.width = W * GOO_SCALE;
    this.canvas.height = H * GOO_SCALE;
  }

  /** Starts a frame seen from the same place as the scene, which is drawn at `resolution`. */
  begin(scene: DOMMatrix, resolution: number): void {
    const { ctx } = this;
    this.inked = false;
    const k = GOO_SCALE / resolution;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(scene.a * k, scene.b * k, scene.c * k, scene.d * k, scene.e * k, scene.f * k);
    ctx.fillStyle = '#fff';
  }

  /** `x` and `y` are the top left corner of what it lies on, `angle` how much that leans around its middle. */
  sheet(sheet: SlimeSheet, x: number, y: number, h = 0, angle = 0): void {
    const { ctx } = this;
    if (sheet.tinted) {
      ctx.fillStyle = tint(ctx, sheet);
      this.inked = true;
    }
    if (angle) {
      ctx.save();
      ctx.translate(x + sheet.width / 2, y + h / 2);
      ctx.rotate(angle);
      ctx.translate(-sheet.width / 2, -h / 2);
      ctx.fill(sheetPath(sheet));
      ctx.restore();
      ctx.fillStyle = '#fff';
      return;
    }
    ctx.translate(x, y);
    ctx.fill(sheetPath(sheet));
    ctx.translate(-x, -y);
    ctx.fillStyle = '#fff';
  }

  drops(slime: SlimeDrops, back: number, bodyX: number, bodyY: number, jelly: JellyBody): void {
    if (!slime.any) return;
    const { ctx } = this;
    const bits = slime.inks | 1;
    for (let ink = INKS.length - 1; ink >= 0; ink--) {
      if (!(bits & (1 << ink))) continue;
      if (ink) this.inked = true;
      ctx.fillStyle = INKS[ink];
      ctx.beginPath();
      slime.shapes(ctx, GROW, back, bodyX, bodyY, jelly, ink);
      ctx.fill();
    }
  }

  /** Vex does not stand on the floor as much as in it: the gel spreads out below and drags behind. */
  footing(f: Footing, jelly: JellyBody): void {
    const { ctx } = this;
    if (f.angle) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.angle);
      ctx.translate(-f.x, -f.y);
    }
    const speed = min(1, abs(f.vx) / 420);
    const wide = f.r * max(0.9, jelly.wide);
    const behind = wide * 0.42 + speed * 40;
    const ahead = wide * 0.3 - speed * 5;
    const l = max(f.left - 2, f.x - wide - (f.vx > 0 ? behind : ahead));
    const r = min(f.right + 2, f.x + wide + (f.vx > 0 ? ahead : behind));
    const up = f.r * (0.36 + speed * 0.12);
    const bl = max(l, f.x - wide * 0.86);
    const br = min(r, f.x + wide * 0.86);
    ctx.beginPath();
    ctx.moveTo(l - 1, f.y + 3);
    ctx.quadraticCurveTo(l + (bl - l) * 0.55, f.y - 3.5, bl, f.y - up);
    ctx.lineTo(bl + wide * 0.3, f.y - 3);
    ctx.lineTo(br - wide * 0.3, f.y - 3);
    ctx.lineTo(br, f.y - up);
    ctx.quadraticCurveTo(r - (r - br) * 0.55, f.y - 3.5, r + 1, f.y + 3);
    ctx.closePath();
    ctx.fill();
    // What hangs outside runs over the corner and down the side, thinner the further it gets.
    for (const side of [-1, 1]) {
      const edge = side > 0 ? f.right : f.left;
      const over = side > 0 ? f.x + wide - edge : edge - (f.x - wide);
      if (over < 4 || over > wide * 2.1) continue;
      const k = min(1, over / f.r);
      const down = f.r * (0.35 + 0.75 * k);
      ctx.beginPath();
      limb(ctx, edge - side * 7, f.y - 1.5, 4.5, edge + side * 1.5, f.y + 2.5, 4.6, 4.2);
      limb(ctx, edge + side * 1.5, f.y + 1, 4.8, edge + side * 0.5, f.y + down, 2.6 + k * 1.4, 2.5);
      limb(ctx, edge + side * 4, f.y + 1, 3.4, edge + side * 5, f.y + down * 0.62, 2.4, 1.8);
      ctx.fill();
    }
    if (f.angle) ctx.restore();
  }

  /** Vex is in front of what has already left, so the body is cut out of it. */
  behind(x: number, y: number, jelly: JellyBody): void {
    const { ctx } = this;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    for (let i = 0; i < RING; i++) ctx.lineTo(x + jelly.x[i] * 1.02, y + jelly.y[i] * 1.02);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  /** Slime on the two walls, running down. */
  walls(spots: readonly WallSpot[], left: number, right: number, own: string): void {
    this.wallsOf(spots, left, right, own);
    let bits = 0;
    for (const s of spots) if (s.color !== own) bits |= 1 << (inkOf(s.color) ?? 0);
    for (let ink = 1; ink < INKS.length; ink++) {
      if (!(bits & (1 << ink))) continue;
      this.inked = true;
      this.ctx.fillStyle = INKS[ink];
      this.wallsOf(spots, left, right, INKS[ink]);
    }
    this.ctx.fillStyle = '#fff';
  }

  private wallsOf(spots: readonly WallSpot[], left: number, right: number, color: string): void {
    const { ctx } = this;
    ctx.beginPath();
    for (const s of spots) {
      if (s.color !== color) continue;
      const x = s.side === 'L' ? left : right;
      const out = s.side === 'L' ? 1 : -1;
      const top = s.y - s.h / 2;
      const g = s.grain;
      const fat = min(9, 3.4 + s.h * 0.07);
      // Hit the edge of the wall and burst over its face, then three runs of different lengths.
      drop(ctx, x - out * fat * 0.5, top + fat * 1.5, fat * (1 + g * 0.35), 0, 90);
      drop(ctx, x - out * fat * 1.7, top + fat * (0.7 + g), fat * 0.52, 0, 60);
      drop(ctx, x - out * fat * (0.7 + g), top - fat * 0.3, fat * 0.34, 0, 0);
      const edge = x + out * 3;
      limb(ctx, x, top + fat, fat * .9, edge + out * tipOut(s), tipDown(s),
        tipRadius(s), 3.1 - 2.3 * s.bead, -out * s.bead, 0);
      limb(ctx, x - out * 7, top + fat * 1.6, 3.6, x - out * (7.5 + g * 3), top + s.h * (0.5 + g * 0.3), 2.8, 1.7);
      if (s.h > 30) limb(ctx, x - out * 13, top + fat * 1.8, 2.8, x - out * 13.5, top + s.h * (0.72 - g * 0.3), 2.4, 1.3);
    }
    ctx.fill();
  }
}
