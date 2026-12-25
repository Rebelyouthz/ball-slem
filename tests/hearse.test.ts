import { beforeEach, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { SHAFT_L, SHAFT_R } from '../src/core/Constants';
import { GameSimulation } from '../src/game/GameSimulation';
import { hearse, combinations } from '../src/game/dive/Combinations';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { makePlatform, chunkDirector } from '../src/world/ChunkGenerator';
import { FreeHand, type HandInput } from '../src/rendering/vex/Hands';

let sim: GameSimulation;
beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
  sim = new GameSimulation();
  sim.startRun('undertaker');
  sim.checkpointPhase = 'none';
  sim.stats.sw.wetwareKind = 'katamari';
  sim.platforms = [makePlatform(sim.rng, SHAFT_L, 400, SHAFT_R - SHAFT_L, 'normal', 0)];
  sim.enemies = [];
  sim.scrolled = 0;
  Object.assign(sim.player, { x: SHAFT_R - 110, y: 380, facing: 1, katamariStacks: 8 });
  rpg.unlockedSkills.add('e7');
});

function advance(ticks: number) {
  for (let i=0; i<ticks; i++) combinations(sim, 1/120);
}

it('banks, rolls back through the same enemy only once and leaves wet tread marks', () => {
  const x = sim.player.x;
  const e = chunkDirector.makeEnemy('beetle', x+48, 380, 100, 'standard', sim.platforms[0], sim.rng);
  sim.enemies = [e];
  const hp = e.hp;
  hearse(sim, 400);
  const power = sim.wheel!.power;
  advance(100);
  expect(sim.wheel?.banked).toBe(true);
  expect(sim.wheel!.spin).toBeLessThan(0);
  expect(sim.wheel!.x).toBeLessThan(x);
  expect(sim.platforms[0].spots.length).toBeGreaterThan(2);
  expect(e.hp).toBeCloseTo(hp - power);
  advance(40);
  expect(sim.wheel).toBeNull();
  const y = sim.farewell!.y;
  sim.scrolled = 14;
  advance(1);
  expect(sim.farewell!.y).toBeCloseTo(y - 14);
  sim.scrolled = 0;
  advance(130);
  expect(sim.farewell).toBeNull();
});

it('stays on a sloped deck and falls away when it breaks', () => {
  const deck = sim.platforms[0];
  deck.type = 'tipping';
  deck.angle = -.12;
  sim.player.x = deck.x + deck.w/2;
  hearse(sim, 400);
  advance(72);
  const w = sim.wheel!;
  expect(w.y+18).toBeCloseTo(deck.y + Math.tan(deck.angle)*(w.x-sim.player.x), 0);
  expect(w.vx).toBeLessThan(405);
  const y = w.y;
  deck.broken = true;
  advance(28);
  expect(w.y).toBeGreaterThan(y);
  expect(w.contact).toBeUndefined();
});

it('retains the original daily trajectory and skips the farewell', () => {
  sim.isDailyRun = true;
  hearse(sim, 400);
  advance(90);
  expect(sim.wheel!.x).toBeGreaterThan(SHAFT_R);
  expect(sim.platforms[0].spots).toHaveLength(0);
  advance(50);
  expect(sim.farewell).toBeNull();
  expect(saveStore.data.wild).toBeUndefined();
});

it('does not carry a damaging wheel into another room', () => {
  hearse(sim, 400);
  sim.side = {} as NonNullable<GameSimulation['side']>;
  advance(1);
  expect(sim.wheel).toBeNull();
  expect(sim.farewell).toBeNull();
});

it('uses the free hand for a wave and gives it back to the rope immediately', () => {
  const hand = new FreeHand();
  const state = { ...sim.slimeStateAt(500, 300), farewell: .25, onGround:true } as HandInput;
  hand.update(1/120, state, 10, 0, () => 21);
  expect(hand.gesture).toBe('wave');
  state.grappleActive = true;
  hand.update(1/120, state, 10, 0, () => 21);
  expect(hand.gesture).toBe('rope');
});

it('earns Group Discount once for three distinct hits even if none is lethal', () => {
  saveStore.data.stuntTarget = 'group';
  sim.enemies = [0,1,2,3].map(() => chunkDirector.makeEnemy('beetle', sim.player.x, 380, 100, 'standard', sim.platforms[0], sim.rng));
  hearse(sim, 400);
  advance(6);
  expect(sim.stuntLog.group).toMatchObject({ first:true, target:true, count:1 });
  expect(saveStore.data.stuntTarget).toBeUndefined();
  expect(saveStore.data.stunts?.group).toBe(1);
  expect(sim.kills).toBe(0);
});

it('does not count the training dummy towards Group Discount', () => {
  sim.enemies = [0,1,2].map(() => chunkDirector.makeEnemy('beetle', sim.player.x, 380, 100, 'standard', sim.platforms[0], sim.rng));
  sim.enemies[1].isHoloDummy = true;
  hearse(sim, 400);
  advance(6);
  expect(sim.stuntLog.group).toBeUndefined();
});
