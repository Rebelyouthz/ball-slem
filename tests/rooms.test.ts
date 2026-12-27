import '../tools/balance/browser';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import * as stage from '../src/core/Constants';
import { LYING, setStage } from '../src/core/Constants';
import { uprightShape } from '../src/core/StageFit';
import { GameSimulation } from '../src/game/GameSimulation';
import { pushOut } from '../src/game/rooms/Divider';
import { buildFork } from '../src/game/rooms/Fork';
import { buildRoom } from '../src/game/rooms/Rooms';
import { buildStall } from '../src/game/rooms/Stall';
import { saveStore } from '../src/rpg/SaveStore';
import { SeededRNG } from '../src/core/SeededRNG';
import { numbersOf, STONE_H, buildVault } from '../src/game/rooms/Vault';
import { input } from '../src/input/InputManager';
import { rpg } from '../src/rpg/Progression';
import { BOSS_ROSTER } from '../src/world/Entities';
import { DROP_GAP, platformsConflict } from '../src/world/PlatformLayout';

const STEP = 1 / 120;
const SHAPES = [LYING, uprightShape(390, 844)];

/** A dive with nothing in it, so only what the test puts there matters. */
function emptyDive(seed: string): GameSimulation {
  const sim = new GameSimulation();
  sim.startRun(seed);
  sim.platforms = [];
  sim.worldProps = [];
  sim.enemies = [];
  sim.pickups = [];
  sim.lanterns = [];
  sim.lastSpawnY = 1e6;
  sim.crusherGraceTimer = 1e6;
  sim.nextCheckpointDepth = 1e9;
  sim.nextBossRosterIdx = BOSS_ROSTER.length;
  sim.nextEndlessBossDepth = 1e9;
  sim.passedBestRecordThisRun = true;
  // The story has doors of its own, see `story.test.ts`.
  sim.storyAt = Infinity;
  return sim;
}

describe('rooms on the way down', () => {
  beforeEach(() => {
    input.moveX = input.moveY = 0;
    input.clearPresses();
  });
  afterAll(() => setStage(LYING));

  it('split the shaft so that both ways can be walked all the way down', () => {
    for (const shape of SHAPES) {
      setStage(shape);
      for (let s = 0; s < 40; s++) {
        const sim = emptyDive(`F${s}`);
        const end = buildFork(sim, sim.rng, 300, 100 + s * 70, 'standard');
        const [wall] = sim.rooms.dividers;
        expect(wall.x).toBe(stage.W / 2);
        expect(end).toBeGreaterThan(wall.y + wall.h + 80);
        for (const [i, a] of sim.platforms.entries()) {
          expect(a.type).not.toBe('moving');
          for (const b of sim.platforms.slice(i + 1)) expect(platformsConflict(a, b)).toBe(false);
          const left = a.x + a.w / 2 < wall.x;
          const [lo, hi] = left ? [stage.SHAFT_L, wall.x - wall.half] : [wall.x + wall.half, stage.SHAFT_R];
          expect(a.x).toBeGreaterThanOrEqual(lo);
          expect(a.x + a.w).toBeLessThanOrEqual(hi);
          expect(Math.max(a.x - lo, hi - a.x - a.w)).toBeGreaterThanOrEqual(DROP_GAP);
        }
        // Gold on one side, something that heals on the other.
        const wild = (x: number) => x < wall.x === (sim.rooms.forks[0].danger === 'L');
        expect(sim.pickups.filter((p) => p.kind === 'gold').every((p) => wild(p.x))).toBe(true);
        expect(sim.pickups.some((p) => p.kind === 'heal' && !wild(p.x))).toBe(true);
      }
    }
  });

  it('have a wall that nothing goes through, however fast', () => {
    setStage(LYING);
    for (const [vx, side] of [[1500, -1], [-1500, 1], [2600, -1]] as const) {
      const sim = emptyDive('wall');
      sim.rooms.dividers.push({ x: 600, y: 100, h: 600, half: 13, kind: 'rock' });
      const p = sim.player;
      p.x = 600 + side * 120;
      p.y = 300;
      for (let i = 0; i < 40; i++) {
        p.vx = vx;
        p.vy = 0;
        p.dashTimer = 0.05;
        sim.fixedUpdate(STEP);
        expect(Math.sign(p.x - 600)).toBe(side);
      }
    }
    // Something that lands right on its rounded top slides off to a side.
    const o = { x: 600, y: 80, r: 20 };
    pushOut([{ x: 600, y: 100, h: 600, half: 13, kind: 'rock' }], o, () => undefined);
    expect(o.y).toBeLessThan(81);
  });

  it('open a vault when its tune is played on the stones, and start over after a wrong note', () => {
    for (const shape of SHAPES) {
      setStage(shape);
      const sim = emptyDive('vault');
      buildVault(sim, sim.rng, 250, 1200, 'standard');
      const [v] = sim.rooms.vaults;
      expect(v.tune).toHaveLength(4);
      const p = sim.player;
      const land = (i: number) => {
        p.x = v.stones[i].x;
        p.y = v.floor.y - STONE_H - p.r - 12;
        p.vx = 0;
        p.vy = 300;
        p.onGround = false;
        for (let k = 0; k < 14; k++) sim.fixedUpdate(STEP);
        expect(p.vy).toBeLessThan(200);
      };
      land(v.tune[0]);
      expect(v.got).toBe(1);
      land(v.tune[0]);
      expect(v.got).toBe(0);
      expect(v.state).toBe('closed');
      for (const n of v.tune) land(n);
      expect(v.state).toBe('open');
      expect(sim.rooms.dividers).toHaveLength(0);
      // The chest inside asks for no key.
      const chest = sim.worldProps.find((o) => o.free)!;
      rpg.keys = 0;
      p.x = chest.x;
      p.y = chest.y;
      sim.fixedUpdate(STEP);
      expect(chest.opened).toBe(true);
    }
  });

  it('number the stones the very first time, and again for whoever has missed twice', () => {
    saveStore.data.heard = [];
    const sim = emptyDive('vault');
    buildVault(sim, new SeededRNG('one'), 200, 300, 'standard');
    const v = sim.rooms.vaults[0];
    expect([...v.tune].sort()).toEqual([0, 1, 2]);
    expect(v.tune.map((k) => numbersOf(v, k))).toEqual(['1', '2', '3']);
    v.got = 1;
    expect(numbersOf(v, v.tune[0])).toBe('');
    saveStore.data.heard = ['stones'];
    const later = emptyDive('vault');
    buildVault(later, new SeededRNG('one'), 200, 300, 'standard');
    const w = later.rooms.vaults[0];
    expect([0, 1, 2].map((k) => numbersOf(w, k)).join('')).toBe('');
    w.misses = 2;
    expect(numbersOf(w, w.tune[0])).toBe('1');
    expect([0, 1, 2].map((k) => numbersOf(w, k)).join('')).toBe('1');
  });

  it('keep the vault out of reach until then', () => {
    setStage(LYING);
    const sim = emptyDive('closed');
    buildVault(sim, sim.rng, 250, 300, 'standard');
    const [v] = sim.rooms.vaults;
    const p = sim.player;
    p.x = v.door.x - v.side * 90;
    p.y = v.floor.y - p.r;
    input.moveX = v.side;
    for (let i = 0; i < 240; i++) {
      sim.fixedUpdate(STEP);
      expect((p.x - v.door.x) * v.side).toBeLessThan(0);
    }
  });

  it('sell what one stands still in front of, for exactly its price', () => {
    for (const shape of SHAPES) {
      setStage(shape);
      const sim = emptyDive('shop');
      buildStall(sim, sim.rng, 250, 300, 'standard');
      const [s] = sim.rooms.stalls;
      const heal = s.goods[0];
      const p = sim.player;
      const stand = () => {
        p.x = heal.x;
        p.y = s.floor.y - p.r;
        p.vx = 0;
        for (let i = 0; i < 120; i++) sim.fixedUpdate(STEP);
      };
      rpg.gems = heal.price - 1;
      stand();
      expect(heal.sold).toBe(false);
      expect(rpg.gems).toBe(heal.price - 1);
      rpg.gems = heal.price + 3;
      rpg.hp = 20;
      stand();
      expect(heal.sold).toBe(true);
      expect(rpg.gems).toBe(3);
      expect(rpg.hp).toBeGreaterThan(40);
      for (const g of s.goods) expect(Math.abs(g.x - s.keeperX)).toBeGreaterThan(60);
    }
  });

  it('come regularly, in a mixed order, and never where an outpost or a boss needs the room', () => {
    setStage(LYING);
    const seen = { fork: 0, vault: 0, stall: 0, door: 0 };
    const sim = emptyDive('order');
    const stops = [240, 350, 600, 800, 1000, 1350];
    for (let depth = 0; depth < 1340; depth += 4) {
      sim.depth = depth;
      sim.nextCheckpointDepth = stops.find((d) => d > depth) ?? 1e9;
      const y = stage.H + 300;
      const at = depth + (y - stage.DEPTH_LINE) / 26;
      const before = [sim.rooms.forks.length, sim.rooms.vaults.length, sim.rooms.stalls.length, sim.rooms.doors.length];
      const end = buildRoom(sim, y);
      if (end === null) continue;
      if (sim.nextCheckpointDepth > at) expect(at + (end - y) / 26).toBeLessThan(sim.nextCheckpointDepth);
      if (sim.rooms.forks.length > before[0]) seen.fork++;
      if (sim.rooms.vaults.length > before[1]) seen.vault++;
      if (sim.rooms.stalls.length > before[2]) seen.stall++;
      if (sim.rooms.doors.length > before[3]) seen.door++;
      // What was built stays where it is in this test, so it is taken away again.
      sim.platforms = [];
    }
    for (const n of Object.values(seen)) expect(n).toBeGreaterThanOrEqual(3);
    expect(Math.max(...Object.values(seen)) - Math.min(...Object.values(seen))).toBeLessThanOrEqual(1);
  });
});
