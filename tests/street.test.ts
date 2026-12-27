import '../tools/balance/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { LYING, setStage } from '../src/core/Constants';
import { uprightShape } from '../src/core/StageFit';
import { GameSimulation } from '../src/game/GameSimulation';
import { heard } from '../src/game/Moments';
import { startPassage } from '../src/game/side/Run';
import { BELL, callStreet, limitOf, MARKS, ringing, STREET, streetDoor } from '../src/game/side/Street';
import { input } from '../src/input/InputManager';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { makePlatform } from '../src/world/ChunkGenerator';

const STEP = 1 / 120;

function enter(): GameSimulation {
  const sim = new GameSimulation();
  sim.startRun('street');
  sim.mode = 'playing';
  Object.assign(sim, { enemies: [], gears: [], icicles: [], crusherGraceTimer: 1e6, nextCheckpointDepth: 1e9, storyAt: Infinity });
  sim.gripen.at = 1e9;
  const floor = makePlatform(sim.rng, 200, 400, 300, 'normal', 0, 'standard');
  startPassage(sim, streetDoor(floor), 'in');
  for (let i = 0; i < 200 && !(sim.side?.street && !sim.passage); i++) sim.fixedUpdate(STEP);
  return sim;
}

/** Presses the stick and the buttons like somebody with ears. */
function walk(sim: GameSimulation, seconds: number, mind: (at: number, sim: GameSimulation) => { x: number; y?: number; jump?: boolean }): void {
  for (let i = 0; i < seconds * 120 && sim.side; i++) {
    const m = mind(sim.player.x + sim.side.gone, sim);
    input.moveX = m.x;
    input.moveY = m.y ?? 0;
    if (m.jump) input.puppet = { press: new Set(['jump']), hold: new Set(['jump']) };
    else input.puppet = { press: new Set(), hold: new Set(sim.player.vy < 0 ? ['jump'] : []) };
    sim.fixedUpdate(STEP);
  }
  input.puppet = null;
  input.moveX = input.moveY = 0;
}

beforeEach(() => {
  setStage(LYING);
  input.clearPresses();
  saveStore.data = newSave();
});

describe('the sunken street', () => {
  it('hears somebody who runs, and takes them back without hurting them', () => {
    const sim = enter();
    const s = sim.side!.street!;
    s.bell = 0;
    walk(sim, 6, () => ({ x: 1 }));
    expect(s.caught).toBeGreaterThan(0);
    expect(sim.mode).toBe('playing');
    expect(sim.player.x + sim.side!.gone).toBeLessThan(STREET.water);
  });

  it('does not hear somebody who rolls slowly', () => {
    const sim = enter();
    const s = sim.side!.street!;
    walk(sim, 5, (at) => ({ x: at < STREET.roofs - 60 ? 0.45 : 0 }));
    expect(s.caught).toBe(0);
    expect(s.noise).toBeLessThan(limitOf(s));
    expect(sim.player.x + sim.side!.gone).toBeGreaterThan(STREET.start + 200);
  });

  for (const [name, shape] of [['lying', LYING], ['upright', uprightShape(390, 844)]] as const) {
    it(`can be walked all the way to number seven (${name})`, () => {
      setStage(shape);
      const sim = enter();
      const s = sim.side!.street!;
      let wasAir = false;
      walk(sim, 150, (at, g) => {
        const p = g.player;
        const loud = s.loud.some((l) => at > l.x - 40 && at < l.x + l.w + 20);
        // In front of the glass one waits for the bell, and then one runs.
        if (loud && at < s.loud[0].x && !(ringing(s) && s.bell < BELL.every - 2.6)) return { x: 0 };
        if (loud && !ringing(s) && p.onGround) return { x: 0 };
        const ahead = g.platforms.some((o) => !o.rock && o.x > p.x - 4 && o.x - p.x < 46 && o.y < p.y + p.r - 20 && o.y > p.y + p.r - 90);
        const jump = p.onGround && ahead && !wasAir;
        wasAir = !p.onGround;
        // The long way down: up and then down with the stick, like One said.
        const fall = !p.onGround && g.ahead.height > 1;
        const y = p.judge > 0 || (fall && g.ahead.left < 0.02) ? 1 : fall && g.ahead.left < 0.16 ? -1 : 0;
        return { x: p.judge > 0 ? 0 : p.onGround ? (loud ? 1 : p.wet ? 0.8 : 0.5) : 0.7, y, jump };
      });
      expect(sim.side, `kom till ${sim.side ? Math.round(sim.player.x + sim.side.gone) : 'dörren'}, hörd ${s.caught}`).toBeNull();
      expect(s.said.has('doorpost')).toBe(true);
      expect(sim.mode).toBe('playing');
      setStage(LYING);
    });
  }

  it('gets under what cannot be jumped, only as a puddle', () => {
    for (const flat of [false, true]) {
      const sim = enter();
      const s = sim.side!.street!;
      const p = sim.player;
      sim.rooms.dividers = [{ x: p.x + 120, y: sim.side!.floor - 330, h: 304, half: 13, kind: 'door', low: true }];
      const grate = sim.rooms.dividers[0];
      const from = p.x + sim.side!.gone + 120;
      for (let i = 0; i < 260; i++) {
        const near = grate.x - p.x < 70;
        input.moveX = 1;
        input.moveY = flat && near ? 1 : 0;
        input.puppet = { press: new Set(flat && near && p.puddle <= 0 && p.x < grate.x ? ['dash'] : []), hold: new Set() };
        s.alarm = 0;
        sim.fixedUpdate(STEP);
      }
      input.puppet = null;
      input.moveX = input.moveY = 0;
      expect(p.x + sim.side!.gone > from, flat ? 'pöl' : 'rund').toBe(flat);
      expect(p.puddle).toBeLessThanOrEqual(0);
    }
  });

  it('opens once, when Lut is home and Vex stands on a ledge in the sunken city', () => {
    const sim = new GameSimulation();
    sim.startRun('street-2');
    sim.mode = 'playing';
    const pl = makePlatform(sim.rng, 200, 400, 300, 'normal', 1150, 'standard');
    Object.assign(sim, { depth: 1150, platforms: [pl], enemies: [], limb: null, activeBoss: null, arena: null, checkpointPhase: 'none', passage: null });
    Object.assign(sim.player, { onGround: true, groundPlat: pl, judge: 0 });
    sim.script.reset();
    callStreet(sim);
    expect(sim.passage).toBeNull();
    saveStore.data.story.step = 4;
    callStreet(sim);
    expect(sim.passage).not.toBeNull();
    expect(heard('street')).toBe(true);
    sim.passage = null;
    callStreet(sim);
    expect(sim.passage).toBeNull();
  });

  it('has places to come back to that are quiet, and an ear that tires', () => {
    for (const m of MARKS) expect(m).toBeLessThan(STREET.home);
    const sim = enter();
    const s = sim.side!.street!;
    const strict = limitOf(s);
    s.caught = 4;
    expect(limitOf(s)).toBeGreaterThan(strict + 10);
    expect(heard('street')).toBe(false);
  });
});
