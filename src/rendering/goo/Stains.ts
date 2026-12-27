import { inkOf } from '../../world/Inks';
import { tipOut, tipDown, tipRadius, type WallSpot } from '../../world/WallFilm';
export type { WallSpot } from '../../world/WallFilm';
import type { DecalSpot } from '../../world/Entities';
import type { SlimeSheet } from '../../world/SlimeSheet';
import { rgbOf } from '../GlowSprites';
import type { GelPalette } from '../vex/gel';
import { limb } from '../vex/ooze';
import { BAKE, makeCanvas } from '../world/WorldArt';

/**
 * Wet spots on platforms and walls: slime, blood, oil and acid. Drawn once per colour, then a
 * spot is two copied bitmaps, a film that lies on the edge and a drop that hangs from it.
 */
interface Goo {
  film: HTMLCanvasElement;
  drop: HTMLCanvasElement;
  smear: HTMLCanvasElement;
}

const FILM_W = 48;
const FILM_H = 13;
const DROP_W = 10;
const DROP_H = 30;
const SMEAR_W = 13;
const SMEAR_H = 40;

const cache = new Map<string, Goo>();
let bakedAt = 0;

function goo(color: string): Goo {
  if (bakedAt !== BAKE) {
    cache.clear();
    bakedAt = BAKE;
  }
  let g = cache.get(color);
  if (!g) {
    g = bake(color);
    cache.set(color, g);
  }
  return g;
}

function bake(color: string): Goo {
  const [r, g, b] = rgbOf(color);
  /** Above 0 mixes in white, below 0 mixes in black. */
  const tone = (k: number, a = 1) => {
    const mix = (v: number) => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k));
    return `rgba(${mix(r)},${mix(g)},${mix(b)},${a})`;
  };

  const [film, f] = makeCanvas(FILM_W * BAKE, FILM_H * BAKE);
  f.scale(BAKE, BAKE);
  const flow = f.createLinearGradient(0, 0, 0, FILM_H);
  flow.addColorStop(0, tone(0.34));
  flow.addColorStop(0.3, tone(0));
  flow.addColorStop(1, tone(-0.45));
  f.fillStyle = flow;
  f.beginPath();
  f.moveTo(0.5, 4);
  f.bezierCurveTo(8, 0.4, 38, 0.2, 47.5, 4);
  f.bezierCurveTo(47, 8.4, 41, 9, 37.5, 6.6);
  f.bezierCurveTo(34, 12.6, 27, 11.6, 24.5, 7.4);
  f.bezierCurveTo(21, 12.8, 13.5, 12, 11, 7);
  f.bezierCurveTo(8, 9.6, 1.4, 8.6, 0.5, 4);
  f.fill();
  f.strokeStyle = 'rgba(255,255,255,0.75)';
  f.lineWidth = 1.3;
  f.lineCap = 'round';
  f.beginPath();
  f.moveTo(8, 3.4);
  f.quadraticCurveTo(15, 2, 24, 2.1);
  f.moveTo(28.5, 2.2);
  f.lineTo(31, 2.4);
  f.stroke();

  const [drop, d] = makeCanvas(DROP_W * BAKE, DROP_H * BAKE);
  d.scale(BAKE, BAKE);
  const body = d.createLinearGradient(2, 0, 8, 0);
  body.addColorStop(0, tone(0.22));
  body.addColorStop(0.45, tone(0));
  body.addColorStop(1, tone(-0.42));
  d.fillStyle = body;
  d.beginPath();
  d.moveTo(0, 0);
  d.bezierCurveTo(3, 1.4, 3.7, 5, 3.6, 11);
  d.bezierCurveTo(3.5, 17, 1.5, 21, 1.5, 25);
  d.arc(5, 25.6, 3.5, Math.PI, 0, true);
  d.bezierCurveTo(8.5, 21, 6.5, 17, 6.4, 11);
  d.bezierCurveTo(6.3, 5, 7, 1.4, 10, 0);
  d.fill();
  d.fillStyle = 'rgba(255,255,255,0.8)';
  d.beginPath();
  d.ellipse(3.8, 24.4, 0.9, 1.7, 0.25, 0, 7);
  d.fill();

  // Lies against the left wall. Mirrored for the right one.
  const [smear, s] = makeCanvas(SMEAR_W * BAKE, SMEAR_H * BAKE);
  s.scale(BAKE, BAKE);
  const side = s.createLinearGradient(0, 0, SMEAR_W, 0);
  side.addColorStop(0, tone(-0.5));
  side.addColorStop(0.55, tone(0));
  side.addColorStop(1, tone(0.3));
  s.fillStyle = side;
  s.beginPath();
  s.moveTo(0, 1);
  s.bezierCurveTo(6, 2, 10.5, 6, 10, 12);
  s.bezierCurveTo(9.6, 17, 6, 18, 6, 22);
  s.bezierCurveTo(6, 27, 7.6, 30, 7, 34);
  s.bezierCurveTo(6.4, 39, 2, 39.6, 0, 37);
  s.fill();
  s.strokeStyle = 'rgba(255,255,255,0.7)';
  s.lineWidth = 1.2;
  s.lineCap = 'round';
  s.beginPath();
  s.moveTo(6.2, 5);
  s.quadraticCurveTo(8.6, 8, 8, 12.4);
  s.stroke();
  return { film, drop, smear };
}

/** Spots along the top edge of a platform. `left` and `top` are the corner of the platform. */
export function drawSpots(ctx: CanvasRenderingContext2D, spots: readonly DecalSpot[], left: number, top: number): void {
  for (const s of spots) {
    const g = goo(s.color);
    const x = left + s.rx;
    if (s.maxDrip > 0) ctx.drawImage(g.drop, x + s.lean - DROP_W / 2, top + 1, DROP_W, s.drip + 6);
    ctx.drawImage(g.film, x - s.w / 2, top - 2.6, s.w, FILM_H * (0.55 + s.w * 0.012));
  }
}

// ---------------------------------------------------------------- Flowing slime

/** The finished shape of a sheet that has set, so standing slime is one copied outline. */
interface SheetShape {
  revision: number;
  dark: Path2D;
  body: Path2D;
  light: Path2D;
}
const shapes = new WeakMap<SlimeSheet, SheetShape>();
const wet = new WeakMap<SlimeSheet, { revision: number; path: Path2D }>();

/** The outline of a sheet for the liquid layer, with the top left corner of its platform at (0, 0). */
export function sheetPath(sheet: SlimeSheet): Path2D {
  let shape = wet.get(sheet);
  if (!shape || shape.revision !== sheet.revision) {
    shape = { revision: sheet.revision, path: new Path2D() };
    trace(shape.path, sheet, 1.9);
    wet.set(sheet, shape);
  }
  return shape.path;
}

let sheetPaint: { ctx: CanvasRenderingContext2D; hi: string; fill: CanvasGradient } | null = null;

/** For screens without a graphics card. Draws a sheet with the top left corner of its platform at (0, 0). */
export function drawSheet(ctx: CanvasRenderingContext2D, sheet: SlimeSheet, gel: GelPalette): void {
  let shape = shapes.get(sheet);
  if (!shape || shape.revision !== sheet.revision) {
    shape = { revision: sheet.revision, dark: new Path2D(), body: new Path2D(), light: new Path2D() };
    trace(shape.dark, sheet, 1.4);
    trace(shape.body, sheet, 0);
    shine(shape.light, sheet);
    shapes.set(sheet, shape);
  }
  if (!sheetPaint || sheetPaint.ctx !== ctx || sheetPaint.hi !== gel.hi) {
    const fill = ctx.createLinearGradient(0, -8, 0, 34);
    fill.addColorStop(0, gel.rim);
    fill.addColorStop(0.16, gel.hi);
    fill.addColorStop(0.42, gel.mid);
    fill.addColorStop(1, gel.hi);
    sheetPaint = { ctx, hi: gel.hi, fill };
  }
  ctx.fillStyle = gel.outline;
  ctx.fill(shape.dark);
  ctx.fillStyle = sheetPaint.fill;
  ctx.fill(shape.body);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';
  ctx.stroke(shape.light);
}

const SHOWS = 0.25;

/** The film with its fingers and what hangs over the ends. `e` makes all of it that much wider. */
function trace(path: Path2D, sheet: SlimeSheet, e: number): void {
  const { height: h, run, grain, n, width } = sheet;
  const cell = width / n;
  for (let i = 0; i < n; ) {
    if (h[i] < SHOWS) {
      i++;
      continue;
    }
    let end = i;
    while (end + 1 < n && h[end + 1] >= SHOWS) end++;
    // Rounded at both ends, unless it goes all the way out.
    const x0 = i === 0 ? -1 - e : i * cell - e;
    const x1 = end === n - 1 ? width + 1 + e : (end + 1) * cell + e;
    path.moveTo(x0, 1);
    let px = x0;
    let py = -h[i] * 0.5 - e;
    path.quadraticCurveTo(x0, py, x0 + cell * 0.3, py);
    px = x0 + cell * 0.3;
    for (let k = i; k <= end; k++) {
      const cx = (k + 0.5) * cell;
      const cy = -h[k] - e;
      path.quadraticCurveTo(px, py, (px + cx) / 2, (py + cy) / 2);
      px = cx;
      py = cy;
    }
    path.quadraticCurveTo(px, py, x1, py * 0.5);
    path.quadraticCurveTo(x1, 3 + e, x1 - cell * 0.4, 3 + e + h[end] * 0.3);
    // The lip over the front sags where there is more.
    px = x1 - cell * 0.4;
    py = 3 + e + h[end] * 0.3;
    for (let k = end; k >= i; k--) {
      const cx = (k + 0.5) * cell;
      const cy = 2 + e + Math.min(5, h[k]) * (0.5 + grain[k] * 0.7);
      path.quadraticCurveTo(px, py, (px + cx) / 2, (py + cy) / 2);
      px = cx;
      py = cy;
    }
    path.quadraticCurveTo(px, py, x0, 1);
    path.closePath();
    i = end + 1;
  }
  for (let i = 0; i < n; i++) {
    if (run[i] < 1.5) continue;
    const x = (i + 0.5) * cell + (grain[i] - 0.8) * 9;
    const fat = 0.72 + (grain[i] - 0.6) * 1.5;
    const bulb = (1.7 + Math.min(1, run[i] / 16) * 1.6) * fat;
    const tip = sheet.tipX(i);
    const neck = Math.max(.74, 2.6 * fat - run[i] * .063);
    limb(path, x, 1, 4.6 * fat + e, tip, 3 + run[i], bulb + e, neck + e, (x - tip) * .22);
  }
  for (let end = 0; end < 2; end++) {
    const long = sheet.endRun[end];
    if (long < 1) continue;
    const x = end === 0 ? 0.5 : width - 0.5;
    const tip = sheet.edgeX(end);
    limb(path, x, -1, 4.4 + e, tip, 2 + long, 2.2 + Math.min(1, long / 18) * 2 + e,
      Math.max(.95, 3.1 - long * .09) + e, (x - tip) * .22);
  }
}

function shine(path: Path2D, sheet: SlimeSheet): void {
  const { height: h, run, n, width, grain } = sheet;
  const cell = width / n;
  let open = false;
  for (let i = 0; i < n; i++) {
    // Broken here and there, the way light lies on something wet.
    if (h[i] < 1.5 || grain[i] > 0.86) {
      open = false;
      continue;
    }
    const x = (i + 0.5) * cell;
    const y = -h[i] + 1.4;
    if (open) path.lineTo(x, y);
    else path.moveTo(x - 1.5, y);
    if (!open) path.lineTo(x, y);
    open = true;
  }
  for (let i = 0; i < n; i++) {
    if (run[i] < 7) continue;
    const x = sheet.tipX(i) - 1;
    path.moveTo(x, run[i] + 0.6);
    path.lineTo(x, run[i] + 2.6);
  }
  for (let end = 0; end < 2; end++) {
    if (sheet.endRun[end] < 6) continue;
    const x = sheet.edgeX(end), y = sheet.endRun[end];
    path.moveTo(x - 2, y + 1);
    path.quadraticCurveTo(x - 2, y - .5, x, y - .5);
  }
}

/** `except`: a colour the liquid layer already shows. */
export function drawSmears(ctx: CanvasRenderingContext2D, spots: readonly WallSpot[], left: number, right: number, except = ''): void {
  for (const s of spots) {
    if ((except && (s.color === except || inkOf(s.color) !== undefined))) continue;
    const g = goo(s.color);
    const dir = s.side === 'L' ? 1 : -1;
    const edge = dir === 1 ? left + 3 : right - 3;
    if (s.side === 'L') ctx.drawImage(g.smear, left - 1, s.y - s.h / 2, SMEAR_W, s.h);
    else {
      ctx.save();
      ctx.translate(right + 1, s.y - s.h / 2);
      ctx.scale(-1, 1);
      ctx.drawImage(g.smear, 0, 0, SMEAR_W, s.h);
      ctx.restore();
    }
    if (s.bead > .02) {
      const x = edge + dir * tipOut(s), y = tipDown(s);
      ctx.save();
      ctx.fillStyle = s.color;
      ctx.beginPath();
      limb(ctx, edge, s.y + s.h / 2 - 11, 3.6, x, y, tipRadius(s), 2.8 - s.bead * 2, -dir);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.82)';
      ctx.beginPath();
      ctx.arc(x - 1, y - 1.3, .95, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
