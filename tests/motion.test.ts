import { describe, expect, it } from 'vitest';
import { accelerate, findFooting, impactOf, shiftTo } from '../src/game/dive/Motion';

const DT = 1 / 120;
const run = (vx: number, push: number, seconds: number, grounded = true, top = 475, accel = 2360) => {
  for (let t = 0; t < seconds; t += DT) vx = accelerate(vx, push, top, accel, DT, grounded);
  return vx;
};

describe('running', () => {
  it('reaches the top speed quickly and never passes it', () => {
    expect(run(0, 1, 0.25)).toBeCloseTo(475, 3);
    expect(run(0, 1, 3)).toBeLessThanOrEqual(475);
  });

  it('gives the same top speed whatever the acceleration is', () => {
    expect(run(0, 1, 2, true, 475, 9000)).toBeCloseTo(run(0, 1, 2, true, 475, 1500), 3);
  });

  it('runs slower with the stick held halfway', () => {
    expect(run(0, 0.5, 1)).toBeCloseTo(237.5, 3);
  });

  it('is the same to the left', () => {
    expect(run(0, -1, 0.1)).toBeCloseTo(-run(0, 1, 0.1), 6);
  });

  it('turns around faster than it speeds up', () => {
    const braking = 300 - run(300, -1, 0.05);
    const starting = run(0, 1, 0.05);
    expect(braking).toBeGreaterThan(starting * 1.4);
  });

  it('keeps the speed from a throw longer in the air than on the ground', () => {
    expect(run(800, 1, 0.2, false)).toBeGreaterThan(run(800, 1, 0.2, true) + 60);
  });
});

describe('the edge of a platform', () => {
  const pl = { x: 400, w: 300 };
  const vex = (x: number, vx = 0) => ({ x, vx, r: 23 });

  it('carries Vex anywhere on top', () => {
    for (const x of [400, 550, 700]) expect(findFooting(vex(x), pl, 1, false, DT)).toEqual({ holds: true, shift: 0 });
  });

  it('lets go as soon as the player steers out', () => {
    expect(findFooting(vex(702), pl, 1, false, DT).holds).toBe(false);
    expect(findFooting(vex(398), pl, -1, false, DT).holds).toBe(false);
  });

  it('catches Vex and pulls inwards when the player does not steer out', () => {
    const right = findFooting(vex(715), pl, 0, false, DT);
    expect(right.holds).toBe(true);
    expect(right.shift).toBeLessThan(0);
    const left = findFooting(vex(385), pl, 1, false, DT);
    expect(left.holds).toBe(true);
    expect(left.shift).toBeGreaterThan(0);
  });

  it('never moves Vex far in one step', () => {
    for (let x = 700; x < 726; x++) expect(Math.abs(findFooting(vex(x), pl, 0, false, DT).shift)).toBeLessThan(3);
  });

  it('lets Vex slide off ice, but not off rock', () => {
    expect(findFooting(vex(705, 200), pl, 0, true, DT).holds).toBe(false);
    expect(findFooting(vex(705, 200), pl, 0, false, DT).holds).toBe(true);
  });

  it('does not reach far outside', () => {
    expect(findFooting(vex(730), pl, 0, false, DT).holds).toBe(false);
  });
});

describe('landing', () => {
  it('grows with the speed and stays within 0 and 1', () => {
    expect(impactOf(100)).toBe(0);
    expect(impactOf(500)).toBeGreaterThan(impactOf(300));
    expect(impactOf(5000)).toBe(1);
  });

  it('moves Vex at once but keeps the picture where it was', () => {
    const p = { x: 100, y: 200, slipX: 0, slipY: 0 };
    shiftTo(p, 100, 188);
    expect(p.y).toBe(188);
    expect(p.y + p.slipY).toBe(200);
  });
});
