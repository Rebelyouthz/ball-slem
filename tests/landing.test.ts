import { bodyShare } from '../src/rpg/Body';
import { MOVES } from '../src/rpg/Mastery';
import '../tools/balance/browser';
import { bus } from "../src/core/EventBus";
import { sfx } from "../src/audio/AudioEngine";
import { vi } from "vitest";
import { beforeEach, describe, expect, it } from 'vitest';
import { SHAFT_L, SHAFT_R } from '../src/core/Constants';
import { moveAndCollide, standOn } from '../src/game/dive/Collide';
import { actStance } from '../src/game/dive/Falls';
import { GameSimulation } from '../src/game/GameSimulation';
import { goHome } from '../src/game/home/Home';
import { fallTime } from '../src/game/Gravity';
import { crashShare, DROP, dropDanger, HAMMER, judgeLanding, LANDINGS, LandingHands, rankOf, tightness, type Hands } from '../src/game/Landing';
import { paceOf, TrickDirector, TRICKS } from '../src/game/Tricks';
import { input } from '../src/input/InputManager';
import { MOODS } from '../src/rendering/vex/Face';
import { along, STANCE_OF, STANCES } from '../src/rendering/vex/Stances';
import { rpg } from '../src/rpg/Progression';
import { saveStore } from '../src/rpg/SaveStore';
import { BOSS_ROSTER, type Platform } from '../src/world/Entities';

const STEP = 1 / 120;
const WINDOW = 0.19;
const none: Hands = { up: Infinity, down: Infinity, both: Infinity, button: Infinity };
const keys = input as unknown as { held: Record<string, boolean>; justPressedFrame: Record<string, boolean> };

beforeEach(() => {
  input.moveX = input.moveY = 0;
  input.aimFromStick = false;
  input.clearPresses();
  for (const k in keys.held) keys.held[k] = false;
  saveStore.data.settings.tutorialEnabled = false;
});

describe('what a fall costs', () => {
  it('is nothing for three rows, a third right after that and everything from far up', () => {
    expect(crashShare(DROP.soft)).toBe(0);
    expect(crashShare(DROP.soft + 5)).toBeGreaterThan(0.29);
    expect(crashShare(DROP.soft * 2)).toBeLessThan(0.9);
    expect(crashShare(DROP.soft * 2.6)).toBe(1);
    expect(dropDanger(DROP.warn)).toBe(0);
    expect(dropDanger(DROP.soft)).toBe(1);
  });
});

describe('the verdict', () => {
  const caught = (down: number, height = 1.2) => judgeLanding({ ...none, up: down + 0.2, down }, height, WINDOW);

  it('goes through every grade as the catch gets further from the ground', () => {
    const seen = [0, 0.05, 0.1, 0.16, 0.22, 0.33, 0.5].map((off) => caught(off).grade);
    expect(seen).toEqual(['amazing', 'perfect', 'great', 'good', 'okay', 'bad', 'awful']);
    let pain = 0;
    for (let off = 0; off < 0.5; off += 0.01) {
      const v = caught(off);
      expect(v.pain).toBeGreaterThanOrEqual(pain - 1e-9);
      if (rankOf(v.grade) >= rankOf('good')) expect(v.pain).toBe(0);
      else expect(v.pain).toBeGreaterThan(0);
      pain = v.pain;
    }
  });

  it('forgives a hand that comes a moment after the ground', () => {
    expect(caught(-0.03).grade).toBe('amazing');
    expect(caught(-0.1).pain).toBe(0);
  });

  it('takes any height, but gives less and less time', () => {
    for (const height of [1.1, 2, 5, 20]) expect(caught(0.01, height).pain).toBe(0);
    expect(tightness(6)).toBeLessThan(tightness(2));
    expect(caught(0.15, 1.1).pain).toBe(0);
    expect(caught(0.15, 6).pain).toBeGreaterThan(0);
  });

  it('wants both halves of the move, up shortly before and then down', () => {
    expect(judgeLanding({ ...none, up: 0.02 }, 1.2, WINDOW)).toMatchObject({ pain: 0.5, slip: 'uncaught' });
    expect(judgeLanding({ ...none, up: 1.6, down: 0.01 }, 1.2, WINDOW).pain).toBeGreaterThan(0.5);
    expect(judgeLanding(none, 1.2, WINDOW)).toMatchObject({ pain: 1, slip: 'untried', grade: 'awful' });
  });

  it('never lets the button alone save more than half', () => {
    for (let t = -0.1; t < 0.6; t += 0.01) expect(judgeLanding({ ...none, button: t }, 1.1, WINDOW).pain).toBeGreaterThanOrEqual(0.5);
    expect(judgeLanding({ ...none, button: 0.02 }, 1.1, WINDOW).slip).toBe('button');
  });

  it('takes both sticks up as well, and throws Vex on', () => {
    const v = judgeLanding({ ...none, up: 0.02, both: 0.02, button: 0.02 }, 1.5, WINDOW);
    expect(v).toMatchObject({ grade: 'perfect', pain: 0, spring: true });
    expect(judgeLanding({ ...none, up: 0.5, both: 0.5 }, 1.5, WINDOW).pain).toBeGreaterThan(0.5);
  });
});

describe('the hands', () => {
  it('feel up and then down, and take hammering for nothing', () => {
    const h = new LandingHands();
    const hold = (left: number, seconds: number) => {
      for (let t = 0; t < seconds; t += STEP) h.feel(STEP, left, false, false);
    };
    hold(-1, 0.1);
    expect(h.up).toBeLessThan(0.11);
    expect(h.done).toBe(false);
    hold(1, 0.05);
    expect(h.done).toBe(true);
    expect(h.down).toBeLessThan(0.06);
    const key = new LandingHands();
    key.feel(STEP, 0, false, true);
    key.feel(STEP, -1, false, false);
    expect(key.up).toBe(0);
    hold(0, HAMMER / 4);
    hold(-1, 0.03);
    expect(h.up).toBe(Infinity);
  });
});

/** A dive with nothing but a floor, and Vex far above it. */
function above(gap: number): GameSimulation {
  const sim = new GameSimulation();
  sim.startRun('LAND');
  const floor = { x: SHAFT_L, y: 100 + gap, w: SHAFT_R - SHAFT_L, h: 18, type: 'normal', angle: 0, vx: 0, broken: false, spots: [] } as unknown as Platform;
  sim.platforms = [floor];
  sim.worldProps = [];
  sim.enemies = [];
  sim.pickups = [];
  sim.lanterns = [];
  sim.icicles = [];
  sim.gears = [];
  sim.secrets = [];
  sim.lastSpawnY = 1e6;
  sim.crusherGraceTimer = 1e6;
  sim.nextCheckpointDepth = 1e9;
  sim.nextBossRosterIdx = BOSS_ROSTER.length;
  sim.passedBestRecordThisRun = true;
  Object.assign(sim.player, { x: 600, y: 100, vx: 0, vy: 0, onGround: false, invulnTimer: 0, bags: 0 });
  rpg.maxHp = rpg.hp = 100;
  rpg.lives = 1;
  return sim;
}

/** Drops Vex and plays the landing. `off` is how long before the ground the stick comes down. */
function fall(gap: number, how: 'nothing' | 'catch' | 'both' | 'button', off = 0.01, moveX = 0, seconds = 2.6) {
  const sim = above(gap);
  const p = sim.player;
  let up = 0;
  let rolled = false;
  const stances = new Set<string>();
  for (let t = 0; t < seconds && sim.mode === 'playing'; t += STEP) {
    const { left, height } = sim.ahead;
    if (height > 1) {
      if (how === 'catch') input.moveY = left < off ? 1 : left < off + 0.25 ? -1 : 0;
      if (how === 'both' && left < off) {
        input.moveY = -1;
        input.aimFromStick = true;
        input.aimY = -1;
      }
      if (how === 'button' && left < off && p.jumpBuffer <= 0) keys.justPressedFrame.jump = true;
      if (left < 0.1) input.moveX = moveX;
    } else if (p.onGround && p.judge <= 0) input.moveY = 0;
    sim.fixedUpdate(STEP);
    if (p.stance) stances.add(p.stance);
    if (sim.landings) up = Math.max(up, -p.vy);
    if (sim.tricks.current?.on.includes('roll')) rolled = true;
  }
  input.moveY = input.moveX = 0;
  input.aimFromStick = false;
  return { sim, hp: rpg.hp, up, rolled, stances };
}

describe('coming down in the shaft', () => {
  it('kills from high up without a try, and hurts less from lower', () => {
    expect(fall(1600, 'nothing').sim.mode).toBe('gameover');
    const low = fall(460, 'nothing');
    expect(low.sim.mode).toBe('playing');
    expect(low.hp).toBeLessThan(75);
    expect(low.hp).toBeGreaterThan(20);
    expect(low.stances.has('flat')).toBe(true);
  });

  it('is whole from any height with the catch in time', () => {
    for (const gap of [460, 900, 1600, 2400]) {
      const { hp, sim, stances } = fall(gap, 'catch');
      expect([gap, hp]).toEqual([gap, 100]);
      expect(sim.landings).toBe(1);
      expect(stances.has('star') || stances.has('hero')).toBe(true);
    }
  });

  it('is the same fall for a beginner, who only takes longer to come down', () => {
    // Every piece found, so none lies in the way, and nothing practised.
    saveStore.data.limbs = [...MOVES.map((m) => m.id), 'rope2'];
    saveStore.data.school = {};
    try {
      expect(bodyShare()).toBeLessThan(0.2);
      expect(fall(1600, 'nothing', 0, 0, 6).sim.mode).toBe('gameover');
      expect(fall(460, 'nothing', 0, 0, 6).hp).toBeLessThan(75);
      for (const gap of [460, 900, 1600]) expect([gap, fall(gap, 'catch', 0.01, 0, 6).hp]).toEqual([gap, 100]);
      const half = fall(1600, 'button', 0.05, 0, 6).hp;
      expect(half).toBeGreaterThan(44);
      expect(half).toBeLessThan(52);
    } finally {
      saveStore.data.limbs = undefined;
    }
  });

  it('saves half with the button', () => {
    const { hp } = fall(1600, 'button', 0.05);
    expect(hp).toBeGreaterThanOrEqual(45);
    expect(hp).toBeLessThanOrEqual(51);
  });

  it('throws Vex on with both sticks up, and rolls to the side', () => {
    const both = fall(700, 'both', 0.03);
    expect(both.hp).toBe(100);
    expect(both.up).toBeGreaterThan(560);
    const side = fall(700, 'catch', 0.01, 1);
    expect(side.rolled).toBe(true);
    expect(side.up).toBeLessThan(60);
  });

  it('goes slower the first times, so there is time to learn', () => {
    saveStore.data.settings.tutorialEnabled = true;
    saveStore.data.landed = 0;
    const sim = above(420);
    let slowest = 1;
    for (let t = 0; t < 2; t += STEP) {
      sim.fixedUpdate(STEP);
      slowest = Math.min(slowest, sim.lesson);
    }
    expect(slowest).toBeLessThan(0.6);
    expect(sim.lesson).toBeGreaterThan(0.95);
  });
});

describe('back home after a deadly fall', () => {
  it('has a whole body again', () => {
    const { sim } = fall(1600, 'nothing');
    expect(sim.burst).not.toBeNull();
    goHome(sim);
    expect(sim.burst).toBeNull();
    expect(sim.player.stance).toBeNull();
  });
});

describe('the acting', () => {
  function catchDeck(angle: number, vx: number) {
    const sim = above(110);
    const p = sim.player, pl = sim.platforms[0];
    Object.assign(pl, { type: angle ? 'tipping' : 'moving', angle, surfaceVx: vx, x: 420, w: 360 });
    Object.assign(p, { x: 600, y: pl.y - p.r - 1, vy: 730, drop: 110 });
    const deck = moveAndCollide(sim, STEP, sim.stats, 0);
    expect(deck).toBe(pl);
    standOn(sim, STEP, sim.stats, deck);
    return sim;
  }

  it('leans downhill or behind the rail without changing the grade', () => {
    for (const dir of [-1, 1]) {
      const tilt = catchDeck(.2 * dir, 0);
      expect(tilt.player.stance).toBe('balance');
      expect(tilt.player.stanceDir).toBe(dir);
      const rail = catchDeck(0, 146 * dir);
      expect(rail.player.stance).toBe('skid');
      expect(rail.player.stanceDir).toBe(-dir);
      expect(rail.player.judge).toBe(0);
    }
    expect(catchDeck(0, 15).player.stance).toBe('squat');
  });

  it('lets a jump or dash interrupt either recovery immediately', () => {
    for (const sim of [catchDeck(-.17, 0), catchDeck(0, 125)]) {
      const p = sim.player;
      actStance(sim, STEP);
      expect(p.mood).toBeTruthy();
      if (p.stance === 'balance') p.onGround = false;
      else p.dashTimer = .15;
      actStance(sim, STEP);
      expect(p.stance).toBeNull();
    }
  });

  it('has a stance for every grade that ends standing, with faces that exist and differ', () => {
    for (const g of LANDINGS) expect(STANCES[STANCE_OF[g]]).toBeDefined();
    expect(new Set(LANDINGS.slice(1).map((g) => STANCE_OF[g])).size).toBe(7);
    for (const [id, s] of Object.entries(STANCES)) {
      expect(along(s.sink, 1), id).toBeCloseTo(1);
      expect(along(s.lean, 1), id).toBe(0);
      expect(along(s.turn, 1), id).toBe(0);
      expect(s.faces.length, id).toBeGreaterThanOrEqual(3);
      for (const row of s.faces) for (const m of row) expect(MOODS[m], m).toBeDefined();
      for (const c of [s.sink, s.lean, s.turn, s.freeX, s.freeY, s.gunX, s.gunY, s.show]) for (let i = 2; i < c.length; i += 2) expect(c[i]).toBeGreaterThan(c[i - 2]);
    }
  });
});

describe('the tempo of a move', () => {
  it('knows how long a fall takes', () => {
    expect(fallTime(0, 0)).toBe(0);
    expect(fallTime(400, 0)).toBeGreaterThan(fallTime(200, 0));
    expect(fallTime(100, -500)).toBeGreaterThan(fallTime(100, 0) + 0.2);
  });

  it('gives a 720 at least most of a second, and never starts one there is no room for', () => {
    for (const t of TRICKS) {
      const turns = Math.max(Math.abs(t.roll), Math.abs(t.twist), Math.abs(t.tumble));
      if (turns >= 2) expect(paceOf(t).calm, t.id).toBeGreaterThan(0.9);
    }
    const d = new TrickDirector(() => 0.5);
    d.flow = 100;
    d.room = 0.5;
    d.air.count = 5;
    const low = d.ask('spin', 1)!.trick;
    expect(Math.abs(low.twist)).toBeLessThan(1.5);
    const e = new TrickDirector(() => 0.5);
    e.flow = 100;
    e.room = 1.6;
    e.air.count = 5;
    expect(e.ask('spin', 1)!.trick.id).toBe('flat10');
    expect(e.span).toBeGreaterThan(1);
  });

  it('follows the jump, so the move is done right before the ground', () => {
    for (const total of [0.8, 1, 1.15]) {
      const d = new TrickDirector(() => 0.5);
      d.flow = 100;
      d.room = total;
      d.air.count = 3;
      d.ask('spin', 1);
      let done = 0;
      for (let t = 0; t < total; t += STEP) {
        d.update(STEP, false, total - t);
        if (!d.current && !done) done = t;
      }
      expect(done, String(total)).toBeGreaterThan(total * 0.6);
      expect(done).toBeLessThan(total);
    }
  });
});

describe('Kaelen on the radio',()=>{
  it('only guides three ordinary attempts, with one up and down per catch',()=>{
    const d=saveStore.data;
    d.settings.tutorialEnabled=true;
    d.guidedFalls=0;
    const calls=vi.spyOn(sfx,'speak');
    const reports:string[]=[];
    const off=bus.on('comms:show',m=>{if(m.tip)reports.push(m.tip)});
    try {
      fall(420,'catch');
      fall(500,'nothing');
      fall(520,'catch');
      fall(520,'catch');
      expect(calls.mock.calls.flat()).toEqual(['up','down','up','up','down']);
      expect(reports).toEqual(['fine','guide','fine']);
      expect(d.guidedFalls).toBe(3);
    } finally {calls.mockRestore();off();delete d.guidedFalls;}
  });
  it('skips safe ledges, daily dives and disabled hints',()=>{
    const d=saveStore.data;
    const calls=vi.spyOn(sfx,'speak');
    d.guidedFalls=0;
    try {
      fall(500,'catch');
      d.settings.tutorialEnabled=true;
      fall(240,'nothing');
      const sim=above(430);sim.isDailyRun=true;
      for(let i=0;i<240;i++)sim.fixedUpdate(STEP);
      expect(calls).not.toHaveBeenCalled();
      expect(d.guidedFalls).toBe(0);
    } finally {calls.mockRestore();delete d.guidedFalls;}
  });
});
