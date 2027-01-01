import { wipeDisk } from '../tools/balance/browser';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { bus } from '../src/core/EventBus';
import { GameSimulation } from '../src/game/GameSimulation';
import { assisted } from '../src/game/Assistance';
import { startSlide } from '../src/game/side/Run';
import { visitSchool } from '../src/game/school/Visit';
import { input } from '../src/input/InputManager';
import { limbs, type MoveId, startNaked } from '../src/rpg/Mastery';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';

const dt = 1 / 120;
beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
  saveStore.data.settings.beginner = true;
  rpg.reset();
});
afterEach(() => {
  input.puppet = null;
  input.moveX = input.moveY = 0;
  input.clearPresses();
});

it.each([0, .35, 1])('reaches the lift with stick %s and only accepting offers', (stick) => {
  startNaked();
  const sim = new GameSimulation();
  sim.startRun('slide');
  startSlide(sim);
  sim.mode = 'playing';
  const t = sim.side!;
  const pieces: MoveId[] = [];
  const off = bus.on('limb:found', ({ id }) => pieces.push(id));
  let visits = 0;
  input.puppet = { press: new Set(), hold: new Set() };
  try {
    for (let i = 0; i < 120 * 130 && !t.slide!.ride; i++) {
      if (sim.school?.phase === 'done') {
        expect(sim.school.skipped).toBe(true);
        sim.school.back!();
      }
      input.moveX = sim.school ? 0 : stick;
      if (!sim.school && sim.assistance.offer) input.puppet!.press.add('jump');
      sim.fixedUpdate(dt);
      if (pieces.length > visits) visitSchool(sim, pieces[visits++]);
    }
    const progress = { x: t.gone + sim.player.x, hits: t.slide!.hits, pieces, visits, school: sim.school?.phase };
    expect(t.slide!.ride, JSON.stringify(progress)).toBeGreaterThan(0);
    expect(t.slide!.hits).toBe(3);
    expect(limbs()).toEqual(['hop','shoot','stomp']);
    expect(visits).toBe(3);
  } finally { off(); }
});

it('never changes standard or competitive play', () => {
  const sim = new GameSimulation();
  sim.startRun('daily', true);
  expect(assisted(sim)).toBe(false);
  sim.isDailyRun = false;
  expect(assisted(sim)).toBe(true);
  saveStore.data.settings.beginner = false;
  expect(assisted(sim)).toBe(false);
});

it('clears only transient help when the story setting changes', () => {
  const sim = new GameSimulation();
  sim.startRun('switch');
  const a = sim.assistance;
  a.offer = a.steering = 1;
  a.idle = 10;
  a.hop = a.boost = true;
  rpg.gems = 73;
  sim.depth = 301;
  a.reset();
  expect([a.offer,a.steering,a.idle,a.hop,a.boost]).toEqual([0,0,0,false,false]);
  expect([rpg.gems,sim.depth]).toEqual([73,301]);
});
