import '../tools/balance/browser';
import { beforeEach, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { SeededRNG } from '../src/core/SeededRNG';
import { LAMP, shootLamp } from '../src/game/dive/LampShots';
import { fireProjectile } from '../src/game/dive/Weapons';
import { GameSimulation } from '../src/game/GameSimulation';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { chunkDirector } from '../src/world/ChunkGenerator';
import type { Lantern } from '../src/world/Entities';

beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
});

it('swings when it is shot at, breaks on the third, and sets fire to whoever stands below', () => {
  const sim = new GameSimulation();
  sim.startRun('LAMP');
  const e = chunkDirector.makeEnemy('spider', 520, 420, 60, 'standard', null, new SeededRNG('l'));
  Object.assign(e, { elite: 'none', hp: 900, maxHp: 900 });
  sim.enemies = [e];
  sim.projectiles = [];
  const lamp: Lantern = { ax: 500, ay: 250, len: 50, angle: 0, angVel: 0, color: '#ffd9a0' };
  for (let i = 1; i <= LAMP.holds; i++) {
    fireProjectile(sim, 500, 304, 0, 10, 'pellet', '#fff', 700);
    shootLamp(sim, lamp, 500, 300);
    // The same shot does not count twice.
    shootLamp(sim, lamp, 500, 300);
    expect(lamp.shot).toBe(i);
    expect(!!lamp.spent).toBe(i === LAMP.holds);
  }
  expect(lamp.angVel).toBeGreaterThan(5);
  expect(e.hp).toBeLessThan(900);
  expect(e.burn).toBeGreaterThan(0);
});
