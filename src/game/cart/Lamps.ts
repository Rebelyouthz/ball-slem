import type { Cart } from './Cart';

/** px along the rail between two lamps in the roof of the tunnel. */
const APART = 600;
/** How far ahead a lamp can be seen, and how far behind it still reaches. */
const FAR = 2700;
const BEHIND = 260;

export interface RoofLamp {
  /** px ahead of the cart. Below zero it has gone past. */
  d: number;
  /** Which way it hangs from the middle, as a share of a track. */
  side: number;
  /** How well it burns, 0..1. Now and then there is one that is nearly dead. */
  burns: number;
}

const seen: RoofLamp[] = Array.from({ length: Math.ceil((FAR + BEHIND) / APART) + 1 }, () => ({ d: 0, side: 0, burns: 0 }));

/** The lamps over the rail that can be seen now, the furthest first. The same objects every time, so nothing is left to clean up. */
export function roofLamps(c: Cart, time: number): readonly RoofLamp[] {
  const first = Math.ceil((c.s - BEHIND) / APART);
  const n = seen.length;
  for (let i = 0; i < n; i++) {
    const at = first + n - 1 - i;
    const l = seen[i];
    l.d = at * APART - c.s;
    l.side = at % 2 ? 0.34 : -0.34;
    const bad = at % 5 === 3;
    l.burns = l.d > FAR || at * APART > c.leg.length + 400 ? 0 : bad ? 0.42 + 0.34 * Math.max(0, Math.sin(time * 31 + at) * Math.sin(time * 11.3)) : 0.94 + 0.06 * Math.sin(time * 9 + at * 2);
  }
  return seen;
}

/** How much of the light falls on Vex right now, 0..1, and from where: 1 is ahead, -1 is behind. */
export function overhead(c: Cart, time: number, out: { light: number; from: number; side: number }): void {
  out.light = out.from = out.side = 0;
  let sum = 0;
  for (const l of roofLamps(c, time)) {
    const reach = l.d > 0 ? 330 : 190;
    const k = Math.max(0, 1 - Math.abs(l.d) / reach);
    const p = k * k * (3 - 2 * k) * l.burns;
    if (p <= 0) continue;
    sum += p;
    out.from += Math.max(-1, Math.min(1, l.d / 200)) * p;
    out.side += (l.side - c.laneX) * p;
  }
  if (!sum) return;
  out.light = Math.min(1, sum);
  out.from /= sum;
  out.side /= sum;
}
