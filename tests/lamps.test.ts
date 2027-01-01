import '../tools/balance/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { LYING, setStage } from '../src/core/Constants';
import { bus } from '../src/core/EventBus';
import { hangLamps } from '../src/game/dive/Lamps';
import { GameSimulation } from '../src/game/GameSimulation';
import { hear, heard } from '../src/game/Moments';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { MINERS, minerDepth, minerKey, minersHome } from '../src/story/Miners';

/** A dive that has come this far, without the way there. */
function at(depth: number): GameSimulation {
  const sim = new GameSimulation();
  sim.startRun('LAMPS');
  Object.defineProperty(sim, 'depth', { value: depth, writable: true, configurable: true });
  sim.pickups = [];
  return sim;
}

describe('the lamps below the Heart', () => {
  beforeEach(() => {
    wipeDisk();
    saveStore.data = newSave();
    setStage(LYING);
  });

  it('are not lit before Elva is home', () => {
    const sim = at(minerDepth(0) + 2);
    hangLamps(sim);
    expect(sim.pickups.length).toBe(0);
  });

  it('come one at a time, each at its own depth, and never twice', () => {
    hear('elva');
    const sim = at(minerDepth(0) + 1);
    hangLamps(sim);
    hangLamps(sim);
    expect(sim.pickups.map((p) => p.lamp)).toEqual([0]);
    Object.assign(sim, { depth: minerDepth(1) + 1 });
    hangLamps(sim);
    expect(sim.pickups.map((p) => p.lamp)).toEqual([0, 1]);
    hear(minerKey(2));
    Object.assign(sim, { depth: minerDepth(2) + 1 });
    hangLamps(sim);
    expect(sim.pickups.length).toBe(2);
  });

  it('take somebody home when Vex reaches one', () => {
    hear('elva');
    const sim = at(200), names: string[] = [];
    const off = bus.on('lamp:home', (e) => names.push(`${e.name} ${e.home}/${e.all}`));
    const shards = saveStore.data.coreShards;
    sim.pickups = [{ x: sim.player.x, y: sim.player.y, kind: 'lamp', anim: 0, lamp: 3 }];
    for (let i = 0; i < 20; i++) sim.fixedUpdate(1 / 120);
    if (typeof off === 'function') off();
    expect(heard(minerKey(3))).toBe(true);
    expect(names).toEqual([`${MINERS[3].name} 1/12`]);
    expect(minersHome()).toBe(1);
    expect(saveStore.data.coreShards).toBeGreaterThan(shards);
  });
});
