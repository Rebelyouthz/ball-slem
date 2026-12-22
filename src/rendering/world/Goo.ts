import type { DecalSpot } from '../../world/ChunkGenerator';
import { rgbOf } from '../GlowSprites';
import { BAKE, makeCanvas } from './WorldArt';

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

export interface WallSpot {
  side: 'L' | 'R';
  y: number;
  h: number;
  color: string;
}

export function drawSmears(ctx: CanvasRenderingContext2D, spots: readonly WallSpot[], left: number, right: number): void {
  for (const s of spots) {
    const g = goo(s.color);
    if (s.side === 'L') ctx.drawImage(g.smear, left - 1, s.y - s.h / 2, SMEAR_W, s.h);
    else {
      ctx.save();
      ctx.translate(right + 1, s.y - s.h / 2);
      ctx.scale(-1, 1);
      ctx.drawImage(g.smear, 0, 0, SMEAR_W, s.h);
      ctx.restore();
    }
  }
}
