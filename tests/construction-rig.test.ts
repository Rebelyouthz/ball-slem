import '../tools/balance/browser';
import { expect, it } from 'vitest';
import { hoistPose, liftProgress, SEALED, type Build } from '../src/game/home/Construction';

const work: Build = { id:'mast', tier:1, from:0, to:1, t:2, duration:5.2 };

it('only picks up paid sections and resumes at the top of the lift', () => {
  const deposit = { ...work, to:.86 };
  expect(liftProgress(.80, deposit, .62, .76)).toBe(1);
  expect(liftProgress(.80, deposit, .76, SEALED)).toBe(0);
  expect(liftProgress(.86, null, .76, SEALED)).toBe(0);
  const finish = { ...work, from:deposit.to };
  expect(liftProgress(.86, finish, .76, SEALED)).toBe(0);
  expect(liftProgress(.88, finish, .76, SEALED)).toBeCloseTo(.5);
  expect(liftProgress(SEALED, finish, .76, SEALED)).toBe(1);
  expect(liftProgress(1, null, .76, SEALED)).toBe(1);
});

it('keeps both lower corners above the bearing surface on a wide swinging roof', () => {
  for (const side of [-1,0,1]) {
    for (let i=0; i<=120; i++) {
      const pose = hoistPose(i / 120, side, 430, 175);
      const lowCorner = 215 * Math.abs(Math.sin(pose.roll)) + 175 * (Math.cos(pose.roll) - 1);
      expect(pose.lift).toBeGreaterThanOrEqual(lowCorner - 1e-8);
      if (i/120 < .82) expect(pose.slack).toBe(0);
      if (i/120 > .82) expect(Math.abs(pose.roll)).toBe(0);
    }
  }
});

it('shows the load transfer before the hook retracts', () => {
  const small = hoistPose(.86, 1, 64, 56);
  const roof = hoistPose(.86, 1, 320, 150);
  expect(roof.slack).toBeGreaterThan(small.slack);
  expect(roof.recoil).toBeGreaterThan(small.recoil);
  expect(roof.lift).toBeLessThan(small.lift);
  expect(roof.release).toBe(0);
  expect(hoistPose(.96,1).release).toBeGreaterThan(0);
  const seated = hoistPose(1, 1);
  expect(seated.release).toBeCloseTo(1);
  expect(seated.lift).toBeCloseTo(0);
  expect(seated.recoil).toBeCloseTo(0);
});
