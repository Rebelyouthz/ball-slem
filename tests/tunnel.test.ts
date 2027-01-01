import '../tools/balance/browser';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LYING, setStage, SHAFT_L, SHAFT_R, W } from '../src/core/Constants';
import { bus } from '../src/core/EventBus';
import { SeededRNG } from '../src/core/SeededRNG';
import { uprightShape } from '../src/core/StageFit';
import { reshapeStage } from '../src/game/dive/Reshape';
import { GameSimulation } from '../src/game/GameSimulation';
import { type Beat, pickBeats } from '../src/game/side/Beats';
import { callOut, sawPace, updateTunnel, wayOut } from '../src/game/side/Run';
import { input } from '../src/input/InputManager';
import { rpg } from '../src/rpg/Progression';
import { saveStore } from '../src/rpg/SaveStore';
import { newStory, stepsDone } from '../src/rpg/Story';
import { STORY, type StoryStep } from '../src/rpg/catalog/Story';
import { HABITS } from '../tools/balance/Pilot';
import { tryTunnel } from '../tools/balance/tunnels';

const STEP = 1 / 120;
const BEATS: Beat[] = ['saws', 'spikes', 'pendulums', 'swing', 'chasm', 'stones', 'seesaw', 'balloons', 'pool', 'lift', 'pillars', 'nest', 'catwalk', 'switchback'];

/** A dive that has just gone in through a door. */
function inside(beats: readonly Beat[] = ['stones'], step?: StoryStep): GameSimulation {
  const sim = new GameSimulation();
  sim.startRun('TUNNEL');
  sim.nextBossRosterIdx = 99;
  rpg.xp = -1e9;
  sim.passage = { t: 0, way: 'in', door: { floor: sim.platforms[0], side: -1, name: 'Test', item: step?.door?.item ?? 'st_key', step, beats, push: 1, used: true, calm: 0 }, swapped: false };
  for (let i = 0; i < 100; i++) sim.fixedUpdate(STEP);
  return sim;
}

beforeEach(() => {
  setStage(LYING);
  input.moveX = input.moveY = 0;
  input.clearPresses();
});
afterEach(() => setStage(LYING));

describe('tunnels', () => {
  it('put the shaft on a shelf and give it back as it was', () => {
    const sim = new GameSimulation();
    sim.startRun('SHELF');
    const { platforms, rooms } = sim;
    const depth = sim.depth;
    const walls = [SHAFT_L, SHAFT_R];
    sim.passage = { t: 0, way: 'in', door: { floor: platforms[0], side: -1, name: '', item: null, push: 1, used: true, calm: 0 }, swapped: false };
    for (let i = 0; i < 100; i++) sim.fixedUpdate(STEP);
    expect(sim.side).not.toBeNull();
    expect(sim.platforms).not.toBe(platforms);
    expect(SHAFT_L).toBeLessThan(0);
    expect(SHAFT_R).toBeGreaterThan(W);
    sim.passage = { t: 0, way: 'out', door: sim.side!.door, swapped: false };
    for (let i = 0; i < 100; i++) sim.fixedUpdate(STEP);
    expect(sim.side).toBeNull();
    expect(sim.platforms).toBe(platforms);
    expect(sim.rooms).toBe(rooms);
    expect([SHAFT_L, SHAFT_R]).toEqual(walls);
    expect(Math.abs(sim.depth - depth)).toBeLessThan(6);
  });

  it('waits at the exit for the reward and an intentional up press', () => {
    const sim = inside();
    const t = sim.side!;
    t.exitX = W * .7;
    Object.assign(sim.player, { x: t.exitX, y: t.floor - sim.player.r, onGround: true });
    const was = input.device;
    try {
      input.device = 'touch';
      t.prize.x = 0;
      callOut(sim);
      expect(t.leaving).toBe(false);
      t.prize.taken = true;
      input.moveX = 1;
      for (let i = 0; i < 120; i++) updateTunnel(sim, STEP);
      expect(sim.passage).toBeFalsy();
      input.moveX = 0;
      input.moveY = -1;
      updateTunnel(sim, STEP);
      expect(sim.passage?.way).toBe('out');
    } finally {
      input.device = was;
      input.moveX = input.moveY = 0;
    }
  });

  it('does not convert a held stick into consent after a free chest or rotation', () => {
    const sim = inside();
    const t = sim.side!;
    t.exitX = W * .74;
    t.prize.id = null;
    t.prize.x = t.exitX - 230;
    const box = t.rewardChest = { type: 'chest_gold', free: true, x: t.prize.x, y: t.floor - 22,
      broken: false, opened: false, lit: false, fuse: 0 };
    sim.worldProps.push(box);
    Object.assign(sim.player, { x: t.exitX, y: t.floor - sim.player.r, onGround: true });
    const was = input.device;
    try {
      input.device = 'touch';
      input.moveY = -1;
      updateTunnel(sim, STEP);
      expect(wayOut(sim)).toBe(false);
      callOut(sim);
      expect(t.leaving).toBe(false);
      reshapeStage(sim, uprightShape(393, 852));
      expect(t.prize.x).toBeGreaterThan(sim.player.r);
      Object.assign(sim.player, { x: t.exitX, y: t.floor - sim.player.r, onGround: true });
      box.opened = true;
      for (let i=0; i<120; i++) updateTunnel(sim, STEP);
      expect(sim.passage).toBeFalsy();
      input.moveY = 0;
      updateTunnel(sim, STEP);
      input.moveY = -1;
      updateTunnel(sim, STEP);
      expect(sim.passage?.way).toBe('out');
    } finally { input.device = was; input.moveY = 0; }
  });

  it('a new dive never starts inside one', () => {
    const sim = inside();
    sim.startRun('NEXT');
    expect(sim.side).toBeNull();
    expect(SHAFT_L).toBeGreaterThan(0);
  });

  it('a pit bites and throws Vex up, and the next bite kills', () => {
    const sim = inside(['stones']);
    const pit = sim.side!.pits[0];
    const p = sim.player;
    const fall = () => {
      p.invulnTimer = 0;
      sim.hitstop = 0;
      sim.side!.grace = 9;
      Object.assign(p, { x: pit.x + 20, y: sim.side!.floor + 30, vx: 0, vy: 200, onGround: false });
      for (const pl of sim.platforms) if (!pl.rock) pl.broken = true;
      for (let i = 0; i < 4; i++) sim.fixedUpdate(STEP);
    };
    fall();
    expect(rpg.hp).toBeGreaterThan(0);
    expect(rpg.hp).toBeLessThan(rpg.maxHp);
    expect(p.vy).toBeLessThan(-500);
    rpg.lives = 0;
    rpg.hp = 9;
    fall();
    expect(sim.mode).not.toBe('playing');
  });

  it('whoever stands still is caught by the saws, and running keeps them away', () => {
    const sim = inside(['nest', 'nest']);
    sim.enemies.length = 0;
    let time = 0;
    for (; time < 12 && rpg.hp === rpg.maxHp; time += STEP) sim.fixedUpdate(STEP);
    expect(time).toBeGreaterThan(1);
    expect(time).toBeLessThan(6);
    for (const depth of [0, 1000, 5000]) expect(sawPace(depth)).toBeLessThan(sim.stats.moveSpeed * 1.65 * 0.8);
  });

  it('what the story needs is sent home the moment it is touched, and only once', () => {
    saveStore.data.story = newStory();
    const sim = inside([], STORY[0]);
    const found: string[] = [];
    const off = bus.on('story:found', (e) => void found.push(e.id));
    for (let i = 0; i < 1200 && !found.length; i++) {
      input.moveX = 1;
      sim.fixedUpdate(STEP);
    }
    for (let i = 0; i < 160; i++) sim.fixedUpdate(STEP);
    off();
    expect(found).toEqual(['key']);
    expect(stepsDone()).toBe(1);
  });

  it('can be turned with the phone, without losing the ground', () => {
    const sim = inside(['saws', 'stones']);
    reshapeStage(sim, uprightShape(390, 844));
    const t = sim.side!;
    for (const pl of sim.platforms) if (pl.rock === 'floor') expect(pl.y).toBe(t.floor);
    expect(sim.player.y).toBeLessThan(t.floor);
    for (let i = 0; i < 60; i++) sim.fixedUpdate(STEP);
    expect(sim.player.y + sim.player.r).toBeLessThanOrEqual(t.floor + 3);
  });

  it('start easy and never do the same thing twice in a row', () => {
    for (let seed = 0; seed < 60; seed++) {
      const list = pickBeats(new SeededRNG(`b${seed}`), seed * 30);
      expect(['saws', 'stones']).toContain(list[0]);
      expect(list.length).toBeGreaterThanOrEqual(5);
      for (let i = 1; i < list.length; i++) expect(list[i]).not.toBe(list[i - 1]);
    }
    expect(pickBeats(new SeededRNG('x'), 50)).not.toContain('chasm');
  });

  it.each(BEATS)('%s: a skilled player gets through, near the top and far down', (beat) => {
    for (const [stage, depth] of [[LYING, 150], [uprightShape(390, 844), 150], [LYING, 2200]] as const) {
      setStage(stage);
      const runs = [1, 2, 3, 4, 5, 6].map((seed) => tryTunnel(seed, [beat], depth, HABITS.expert));
      expect(runs.filter((r) => r.ok).length, `${beat} ${depth}`).toBeGreaterThanOrEqual(3);
      expect(runs.some((r) => r.ok && !r.hits), `${beat} ${depth} clean`).toBe(true);
    }
  });
});
