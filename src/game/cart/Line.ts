/** What stands along the ore line, and where. Everything is px along the rail. */
export type ThingKind = 'beam' | 'log' | 'crates' | 'gear' | 'boulder' | 'tnt' | 'bat' | 'coin' | 'gap' | 'roof' | 'lamps' | 'horn' | 'barrel' | 'goat' | 'bones' | 'rock' | 'bats' | 'steam' | 'green' | 'red' | 'smile' | 'ring';
export type Need = 'jump' | 'duck' | 'out' | 'lane' | 'shoot';

export interface Thing {
  kind: ThingKind;
  s: number;
  /** How long it is along the rail, for gaps and roofs. */
  w: number;
  /** Which track, seen from the front: -1, 0, 1. */
  lane: number;
  /** Height over the rail, for coins. */
  up: number;
  hp: number;
  /** Seconds since it was hit, taken or passed. */
  gone: number;
  hurt: number;
  /** Points: the track they lie on, and the one they lead to when the sign is green. */
  from?: number;
  to?: number;
}

export interface Bump {
  at: number;
  w: number;
  h: number;
}

export interface Leg {
  id: 'station' | 'hill' | 'danger' | 'bridge' | 'coaster' | 'drop' | 'ice' | 'wheel' | 'pit';
  view: 'side' | 'front';
  /** px a second on the flat. */
  speed: number;
  length: number;
  things: Thing[];
  bumps: readonly Bump[];
  /** Where the ride goes on after a crash. */
  saves: readonly number[];
}

const NEEDS: Partial<Record<ThingKind, Need>> = { beam: 'duck', log: 'duck', bat: 'duck', rock: 'duck', smile: 'duck', bats: 'duck', crates: 'jump', gear: 'jump', boulder: 'jump', gap: 'jump', tnt: 'jump', roof: 'out' };
/** What saves Vex from it. Seen from the front everything on the track itself can be driven around. */
export const needOf = (t: Thing, view: Leg['view']): Need | null => (view === 'front' && (t.kind === 'gear' || t.kind === 'barrel' || t.kind === 'goat') ? 'lane' : view === 'front' && t.kind === 'red' && t.to !== undefined ? 'shoot' : NEEDS[t.kind] ?? null);

export const HP: Partial<Record<ThingKind, number>> = { crates: 2, tnt: 1, bat: 1, barrel: 2, bats: 2, red: 1 };
/** How high what stands on the rail is. The cart has to be over that. */
export const TALL: Partial<Record<ThingKind, number>> = { crates: 46, gear: 40, boulder: 54, tnt: 40 };
/** The lower edge of what hangs down. A Vex that sits up is higher than that, and a puddle is not. */
export const LOW = 98;
/** The top of the long roof: a path for whoever has left the cart. */
export const ROOF = 132;

const put = (kind: ThingKind, s: number, more: Partial<Thing> = {}): Thing => ({ kind, s, w: 0, lane: 0, up: 0, hp: HP[kind] ?? 0, gone: 0, hurt: 0, ...more });
/** A row of coins, flat or in an arc over something. */
const coins = (s: number, n: number, up: number, arc = 0, lane = 0, step = 44): Thing[] =>
  Array.from({ length: n }, (_, i) => put('coin', s + i * step, { up: up + Math.sin(((i + 0.5) / n) * Math.PI) * arc, lane }));
/** How long the rails take from one track to the next. */
export const POINTS = 460;
/** A sign between two tracks. Shoot it, and the rails lead over. */
const points = (s: number, from: number, to: number): Thing => put('red', s, { lane: (from + to) / 2, from, to });
const over = (s: number): Thing[] => coins(s - 88, 5, 96, 74);

export const heightAt = (leg: Leg, s: number): number => {
  let h = 0;
  for (const b of leg.bumps) {
    const k = (s - b.at) / b.w;
    if (k > -1 && k < 1) h += b.h * (0.5 + 0.5 * Math.cos(k * Math.PI));
  }
  return h;
};

export const LEGS: readonly (() => Leg)[] = [
  () => ({ id: 'station', view: 'side', speed: 0, length: 260, bumps: [], saves: [0], things: [] }),
  // Learning to duck from the last passenger, and to jump from the rail that is missing.
  () => ({
    id: 'hill', view: 'side', speed: 400, length: 11800, saves: [0, 3300, 6500, 9300],
    bumps: [{ at: 2700, w: 700, h: 90 }, { at: 5600, w: 900, h: -120 }, { at: 8300, w: 700, h: 130 }, { at: 10600, w: 900, h: -90 }],
    things: [
      put('lamps', 300), ...coins(620, 5, 84), put('beam', 1300), ...coins(1420, 4, 40), put('lamps', 1700), put('beam', 2150), put('crates', 2850), ...over(2850),
      put('gap', 3700, { w: 130 }), ...over(3765), put('lamps', 4100), put('log', 4600), put('crates', 5150), ...over(5150), put('beam', 5700), put('horn', 6000),
      put('gap', 6800, { w: 170 }), ...over(6885), put('bat', 7350), put('bat', 7480), put('tnt', 8000), ...over(8000), put('lamps', 8250), put('beam', 8700), put('gear', 9050),
      put('gap', 9650, { w: 180 }), ...over(9740), put('log', 10200), put('log', 10420), put('crates', 10950), ...over(10950), ...coins(11250, 8, 84),
    ],
  }),
  // Eight doors, and then the dark.
  () => ({
    id: 'danger', view: 'front', speed: 640, length: 17600, bumps: [], saves: [0, 4900, 9100, 13400],
    things: [
      put('bones', 700, { lane: -2.1 }), ...coins(900, 4, 0, 0, 0, 150), points(1750, 0, 1), put('barrel', 2500), ...coins(2300, 4, 0, 0, 1, 150),
      put('smile', 3500), ...coins(3900, 3, 0, 0, 1, 150), points(3850, 0, -1), put('gear', 4400, { lane: 1 }), put('gear', 4400), ...coins(4200, 4, 0, 0, -1, 150),
      put('rock', 5500), put('goat', 6300, { lane: -1 }), points(6420, 0, 1), put('barrel', 6900, { lane: 0 }), put('barrel', 6900, { lane: -1 }), ...coins(6700, 4, 0, 0, 1, 150), put('bats', 7900),
      put('gear', 8600, { lane: 1 }), put('steam', 8600, { lane: 0 }), ...coins(8500, 4, 0, 0, 0, 150), points(9120, 0, 1), put('gear', 9600, { lane: 0 }), put('gear', 9600, { lane: -1 }), put('smile', 10300), put('barrel', 10900, { lane: 1 }), ...coins(10700, 4, 0, 0, 0, 150),
      put('bats', 11800), put('goat', 12400, { lane: 0 }), put('goat', 12700, { lane: 1 }), ...coins(12500, 5, 0, 0, -1, 150), points(13200, -1, 0), put('gear', 13900, { lane: -1 }), put('gear', 13900, { lane: 1 }), ...coins(13800, 5, 0, 0, 0, 150), put('rock', 14900), points(15010, 0, -1), put('barrel', 15500, { lane: 0 }), put('barrel', 15500, { lane: 1 }), ...coins(15300, 5, 0, 0, -1, 150), put('smile', 16400),
    ],
  }),
  // Nothing at all. That is the point.
  () => ({ id: 'bridge', view: 'side', speed: 250, length: 6400, bumps: [], saves: [0], things: [put('lamps', 500), put('lamps', 1700), put('lamps', 2900), put('lamps', 4100), put('lamps', 5300)] }),
  // All of it at once, with company.
  () => ({
    id: 'coaster', view: 'side', speed: 480, length: 20400, saves: [0, 3400, 6900, 10600, 14300, 17250],
    bumps: [{ at: 1500, w: 800, h: 190 }, { at: 3450, w: 700, h: -150 }, { at: 6300, w: 700, h: 210 }, { at: 9300, w: 900, h: -190 }, { at: 12950, w: 520, h: 200 }, { at: 15500, w: 800, h: -210 }, { at: 19500, w: 780, h: 180 }],
    things: [
      ...coins(500, 6, 84), put('crates', 1200), ...over(1200), put('beam', 1850), put('gap', 2500, { w: 200 }), ...over(2600), put('beam', 3150), put('lamps', 3300),
      put('roof', 4300, { w: 760 }), ...coins(4420, 10, ROOF + 46, 0, 0, 58), put('tnt', 5700), ...over(5700), put('log', 6300), put('gap', 7300, { w: 210 }), ...over(7405), put('bat', 7900), put('bat', 8030), put('gear', 8500),
      put('roof', 9300, { w: 980 }), ...coins(9420, 14, ROOF + 46, 0, 0, 58), put('crates', 11100), put('beam', 11560), put('gap', 12100, { w: 220 }), ...over(12210), put('tnt', 13000), put('tnt', 13090), put('log', 13600), put('boulder', 14100),
      put('roof', 14900, { w: 620 }), ...coins(15020, 8, ROOF + 46, 0, 0, 58), put('gap', 16400, { w: 230 }), ...over(16515), put('beam', 17060), put('crates', 17700), ...over(17700), put('gap', 18300, { w: 190 }), put('beam', 18940), put('gear', 19480), ...coins(19640, 10, 84),
    ],
  }),
  () => ({ id: 'drop', view: 'side', speed: 0, length: 1, bumps: [], saves: [0], things: [] }),
  () => ({ id: 'ice', view: 'front', speed: 820, length: 5200, bumps: [], saves: [0], things: [...coins(500, 5, 0, 0, 0, 160), ...coins(1500, 5, 0, 0, -1, 160), ...coins(2500, 5, 0, 0, 1, 160), ...coins(3500, 6, 0, 0, 0, 160)] }),
  () => ({ id: 'wheel', view: 'side', speed: 0, length: 1, bumps: [], saves: [0], things: [] }),
];
