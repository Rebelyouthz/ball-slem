import '../tools/balance/browser';
import { beforeEach, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { damagePlayer } from '../src/game/dive/Damage';
import { GameSimulation } from '../src/game/GameSimulation';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';

beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
});

it('makes another face after every blow, and is furious after three in a row', () => {
  const sim = new GameSimulation();
  sim.startRun('PAIN');
  const faces: unknown[] = [];
  const hit = (at: number): void => {
    sim.time = at;
    rpg.hp = rpg.maxHp;
    sim.player.invulnTimer = 0;
    damagePlayer(sim, 6);
    faces.push(sim.player.mood);
  };
  for (const t of [10, 30, 50]) hit(t);
  expect(new Set(faces).size).toBe(3);
  for (const t of [70, 71, 72]) hit(t);
  expect(faces.at(-1)).toBe('rage');
});
