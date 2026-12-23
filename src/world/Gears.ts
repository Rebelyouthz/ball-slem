import { SHAFT_L, SHAFT_R } from '../core/Constants';
import type { SeededRNG } from '../core/SeededRNG';
import type { DifficultyConfig } from '../rpg/catalog/Difficulty';
import type { Gear, Platform, WorldProp } from './Entities';
import { sweptLeft, sweptRight } from './PlatformLayout';

/** Metres where each kind turns up for the first time. One at a time, so each can be learned. */
export const GEARS_FROM = { rail: 95, wall: 190, swing: 420 } as const;

/** Vex on the very edge of a ledge is never in the way of a gear. */
const EDGE = 38;
/** What has to be free beside a gear at the end of its run, so there is always a moment to get past. */
const PASS = 78;

/** px per second a gear runs at. */
export const gearSpeed = (depth: number): number => 92 + Math.min(230, depth * 0.075) + Math.max(0, depth - 3000) * 0.02;

const chanceAt = (depth: number, from: number, first: number, most: number): number =>
  depth < from ? 0 : Math.min(most, first + (depth - from) * 0.00013);

/** Puts a gear where it is at this moment of its run. */
export function placeGear(g: Gear): void {
  if (g.kind === 'rail') g.x = g.midX - Math.cos(g.phase) * g.reach;
  else if (g.kind === 'swing') {
    const a = Math.cos(g.phase) * g.reach;
    g.x = g.midX + Math.sin(a) * g.chain;
    g.y = g.midY + Math.cos(a) * g.chain;
  }
}

export function makeGear(rng: SeededRNG, kind: Gear['kind'], x: number, y: number, r: number): Gear {
  return {
    kind, x, y, r, midX: x, midY: y, reach: 0, chain: 0, heat: 0,
    spin: rng.sign() * (kind === 'wall' ? 2.4 : 5.2),
    angle: rng.range(0, Math.PI * 2),
    phase: rng.range(0, Math.PI * 2),
    pace: 0,
  };
}

/** The widest opening between the ledges of one row. */
export function holeIn(row: readonly Platform[], lo: number = SHAFT_L, hi: number = SHAFT_R): [number, number] {
  const sorted = [...row].sort((a, b) => sweptLeft(a) - sweptLeft(b));
  let from = lo;
  let best: [number, number] = [lo, lo];
  for (const p of sorted) {
    if (sweptLeft(p) - from > best[1] - best[0]) best = [from, sweptLeft(p)];
    from = Math.max(from, sweptRight(p));
  }
  if (hi - from > best[1] - best[0]) best = [from, hi];
  return best;
}

/** A gear on a rail across a hole, or null when Vex would not get past it. */
export function railGear(rng: SeededRNG, [left, right]: readonly [number, number], y: number, depth: number, speedMult = 1): Gear | null {
  const r = rng.range(25, 33);
  const from = left + (left <= SHAFT_L ? r * 0.55 : r + EDGE);
  const to = right - (right >= SHAFT_R ? r * 0.55 : r + EDGE);
  if (to - from < PASS + r || right - left < PASS + r * 2 + EDGE) return null;
  const g = makeGear(rng, 'rail', (from + to) / 2, y, r);
  g.reach = (to - from) / 2;
  // As fast in the middle of the run as the depth says, and slower towards the ends.
  g.pace = Math.min((gearSpeed(depth) * speedMult) / g.reach, 3.1);
  placeGear(g);
  return g;
}

/** Gears for a row that has just been laid out. Its ledges are the last ones in `platforms`, from `first`. */
export function gearsForRow(
  rng: SeededRNG,
  platforms: readonly Platform[],
  first: number,
  props: readonly WorldProp[],
  y: number,
  depth: number,
  diff: DifficultyConfig,
  out: Gear[]
): void {
  const row = platforms.slice(first);
  const more = diff.laserChanceMult;
  if (rng.chance(chanceAt(depth, GEARS_FROM.rail, 0.13, 0.42) * more)) {
    const g = railGear(rng, holeIn(row), y + 12, depth, diff.platSpeedMult);
    if (g) {
      out.push(g);
      return;
    }
  }
  if (rng.chance(chanceAt(depth, GEARS_FROM.wall, 0.08, 0.24) * more)) {
    const side = rng.chance(0.5) ? SHAFT_L : SHAFT_R;
    const loot = props.some((o) => Math.abs(o.x - side) < 120 && Math.abs(o.y - y) < 60);
    if (!loot) out.push(makeGear(rng, 'wall', side, y - 54, rng.range(44, 58)));
    return;
  }
  const roof = row.find((o) => o.type === 'normal' && o.w > 128);
  if (roof && rng.chance(chanceAt(depth, GEARS_FROM.swing, 0.14, 0.34) * more)) {
    const g = makeGear(rng, 'swing', roof.x + roof.w / 2, roof.y + roof.h, 22);
    g.chain = 62;
    g.reach = 1.02;
    g.pace = Math.min(3.4, 1.9 + depth * 0.00035) * Math.sqrt(diff.platSpeedMult);
    placeGear(g);
    out.push(g);
  }
}
