import { describe, expect, it } from 'vitest';
import { STATIONS, Tuning } from '../src/game/detours/Tuning';

const DT = 1 / 60;
/** Turns one knob to a place, and then the other, like somebody who listens. */
function turnTo(r: Tuning, where: number, clear: number): void {
  let still = 0;
  for (let i = 0; i < 900 && still < 80; i++) {
    const dw = Math.max(-0.004, Math.min(0.004, where - r.where)), dc = Math.max(-0.01, Math.min(0.01, clear - r.clear));
    r.update(DT, dw, dc, false);
    if (Math.abs(where - r.where) < 1e-6 && Math.abs(clear - r.clear) < 1e-6) still++;
  }
}

describe('the radio in the ice', () => {
  it('has Sprak last, wherever one begins to look', () => {
    const r = new Tuning();
    const sprak = STATIONS.find((s) => s.id === 'sprak')!;
    turnTo(r, sprak.at, sprak.clear);
    expect(r.found).toEqual([]);
    expect(r.strength).toBe(0);
    for (const id of ['hum', 'queue'] as const) {
      const s = STATIONS.find((o) => o.id === id)!;
      turnTo(r, s.at, s.clear);
    }
    expect(r.found).toEqual(['hum', 'queue']);
    turnTo(r, sprak.at, sprak.clear);
    expect(r.done).toBe(true);
  });

  it('needs both knobs, and a hand that is still for a moment', () => {
    const r = new Tuning();
    const s = STATIONS.find((o) => o.id === 'queue')!;
    turnTo(r, s.at, 1);
    expect(r.strength).toBeGreaterThan(0.2);
    expect(r.found).toEqual([]);
    // Straight past the right place.
    for (let i = 0; i < 60; i++) r.update(DT, 0.01, 0, false);
    r.clear = s.clear;
    for (let i = 0; i < 60; i++) r.update(DT, -0.01, 0, false);
    expect(r.found).toEqual([]);
  });

  it('says nothing new while somebody is talking', () => {
    const r = new Tuning();
    const s = STATIONS.find((o) => o.id === 'weather')!;
    r.where = s.at;
    r.clear = s.clear;
    for (let i = 0; i < 200; i++) r.update(DT, 0, 0, true);
    expect(r.found).toEqual([]);
    for (let i = 0; i < 200; i++) r.update(DT, 0, 0, false);
    expect(r.found).toEqual(['weather']);
  });

  it('can always be got through, and helps who cannot find it', () => {
    const r = new Tuning();
    expect(r.hint).toBe(0);
    for (let i = 0; i < 60 * 17; i++) r.update(DT, 0, 0, false);
    expect(r.hint).toBe(-1);
    for (let k = 0; k < 3; k++) {
      r.help();
      for (let i = 0; i < 60; i++) r.update(DT, 0, 0, false);
    }
    expect(r.done).toBe(true);
  });

  it('keeps the stations apart, so nobody talks on top of anybody else', () => {
    for (const a of STATIONS) for (const b of STATIONS) if (a !== b) expect(Math.abs(a.at - b.at)).toBeGreaterThan(0.14);
  });
});
