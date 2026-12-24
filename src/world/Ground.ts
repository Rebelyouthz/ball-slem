import type { SeededRNG } from '../core/SeededRNG';
import type { Patch, PatchKind, Platform, PlatformType } from './Entities';

/**
 * What there is to land on. Every zone has its own mix, and pads that throw Vex up are rare in all
 * of them. Besides whole ledges there are patches: spikes, lava, acid or water on a part of a deck.
 */

/** A kind of ledge as the mix knows it: a plain type, or a type with something on it. */
type Ground = PlatformType | 'icetilt' | 'spikes' | 'water';

interface Mix {
  /** Metres down to which it goes. */
  until: number;
  /** Shares. They do not have to add up to anything. */
  of: Partial<Record<Ground, number>>;
  /** What lies in patches on otherwise plain decks here. */
  patches: Partial<Record<PatchKind, number>>;
}

export const MIXES: readonly Mix[] = [
  { until: 55, of: { normal: 82, moving: 18 }, patches: { spikes: 1 } },
  {
    until: 180,
    of: { normal: 32, moving: 19, crumble: 13, tipping: 10, rail: 9, spikes: 7, water: 7, lava: 3, poison: 3, bounce: 1.5 },
    patches: { spikes: 6, water: 2, lava: 1 },
  },
  {
    until: 350,
    of: { moss: 22, normal: 20, moving: 16, crumble: 11, tipping: 9, spikes: 9, poison: 6, water: 5, rail: 5, bounce: 1.5 },
    patches: { poison: 5, spikes: 5 },
  },
  {
    until: 800,
    of: { normal: 16, ice: 17, icetilt: 12, moving: 17, crumble: 11, spikes: 9, water: 8, rail: 6, poison: 3, bounce: 1.5 },
    patches: { spikes: 6, water: 3 },
  },
  {
    until: 1080,
    of: { normal: 14, poison: 17, moving: 18, crumble: 12, water: 11, tipping: 9, spikes: 9, icetilt: 4, lava: 4, bounce: 1.5 },
    patches: { poison: 6, spikes: 3, water: 2 },
  },
  {
    until: 1350,
    of: { water: 17, normal: 15, moving: 17, crumble: 16, spikes: 12, tipping: 9, rail: 8, poison: 5, bounce: 1.5 },
    patches: { spikes: 6, water: 4 },
  },
  {
    until: 1950,
    of: { lava: 18, moving: 18, crumble: 13, spikes: 13, normal: 12, rail: 8, tipping: 7, water: 4, icetilt: 3, bounce: 1.5 },
    patches: { lava: 6, spikes: 3 },
  },
  {
    until: 3000,
    of: { moving: 21, spikes: 14, crumble: 13, lava: 11, normal: 11, rail: 9, icetilt: 9, poison: 6, tipping: 6, water: 3, bounce: 1.5 },
    patches: { spikes: 5, lava: 4, poison: 2 },
  },
  {
    until: 3900,
    of: { crumble: 20, moving: 18, spikes: 15, poison: 11, tipping: 11, normal: 10, moss: 8, icetilt: 4, bounce: 1.5 },
    patches: { spikes: 6, poison: 3 },
  },
  {
    until: Infinity,
    of: { moving: 21, poison: 14, spikes: 14, crumble: 12, normal: 10, moss: 9, lava: 8, icetilt: 6, water: 3, tipping: 5, bounce: 1.5 },
    patches: { poison: 5, spikes: 5 },
  },
];

const mixAt = (depth: number): Mix => MIXES.find((m) => depth < m.until) ?? MIXES[MIXES.length - 1];

function draw<K extends string>(rng: SeededRNG, shares: Partial<Record<K, number>>, skip?: (k: K) => boolean): K {
  const list = (Object.entries(shares) as [K, number][]).filter(([k]) => !skip?.(k));
  let at = rng.next() * list.reduce((n, [, s]) => n + s, 0);
  for (const [k, s] of list) if ((at -= s) < 0) return k;
  return list[list.length - 1][0];
}

/** Nothing of it can be stood on. */
export const burns = (pl: Pick<Platform, 'type'>): boolean => pl.type === 'lava' || pl.type === 'poison';

/** Tilts under the one who stands on it. */
export const tilts = (pl: Pick<Platform, 'type' | 'tilts'>): boolean => pl.type === 'tipping' || !!pl.tilts;

/** Seconds the points show before spikes shoot out. */
export const SPIKE_WARN = 0.42;

/** How far out the spikes are, 0..1. Between 0 and 0.3 they only peek out and do no harm. */
export function spikeRise(p: Patch): number {
  if (p.rest <= 0) return 1;
  const t = p.t % (p.rest + SPIKE_WARN + p.out);
  if (t < p.rest) return Math.max(0, 1 - t / 0.12);
  if (t < p.rest + SPIKE_WARN) return 0.26;
  return Math.min(1, 0.26 + (t - p.rest - SPIKE_WARN) / 0.05);
}

/** Does the patch hurt right now? */
export const sharp = (p: Patch): boolean => p.kind !== 'water' && (p.kind !== 'spikes' || spikeRise(p) > 0.8);

/** Is `x` over the patch? `slack` px of the edge do not count, so a near miss is a miss. */
export function onPatch(pl: Platform, x: number, slack = 7): boolean {
  const p = pl.patch;
  return !!p && x > pl.x + p.rx + slack && x < pl.x + p.rx + p.w - slack;
}

export function makePatch(rng: SeededRNG, kind: PatchKind, rx: number, w: number, timed: boolean, depth: number): Patch {
  return {
    kind,
    rx,
    w,
    rest: timed ? Math.max(0.85, 1.7 - depth * 0.00022) : 0,
    out: 0.95,
    t: rng.range(0, 3),
  };
}

export interface GroundPick {
  type: PlatformType;
  /** Covers the whole ledge with it. */
  cover?: PatchKind;
  tilts?: boolean;
}

/** `safe` rules out ledges nobody can stand on. */
export function pickGround(rng: SeededRNG, depth: number, safe: boolean): GroundPick {
  const g = draw(rng, mixAt(depth).of, (k) => safe && (k === 'lava' || k === 'poison' || k === 'bounce'));
  if (g === 'icetilt') return { type: 'ice', tilts: true };
  if (g === 'spikes' || g === 'water') return { type: 'normal', cover: g };
  return { type: g };
}

/** Chance that a plain deck has a patch on one side. */
export const patchChance = (depth: number): number => (depth < 70 ? 0 : Math.min(0.42, 0.13 + depth * 0.00016));

/**
 * Puts a patch on one end of a deck, and returns which end it took: 0 left, 1 right. What is left
 * free is always wide enough to stand on.
 */
export function addPatch(rng: SeededRNG, pl: Platform, depth: number): 0 | 1 | null {
  const free = 78;
  const most = pl.w - free;
  if (most < 44) return null;
  const w = Math.min(most, pl.w * rng.range(0.36, 0.52));
  const side = rng.chance(0.5) ? 0 : 1;
  const kind = draw(rng, mixAt(depth).patches);
  pl.patch = makePatch(rng, kind, side === 0 ? 4 : pl.w - w - 4, w, false, depth);
  return side;
}

/** Spikes that come and go, or a trough full of water, from end to end. */
export function coverWith(rng: SeededRNG, pl: Platform, kind: PatchKind, depth: number): void {
  const edge = kind === 'water' ? 7 : 10;
  pl.patch = makePatch(rng, kind, edge, pl.w - edge * 2, kind === 'spikes', depth);
  pl.hasLaserGate = false;
}
