import { beforeEach, expect, it, vi } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { slime, SlimeDrops } from '../src/core/SlimeDrops';
import { GameSimulation } from '../src/game/GameSimulation';
import { headBounce } from '../src/game/dive/HeadBounce';
import { resetSlime, stompCrown } from '../src/game/dive/Slime';
import { newSave, saveStore } from '../src/rpg/SaveStore';

beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
  resetSlime();
});

it('carries the incoming force into a bounded crown without changing the perfect rebound', () => {
  const sim = new GameSimulation();
  sim.startRun('stunt');
  sim.checkpointPhase = 'none';
  Object.assign(sim.player, { x: 300, y: 460, vx: 160, vy: 960, jumpBuffer: sim.stats.timedWindow });
  const result = headBounce(sim, sim.stats, { x: 300, y: 498, r: 17, spring: 1 });
  expect(result.grade).toBe(3);
  expect(result.crit).toBe(2.2);
  expect(sim.player.vy).toBeLessThan(0);
  expect(slime.alive).toBeLessThanOrEqual(16);
  expect(Math.min(...slime.vy)).toBeLessThan(-405);
  const reach = Math.max(...slime.vx.filter((_, i) => slime.life[i] > 0));
  resetSlime();
  stompCrown(300, 480, -160, 100);
  expect(Math.max(...slime.vx.filter((_, i) => slime.life[i] > 0))).toBeLessThan(reach - 100);
});

function webs(drops: SlimeDrops) {
  const bezierCurveTo = vi.fn();
  const noop = () => {};
  drops.shapes({ moveTo: noop, arc: noop, ellipse: noop, closePath: noop, bezierCurveTo } as unknown as CanvasRenderingContext2D,
    0, 0, 0, 0, null);
  return bezierCurveTo.mock.calls.length;
}

it('tears stretched lips first and drains the last web into separate physical beads', () => {
  const drops = new SlimeDrops(3);
  const foot = drops.spawn(0, 0, 0, 0, 5);
  drops.crest(foot, 350, -250, 4, 38);
  drops.crest(foot, -100, -90, 4, 58);
  const step = () => { for (let i = 0; i < 10; i++) drops.update(1 / 120, null); };
  step();
  expect(webs(drops)).toBe(4);
  drops.scroll(16, 20);
  step();
  expect(webs(drops)).toBe(2);
  step();
  expect(webs(drops)).toBe(0);
  expect(drops.alive).toBe(3);
});

it('never joins a crest to a recycled foot', () => {
  const drops = new SlimeDrops(2);
  drops.crest(drops.spawn(0, 0, 0, 0, 5), 120, -150, 4, 48);
  drops.update(1 / 60, null);
  expect(webs(drops)).toBe(2);
  drops.spawn(12, 0, 0, 0, 5);
  expect(webs(drops)).toBe(0);
});

it.each([30,60,120])('releases the web cleanly at %i Hz',hz=>{
  const drops = new SlimeDrops(2);
  drops.crest(drops.spawn(10, -5, 85, -65, 5), 185, -300, 4, 60);
  for (let i=0;i<hz/10;i++) drops.update(1/hz,null);
  expect(webs(drops)).toBe(2);
  for (let i=0;i<hz/6;i++) drops.update(1/hz,null);
  expect(webs(drops)).toBe(0);
  expect(drops.alive).toBe(2);
  for (let i=0;i<2*hz;i++) drops.update(1/hz,null);
  expect(drops.alive).toBe(0);
});
