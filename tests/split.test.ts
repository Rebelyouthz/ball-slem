import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { LYING, setStage } from '../src/core/Constants';
import { openArena } from '../src/game/boss/Arena';
import { prey, SPLIT } from '../src/game/dive/Split';
import { GameSimulation } from '../src/game/GameSimulation';
import { hear } from '../src/game/Moments';
import type { Beat } from '../src/game/side/Beats';
import { input } from '../src/input/InputManager';
import { MOVES } from '../src/rpg/Mastery';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { makePlatform } from '../src/world/ChunkGenerator';

const DT = 1 / 120;
const hold = (keys: string[], press: string[] = []): void => void (input.puppet = { press: new Set(press), hold: new Set(keys) } as never);

function dive(): GameSimulation {
  const sim = new GameSimulation();
  sim.startRun('SPLIT');
  sim.mode = 'playing';
  const p = sim.player;
  const floor = makePlatform(sim.rng, 100, p.y + p.r + 2, 1000, 'normal', 0, 'standard');
  Object.assign(sim, { platforms: [floor], enemies: [], pickups: [], gears: [], lastSpawnY: 1e6, crusherGraceTimer: 1e6, nextCheckpointDepth: 1e9, nextBossRosterIdx: 6 });
  return sim;
}

beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
  setStage(LYING);
});
afterEach(() => {
  input.puppet = null;
  input.moveX = 0;
  setStage(LYING);
});

describe('in duplicate', () => {
  it('needs the office first, and a finger that stays on the shield', () => {
    const sim = dive();
    hold(['chrono']);
    for (let i = 0; i < 80; i++) sim.fixedUpdate(DT);
    expect(sim.half).toBeNull();
    hear('filed');
    hold([]);
    sim.fixedUpdate(DT);
    hold(['chrono']);
    for (let i = 0; i < SPLIT.hold / DT - 3; i++) sim.fixedUpdate(DT);
    expect(sim.half).toBeNull();
    for (let i = 0; i < 8; i++) sim.fixedUpdate(DT);
    expect(sim.half).not.toBeNull();
    expect(prey(sim)).not.toBe(sim.player);
    expect(prey(sim).x).toBeCloseTo(sim.half!.x, 5);
  });

  it('runs home when nobody has eaten it, and has to rest before the next time', () => {
    hear('filed');
    const sim = dive();
    hold(['chrono']);
    for (let i = 0; i < 60; i++) sim.fixedUpdate(DT);
    expect(sim.half).not.toBeNull();
    for (let i = 0; i < 120 * 6 && sim.half; i++) sim.fixedUpdate(DT);
    expect(sim.half).toBeNull();
    expect(sim.splits).toBe(0);
    expect(prey(sim)).toBe(sim.player);
    expect(sim.player.splitCd).toBeGreaterThan(0);
  });

  it('is what a boss goes for, and takes the blow', () => {
    hear('filed');
    const sim = dive();
    openArena(sim, 3);
    for (let i = 0; i < 120 * 40 && sim.arena?.stage !== 'fight'; i++) sim.fixedUpdate(DT);
    const b = sim.activeBoss!, y = sim.arena!.floor.y;
    sim.player.x = 1000;
    sim.half = { x: 200, y: y - 20 + sim.travel, vx: 0, vy: 0, r: 17, left: 30, home: -1, hops: 0 };
    b.x = 600;
    for (let i = 0; i < 120 * 14 && sim.half; i++) {
      rpg.hp = rpg.maxHp;
      Object.assign(sim.player, { x: 1000, y: y - 22, vx: 0, vy: 0, invulnTimer: 1 });
      sim.fixedUpdate(DT);
    }
    expect(sim.half).toBeNull();
    expect(sim.splits).toBe(1);
  });
});

describe('through bars', () => {
  const crypt = (bones: boolean, beats: readonly Beat[] = ['bars']): GameSimulation => {
    saveStore.data.limbs = [...MOVES.map((m) => m.id), ...(bones ? (['bones'] as const) : [])];
    const sim = new GameSimulation();
    sim.startRun('BARS');
    sim.nextBossRosterIdx = 99;
    rpg.xp = -1e9;
    sim.passage = { t: 0, way: 'in', door: { floor: sim.platforms[0], side: -1, name: 'Test', item: 'st_key', beats, push: 1, used: true, calm: 0 }, swapped: false };
    for (let i = 0; i < 100; i++) sim.fixedUpdate(DT);
    sim.enemies = [];
    return sim;
  };

  it('stops whoever rolls, and lets a dash with bones through', () => {
    const sim = crypt(true);
    const [first] = sim.rooms.dividers;
    expect(sim.rooms.dividers.filter((d) => d.bars)).toHaveLength(3);
    const p = sim.player;
    input.moveX = 1;
    hold([]);
    for (let i = 0; i < 120 * 4; i++) {
      p.invulnTimer = 1;
      if (Math.abs(p.x - first.x) < first.half + p.r + 2) break;
      sim.fixedUpdate(DT);
    }
    for (let i = 0; i < 30; i++) sim.fixedUpdate(DT);
    expect(p.x).toBeLessThan(first.x);
    hold([], ['dash']);
    sim.fixedUpdate(DT);
    hold([]);
    for (let i = 0; i < 50; i++) sim.fixedUpdate(DT);
    expect(p.x).toBeGreaterThan(first.x);
  });

  it('is pillars to hop on for whoever has no bones', () => {
    const sim = crypt(false);
    expect(sim.rooms.dividers).toHaveLength(0);
    expect(sim.side!.pits.length).toBeGreaterThan(0);
  });
});
