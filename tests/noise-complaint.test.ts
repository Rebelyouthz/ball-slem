import { beforeEach, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { SeededRNG } from '../src/core/SeededRNG';
import { GameSimulation } from '../src/game/GameSimulation';
import { meetCeiling } from '../src/game/dive/Cling';
import { trackStunt } from '../src/game/dive/Stunts';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { chunkDirector, makePlatform } from '../src/world/ChunkGenerator';

beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
});

function upstairs() {
  const sim = new GameSimulation();
  sim.startRun('knock');
  sim.checkpointPhase = 'none';
  const rng = new SeededRNG(42);
  const pl = makePlatform(rng, 210, 460, 220, 'normal', 40);
  sim.platforms = [pl];
  const spider = chunkDirector.makeEnemy('spider', 290, 439, 40, 'standard', pl, rng);
  const beetle = chunkDirector.makeEnemy('beetle', 350, 439, 40, 'standard', pl, rng);
  sim.enemies = [spider, beetle];
  function hit() {
    Object.assign(sim.player, { hop:true, onGround:false, x:320, y:496, vy:-490 });
    meetCeiling(sim, 502);
  }
  return { sim, spider, beetle, hit };
}

it('turns both neighbours away from the impact and counts one stunt per fresh hit', () => {
  const { sim, spider, beetle, hit } = upstairs();
  saveStore.data.stunts = { knock:4 };
  trackStunt('knock');
  hit();
  expect(spider.knock?.dir).toBe(-1);
  expect(beetle.knock?.dir).toBe(1);
  expect(saveStore.data.stuntTarget).toBeUndefined();
  expect(sim.stuntLog.knock).toMatchObject({ count:1, points:1, target:true });
  sim.time += .5;
  hit();
  expect(saveStore.data.stunts.knock).toBe(5);
  expect(spider.knock?.at).toBeCloseTo(sim.time - .5);
  beetle.flippedTimer = 0;
  hit();
  expect(sim.stuntLog.knock).toMatchObject({ count:2, points:1 });
});

it('ignores a dead neighbour, a dummy, another platform and distant feet', () => {
  const { sim, spider, beetle, hit } = upstairs();
  spider.dead = true;
  beetle.isHoloDummy = true;
  hit();
  spider.dead = false;
  spider.plat = null;
  beetle.isHoloDummy = false;
  beetle.flippedTimer = 0;
  beetle.x = 416;
  hit();
  expect(sim.stuntLog.knock).toBeUndefined();
});

it('keeps the existing flip in daily dives without granting profile progress', () => {
  const { sim, spider, hit } = upstairs();
  sim.isDailyRun = true;
  hit();
  expect(spider.flippedTimer).toBe(3.2);
  expect(sim.stuntLog.knock).toBeUndefined();
  expect(saveStore.data.stunts?.knock).toBeUndefined();
});
