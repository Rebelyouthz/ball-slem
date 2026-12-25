import type { LandingGrade } from '../../game/Landing';
import type { Mood } from './Face';

/**
 * What Vex does with the body right after touching down. One piece of acting for every grade, from
 * flat as a pancake to a bow. Everything is a curve over the length of the stance, so nothing here
 * costs anything while it is not used.
 */
export type StanceId = 'flat' | 'faceplant' | 'totter' | 'balance' | 'skid' | 'squat' | 'handplant' | 'hero' | 'star';

/** Pairs of time (0..1) and value. */
type Curve = readonly number[];

export interface Stance {
  /** Seconds. */
  time: number;
  /** Times the height of the body. */
  sink: Curve;
  /** Leans the top sideways, forwards is positive. */
  lean: Curve;
  /** Turns what is on the body, radians, forwards is positive. */
  turn: Curve;
  /** Full turns around the upright axis. */
  twist?: Curve;
  /** The free hand, in body radii from the middle. x is outwards. */
  freeX: Curve;
  freeY: Curve;
  /** The hand with the weapon, the same way. */
  gunX: Curve;
  gunY: Curve;
  /** 0 open, 1 a fist. */
  grip: number;
  /** 0..1, the weapon points up and out instead of where it aims. */
  show: Curve;
  /** The hands shake this much, in radii. */
  shake?: number;
  /** One of these is picked every time, and played in order through the stance. */
  faces: readonly (readonly Mood[])[];
}

export const STANCES: Record<StanceId, Stance> = {
  // Spread out over the rock. Peels loose, wobbles and shakes it off.
  flat: {
    time: 1.3,
    sink: [0, 0.4, 0.42, 0.42, 0.62, 0.62, 0.78, 1.2, 0.9, 0.93, 1, 1],
    lean: [0, 0, 0.5, 0, 0.66, -0.2, 0.8, 0.22, 0.92, -0.1, 1, 0],
    turn: [0, 0.35, 0.45, 0.4, 0.66, -0.3, 0.82, 0.22, 1, 0],
    freeX: [0, 1.9, 0.45, 1.85, 0.62, 1.1, 0.8, 0.75, 1, 1],
    freeY: [0, 0.8, 0.45, 0.85, 0.62, 0.8, 0.8, -0.75, 1, 0.3],
    gunX: [0, 1.9, 0.45, 1.85, 0.62, 1.15, 1, 1.1],
    gunY: [0, 0.8, 0.45, 0.85, 0.62, 0.75, 1, 0.2],
    grip: 0,
    show: [0, 0, 1, 0],
    shake: 0.03,
    faces: [['dizzy', 'dazed', 'sob'], ['hurt', 'dizzy', 'angry'], ['shock', 'dazed', 'weary']],
  },
  // Over the feet and onto the nose. Comes up rubbing the head.
  faceplant: {
    time: 1,
    sink: [0, 0.6, 0.3, 0.56, 0.5, 0.72, 0.68, 1.12, 1, 1],
    lean: [0, 0.2, 0.3, 0.42, 0.55, 0.1, 0.72, -0.18, 1, 0],
    turn: [0, 0.2, 0.14, 1.05, 0.42, 1, 0.66, -0.28, 0.84, 0.1, 1, 0],
    freeX: [0, 1.4, 0.4, 1.35, 0.6, 0.62, 0.9, 0.62, 1, 0.9],
    freeY: [0, 0.8, 0.4, 0.85, 0.6, -0.95, 0.9, -0.95, 1, 0],
    gunX: [0, 1.4, 0.5, 1.3, 1, 1.1],
    gunY: [0, 0.6, 0.5, 0.8, 1, 0.2],
    grip: 0.15,
    show: [0, 0, 1, 0],
    shake: 0.1,
    faces: [['wince', 'crosseyed', 'dazed'], ['hurt', 'dazed', 'phew'], ['crosseyed', 'wince', 'angry']],
  },
  // On the feet, but only just: the arms go round and round.
  totter: {
    time: 0.95,
    sink: [0, 0.68, 0.2, 1.06, 0.45, 0.92, 0.7, 1.03, 1, 1],
    lean: [0, 0.1, 0.16, 0.5, 0.36, -0.44, 0.55, 0.3, 0.74, -0.16, 1, 0],
    turn: [0, 0, 0.16, 0.34, 0.36, -0.32, 0.55, 0.2, 0.74, -0.1, 1, 0],
    freeX: [0, 1.3, 0.14, 1.5, 0.28, 0.9, 0.42, 1.5, 0.56, 0.9, 0.7, 1.35, 1, 1],
    freeY: [0, 0.2, 0.14, -0.5, 0.28, -1.05, 0.42, 0.3, 0.56, -0.95, 0.7, 0.1, 1, 0.4],
    gunX: [0, 1.3, 0.14, 0.9, 0.28, 1.5, 0.42, 0.9, 0.56, 1.5, 0.7, 1.2, 1, 1.1],
    gunY: [0, 0.2, 0.14, -1, 0.28, 0.2, 0.42, -0.9, 0.56, 0.1, 0.7, -0.4, 1, 0.2],
    grip: 0,
    show: [0, 0, 0.2, 0.5, 0.7, 0.3, 1, 0],
    faces: [['shock', 'scared', 'phew'], ['strain', 'puffed', 'phew'], ['wow', 'crosseyed', 'cheeky']],
  },
  // The head sails downhill. One frantic grab, an overcorrection, then a poker face.
  balance: {
    time: .78,
    sink: [0, .54, .17, .7, .33, 1.16, .52, .87, .72, 1.07, 1, 1],
    lean: [0, 0, .19, .48, .33, .36, .51, -.32, .72, .12, 1, 0],
    turn: [0, .08, .22, .45, .35, .29, .55, -.29, .76, .07, 1, 0],
    freeX: [0, 1.48, .22, 1.08, .37, .74, .55, 1.56, .8, 1.12, 1, 1],
    freeY: [0, .43, .22, -.82, .37, -1.32, .55, .28, .76, -.4, 1, .3],
    gunX: [0, 1.42, .24, 1.67, .48, .88, .66, 1.28, 1, 1.1],
    gunY: [0, .31, .23, .6, .48, -.64, .69, .16, 1, .2],
    grip: .16,
    show: [0, 0, 1, 0],
    faces: [['shock', 'crosseyed', 'smug'], ['grit', 'goofy', 'cool'], ['puffed', 'scared', 'cheeky']],
  },
  // The feet catch the moving deck first. The face arrives a fraction later.
  skid: {
    time: .64,
    sink: [0, .56, .25, .71, .49, 1.21, .71, .92, 1, 1],
    lean: [0, .08, .19, .58, .36, .34, .56, -.23, .76, .09, 1, 0],
    turn: [0, .04, .2, .28, .41, .12, .57, -.22, .79, .07, 1, 0],
    freeX: [0, 1.34, .21, 1.72, .4, 1.46, .59, .86, .8, 1.16, 1, 1],
    freeY: [0, .28, .25, .68, .47, .28, .59, -.86, .79, -.23, 1, .3],
    gunX: [0, 1.48, .25, 1.57, .5, 1.02, .76, 1.19, 1, 1.1],
    gunY: [0, .13, .26, -.28, .5, .45, .71, -.16, 1, .2],
    grip: .63,
    show: [0, 0, 1, 0],
    faces: [['wince', 'puffed', 'phew'], ['strain', 'wow', 'proud'], ['shock', 'dazed', 'goofy']],
  },
  // Deep down in the knees with the arms out, and up again.
  squat: {
    time: 0.62,
    sink: [0, 0.58, 0.28, 0.66, 0.55, 1.12, 0.8, 0.97, 1, 1],
    lean: [0, 0, 1, 0],
    turn: [0, 0, 1, 0],
    freeX: [0, 1.45, 0.3, 1.4, 0.6, 1.2, 1, 1],
    freeY: [0, -0.1, 0.3, 0.1, 0.6, -0.3, 1, 0.3],
    gunX: [0, 1.45, 0.3, 1.4, 1, 1.1],
    gunY: [0, -0.1, 0.3, 0.1, 1, 0.2],
    grip: 0.1,
    show: [0, 0, 1, 0],
    faces: [['strain', 'content'], ['puffed', 'phew'], ['focus', 'happy'], ['grit', 'cheeky']],
  },
  // A hand in the rock and the weapon out behind.
  handplant: {
    time: 0.8,
    sink: [0, 0.54, 0.36, 0.6, 0.6, 1.14, 0.82, 0.97, 1, 1],
    lean: [0, 0.18, 0.36, 0.22, 0.62, -0.1, 1, 0],
    turn: [0, 0.16, 0.36, 0.2, 0.62, -0.12, 1, 0],
    freeX: [0, 1.05, 0.38, 1.05, 0.62, 1.1, 0.8, 1.05, 1, 1],
    freeY: [0, 0.95, 0.38, 0.95, 0.62, -0.7, 0.8, -0.8, 1, 0.3],
    gunX: [0, 1.4, 0.4, 1.5, 1, 1.1],
    gunY: [0, -0.5, 0.4, -0.75, 1, 0.2],
    grip: 0.2,
    show: [0, 0.6, 0.4, 1, 0.7, 0.6, 1, 0],
    faces: [['grit', 'cocky', 'smug'], ['fierce', 'cool'], ['focus', 'cheeky', 'proud'], ['strain', 'goofy']],
  },
  // One fist down, the other hand high, and nobody moves. Then up, slowly.
  hero: {
    time: 1.05,
    sink: [0, 0.46, 0.44, 0.52, 0.64, 1.2, 0.82, 0.98, 1, 1],
    lean: [0, 0.1, 0.44, 0.12, 0.66, -0.12, 1, 0],
    turn: [0, 0.22, 0.44, 0.24, 0.6, -0.14, 1, 0],
    freeX: [0, 0.5, 0.44, 0.5, 0.62, 1.05, 0.86, 1.1, 1, 1],
    freeY: [0, 1, 0.44, 1, 0.62, -0.95, 0.86, -0.9, 1, 0.2],
    gunX: [0, 1.35, 0.44, 1.35, 0.66, 1.1, 1, 1.1],
    gunY: [0, -0.9, 0.44, -0.95, 0.66, -0.9, 1, 0.2],
    grip: 1,
    show: [0, 1, 0.8, 1, 1, 0],
    faces: [['focus', 'cool', 'stars'], ['grit', 'smug', 'triumph'], ['fierce', 'evil', 'proud'], ['cool', 'starry', 'cheeky']],
  },
  // All the way down, all the way up, once around with both arms in the air, and a bow.
  star: {
    time: 1.45,
    sink: [0, 0.4, 0.16, 0.44, 0.34, 1.34, 0.56, 1.02, 0.7, 1.14, 0.86, 0.8, 1, 1],
    lean: [0, 0, 0.72, 0, 0.86, 0.3, 1, 0],
    turn: [0, 0, 0.72, 0, 0.86, 0.34, 1, 0],
    twist: [0, 0, 0.18, 0, 0.56, 1, 1, 1],
    freeX: [0, 0.9, 0.16, 0.9, 0.34, 0.9, 0.56, 1.15, 0.72, 0.95, 0.86, 0.35, 1, 1],
    freeY: [0, 0.95, 0.16, 0.95, 0.34, -1.35, 0.56, -1.05, 0.72, -1.3, 0.86, 0.35, 1, 0.3],
    gunX: [0, 0.9, 0.16, 0.9, 0.34, 0.9, 0.72, 1.15, 0.86, 1.6, 1, 1.1],
    gunY: [0, 0.9, 0.16, 0.9, 0.34, -1.3, 0.72, -1.15, 0.86, -0.3, 1, 0.2],
    grip: 0.5,
    show: [0, 0.4, 0.3, 1, 0.86, 1, 1, 0],
    faces: [['grit', 'starry', 'bliss'], ['focus', 'triumph', 'love'], ['shock', 'stars', 'goofy'], ['evil', 'rich', 'smug'], ['grit', 'whee', 'yum']],
  },
};

/** What a grade looks like. */
export const STANCE_OF: Record<LandingGrade, StanceId> = {
  dead: 'flat',
  awful: 'flat',
  bad: 'faceplant',
  okay: 'totter',
  good: 'squat',
  great: 'handplant',
  perfect: 'hero',
  amazing: 'star',
};

/** The value of a curve at `t`, gliding softly from one point to the next. */
export function along(c: Curve, t: number): number {
  if (t <= c[0]) return c[1];
  for (let i = 2; i < c.length; i += 2) {
    if (t > c[i]) continue;
    const u = (t - c[i - 2]) / Math.max(1e-4, c[i] - c[i - 2]);
    return c[i - 1] + (c[i + 1] - c[i - 1]) * u * u * (3 - 2 * u);
  }
  return c[c.length - 1];
}
