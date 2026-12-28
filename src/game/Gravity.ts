/**
 * How heavy Vex is. The numbers start from how a hop should feel, its height and the time to the top,
 * and the pull and the push follow from that: h = g·t²/2 and v = g·t.
 */
const HOP_HEIGHT = 72;
const HOP_RISE = 0.262;

export const GRAVITY = Math.round((2 * HOP_HEIGHT) / HOP_RISE ** 2);
export const HOP_SPEED = Math.round((2 * HOP_HEIGHT) / HOP_RISE);

/** Shared takeoff impulse in the shaft and the wall drill. */
export function wallImpulse(p: { vx: number; vy: number }, side: number, jump: number, speed: number) {
  p.vy = -jump * .98;
  p.vx = -side * speed * 1.2;
}

/** A stomp-dash pulls harder still. */
export const SLAM_GRAVITY = GRAVITY * 1.42;
/** Falling is heavier than rising, so a jump hangs for a moment and then drops. */
export const FALL_PULL = 1.52;
/** Lighter around the top of the arc, where there is time to aim. */
export const TOP_PULL = 0.78;
/** The button let go early on the way up. */
export const CUT_PULL = 2.45;
/** Holding down. */
export const DIVE_PULL = 1.55;

export const FALL_SPEED = 1050;
export const DIVE_SPEED = 1230;
export const SLAM_SPEED = 1500;

/** The same for somebody who has just climbed out of a jar: floaty, slow, and with a bounce in him. */
const SOFT = { pull: 0.84, speed: 600 };
/** How Vex falls and runs right now. Everything that works out a landing beforehand asks here. */
export const weight = { pull: FALL_PULL, speed: FALL_SPEED, boing: 0 };
/** `skill` 0: knows nothing. 1: everything, and then he is as quick as he ever gets. */
export function weigh(skill: number): void {
  const k = Math.max(0, Math.min(1, skill));
  weight.pull = SOFT.pull + (FALL_PULL - SOFT.pull) * k;
  weight.speed = SOFT.speed + (FALL_SPEED - SOFT.speed) * k;
  weight.boing = 1 - k;
}

/** How the picture moves while Vex is in the air: the scroll, and the camera that catches up below `line`. */
export interface Ride {
  scroll: number;
  line: number;
}
/** Of the way down to Vex that the camera takes back per second. */
export const CATCH_UP = 7.2;
/** Slower than this counts as the top of the arc. */
export const TOP_SPEED = 46;

/** How high up on the screen a throw from `y` gets. */
export function topOf(speed: number, y: number, ride: Ride): number {
  const dt = 1 / 60;
  let v = -speed;
  // Falling slower than the picture moves still means getting closer to the saws.
  for (let i = 0; i < 180; i++) {
    const pull = Math.max(0, y - ride.line) * CATCH_UP + ride.scroll;
    if (v >= pull) break;
    const dv = GRAVITY * (Math.abs(v) < TOP_SPEED * 1.5 ? TOP_PULL : v > 0 ? weight.pull : 1) * dt;
    y += (v + dv / 2 - pull) * dt;
    v += dv;
  }
  return y;
}

/** What the world throws up never goes all the way into the saws: the arc stays below `ceiling`. */
export function throwSpeed(speed: number, y: number, ceiling: number, ride: Ride, least = HOP_SPEED * 0.56): number {
  let low = least;
  if (speed <= low || topOf(speed, y, ride) >= ceiling) return Math.max(low, speed);
  let high = speed;
  for (let i = 0; i < 9; i++) {
    const mid = (low + high) / 2;
    if (topOf(mid, y, ride) >= ceiling) low = mid;
    else high = mid;
  }
  return low;
}

/** Seconds until something moving down at `vy` (up is negative) has come `gap` further down. */
export function fallTime(gap: number, vy: number, top = weight.speed, heavy = weight.pull): number {
  let t = 0;
  if (vy < 0) {
    t = -vy / GRAVITY;
    gap += (vy * vy) / (2 * GRAVITY);
    vy = 0;
  }
  if (gap <= 0) return t;
  const pull = GRAVITY * heavy;
  const speeding = Math.max(0, top - vy) / pull;
  const way = vy * speeding + (pull * speeding * speeding) / 2;
  if (way >= gap) return t + (Math.sqrt(vy * vy + 2 * pull * gap) - vy) / pull;
  return t + speeding + (gap - way) / Math.max(top, vy);
}
