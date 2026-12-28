import { readFileSync } from 'node:fs';
import '../tools/balance/browser';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LYING, setStage } from '../src/core/Constants';
import { Wounds } from '../src/rendering/vex/Wounds';
import { SeededRNG } from '../src/core/SeededRNG';
import { edgeAsked } from '../src/game/dive/Edge';
import { FALL_PULL, FALL_SPEED, weigh, weight } from '../src/game/Gravity';
import { GameSimulation } from '../src/game/GameSimulation';
import { input } from '../src/input/InputManager';
import { allOut, bodyShare, LOWEST, SLOWEST } from '../src/rpg/Body';
import { MOVES } from '../src/rpg/Mastery';
import { readSheet } from '../src/rpg/VexSheet';
import { slimeware } from '../src/slimeware/SlimewareSystem';
import { saveStore } from '../src/rpg/SaveStore';
import { makePlatform } from '../src/world/ChunkGenerator';

const DT = 1 / 120;
const EDGE = 520;
let sim: GameSimulation;

/** Vex on a ledge, `from` px inside its right edge, with nothing under it for a long way. */
function stand(from: number): void {
  sim = new GameSimulation();
  sim.startRun(false);
  sim.home = null;
  sim.side = null;
  sim.enemies = [];
  sim.scrollSpeed = 0;
  sim.checkpointPhase = 'none';
  const pl = makePlatform(new SeededRNG('edge'), EDGE - 220, 260, 220, 'normal', 0, 'standard');
  pl.hasLaserGate = false;
  const low = makePlatform(new SeededRNG('low'), 90, 560, 900, 'normal', 0, 'standard');
  low.hasLaserGate = false;
  sim.platforms = [pl, low];
  sim.worldProps = [];
  Object.assign(sim.player, { x: EDGE - from, prevX: EDGE - from, y: 260 - sim.player.r, prevY: 260 - sim.player.r, vx: 0, vy: 0, onGround: true, groundPlat: pl, stun: 0, judge: 0, edge: 0 });
}
const push = (x: number, y: number): void => {
  const n = Math.max(1, Math.hypot(x, y));
  input.moveX = x / n;
  input.moveY = y / n;
};
/** Runs until Vex is down again, and tells how high and how far he got. */
function flight(steps = 240): { rose: number; out: number; left: boolean } {
  const p = sim.player;
  const from = p.y;
  let top = p.y;
  let left = false;
  for (let i = 0; i < steps; i++) {
    sim.fixedUpdate(DT);
    if (!p.onGround) left = true;
    top = Math.min(top, p.y);
    if (left && p.y > from + 90) break;
  }
  return { rose: from - top, out: p.x - EDGE, left };
}

describe('the eyes', () => {
  it('are white with all health left, and only redden when it runs out', () => {
    const state = readFileSync('src/physics/SoftBodySlime.ts', 'utf8');
    expect(state).toMatch(/wounds\.update\(dt, this === softSlime \? s\.hp : 1\)/);
    const whole = new GameSimulation().slimeStateAt(0, 0).hp;
    const w = new Wounds();
    for (let i = 0; i < 600; i++) w.update(DT, whole);
    expect(w.sore).toBe(0);
    for (let i = 0; i < 600; i++) w.update(DT, 0.1);
    expect(w.sore).toBeGreaterThan(0.8);
  });
});

describe('the left stick at an edge', () => {
  beforeEach(() => setStage(LYING));
  afterEach(() => {
    input.moveX = input.moveY = 0;
    input.puppet = null;
    input.flicked = false;
  });

  it('up and out tips Vex over it, without a real jump', () => {
    stand(20);
    push(0.6, -1);
    const { rose, out, left } = flight();
    expect(left).toBe(true);
    expect(rose).toBeGreaterThan(2);
    expect(rose).toBeLessThan(26);
    expect(out).toBeGreaterThan(sim.player.r);
  });

  it('down and out lets him run down over it: at once, and more down than out', () => {
    stand(20);
    push(0.6, 1);
    const glide = flight();
    expect(glide.left).toBe(true);
    expect(glide.rose).toBeLessThan(1);
    stand(20);
    push(0.6, -1);
    expect(flight().out).toBeGreaterThan(glide.out + 20);
  });

  it('is only walking with the stick held flat, and nothing at all straight up, straight down or with a light touch', () => {
    stand(20);
    for (const [x, y] of [[1, 0], [1, 0.4], [1, -0.4], [0, -1], [0, 1], [0.1, 1], [0.2, 0.2]]) {
      push(x, y);
      expect(edgeAsked(sim), `${x} ${y}`).toBeNull();
    }
    push(0.6, -1);
    expect(edgeAsked(sim)?.move).toBe('tip');
    push(0.6, 1);
    expect(edgeAsked(sim)?.move).toBe('glide');
  });

  it('needs an edge: not in the middle of a ledge, not inwards, not where the next one is as good as joined', () => {
    stand(100);
    push(0.6, 1);
    expect(edgeAsked(sim)).toBeNull();
    stand(20);
    push(-0.6, 1);
    expect(edgeAsked(sim)).toBeNull();
    push(0.6, 1);
    sim.platforms.push(makePlatform(new SeededRNG('next'), EDGE + 4, 270, 160, 'normal', 0, 'standard'));
    expect(edgeAsked(sim)).toBeNull();
  });

  it('goes as far as the stick does: a light push leans out slowly and comes back, a hard one is over at once', () => {
    const time = (k: number): number => {
      stand(3);
      push(0.6 * k, 0.8 * k);
      let n = 0;
      while (sim.player.onGround && n < 400) {
        sim.fixedUpdate(DT);
        n++;
      }
      return n * DT;
    };
    expect(time(0.45)).toBeGreaterThan(time(1) * 1.8);
    expect(time(1)).toBeLessThan(0.25);
    stand(3);
    push(0.27, 0.36);
    for (let i = 0; i < 20; i++) sim.fixedUpdate(DT);
    expect(sim.player.lean).toBeGreaterThan(0.1);
    push(0, 0);
    for (let i = 0; i < 60; i++) sim.fixedUpdate(DT);
    expect([sim.player.onGround, sim.player.lean]).toEqual([true, 0]);
  });

  it('never makes Vex fall faster than the stick says, or dive before he has learnt it', () => {
    const fastest = (k: number): number => {
      saveStore.data.limbs = ['hop'];
      stand(3);
      push(0.6 * k, 0.8 * k);
      let most = 0;
      for (let i = 0; i < 200 && (sim.player.onGround ? i < 100 : sim.player.drop < 200); i++) {
        sim.fixedUpdate(DT);
        most = Math.max(most, sim.player.vy);
      }
      saveStore.data.limbs = undefined;
      return most;
    };
    expect(fastest(1)).toBeLessThan(470);
    expect(fastest(0.5)).toBeLessThan(fastest(1) - 60);
  });

  it('slams with one stick only when it is known, and only held straight down or jerked', () => {
    const drop = (known: boolean, x: number, seconds: number): boolean => {
      saveStore.data.limbs = known ? ['hop', 'pound'] : ['hop'];
      stand(-60);
      sim.platforms = [];
      Object.assign(sim.player, { y: 120, onGround: false, groundPlat: null });
      push(x, 1);
      let slams = false;
      for (let i = 0; i < seconds / DT; i++) {
        sim.fixedUpdate(DT);
        slams ||= sim.player.meteorSlamActive;
      }
      saveStore.data.limbs = undefined;
      return slams;
    };
    expect(drop(true, 0, 0.6)).toBe(true);
    expect(drop(true, 0, 0.25)).toBe(false);
    expect(drop(true, 0.7, 0.6)).toBe(false);
    expect(drop(false, 0, 0.6)).toBe(false);
  });

  it('starts out soft and slow, and is as quick as ever once everything is known', () => {
    weigh(0);
    const soft = { ...weight };
    weigh(1);
    expect(soft.pull).toBeLessThan(weight.pull * 0.75);
    expect(soft.speed).toBeLessThan(weight.speed * 0.75);
    expect([weight.pull, weight.speed, weight.boing]).toEqual([FALL_PULL, FALL_SPEED, 0]);
  });

  it('is never in the way of the button, which is a whole jump', () => {
    stand(20);
    push(0.6, -1);
    input.puppet = { press: new Set(['jump']), hold: new Set(['jump']) };
    expect(flight(40).rose).toBeGreaterThan(50);
  });

  it('a flick is a small hop, and at an edge it is a tip', () => {
    stand(100);
    input.flicked = true;
    input.puppet = { press: new Set(['jump']), hold: new Set() };
    const hop = flight(60).rose;
    expect(hop).toBeGreaterThan(12);
    expect(hop).toBeLessThan(50);
    stand(20);
    push(0.6, -1);
    input.flicked = true;
    input.puppet = { press: new Set(['jump']), hold: new Set() };
    expect(flight().rose).toBeLessThan(26);
  });
});

describe('a body that has to be learnt', () => {
  afterEach(() => {
    saveStore.data.limbs = undefined;
    saveStore.data.school = {};
    saveStore.data.metaLevels = {};
    slimeware.equipped.thrusters = 'thr_naked';
  });
  const body = () => {
    const { speed, jump, stats } = readSheet();
    return { speed, jump, accel: stats.accel };
  };

  it('starts at seven tenths of the speed and four fifths of the height, and answers the stick just as fast', () => {
    const whole = body();
    saveStore.data.limbs = [];
    const fresh = body();
    expect(fresh.speed / whole.speed).toBeCloseTo(SLOWEST, 3);
    expect(fresh.jump / whole.jump).toBeCloseTo(LOWEST, 3);
    expect(fresh.accel).toBe(whole.accel);
  });

  it('gets better by moves, by the trees and by hydraulic legs, each by itself, up to all of it', () => {
    saveStore.data.limbs = [];
    const none = bodyShare();
    saveStore.data.limbs = MOVES.map((m) => m.id);
    for (const m of MOVES) (saveStore.data.school ??= {})[m.id] = 3;
    const moves = bodyShare();
    saveStore.data.limbs = [];
    saveStore.data.school = {};
    saveStore.data.metaLevels = { meta_jump: 5 };
    const tree = bodyShare();
    saveStore.data.metaLevels = {};
    slimeware.equipped.thrusters = 'thr_piston';
    const legs = bodyShare();
    expect(none).toBe(0);
    for (const share of [moves, tree, legs]) expect(share).toBeGreaterThan(0.05);
    saveStore.data.limbs = MOVES.map((m) => m.id);
    for (const m of MOVES) (saveStore.data.school ??= {})[m.id] = 3;
    saveStore.data.metaLevels = { meta_jump: 8, meta_air: 8, meta_weapon: 8 };
    expect(bodyShare()).toBeCloseTo(1, 5);
  });

  it('has the use of all of it where the way is measured out for it', () => {
    const at = { race: null, isDailyRun: false, school: null, side: null };
    expect(allOut(at)).toBe(false);
    expect([allOut({ ...at, school: {} }), allOut({ ...at, side: {} }), allOut({ ...at, isDailyRun: true })]).toEqual([true, true, true]);
    expect(allOut({ ...at, side: { slide: {} } })).toBe(false);
  });
});
