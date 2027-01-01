import { sfx } from '../../audio/AudioEngine';
import type { SoundName } from '../../audio/SoundBank';
import { fx } from '../../core/ParticlePool';
import { sheetOffset, sheetY, slime } from '../../core/SlimeDrops';
import { tr } from '../../i18n';
import { cam } from '../../rendering/Camera2D';
import type { Platform } from '../../world/Entities';
import type { Burst } from './Burst';

/** Something small, stupid and quite unnecessary, after he has come apart. Only for show. */
export type GagId = 'snack' | 'spider' | 'fetch' | 'coin' | 'gun' | 'blade' | 'cart' | 'rise' | 'words' | 'gripen' | 'jury' | 'lick' | 'dud' | 'skarv' | 'brows' | 'retake';

export interface Aftermath {
  id: GagId;
  /** 0 to 1 through it. */
  k: number;
  x: number;
  /** The floor it happens on. */
  floor: number;
  /** Where it comes in from: -1 left, 1 right. */
  side: number;
}

/** When it begins, in seconds after he came apart, and how long it takes. */
export const GAG = { from: 0.8, takes: 1.4, rare: 0.012 } as const;

type Beat = readonly [at: number, sound: SoundName, level?: number, rate?: number];
interface Def {
  id: GagId;
  /** Works without a floor. */
  air?: boolean;
  beats: readonly Beat[];
}

export const GAGS: readonly Def[] = [
  { id: 'snack', beats: [[0.05, 'crawler-call', 0.5], [0.42, 'vex-scratch', 0.4, 1.4], [0.55, 'crunch', 0.8], [0.72, 'gulp', 0.6]] },
  { id: 'spider', air: true, beats: [[0.05, 'spider-call', 0.5], [0.5, 'cling', 0.7], [0.62, 'whoop', 0.5]] },
  { id: 'fetch', beats: [[0.1, 'squelch', 0.4, 1.3], [0.3, 'squelch', 0.4, 1.4], [0.55, 'hit-soft', 0.7], [0.62, 'yelp', 0.5, 1.3]] },
  { id: 'coin', beats: [[0.02, 'coin', 0.7], [0.3, 'coin', 0.4, 1.2], [0.7, 'hit-soft', 0.6], [0.74, 'coin', 0.8, 1.4]] },
  { id: 'gun', air: true, beats: [[0.02, 'fall-scream', 0.25, 1.6], [0.4, 'land-metal', 0.8], [0.62, 'pistol', 0.9], [0.7, 'glass-break', 0.6]] },
  { id: 'blade', beats: [[0.02, 'whistle', 0.4], [0.36, 'disc', 0.9], [0.38, 'land-metal', 0.8], [0.5, 'vex-phew', 0.7]] },
  { id: 'cart', air: true, beats: [[0.02, 'fall-scream', 0.2, 1.4], [0.31, 'cart-crash', 0.9], [0.52, 'cart-land', 0.5], [0.72, 'bolts', 0.6]] },
  { id: 'rise', beats: [[0.05, 'stretch', 0.6], [0.4, 'vex-hum', 0.6], [0.72, 'vex-raspberry', 0.7]] },
  { id: 'words', beats: [[0.05, 'teeth', 0.7], [0.3, 'teeth', 0.6, 1.1], [0.42, 'vex-mumble', 0.7], [0.75, 'teeth', 0.5, 1.2]] },
  { id: 'gripen', air: true, beats: [[0.05, 'gripen-call', 0.6], [0.55, 'gasp', 0.7], [0.62, 'gripen-hurt', 0.6, 1.2]] },
  { id: 'jury', air: true, beats: [[0.08, 'drumroll', 0.4], [0.36, 'plate', 0.7], [0.5, 'plate', 0.7, 1.1], [0.64, 'plate', 0.7, 0.8], [0.76, 'crowd-aww', 0.6]] },
  { id: 'lick', beats: [[0.12, 'vex-lick', 0.8], [0.5, 'vex-lick', 0.8, 1.1], [0.8, 'vex-eww', 0.7]] },
  { id: 'dud', beats: [[0.02, 'roll', 0.6], [0.3, 'fuse-burn', 0.6], [0.6, 'vex-raspberry', 0.5, 1.5], [0.86, 'boss-boom', 0.8]] },
  { id: 'skarv', beats: [[0.1, 'step', 0.6], [0.24, 'step', 0.6, 1.1], [0.5, 'squelch', 0.7], [0.74, 'step', 0.6], [0.88, 'step', 0.6, 1.1]] },
  { id: 'brows', beats: [[0.3, 'hit-soft', 0.6, 1.2], [0.34, 'hit-soft', 0.6, 1.4], [0.45, 'grumble', 0.8]] },
  { id: 'retake', air: true, beats: [[0.05, 'wake-lamp', 1], [0.2, 'bell', 0.8], [0.6, 'plate', 0.8]] },
];
const DEF = new Map(GAGS.map((g) => [g.id, g]));

/** What is left in the bag. Nothing comes twice before everything has come once. */
let bag: GagId[] = [];

export function pickGag(air: boolean, luck = Math.random()): GagId {
  if (luck < GAG.rare) return 'retake';
  for (let turn = 0; turn < 2; turn++) {
    const at = bag.findIndex((id) => !air || DEF.get(id)!.air);
    if (at >= 0) return bag.splice(at, 1)[0];
    const fresh = GAGS.filter((g) => g.id !== 'retake' && !bag.includes(g.id)).map((g) => g.id);
    for (let i = fresh.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [fresh[i], fresh[j]] = [fresh[j], fresh[i]];
    }
    bag.push(...fresh);
  }
  return 'cart';
}

/** Whatever he lies on, or nothing if he came apart over a hole. */
function floorUnder(x: number, y: number, platforms: readonly Platform[]): number | null {
  let best = Infinity;
  for (const pl of platforms) {
    if (pl.broken) continue;
    const rx = sheetOffset(pl, x);
    if (rx < 26 || rx > pl.w - 26) continue;
    const top = sheetY(pl, rx);
    if (top > y - 6 && top < y + 130 && top < best) best = top;
  }
  return best === Infinity ? null : best;
}

export function beginAftermath(b: Burst, platforms: readonly Platform[]): Aftermath {
  const floor = floorUnder(b.x, b.y, platforms);
  return { id: pickGag(floor === null), k: 0, x: b.x, floor: floor ?? b.y + 34, side: Math.random() < 0.5 ? -1 : 1 };
}

/** Somebody has hold of an eye. It goes where they go. */
function hold(b: Burst, x: number, y: number): void {
  const e = b.eyes[0];
  if (!e) return;
  e.held = true;
  e.still = false;
  e.rest = undefined;
  e.x = x;
  e.y = y;
}

export const ease = (k: number): number => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
export const part = (k: number, from: number, to: number): number => Math.max(0, Math.min(1, (k - from) / (to - from)));

/** Where the one that comes walking is: in, a look, and out the same way. Also used by the picture. */
export const walk = (a: Aftermath): number => a.x + a.side * (14 + 170 * (1 - ease(part(a.k, 0, 0.38)) + ease(part(a.k, 0.66, 1))));
/** How far down its thread the spider is, over the floor. */
export const thread = (a: Aftermath): number => a.floor - 22 - 330 * (1 - ease(part(a.k, 0, 0.46)) + ease(part(a.k, 0.58, 0.95)));

export function stepAftermath(b: Burst, a: Aftermath): void {
  const was = a.k;
  a.k = Math.min(1, (b.t - GAG.from) / GAG.takes);
  if (a.k <= 0) return;
  const on = (at: number): boolean => was < at && a.k >= at;
  for (const [at, sound, level = 0.7, rate = 1] of DEF.get(a.id)!.beats) if (on(at)) sfx.sound(sound, a.x, level, rate);
  const say = (at: number, text: string, y = -62, color = '#eafff4', size = 17) => {
    if (on(at)) fx.spawnText(a.x, a.floor + y, text, color, size);
  };
  if (a.id === 'snack' && a.k > 0.55) hold(b, walk(a) - a.side * 20, a.floor - 12);
  else if (a.id === 'spider' && a.k > 0.5) hold(b, a.x, thread(a) + 20);
  else if (a.id === 'fetch') {
    const e = b.eyes[0];
    if (e && a.k < 0.55) hold(b, a.x - a.side * 12, a.floor - 9);
    else if (e && on(0.55)) {
      // Not that one.
      Object.assign(e, { held: false, vx: -a.side * 420, vy: -330 });
    }
  } else if (a.id === 'coin' && on(0.74)) fx.spawnParticles(a.x - a.side * 52, a.floor - 12, 7, '#ffd76a', 130, 2.6, 200, false, null, Math.PI * 2, true);
  else if (a.id === 'gun' && on(0.62)) {
    cam.addTrauma(0.35);
    fx.spawnParticles(a.x + a.side * 40, a.floor - 14, 9, '#ffc46b', 260, 3, 60, false, a.side > 0 ? 0 : Math.PI, 0.5, true);
  } else if (a.id === 'blade' && on(0.37)) {
    cam.addTrauma(0.4);
    for (let i = 0; i < 6; i++) slime.spawn(a.x + 20 * a.side, a.floor - 3, (Math.random() - 0.5) * 240, -80 - Math.random() * 120, 1.6 + Math.random() * 1.6);
  } else if (a.id === 'rise') say(0.62, tr`Näe.`, -78);
  else if (a.id === 'words') say(0.42, tr`… sa jag ju.`, -54);
  else if (a.id === 'gripen') say(0.55, '!', -128, '#ffd76a', 30);
  else if (a.id === 'skarv') say(0.56, tr`Tack.`, -112, '#ffd9a0');
  else if (a.id === 'dud' && on(0.86)) {
    cam.addTrauma(0.6);
    fx.spawnShockwave(a.x + a.side * 30, a.floor - 14, '#ffb04a', 120);
    fx.spawnParticles(a.x + a.side * 30, a.floor - 14, 18, '#ff9a3c', 330, 4.4, 200, false, null, Math.PI * 2, true);
    for (const e of b.eyes) Object.assign(e, { held: false, still: false, rest: undefined, vx: -a.side * (180 + Math.random() * 220), vy: -520 - Math.random() * 160 });
  } else if (a.id === 'retake') {
    say(0.2, tr`Klipp!`, -120, '#ffffff', 30);
    say(0.5, tr`Vi tar om det.`, -84, '#ffd76a', 18);
  }
}
