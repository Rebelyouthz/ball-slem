import type { ActLine } from '../../story/Act';

/**
 * The radio in the ice. One knob for where, one for how clear. Three stations have to be found, in any order but
 * the last, and two more are there for whoever listens.
 */
export interface Station {
  id: 'queue' | 'hum' | 'sprak' | 'weather' | 'count';
  /** Where on the scale, and where the second knob has to be. */
  at: number;
  clear: number;
  lines: readonly ActLine[];
  must: boolean;
}

export const STATIONS: readonly Station[] = [
  { id: 'weather', at: 0.08, clear: 0.7, lines: ['k7-08'], must: false },
  { id: 'queue', at: 0.27, clear: 0.34, lines: ['k7-01', 'k7-02', 'k7-03'], must: true },
  { id: 'hum', at: 0.52, clear: 0.78, lines: ['k7-04', 'k7-05'], must: true },
  { id: 'sprak', at: 0.76, clear: 0.2, lines: [], must: true },
  { id: 'count', at: 0.94, clear: 0.55, lines: ['k7-09'], must: false },
];
/** How far from a station anything at all is heard. */
export const NEAR = 0.07;
/** Seconds it has to be held. */
export const HOLD = 0.75;
const GOOD = 0.66;

export class Tuning {
  /** 0..1, both of them. */
  where = 0.4;
  clear = 0.5;
  found: Station['id'][] = [];
  /** The one that is heard the most right now, and how well: 0..1. */
  station: Station | null = null;
  strength = 0;
  held = 0;
  /** Seconds since something was found. After a while the lamp gives a hint. */
  idle = 0;
  t = 0;
  on: (s: Station) => void = () => {};

  /** Sprak is only heard when the other two are out of the way: they talk on top of him. */
  private heard(s: Station): boolean {
    return s.id !== 'sprak' || (this.found.includes('queue') && this.found.includes('hum'));
  }

  get done(): boolean {
    return this.found.includes('sprak');
  }

  /** The next one that has to be found. */
  get next(): Station | null {
    return STATIONS.find((s) => s.must && this.heard(s) && !this.found.includes(s.id)) ?? null;
  }

  /** After a good while: -1 left, 1 right, 0 no hint. */
  get hint(): -1 | 0 | 1 {
    const n = this.next;
    if (!n || this.idle < 16) return 0;
    return Math.abs(n.at - this.where) < 0.02 ? 0 : n.at > this.where ? 1 : -1;
  }

  /** `dWhere` and `dClear` are how far the knobs were turned. */
  update(dt: number, dWhere: number, dClear: number, busy: boolean): void {
    this.t += dt;
    this.where = Math.max(0, Math.min(1, this.where + dWhere));
    this.clear = Math.max(0, Math.min(1, this.clear + dClear));
    this.station = null;
    this.strength = 0;
    for (const s of STATIONS) {
      if (!this.heard(s)) continue;
      const off = Math.abs(s.at - this.where);
      if (off > NEAR) continue;
      // Half of it comes from the place, the rest from getting the noise out.
      const k = (1 - off / NEAR) ** 0.8 * (0.42 + 0.58 * Math.max(0, 1 - Math.abs(s.clear - this.clear) / 0.42));
      if (k > this.strength) {
        this.strength = k;
        this.station = s;
      }
    }
    if (this.done) return;
    this.idle += dt;
    const s = this.station;
    if (!s || this.strength < GOOD || this.found.includes(s.id) || busy) {
      this.held = Math.max(0, this.held - dt * 2);
      return;
    }
    this.held += dt;
    if (this.held < HOLD) return;
    this.held = this.idle = 0;
    this.found.push(s.id);
    this.on(s);
  }

  /** Somebody else turns the knobs. */
  help(): void {
    const n = this.next;
    if (!n) return;
    this.where = n.at;
    this.clear = n.clear;
  }
}
