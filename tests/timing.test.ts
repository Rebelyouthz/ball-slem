import { describe, expect, it } from 'vitest';
import '../tools/balance/browser';
import { CEIL_SPIKE_H, DEPTH_LINE, H } from '../src/core/Constants';
import { GameSimulation } from '../src/game/GameSimulation';
import { throwUp } from '../src/game/dive/HeadBounce';
import { FALL_PULL, GRAVITY, HOP_SPEED, throwSpeed } from '../src/game/Gravity';
import { input } from '../src/input/InputManager';
import { GRADES, SPOT_ON, gradeHit, timeToHit } from '../src/game/Timing';

const hands = input as unknown as { held: { jump: boolean } };

describe('gravity', () => {
  it('gives the hop it was worked out from', () => {
    let y = 0;
    let vy = HOP_SPEED;
    let t = 0;
    while (vy > 0) {
      vy -= GRAVITY / 1200;
      y += vy / 1200;
      t += 1 / 1200;
    }
    expect(y).toBeGreaterThan(70);
    expect(y).toBeLessThan(74);
    expect(t).toBeCloseTo(0.262, 2);
    expect(FALL_PULL).toBeGreaterThan(1);
  });

  it('never lets the world throw Vex further than there is room', () => {
    const still = { scroll: 0, line: 1e9 };
    // 80 px: what the bare formula says, a little less because the top of the arc is lighter.
    const plain = Math.sqrt(2 * GRAVITY * 80);
    expect(throwSpeed(900, 180, 100, still)).toBeLessThan(plain);
    expect(throwSpeed(900, 180, 100, still)).toBeGreaterThan(plain * 0.93);
    expect(throwSpeed(400, 1000, 100, still)).toBe(400);
    // Right under the saws there is still a small bounce.
    expect(throwSpeed(900, 90, 100, still)).toBeGreaterThan(250);
  });

  it('keeps even the hardest throw out of the saws while the camera catches up', () => {
    for (const scroll of [44, 150, 320]) {
      for (const y of [260, 400, DEPTH_LINE + 90, H - 90]) {
        const sim = new GameSimulation();
        sim.startRun('throw');
        sim.platforms = [];
        sim.enemies = [];
        sim.worldProps = [];
        sim.lastSpawnY = 1e6;
        sim.nextCheckpointDepth = 1e9;
        const p = sim.player;
        p.x = 600;
        p.y = y;
        sim.scrollSpeed = scroll;
        sim.crusherGraceTimer = 0;
        sim.depth = (scroll - 44) / 0.12;
        throwUp(sim, 2000);
        hands.held.jump = true;
        let top = y;
        for (let i = 0; i < 120 && p.y < y + 1 && p.vy < 200; i++) {
          sim.fixedUpdate(1 / 120);
          top = Math.min(top, p.y - p.r);
        }
        hands.held.jump = false;
        expect(top).toBeGreaterThan(CEIL_SPIKE_H + 8);
      }
    }
  });
});

describe('timing', () => {
  it('grades a press by how close to the hit it came', () => {
    const window = 0.19;
    expect(gradeHit(0, window, false)).toBe(0);
    expect(gradeHit(0, window, true)).toBe(1);
    expect(gradeHit(0.02, window, true)).toBe(2);
    expect(gradeHit(window, window, true)).toBe(3);
    expect(gradeHit(window - SPOT_ON + 0.001, window, false)).toBe(3);
    // A longer window makes perfect easier, but spot on stays as hard.
    expect(gradeHit(0.28 - 0.1, 0.28, true)).toBe(2);
  });

  it('pays more for every step', () => {
    for (let i = 1; i < GRADES.length; i++) {
      const [a, b] = [GRADES[i - 1], GRADES[i]];
      expect(b.crit).toBeGreaterThan(a.crit);
      expect(b.up).toBeGreaterThan(a.up);
      expect(b.fever).toBeGreaterThan(a.fever);
      expect(b.combo).toBeGreaterThanOrEqual(a.combo);
      expect(b.freeze).toBeGreaterThan(a.freeze);
    }
  });

  it('counts down to the hit', () => {
    expect(timeToHit(100, 500)).toBeCloseTo(0.2);
    expect(timeToHit(-5, 500)).toBe(0);
    expect(timeToHit(100, -10)).toBe(Infinity);
  });
});
