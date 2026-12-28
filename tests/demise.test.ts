import '../tools/balance/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { LYING, SHAFT_L, SHAFT_R, setStage } from '../src/core/Constants';
import { bus } from '../src/core/EventBus';
import { burstApart, LAST_LOOK } from '../src/game/dive/Burst';
import { chunks } from '../src/game/dive/Chunks';
import { ACTS, FATE_OF } from '../src/game/dive/Demise';
import { GameSimulation } from '../src/game/GameSimulation';
import { input } from '../src/input/InputManager';
import { ENDS } from '../src/rpg/Ends';
import { newSave, saveStore } from '../src/rpg/SaveStore';

const DT = 1 / 120;

function dead(end: (typeof ENDS)[number]['id']): GameSimulation {
  const sim = new GameSimulation();
  sim.startRun('DEMISE');
  chunks.clear();
  sim.mode = 'gameover';
  burstApart(sim, end === 'saw' ? 'saw' : end === 'floor' ? 'pancake' : 'pop', end);
  return sim;
}

describe('the ways to come apart', () => {
  beforeEach(() => {
    wipeDisk();
    saveStore.data = newSave();
    setStage(LYING);
    input.clearPresses();
  });

  it('has one for every page of the Book of the Dead, and at least fifteen that look different', () => {
    const fates = new Set(ENDS.map((e) => FATE_OF[e.id]));
    expect(fates.size).toBeGreaterThanOrEqual(15);
    for (const e of ENDS) expect(ACTS[FATE_OF[e.id]] || ['flat', 'slices', 'pop'].includes(FATE_OF[e.id]), e.id).toBeTruthy();
    for (const a of Object.values(ACTS)) expect(a.hold).toBeLessThan(1.3);
  });

  it('always gets to the report, once, with both eyes inside the shaft', () => {
    for (const e of ENDS) {
      let reports = 0;
      const off = bus.on('screen:changed', () => void reports++);
      const sim = dead(e.id), hold = Math.max(0, -sim.burst!.t);
      if (hold) expect(sim.burst!.eyes, e.id).toHaveLength(0);
      for (let t = 0; t < hold + LAST_LOOK + 0.3; t += DT) sim.fixedUpdate(DT);
      expect(reports, e.id).toBe(1);
      expect(sim.burst!.eyes, e.id).toHaveLength(2);
      for (const eye of sim.burst!.eyes) expect(eye.x >= SHAFT_L && eye.x <= SHAFT_R, e.id).toBe(true);
      if (typeof off === 'function') off();
    }
  });

  it('lets whoever is in a hurry through', () => {
    const run = (press: boolean): number => {
      const sim = dead('lava');
      let done = 0, t = 0;
      const off = bus.on('screen:changed', () => void done++);
      for (; t < 6 && !done; t += DT) {
        if (press && Math.round(t / DT) % 12 === 0) {
          input.queue('jump');
          input.poll(DT, 0, 0);
        }
        sim.fixedUpdate(DT);
      }
      if (typeof off === 'function') off();
      return t;
    };
    expect(run(true)).toBeLessThan(run(false) - 1.5);
  });
});
