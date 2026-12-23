import { SPOT_ON, type Grade } from './Timing';

/**
 * How far Vex can fall. Slime takes a drop of a few rows as if it was nothing. Further than that the
 * ground wins, unless the jump button is pressed right as Vex touches down and the fall turns into a
 * roll. A bounce, the rope, a dash to the side or a kick off a wall starts the count over.
 *
 * Plain functions without the rest of the game, so the rules can be tested by themselves.
 */
export const DROP = {
  /** px without any harm: three rows of ledges. */
  soft: 345,
  /** From here Vex starts to worry. */
  warn: 235,
  /** Slower than this is no fall at all. */
  calm: 200,
} as const;

/** Seconds that have to pass between two presses, or the second does not count: hammering is no timing. */
export const HAMMER = 0.36;

/** What a landing costs that was not timed. Just past the limit it stings, a few rows further it is a crash. `reach` is how much further Vex can fall than in the beginning. */
export function crashDamage(drop: number, depth: number, reach = 1): number {
  const over = drop - DROP.soft * reach;
  if (over <= 0) return 0;
  return (34 + over * 0.62) * (1 + depth * 0.0004);
}

/** 0 safe, 1 at the limit, up to 2: how far into danger a fall is, for everything that shows it. */
export function dropDanger(drop: number, reach = 1): number {
  const warn = DROP.warn * reach;
  if (drop <= warn) return 0;
  return Math.min(2, (drop - warn) / (DROP.soft * reach - warn));
}

/** 0 no try, 2 in time, 3 right on the ground. `brace` is what is left of the press, out of `window`. */
export function gradeLanding(brace: number, window: number): Grade {
  if (brace <= 0) return 0;
  return window - brace <= SPOT_ON ? 3 : 2;
}
