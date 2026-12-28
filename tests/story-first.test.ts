import '../tools/balance/browser';
import { beforeEach, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { PIT } from '../src/game/home/Layout';
import { GameSimulation } from '../src/game/GameSimulation';
import { mustHear, talkHeld, talkWaiting } from '../src/rpg/Story';
import { newSave, saveStore } from '../src/rpg/SaveStore';

beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
});

it('nobody goes down before the story has been heard, and then everybody may', () => {
  Object.assign(saveStore.data, { filmSeen: true, runsPlayed: 6, bestDepth: 700, limbs: undefined });
  saveStore.data.story = { step: 1, told: ['intro'], chats: {} };
  expect(mustHear()).toBe(true);
  const sim = new GameSimulation();
  sim.goHome();
  const fall = (): void => {
    const h = sim.home!;
    Object.assign(sim.player, { x: h.left + PIT.x + PIT.w / 2, y: h.floor - 40, vx: 0, vy: 200, onGround: false });
    for (let i = 0; i < 260 && !sim.passage && !h.called; i++) sim.fixedUpdate(1 / 120);
  };
  fall();
  expect([sim.home!.called, sim.passage]).toEqual([true, null]);
  expect(sim.player.y).toBeLessThan(sim.home!.floor);
  sim.home!.called = false;
  while (mustHear()) talkHeld(talkWaiting()!.id);
  fall();
  expect(sim.home!.called).toBe(false);
  expect(sim.passage).toBeTruthy();
});
