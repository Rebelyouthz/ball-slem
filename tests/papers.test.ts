import { describe, expect, it } from 'vitest';
import { type PaperEvent, Papers, PENS, ROUNDS, type Stamp, STEPS, TOGETHER } from '../src/game/detours/Papers';

const DT = 1 / 60;
const seeded = (n: number) => () => (n = (n * 16807) % 2147483647) / 2147483647;

/** Somebody who reads the form, thinks, and sometimes reaches for the wrong stamp. */
function play(p: Papers, limit: number, thinks: number, slips = 0, rnd = seeded(7)): number {
  let seen: unknown = null, left = 0, t = 0;
  for (; t < limit && !p.over; t += DT) {
    p.update(DT);
    if (p.last) {
      if (p.last.t > 1.5 && !p.last.split) {
        p.stamp(0);
        p.stamp(2);
      }
      continue;
    }
    const f = p.target;
    if (f !== seen) {
      seen = f;
      left = thinks;
    }
    if (!f || (left -= DT) > 0 || f.wants === null) continue;
    p.stamp((rnd() < slips ? (f.wants + 1) % 3 : f.wants) as Stamp);
  }
  return t;
}

describe('the personnel file', () => {
  it.each([1, 2, 3, 4, 5, 6])('can be done by somebody who thinks for most of a second (%i)', (seed) => {
    const p = new Papers(9, seeded(seed));
    const t = play(p, 240, 0.75, 0.04, seeded(seed + 50));
    expect(p.over).toBe(true);
    expect(p.bad).toBeLessThanOrEqual(2);
    expect(t).toBeGreaterThan(35);
    expect(t).toBeLessThan(200);
  });

  it('gets no further with one stamp for everything, or without looking up', () => {
    for (const s of [0, 1, 2] as const) {
      const p = new Papers(9, seeded(3));
      for (let i = 0; i < 90 * 60; i++) {
        p.update(DT);
        if (p.target) p.stamp(s);
      }
      // Luck happens once.
      expect(p.round).toBeLessThan(2);
      expect(p.bad).toBeGreaterThan(3);
    }
    const p = new Papers(9, seeded(3));
    for (let i = 0; i < 40 * 60; i++) p.update(DT);
    expect(p.bad).toBeGreaterThan(0);
  });

  it('tells the truth with its colour in the first round, and mostly not after that', () => {
    const count = (round: number): number => {
      const p = new Papers(9, seeded(11));
      p.round = round;
      let same = 0, all = 0;
      const met = new Set<unknown>();
      for (let i = 0; i < 60 * 60 && p.round === round; i++) {
        p.update(DT);
        for (const f of p.forms) if (!met.has(f) && f.wants !== null) {
          met.add(f);
          all++;
          if (f.edge === f.wants) same++;
        }
        p.pens = PENS;
      }
      return same / all;
    };
    expect(count(0)).toBe(1);
    expect(count(1)).toBeLessThan(0.55);
  });

  it('lets lunch pass, and minds when it is stamped', () => {
    const p = new Papers(9, seeded(5));
    p.round = 2;
    const said: PaperEvent[] = [];
    p.on = (e) => said.push(e);
    for (let i = 0; i < 120 * 60 && !said.includes('lunch'); i++) {
      p.update(DT);
      p.done = 0;
      const f = p.target;
      if (f) p.stamp(f.wants ?? 1);
    }
    expect(said.filter((e) => e !== 'right')).toEqual(['lunch']);
  });

  it('wants the last one in duplicate: two different stamps, as good as at once', () => {
    const p = new Papers(9, seeded(5));
    for (const _ of ROUNDS) p.help();
    expect(p.round).toBe(STEPS - 1);
    for (let i = 0; i < 90; i++) p.update(DT);
    p.stamp(0);
    p.stamp(0);
    expect(p.last!.split).toBe(0);
    for (let i = 0; i < (TOGETHER + 0.1) * 60; i++) p.update(DT);
    p.stamp(2);
    expect(p.last!.split).toBe(0);
    p.stamp(1);
    expect(p.last!.split).toBeGreaterThan(0);
    for (let i = 0; i < 120; i++) p.update(DT);
    expect(p.over).toBe(true);
  });
});
