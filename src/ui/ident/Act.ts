import type { Mood } from '../../rendering/vex/Face';

/**
 * Seconds from the start. The blow, the leap, the hit and the fall are the same moments as in the sound, which
 * tools/sound/ident.py puts together from these numbers.
 */
export const CUE = {
  blow: 1.25, enamel: 1.7, full: 2.75, accent: 2.2,
  enter: 2.3, land: 2.62, stop: 2.98, leap: 3.42, hit: 3.78, spun: 5, thud: 5.62,
  slime: 5.68, cover: 6.2, swell: 6.72, lift: 7.2, end: 8,
} as const;

/** Vex and the logo at one moment. Lengths are shares of the logo's width, heights go up from the floor. */
export interface Pose {
  /** Turned around itself, tipped towards the viewer, and leaning to the side. */
  yaw: number;
  fall: number;
  roll: number;
  /** Pushed away by the hit. */
  push: number;
  /** How far the slime has run over it from where Vex hit. */
  goo: number;
  seen: boolean;
  /** Sits on the logo and goes wherever it goes. */
  stuck: boolean;
  x: number;
  y: number;
  wide: number;
  tall: number;
  turn: number;
  /** Nearer is bigger. */
  near: number;
  mood: Mood | null;
}

const { PI, sin, cos, exp, max, min } = Math;
const clamp = (v: number): number => max(0, min(1, v));
const part = (a: number, b: number, v: number): number => clamp((v - a) / (b - a));
const ease = (a: number, b: number, v: number): number => {
  const k = part(a, b, v);
  return k * k * (3 - 2 * k);
};

/** Where Vex lands the first time, and where the leap starts. */
const FIRST = 0.07;
const SPOT = 0.2;
const TURNS = 2;

/** Bounces in from the left, looks up, gets an idea, and jumps. `edge` is where the picture ends to the left, `middle` how high the logo's middle hangs. */
export function pose(t: number, edge: number, middle: number, out: Pose): Pose {
  Object.assign(out, { yaw: 0, fall: 0, roll: 0, push: 0, goo: 0, seen: t >= CUE.enter, stuck: false, y: 0, wide: 1, tall: 1, turn: 0, near: 1.1, mood: 'whee' });
  if (t < CUE.land) {
    const k = part(CUE.enter, CUE.land, t);
    out.x = edge + (FIRST - edge) * k;
    out.y = 0.2 * (1 - k * k);
    out.tall = 1.12;
    out.turn = -0.5 + k * 0.6;
  } else if (t < CUE.leap) {
    const second = t >= CUE.stop;
    const since = t - (second ? CUE.stop : CUE.land);
    const k = part(CUE.land, CUE.stop, t);
    out.x = FIRST + (SPOT - FIRST) * k;
    out.y = 4 * k * (1 - k) * 0.11;
    const jelly = exp(-since * 9) * cos(since * 27) * (second ? 0.4 : 0.34);
    // Down it goes before the leap, further and further, and trembles at the bottom.
    const wind = ease(3.14, 3.36, t);
    out.tall = (1 - jelly) * (1 - wind * 0.44) + (wind > 0.9 ? sin(t * 130) * 0.018 : 0);
    out.turn = wind * 0.12;
    out.mood = !second ? 'whee' : t < 3.16 ? 'wow' : 'evil';
  } else if (t < CUE.hit) {
    const k = part(CUE.leap, CUE.hit, t);
    out.x = SPOT + (0.5 - SPOT) * k;
    out.y = (middle - 0.07) * k + 4 * k * (1 - k) * 0.1;
    out.tall = 1.34 - k * 0.2;
    out.turn = 0.65 - k * 0.5;
    out.near = 1.1 + sin(k * PI) * 0.5;
    out.mood = 'rush';
  } else {
    const since = t - CUE.hit;
    const jelly = exp(-since * 4.6) * cos(since * 26);
    out.stuck = true;
    out.x = 0.5;
    out.y = 0.46;
    out.tall = 0.74 - jelly * 0.34;
    out.near = 1.12;
    out.turn = sin(since * 9) * 0.1 * exp(-since * 2);
    out.goo = 1.9 * (1 - (1 - part(CUE.hit, CUE.hit + 0.75, t)) ** 2.2);
    out.push = exp(-since * 5) * cos(since * 14);
    out.yaw = TURNS * 2 * PI * (1 - (1 - part(CUE.hit, CUE.spun, t)) ** 2.3);
    // Like a coin on a table: it sways more and more, leans back, and comes down.
    out.roll = sin((t - 4.4) * 15) * 0.075 * ease(4.35, 5, t) * (1 - ease(5.05, 5.3, t));
    out.fall = -0.13 * ease(4.9, 5.14, t) * (1 - ease(5.14, 5.3, t)) + 1.5 * part(5.14, CUE.thud, t) ** 2.7;
    out.mood = since < 0.16 ? 'hurt' : t < 4.95 ? 'dizzy' : 'shock';
    out.seen = t < CUE.thud;
  }
  out.wide = max(0.45, out.tall) ** -0.62;
  return out;
}

export const standing = (): Pose => pose(0, 0, 0.3, {} as Pose);
