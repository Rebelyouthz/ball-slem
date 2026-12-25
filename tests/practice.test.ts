import { expect, it } from 'vitest';
import { PracticeDrop } from '../src/game/PracticeDrop';
import { LATE } from '../src/game/Landing';

it.each([30, 60, 120])('gives both cues before contact and rewards the catch at %i Hz', hz => {
  for (const slow of [true, false]) {
    const drop = new PracticeDrop(slow);
    const sequence = new Set<string>();
    const frame = 1 / hz;
    let frames = 0;
    while (!drop.result && frames++ < 6 * hz) {
      sequence.add(drop.cue);
      const old = drop.fraction;
      const y = drop.left <= frame ? 1 : drop.left < 0.35 ? -1 : 0;
      drop.advance(frame, y);
      expect(drop.fraction).toBeGreaterThanOrEqual(old);
    }
    expect([...sequence].slice(0,4)).toEqual(['ready', 'up', 'hold', 'down']);
    expect(drop.result?.pain).toBe(0);
    expect(Math.abs(drop.offset)).toBeLessThanOrEqual(frame + 1e-8);
    expect(drop.fraction).toBeCloseTo(1);
    expect(frames / hz > drop.duration * 1.5).toBe(slow);
  }
});

it('uses the real grace period, locks the verdict and never auto-catches', () => {
  const miss = new PracticeDrop(false);
  miss.advance(miss.duration, 0);
  expect(miss.result).toBeNull();
  miss.advance(LATE, 0);
  expect(miss.result?.slip).toBe('untried');
  miss.advance(0.1, -1, true);
  expect(miss.result?.pain).toBe(1);

  const late = new PracticeDrop(false);
  late.advance(late.duration - 0.2, -1);
  late.advance(0.2, 0);
  late.advance(0.05, 1);
  expect(late.offset).toBeCloseTo(-0.05);
  expect(late.result?.pain).toBe(0);
});

it('distinguishes jump alone, a premature catch and a missing downstroke', () => {
  for (const method of ['button', 'early', 'uncaught']) {
    const drop = new PracticeDrop(false);
    drop.advance(drop.duration - 0.23, method === 'button' ? 0 : -1);
    drop.advance(0.055, method === 'early' ? 1 : 0);
    drop.advance(0.17, 0, false, method === 'button');
    drop.advance(0.2, 0);
    expect(drop.result?.slip).toBe(method);
  }
});
