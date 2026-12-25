import { wipeDisk } from '../tools/balance/browser';
import { beforeEach, expect, it } from 'vitest';
import { GameSimulation } from '../src/game/GameSimulation';
import { stompStunts } from '../src/game/dive/Stunts';
import { dash } from '../src/game/dive/Abilities';
import { headBounce } from '../src/game/dive/HeadBounce';
import { beatLift } from '../src/game/dive/Heartbeat';
import { CEIL_SPIKE_H, ZONES } from '../src/core/Constants';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { profile } from '../src/rpg/Profile';

let sim: GameSimulation;
beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
  sim = new GameSimulation();
  sim.startRun('stunt');
  sim.checkpointPhase = 'none';
});

const hit = (target: object) => stompStunts(sim, target, 240, 450);

it('counts distinct bodies, never counts bonus ladder steps, and saves first-time merit once', () => {
  const boss = {};
  const before = profile().merit;
  sim.tricks.climb = 6;
  hit(boss);
  hit(boss);
  expect(hit({})?.count).toBe(2);
  expect(saveStore.data.stunts).toBeUndefined();
  expect(hit({})?.badge?.id).toBe('hats');
  hit(boss);
  hit({});
  expect(saveStore.data.bestHeadRun).toBe(4);
  expect(saveStore.data.stunts?.hats).toBe(1);
  sim.tricks.endFlight();
  hit({}); hit({}); hit({});
  expect(saveStore.data.stunts?.hats).toBe(2);
  expect(profile().merit).toBe(before + 1);
  saveStore.save();
  saveStore.data = newSave();
  saveStore.load();
  expect(saveStore.data.bestHeadRun).toBe(4);
  expect(saveStore.data.stunts?.hats).toBe(2);
});

it('gives Vex two different reactions on the way to a hat trick', () => {
  const bounce = () => headBounce(sim, sim.stats, { target: {}, x: 250, y: 460, r: 20, spring: 1 });
  bounce(); bounce();
  expect(sim.player.mood).toBe('puffed');
  bounce();
  expect(sim.player.mood).toBe('cheeky');
  sim.tricks.hurt();
  expect(hit({})?.count).toBe(1);
});

it('checks hook identity, time and interrupted flights before recording a setup', () => {
  const air = sim.tricks.flight;
  const target = {};
  Object.assign(air, {hooked: target, hookUntil: sim.time + 1});
  hit({}); hit(target);
  Object.assign(air, {hooked: target, hookUntil: sim.time - 1});
  hit(target);
  expect(saveStore.data.stunts).toBeUndefined();
  Object.assign(air, {hooked: target, hookUntil: sim.time + 1, wall: true});
  hit(target);
  hit(target);
  expect(saveStore.data.stunts).toEqual({hook: 1, wall: 1});
  air.wall = true;
  sim.tricks.hurt();
  hit({});
  expect(saveStore.data.stunts?.wall).toBe(1);
});

it('requires a beat jump in the Heart and a downward dash near real saws', () => {
  sim.zoneIdx = ZONES.findIndex(z => z.id === 'heart');
  sim.time = 0;
  expect(beatLift(sim)).toBeGreaterThan(1);
  hit({});
  expect(saveStore.data.stunts?.pulse).toBe(1);
  const p = sim.player;
  p.onGround = false;
  p.y = CEIL_SPIKE_H + p.r + 10;
  dash(sim, sim.stats, 1, 0);
  expect(saveStore.data.stunts?.shave).toBeUndefined();
  dash(sim, sim.stats, 0, 1);
  expect(saveStore.data.stunts?.shave).toBe(1);
});

it('leaves the record book alone in daily, practice and competitive runs', () => {
  sim.isDailyRun = true;
  hit({});
  sim.isDailyRun = false;
  sim.checkpointPhase = 'lab_intro';
  hit({});
  sim.checkpointPhase = 'none';
  sim.race = {} as NonNullable<GameSimulation['race']>;
  hit({});
  expect(saveStore.data.stunts).toBeUndefined();
  expect(saveStore.data.bestHeadRun).toBeUndefined();
});
