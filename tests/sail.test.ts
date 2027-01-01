import '../tools/balance/browser';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { LYING, setStage } from '../src/core/Constants';
import { FALL_MEDALS } from '../src/game/FreeFall';
import { sail, SAIL } from '../src/game/dive/Sail';
import { GameSimulation } from '../src/game/GameSimulation';
import { input } from '../src/input/InputManager';
import { MOVES } from '../src/rpg/Mastery';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';

const DT = 1 / 120;

/** Only the air: he falls by himself, and nothing is in the way. */
function air(has = true): GameSimulation {
  saveStore.data.limbs = [...MOVES.map((m) => m.id), ...(has ? (['sail'] as const) : [])];
  const sim = new GameSimulation();
  sim.startRun('SAIL');
  Object.assign(sim.player, { onGround: false, vx: 200, vy: 300, flipTimer: 0, wallStick: 0, dashTimer: 0, cling: 0 });
  return sim;
}
function fly(sim: GameSimulation, seconds: number, stick: number): { down: number; along: number } {
  input.moveX = 1;
  input.moveY = stick;
  let down = 0, along = 0;
  for (let t = 0; t < seconds; t += DT) {
    rpg.addPlasma(1);
    sail(sim, DT, true);
    down += sim.player.vy * DT;
    along += sim.player.vx * DT;
  }
  return { down, along };
}

describe('the skin sail', () => {
  beforeEach(() => {
    wipeDisk();
    saveStore.data = newSave();
    setStage(LYING);
  });
  afterEach(() => {
    input.moveX = input.moveY = 0;
  });

  it('has to be found, and an old save gets it when the story has come that far', () => {
    const without = air(false);
    fly(without, 0.6, 0);
    expect(without.player.sail).toBe(0);
    const sim = air();
    fly(sim, 0.6, 0);
    expect(sim.player.sail).toBe(1);
    expect(sim.player.drop).toBe(0);
  });

  it('waits a moment, so an ordinary jump with the button held in stays the same', () => {
    const sim = air();
    sail(sim, DT, true);
    expect(sim.player.sail).toBe(0);
    fly(sim, SAIL.after * 0.7, 0);
    expect(sim.player.sail).toBe(0);
  });

  it('gives speed for height and height for speed, but never something for nothing', () => {
    const sim = air();
    fly(sim, 0.8, 0);
    const dive = fly(sim, 1, 1), fast = sim.player.vx;
    expect(fast).toBeGreaterThan(SAIL.cruise * 1.5);
    const up = fly(sim, 0.9, -1);
    expect(up.down).toBeLessThan(-20);
    expect(-up.down).toBeLessThan(dive.down);
    // Without speed there is no lift left.
    const slow = fly(sim, 1.5, -1);
    expect(slow.down).toBeGreaterThan(0);
  });

  it('folds when the button is let go', () => {
    const sim = air();
    fly(sim, 0.6, 0);
    expect(sail(sim, DT, false)).toBe(false);
    expect(sim.player.sail).toBe(0);
  });
});

describe('the medals of the free fall', () => {
  it('are paid once, and only for what they say', () => {
    wipeDisk();
    saveStore.data = newSave();
    const fall = (metres: number): string[] => {
      const sim = new GameSimulation();
      sim.startRun(undefined, true, true);
      sim.depth = metres;
      sim.fall!.finish(sim);
      return sim.fall!.won.map((m) => m.id);
    };
    expect(fall(120)).toEqual([]);
    expect(fall(320)).toEqual(['fd_1']);
    const shards = saveStore.data.coreShards;
    expect(fall(320)).toEqual([]);
    expect(saveStore.data.coreShards).toBe(shards);
    expect(fall(2100)).toContain('fd_8');
    expect(FALL_MEDALS).toHaveLength(8);
  });
});
