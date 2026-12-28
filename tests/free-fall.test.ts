import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { LYING, setStage } from '../src/core/Constants';
import { FALL, falls } from '../src/game/FreeFall';
import { fireProjectile } from '../src/game/dive/Weapons';
import { GameSimulation } from '../src/game/GameSimulation';
import { newSave, saveStore } from '../src/rpg/SaveStore';

const DT = 1 / 120;

describe('the free fall', () => {
  beforeEach(() => {
    wipeDisk();
    saveStore.data = newSave();
    setStage(LYING);
  });
  afterEach(() => setStage(LYING));

  const start = (): GameSimulation => {
    const sim = new GameSimulation();
    sim.startRun(undefined, true, true);
    return sim;
  };

  it('is never the same twice, and leaves the records of the ordinary dive alone', () => {
    const a = start(), b = start();
    expect(a.rng.seedString).not.toBe(b.rng.seedString);
    a.depth = 900;
    for (let i = 0; i < 30; i++) a.fixedUpdate(DT);
    expect(saveStore.data.bestDepth).toBe(0);
    const daily = new GameSimulation();
    daily.startRun(undefined, true);
    expect(daily.fall).toBeNull();
  });

  it('pays more for the same metres when it is hot, and hands out a second gun', () => {
    const sim = start(), f = sim.fall!;
    const fall = (): number => {
      const before = f.points;
      sim.depth += 10;
      f.update(sim, DT);
      return f.points - before;
    };
    f.update(sim, DT);
    const cold = fall();
    f.heat = 0.95;
    expect(fall()).toBeGreaterThan(cold * 4);
    expect(f.mult).toBe(FALL.top);
    expect(f.dual).toBeGreaterThan(0);
  });

  it('bends time when a shot misses by a hair, and not when it hits or is far away', () => {
    const sim = start(), p = sim.player, f = sim.fall!;
    p.invulnTimer = 0;
    sim.gears = [];
    const pass = (gap: number): number => {
      sim.projectiles = [];
      fireProjectile(sim, p.x + 4, p.y - p.r - 8 - gap, 0, 5, 'laser_orb', '#fff', 300, 0, false);
      const before = f.dodges;
      f.update(sim, DT);
      return f.dodges - before;
    };
    expect(pass(90)).toBe(0);
    expect(pass(8)).toBe(1);
    expect(sim.slowMoTimer).toBeGreaterThan(0.3);
  });

  it('keeps the ten best, once each', () => {
    for (let i = 1; i <= 13; i++) {
      const sim = start();
      sim.fall!.points = i * 100;
      sim.fall!.finish(sim);
      sim.fall!.finish(sim);
    }
    expect(falls()).toHaveLength(FALL.keep);
    expect([falls()[0].points, falls()[FALL.keep - 1].points]).toEqual([1300, 400]);
  });
});
