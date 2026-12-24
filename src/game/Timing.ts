import { tr } from '../i18n';

/** How well a bounce on a head was timed. 0 is no try at all, 3 is right on the hit. */
export type Grade = 0 | 1 | 2 | 3;

export interface GradeDef {
  name: string;
  /** Times the stomp damage. */
  crit: number;
  /** Times the speed of a jump. */
  up: number;
  combo: number;
  fever: number;
  plasma: number;
  /** Seconds everything stops. */
  freeze: number;
  /** Seconds the world, but not Vex, runs slow. */
  slow: number;
  trauma: number;
  zoom: number;
  /** Steps up the ladder of flips. */
  climb: number;
  color: string;
}

export const GRADES: readonly GradeDef[] = [
  { name: tr`Studs`, crit: 1, up: 0.9, combo: 1, fever: 8, plasma: 10, freeze: 0.03, slow: 0, trauma: 0.2, zoom: 1.025, climb: 1, color: '#2ef79f' },
  { name: tr`Bra`, crit: 1.25, up: 1.04, combo: 1, fever: 11, plasma: 14, freeze: 0.045, slow: 0, trauma: 0.3, zoom: 1.04, climb: 1, color: '#7df0c0' },
  { name: tr`Perfekt`, crit: 1.7, up: 1.14, combo: 2, fever: 18, plasma: 22, freeze: 0.065, slow: 0.1, trauma: 0.46, zoom: 1.07, climb: 1, color: '#ffbe3b' },
  { name: tr`Klockrent`, crit: 2.2, up: 1.22, combo: 3, fever: 26, plasma: 32, freeze: 0.085, slow: 0.22, trauma: 0.6, zoom: 1.1, climb: 2, color: '#ff7ad9' },
];

/** Seconds before the hit that count as right on it. */
export const SPOT_ON = 0.075;

/**
 * `left` is what remains of the jump press, which starts at `window` and runs out. Only holding the
 * button is good, but no more than that.
 */
export function gradeHit(left: number, window: number, held: boolean): Grade {
  if (left > 0) return window - left <= SPOT_ON ? 3 : 2;
  return held ? 1 : 0;
}

/** Seconds until something falling at `vy` has come down `gap`. */
export function timeToHit(gap: number, vy: number): number {
  return vy <= 0 ? Infinity : Math.max(0, gap) / vy;
}
