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
    // A hit smarts for a moment, and then it is over.
    w.hit(0.1, false);
    for (let i = 0; i < 60; i++) w.update(DT, 0.9);
    expect(w.sore).toBeGreaterThan(0.6);
    expect(w.smart).toBeGreaterThan(0);
    for (let i = 0; i < 480; i++) w.update(DT, 0.9);
    expect(w.sore).toBeLessThan(0.06);
    expect(w.smart).toBeLessThanOrEqual(0);
    // He bleeds after a hit, not when he is well, and always a little when he is nearly dead.
    expect(w.bleeding(0.9)).toBe(0);
    expect(w.bleeding(0.1)).toBeGreaterThan(0);
    w.ache();
    expect(w.bleeding(0.9)).toBe(1);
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
    expect(rose).toBeLessThan(34);
    expect(out).toBeGreaterThan(sim.player.r);
  });

  it('down and out takes the short way: not so far, and the same fall', () => {
    stand(20);
    push(0.6, 1);
    const short = flight();
    expect(short.left).toBe(true);
    stand(20);
    push(0.6, -1);
    expect(flight().out).toBeGreaterThan(short.out + 20);
  });

  it('turns only with the stick up, a new way each time, and gets round before the ground comes', () => {
    for (const limbs of [['hop', 'land'], undefined])
      for (const drop of [115, 180, 300]) {
        const ways = new Set<string>();
        for (const [x, y] of [[0.6, -1], [0.6, -1], [0.6, -1], [0.6, 1], [1, 0]]) {
          saveStore.data.limbs = limbs as never;
          const tips = y < 0 ? ways.size : 0;
          stand(20);
          sim.player.tips = tips;
          sim.platforms[1].y = 260 + drop;
          push(x, y);
          let flip = '';
          let fell = false;
          for (let i = 0; i < 260; i++) {
            const was = sim.player.onGround;
            sim.fixedUpdate(DT);
            if (was && !sim.player.onGround && !flip) flip = sim.tricks.current?.id ?? '-';
            fell ||= sim.player.stance === 'faceplant';
            if (flip && sim.player.onGround) break;
          }
          saveStore.data.limbs = undefined;
          expect([drop, x, y, flip !== '-', fell]).toEqual([drop, x, y, y < 0, false]);
          if (y < 0) ways.add(flip);
        }
        expect([...ways].sort()).toEqual(['back', 'front', 'shifty']);
      }
  });

  it('lets a growing push carry the visible body out instead of snapping it back', () => {
    stand(2);
    push(.35, 0);
    const p = sim.player;
    for (let i=0; i<160 && p.lean < .7; i++) sim.fixedUpdate(DT);
    expect(p.lean).toBeGreaterThanOrEqual(.7);
    let at = p.x + p.slipX;
    push(.8, 0);
    for (let i=0; i<10; i++) {
      sim.fixedUpdate(DT);
      expect(p.x + p.slipX).toBeGreaterThanOrEqual(at - .01);
      at = p.x + p.slipX;
    }
    expect(p.onGround).toBe(false);
  });

  it('peels off the lip without a half-radius vertical pop on release', () => {
    stand(1);
    push(.35, 0);
    const p = sim.player;
    for (let i=0; i<240 && p.onGround; i++) {
      const shown = p.y + p.slipY;
      sim.fixedUpdate(DT);
      expect(p.y + p.slipY - shown).toBeLessThan(p.r * .32);
    }
    expect(p.onGround).toBe(false);
    expect(p.coyoteTimer).toBeGreaterThan(0);
  });

  it.each([.12, .3, .5])('glides farther over the lip and falls with a light push of %s', x => {
    stand(3);
    push(x, 0);
    for (let i = 0; i < 16; i++) sim.fixedUpdate(DT);
    const first = sim.player.slipX;
    expect(first).toBeGreaterThan(0);
    for (let i = 0; i < 16; i++) sim.fixedUpdate(DT);
    expect(sim.player.slipX).toBeGreaterThan(first);
    expect(sim.player.onGround).toBe(true);
    expect(flight(360).left).toBe(true);
  });

  it.each([.501, .8, 1])('keeps walking without a braking frame over half stick (%s)', x => {
    stand(3);
    push(x, 0);
    sim.player.vx = 160;
    for (let i = 0; i < 48 && sim.player.onGround; i++) {
      sim.fixedUpdate(DT);
      expect(sim.player.lean).toBe(0);
      expect(sim.player.vx).toBeGreaterThan(0);
    }
    expect(sim.player.onGround).toBe(false);
  });

  it('is nothing at all straight up, straight down or with a light touch', () => {
    stand(20);
    for (const [x, y] of [[0, -1], [0, 1], [0.1, 1], [0.03, 0.02]]) {
      push(x, y);
      expect(edgeAsked(sim), `${x} ${y}`).toBeNull();
    }
    push(0.6, -1);
    expect(edgeAsked(sim)?.move).toBe('tip');
    push(0.6, 1);
    expect(edgeAsked(sim)?.move).toBe('drop');
    push(1, 0);
    expect(edgeAsked(sim)?.move).toBe('drop');
    // In a side shaft a gap is run over.
    sim.side = {} as never;
    expect(edgeAsked(sim)).toBeNull();
    sim.side = null;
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

  it('comes back when the stick is let go before he is over', () => {
    stand(3);
    push(0.27, 0.36);
    for (let i = 0; i < 20; i++) sim.fixedUpdate(DT);
    expect(sim.player.lean).toBeGreaterThan(0.1);
    push(0, 0);
    for (let i = 0; i < 60; i++) sim.fixedUpdate(DT);
    expect([sim.player.onGround, sim.player.lean]).toEqual([true, 0]);
  });

  it('falls no faster with the stick down until he has learnt to slam', () => {
    const fastest = (y: number): number => {
      saveStore.data.limbs = ['hop'];
      stand(3);
      push(0.6, y);
      let most = 0;
      for (let i = 0; i < 200 && (sim.player.onGround ? i < 100 : sim.player.drop < 200); i++) {
        sim.fixedUpdate(DT);
        most = Math.max(most, sim.player.vy);
      }
      saveStore.data.limbs = undefined;
      return most;
    };
    expect(fastest(1)).toBeLessThanOrEqual(fastest(-1) + 30);
    expect(fastest(1)).toBeLessThan(FALL_SPEED * 0.7);
  });

  it('slams on a new push down in the air, not on the one that took him over the edge, and only when it is known', () => {
    const drop = (known: boolean, again: boolean, x = 0): boolean => {
      saveStore.data.limbs = known ? ['hop', 'pound'] : ['hop'];
      stand(3);
      sim.platforms.pop();
      push(0.6, 1);
      let slams = false;
      let air = 0;
      for (let i = 0; i < 150; i++) {
        sim.fixedUpdate(DT);
        if (!sim.player.onGround) air++;
        if (again && air > 6) air < 14 ? push(0, 0) : push(x, 1);
        slams ||= sim.player.meteorSlamActive;
      }
      saveStore.data.limbs = undefined;
      return slams;
    };
    expect(drop(true, true)).toBe(true);
    expect(drop(true, false)).toBe(false);
    expect(drop(true, true, 1)).toBe(false);
    expect(drop(false, true)).toBe(false);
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
    expect(flight().rose).toBeLessThan(34);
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

describe('the line', () => {
  afterEach(() => {
    input.puppet = null;
    input.moveX = 0;
  });
  const hold = (on: boolean): void => {
    input.puppet = { press: new Set(on ? ['grapple'] : []), hold: new Set(on ? ['grapple'] : []) } as never;
  };

  it('is seen on every throw, also when there is nothing to grab, and comes back', () => {
    stand(-60);
    sim.platforms = [];
    sim.lanterns = [];
    Object.assign(sim.player, { y: 400, onGround: false, groundPlat: null });
    hold(true);
    sim.fixedUpdate(DT);
    expect(sim.player.grappleActive).toBe(false);
    expect(sim.player.cast).toBeGreaterThan(0.9);
    expect(Math.hypot(sim.player.castX, sim.player.castY)).toBeGreaterThan(80);
    expect(sim.player.castY).toBeLessThan(0);
    for (let i = 0; i < 80; i++) sim.fixedUpdate(DT);
    expect(sim.player.cast).toBeLessThanOrEqual(0);
  });

  it('comes home when it is let go, instead of being gone', () => {
    stand(-60);
    sim.platforms = [];
    Object.assign(sim.player, { x: 560, y: 420, vx: 80, onGround: false, groundPlat: null });
    sim.lanterns = [{ ax: 620, ay: 240, len: 46, angle: 0, angVel: 0, color: '#ffd9a0' }];
    hold(true);
    for (let i = 0; i < 12; i++) sim.fixedUpdate(DT);
    expect(sim.player.grappleActive).toBe(true);
    hold(false);
    sim.fixedUpdate(DT);
    expect(sim.player.grappleActive).toBe(false);
    expect(sim.player.cast).toBeGreaterThan(0.5);
  });
});
