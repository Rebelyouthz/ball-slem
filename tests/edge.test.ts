import '../tools/balance/browser';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LYING, setStage } from '../src/core/Constants';
import { SeededRNG } from '../src/core/SeededRNG';
import { edgeAsked } from '../src/game/dive/Edge';
import { GameSimulation } from '../src/game/GameSimulation';
import { input } from '../src/input/InputManager';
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
    for (const [x, y] of [[1, 0], [1, 0.4], [1, -0.4], [0, -1], [0, 1], [0.1, 1], [0.2, 0.25]]) {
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
