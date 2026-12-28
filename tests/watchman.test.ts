import '../tools/balance/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { SAFER, savedLevel, Watchman } from '../src/rendering/Watchman';

describe('the watchman over the picture', () => {
  beforeEach(() => localStorage.removeItem('abyssal_light'));

  it('steps down when what was lit goes black while Vex shoots, and remembers it', () => {
    const w = new Watchman();
    w.count(8, false);
    expect([w.count(0, true), w.count(0, true), w.count(0, true)]).toEqual([false, false, true]);
    expect(w.level).toBe(SAFER.simple);
    expect(savedLevel()).toBe(1);
    // Still black in the simpler light: then the plain one.
    w.count(7, false);
    for (let i = 0; i < 3; i++) w.count(1, true);
    expect(new Watchman().level).toBe(SAFER.plain);
  });

  it('is not fooled by a dark place, a single dark picture or a black screen that has nothing to do with shooting', () => {
    const w = new Watchman();
    w.count(2, false);
    for (let i = 0; i < 9; i++) expect(w.count(1, true)).toBe(false);
    w.count(8, false);
    for (let i = 0; i < 9; i++) expect(w.count(i % 3 ? 0 : 8, true)).toBe(false);
    for (let i = 0; i < 9; i++) expect(w.count(0, false)).toBe(false);
    expect(w.level).toBe(0);
  });

  it('finds out when somebody never lets go of the trigger', () => {
    const w = new Watchman();
    const at = Array.from({ length: 12 }, () => w.count(0, true)).indexOf(true);
    expect(at).toBe(8);
  });

  it('finds out from single shots as well', () => {
    const w = new Watchman();
    const seen = [0, 1, 2].map(() => {
      w.count(8, false);
      return w.count(0, true);
    });
    expect(seen).toEqual([false, false, true]);
  });
});
