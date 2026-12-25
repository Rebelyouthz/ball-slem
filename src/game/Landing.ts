/**
 * How far Vex can fall, and how to come out of it whole. Slime takes a drop of a few rows as if it was
 * nothing. From further up the landing has to be played: the stick up just before the ground and down
 * again in the same moment as Vex hits it. Any height can be landed that way, but the higher it is the
 * less time there is. A bounce, the rope, a dash to the side or a kick off a wall starts the count over.
 *
 * Plain rules without the rest of the game, so they can be tested by themselves.
 */
export const DROP = {
  /** px without any harm: three rows of ledges. */
  soft: 345,
  /** From here Vex starts to worry. */
  warn: 235,
  /** Slower than this is no fall at all. */
  calm: 200,
} as const;

/** How well a long fall was landed, from the worst to the best. */
export const LANDINGS = ['dead', 'awful', 'bad', 'okay', 'good', 'great', 'perfect', 'amazing'] as const;
export type LandingGrade = (typeof LANDINGS)[number];
export const rankOf = (g: LandingGrade): number => LANDINGS.indexOf(g);

/** What gave the timing away: right, too early, too late, never caught, only the button, never tried. */
export type Slip = 'none' | 'early' | 'late' | 'uncaught' | 'button' | 'untried';

export interface Verdict {
  grade: LandingGrade;
  /** 0..1 of what the fall costs. */
  pain: number;
  slip: Slip;
  /** Both sticks up: the landing turns into a jump. */
  spring: boolean;
}

/** Seconds between two tries, or the second does not count: hammering is no timing. */
export const HAMMER = 0.32;
/** The ground waits this long for a hand that comes late. */
export const LATE = 0.11;
/** How long before the ground the stick may go up, for a fall at the limit. */
const LEAD = 0.62;
/** The jump button alone never saves more than this. */
export const BUTTON_SAVES = 0.5;
/** Shares of the window. Up to the first is amazing, then perfect, great, good, okay and bad. */
const STEPS = [0.2, 0.42, 0.72, 1, 1.4, 2] as const;

/** How far past the limit a fall is. 1 is right at it. */
export const heightOf = (drop: number, reach = 1): number => drop / (DROP.soft * reach);

/** What is left of the time to act: all of it at the limit, half of it from very high up. */
export const tightness = (height: number): number => Math.max(0.5, 1 / (1 + 0.2 * Math.max(0, height - 1)));

/** Seconds before the ground from which the stick may go up. */
export const leadTime = (height: number): number => LEAD * (0.55 + 0.45 * tightness(height));

/** Share of all health a fall costs that was not landed. Twice and a half the limit is all there is. */
export function crashShare(drop: number, reach = 1): number {
  const height = heightOf(drop, reach);
  return height <= 1 ? 0 : Math.min(1, 0.3 + (height - 1) * 0.47);
}

/** 0 safe, 1 at the limit, up to 2: how far into danger a fall is, for everything that shows it. */
export function dropDanger(drop: number, reach = 1): number {
  const warn = DROP.warn * reach;
  if (drop <= warn) return 0;
  return Math.min(2, (drop - warn) / (DROP.soft * reach - warn));
}

/** How well something was timed, `off` seconds before (or below zero, after) the ground. 0 is dead on, 1 the edge of the window. */
export const missBy = (off: number, window: number): number => (off >= 0 ? off : -off * 1.15) / window;

/** The grade and the price of a miss. */
function judge(miss: number, best: number): { grade: LandingGrade; pain: number } {
  let i = 0;
  while (i < STEPS.length && miss > STEPS[i]) i++;
  const rank = Math.min(best, 7 - i);
  // Whole until the edge of the window. From there it costs more for every hundredth.
  const pain = miss <= 1 ? 0 : Math.min(1, 0.12 + (miss - 1) * 0.6);
  return { grade: LANDINGS[Math.max(1, rank)], pain };
}

/** Seconds since each thing was done, as they stand when Vex touches the ground. Infinity: not done. */
export interface Hands {
  /** The left stick went up. */
  up: number;
  /** It went down again after that. Below zero: that long after the ground. */
  down: number;
  /** Both sticks are up. */
  both: number;
  /** The jump button. */
  button: number;
}

/**
 * The landing itself. Up and then down on the ground takes away all of it, and so does both sticks up
 * right on it. Only one half of the move, or only the button, takes away half at the very most.
 */
export function judgeLanding(hands: Hands, height: number, landWindow: number): Verdict {
  const window = landWindow * tightness(height);
  let best: Verdict = { grade: 'awful', pain: 1, slip: 'untried', spring: false };
  const offer = (v: Verdict) => {
    if (v.pain < best.pain || (v.pain === best.pain && rankOf(v.grade) > rankOf(best.grade)) || best.slip === 'untried') best = v;
  };
  const near = Math.min(hands.up, hands.button);
  if (near < Infinity) {
    // Half a move: the press alone.
    const miss = missBy(near, window * 1.3);
    if (miss < 3) {
      const pain = Math.min(1, 1 - BUTTON_SAVES + Math.max(0, miss - 1) * 0.3);
      offer({ grade: pain <= 0.6 ? 'okay' : pain < 0.9 ? 'bad' : 'awful', pain, slip: hands.down < Infinity ? 'early' : hands.up < Infinity ? 'uncaught' : 'button', spring: false });
    }
  }
  if (hands.up < Infinity && hands.down < Infinity) {
    const soon = Math.max(0, hands.up - leadTime(height)) / 0.3;
    const miss = missBy(hands.down, window) + soon;
    if (miss < 3) offer({ ...judge(miss, 7), slip: miss <= 1 ? 'none' : hands.down >= 0 ? 'early' : 'late', spring: false });
  }
  if (hands.both < Infinity) {
    const miss = missBy(hands.both, window);
    // One movement is easier than two, so the very top is not for this one.
    if (miss < 3) offer({ ...judge(miss, 6), slip: miss <= 1 ? 'none' : hands.both >= 0 ? 'early' : 'late', spring: miss <= 1 });
  }
  return best;
}

const UP = -0.5;
const DOWN = 0.34;

/** Watches the sticks through a fall and remembers when they did what. */
export class LandingHands implements Hands {
  up = Infinity;
  down = Infinity;
  both = Infinity;
  button = Infinity;
  /** Goes up with every move of the hands that counted, so it can be shown and heard. */
  serial = 0;
  private wasUp = false;
  private wasBoth = false;
  private rest = 9;

  /** Everything forgotten, but not that a stick is already held. */
  clear(): void {
    this.up = this.down = this.both = this.button = Infinity;
  }

  /** `left` is the height of the left stick, -1 all the way up. */
  feel(dt: number, left: number, rightUp: boolean, pressed: boolean): void {
    this.up += dt;
    this.down += dt;
    this.both += dt;
    this.button += dt;
    this.rest += dt;
    const isUp = left < UP || (this.wasUp && left < UP + 0.2);
    if (isUp && !this.wasUp) {
      // One key can be both the jump and the stick, and the jump may arrive a step before.
      const counts = this.rest >= HAMMER || this.button < 0.08;
      this.rest = 0;
      this.up = counts ? 0 : Infinity;
      this.down = this.both = Infinity;
      if (counts) this.serial++;
    }
    const isBoth = isUp && rightUp;
    if (isBoth && !this.wasBoth && this.up < Infinity) {
      this.both = 0;
      this.serial++;
    }
    if (left > DOWN && this.up < Infinity && this.down === Infinity) {
      this.down = 0;
      this.serial++;
    }
    if (pressed) {
      this.button = this.rest >= HAMMER || isUp ? 0 : Infinity;
      if (!isUp) this.rest = 0;
    }
    this.wasUp = isUp;
    this.wasBoth = isBoth;
  }

  /** The move is whole, so there is nothing to wait for. */
  get done(): boolean {
    return this.down < Infinity;
  }
}

export const GUIDED_SPEED = 0.34;
export const SLOW_AT = 0.85;
export const DOWN_CALL = 0.105;

/** Translate input ages to offsets from floor contact, including the late grace period. */
export function contactHands(hands: Hands, since: number): Hands {
  return { up: hands.up - since, down: hands.down - since, both: hands.both - since, button: hands.button - since };
}
