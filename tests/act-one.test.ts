import '../tools/balance/browser';
import { existsSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { bus } from '../src/core/EventBus';
import { LYING, setStage } from '../src/core/Constants';
import { uprightShape } from '../src/core/StageFit';
import { GameSimulation } from '../src/game/GameSimulation';
import { MOMENTS, hear, heard } from '../src/game/Moments';
import { beatBoss } from '../src/game/boss/Defeat';
import { openArena } from '../src/game/boss/Arena';
import { PLUG, plugged } from '../src/game/cart/Plug';
import { buildPress, holdTime, PRESS } from '../src/game/rooms/Press';
import { dash } from '../src/game/dive/Abilities';
import { input } from '../src/input/InputManager';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { ANVIL, stepsDone, talkWaiting } from '../src/rpg/Story';
import { STORY } from '../src/rpg/catalog/Story';
import { MOVES } from '../src/rpg/Mastery';
import { EXAM } from '../src/game/boss/Exam';
import { makeStrikes, strike, strikeHits } from '../src/game/boss/Strikes';
import { recording } from '../src/audio/StoryVoices';
import { ACT } from '../src/story/Act';
import { ACT_SECONDS } from '../src/story/ActSeconds';
import { BOSS_ROSTER } from '../src/world/Entities';

const STEP = 1 / 120;

function dive(): GameSimulation {
  const sim = new GameSimulation();
  sim.startRun('act-one');
  sim.mode = 'playing';
  Object.assign(sim, { platforms: [], worldProps: [], enemies: [], pickups: [], lanterns: [], gears: [], icicles: [], lastSpawnY: 1e6, crusherGraceTimer: 1e6, nextCheckpointDepth: 1e9, nextBossRosterIdx: BOSS_ROSTER.length, nextEndlessBossDepth: 1e9, storyAt: Infinity });
  sim.gripen.at = 1e9;
  return sim;
}

beforeEach(() => {
  setStage(LYING);
  input.clearPresses();
  saveStore.data = newSave();
  saveStore.data.limbs = ['hop', 'shoot', 'stomp', 'land', 'dash'];
});

describe('the Squeeze', () => {
  /** Runs at the press from the way in. Dashes at `dashAt` seconds after it opens, or only walks. */
  function run(dashes: boolean, late = 0): { sim: GameSimulation; hurt: boolean } {
    const sim = dive();
    buildPress(sim, sim.rng, 200, 70, 'standard');
    const g = sim.rooms.presses![0];
    const p = sim.player;
    const near = g.x - g.side * (PRESS.half + p.r + 4);
    p.x = p.prevX = near;
    p.y = p.prevY = g.floor.y - p.r - 1;
    p.vy = 0;
    let hurt = false;
    const from = saveStore.data.squeezed ?? 0;
    for (let i = 0; i < 120 * 4 && !g.done; i++) {
      const start = Math.abs(p.x - near) < 14;
      const scroll = g.floor.y;
      const goes = g.t > 1.56 + late || !start;
      if (goes) p.vx = g.side * Math.max(sim.stats.moveSpeed, Math.abs(p.vx));
      if (dashes && goes && start && p.dashCdTimer <= 0) {
        dash(sim, sim.stats, g.side, 0);
      }
      sim.fixedUpdate(STEP);
      expect(g.floor.y).toBeLessThanOrEqual(scroll + 0.01);
      if ((saveStore.data.squeezed ?? 0) > from) {
        hurt = true;
        break;
      }
    }
    return { sim, hurt };
  }

  for (const [name, shape] of [['lying', LYING], ['upright', uprightShape(390, 844)]] as const) {
    it(`lets nobody walk through, but everybody who dashes on three (${name})`, () => {
      setStage(shape);
      expect(run(false).hurt).toBe(true);
      saveStore.data.squeezed = 0;
      const { sim, hurt } = run(true);
      expect(hurt).toBe(false);
      expect(sim.rooms.presses![0].done).toBe(true);
      saveStore.data.squeezed = 0;
      // A quick thumb is a tenth late. After two misses there is time for anybody.
      expect(run(true, 0.1).hurt).toBe(false);
      saveStore.data.squeezed = 2;
      saveStore.data.heard = [];
      const calm = run(true, 0.36).sim;
      expect(calm.rooms.presses![0].done).toBe(true);
      expect(heard('squeeze')).toBe(true);
      setStage(LYING);
    });
  }

  it('gets kinder every time it has caught somebody', () => {
    const first = holdTime();
    saveStore.data.squeezed = 2;
    expect(holdTime()).toBeGreaterThan(first * 1.7);
    saveStore.data.squeezed = 50;
    expect(holdTime()).toBeLessThan(0.8);
  });
});

describe('the Drill Warden', () => {
  it('asks if it may drill now, and drills', () => {
    saveStore.data.story.step = 2;
    const sim = dive();
    openArena(sim, 0);
    for (let i = 0; i < 120 * 40 && sim.arena?.stage !== 'fight'; i++) sim.fixedUpdate(STEP);
    const boss = sim.activeBoss!;
    expect(boss.tier).toBe(0);
    beatBoss(sim, boss);
    let deepest = 0;
    for (let i = 0; i < 120 * 30 && sim.wreck; i++) {
      deepest = Math.max(deepest, boss.y);
      rpg.hp = rpg.maxHp;
      sim.fixedUpdate(STEP);
    }
    expect(sim.wreck).toBeNull();
    expect(deepest).toBeGreaterThan(700);
    expect(heard('bored')).toBe(true);
    expect(plugged(sim)).toBe(false);
    for (let i = 0; i < 120 * 8 && sim.arena; i++) sim.fixedUpdate(STEP);
    expect(sim.arena).toBeNull();
    expect(plugged(sim)).toBe(true);
    // It is stuck below its own arena, and never above it.
    expect(PLUG.depth).toBeGreaterThan(BOSS_ROSTER[0].depth + 20);
  });
});

describe('the ones after the Drill Warden', () => {
  for (const [tier, key, gone] of [[1, 'cold', ['k8-05', 'k8-06', 'k8-07']], [2, 'salt', ['k11-08']], [3, 'stopped', ['k14-06', 'k14-07', 'k14-08', 'k14-09']], [4, 'misfiled', ['k16-09', 'k16-10', 'k16-11', 'k16-12']]] as const) {
    it(`have the last word, and only once (${key})`, () => {
      saveStore.data.story.step = 4;
      const said: string[] = [];
      const off = bus.on('comms:show', (p) => void (p.take && said.push(p.take)));
      const sim = dive();
      openArena(sim, tier);
      for (let i = 0; i < 120 * 40 && sim.arena?.stage !== 'fight'; i++) sim.fixedUpdate(STEP);
      const boss = sim.activeBoss!;
      beatBoss(sim, boss);
      for (let i = 0; i < 120 * 30 && sim.wreck; i++) sim.fixedUpdate(STEP);
      expect(sim.wreck).toBeNull();
      expect(heard(key)).toBe(true);
      for (let i = 0; i < 120 * 12; i++) sim.script.tick(STEP);
      expect(said).toEqual(expect.arrayContaining([...gone]));
      if (typeof off === 'function') off();
      // The next time there is nothing left to say.
      const again = dive();
      openArena(again, tier);
      for (let i = 0; i < 120 * 40 && again.arena?.stage !== 'fight'; i++) again.fixedUpdate(STEP);
      const old = again.activeBoss!;
      beatBoss(again, old);
      expect(old.plea).toBeUndefined();
    });
  }
});

describe('the names', () => {
  it('are read out once, one after the other, and then she is worn out', () => {
    saveStore.data.story.step = 8;
    const said: string[] = [];
    const off = bus.on('comms:show', (p) => void (p.take && said.push(p.take)));
    const sim = dive();
    openArena(sim, 4);
    for (let i = 0; i < 120 * 40 && sim.arena?.stage !== 'fight'; i++) sim.fixedUpdate(STEP);
    const boss = sim.activeBoss!;
    saveStore.data.heard = [...(saveStore.data.heard ?? []), 'signed'];
    let tired = false, seen = false;
    boss.hp = boss.maxHp * 0.5;
    for (let i = 0; i < 120 * 60 && !tired; i++) {
      rpg.hp = rpg.maxHp;
      sim.player.invulnTimer = 1;
      boss.row = 0;
      sim.fixedUpdate(STEP);
      if (boss.move === 'names') seen = true;
      else if (seen && boss.actionState === 'stunned') tired = true;
    }
    expect(tired).toBe(true);
    for (let i = 0; i < 120 * 4; i++) sim.script.tick(STEP);
    expect(said.filter((id) => /^k16-0[3-8]$/.test(id))).toEqual(['k16-03', 'k16-04', 'k16-05', 'k16-06', 'k16-07', 'k16-08']);
    if (typeof off === 'function') off();
  });
});

describe('the heart of the machine', () => {
  const meet = (): { sim: GameSimulation; said: string[]; off: () => void } => {
    const said: string[] = [];
    const off = bus.on('comms:show', (p) => void (p.take && said.push(p.take)));
    const sim = dive();
    openArena(sim, 5);
    for (let i = 0; i < 120 * 40 && sim.arena?.stage !== 'fight'; i++) sim.fixedUpdate(STEP);
    return { sim, said, off: () => void (typeof off === 'function' && off()) };
  };

  it('asks for every move in the order they were learnt, and then has nothing left', () => {
    const order = MOVES.map((m) => m.id);
    const asked = EXAM.map((q) => order.indexOf(q.move));
    expect([...asked].sort((a, b) => a - b)).toEqual(asked);
    saveStore.data.story.step = 8;
    const { sim, off } = meet();
    const boss = sim.activeBoss!;
    boss.hp = boss.maxHp * 0.3;
    const kinds = new Set<string>();
    let tired = false, seen = false;
    for (let i = 0; i < 120 * 40 && !tired; i++) {
      rpg.hp = rpg.maxHp;
      sim.player.invulnTimer = 1;
      Object.assign(sim.player, { x: 600, y: sim.arena!.floor.y - sim.player.r, vy: 0 });
      sim.fixedUpdate(STEP);
      if (boss.move !== 'exam') continue;
      seen ||= boss.actionState === 'attack';
      for (const s of sim.arena!.strikes) if (s.alive) kinds.add(s.kind);
      tired = seen && boss.actionState === 'stunned';
    }
    expect(tired).toBe(true);
    expect([...kinds]).toEqual(expect.arrayContaining(['wave', 'column', 'ray']));
    off();
  });

  it('leaves somewhere to be for every question', () => {
    const r = 21.4, floor = 600;
    const s = makeStrikes();
    // A low ledge is over the columns and under nothing, and a jump clears the small wave but not the wall.
    expect(strikeHits(strike(s, 'column', { x: 400, y: floor, life: 1, w: 130, h: 112 }), 400, floor - 158 - r, r)).toBe(false);
    expect(strikeHits(strike(s, 'wave', { x: 400, y: floor, life: 1, w: 40, h: 40 }), 400, floor - 90, r)).toBe(false);
    expect(strikeHits(strike(s, 'wave', { x: 400, y: floor, life: 1, w: 34, h: 236 }), 400, floor - 116, r)).toBe(true);
    const ray = strike(s, 'ray', { x: 0, y: floor - 34, x2: 900, y2: floor - 34, life: 1, w: 16 });
    expect(strikeHits(ray, 400, floor - r, r)).toBe(true);
    expect(strikeHits(ray, 400, floor - 80, r)).toBe(false);
  });

  it('puts the roof down when it is told that it can, and then the credits roll', () => {
    saveStore.data.story.step = STORY.findIndex((s) => s.id === 'overseer');
    const { sim, said, off } = meet();
    const seen: string[] = [];
    const offs = [bus.on('story:found', ({ id }) => void seen.push(id)), bus.on('story:credits', () => void seen.push('credits')), bus.on('screen:changed', ({ top }) => void seen.push(top as string))];
    const boss = sim.activeBoss!;
    beatBoss(sim, boss);
    expect(boss.plea).toBeDefined();
    const wins = saveStore.data.victories;
    for (let i = 0; i < 120 * 40 && sim.wreck; i++) sim.fixedUpdate(STEP);
    expect(seen).toEqual(['overseer', 'credits', 'victory']);
    expect([sim.wreck, sim.mode, saveStore.data.victories]).toEqual([null, 'victory', wins + 1]);
    expect(said).toContain('k19-08');
    expect(stepsDone()).toBe(STORY.findIndex((s) => s.id === 'overseer') + 1);
    for (const o of offs) if (typeof o === 'function') o();
    off();
  });

  it('only blows up for somebody without the code', () => {
    saveStore.data.story.step = 3;
    const { sim, off } = meet();
    const boss = sim.activeBoss!;
    beatBoss(sim, boss);
    expect(boss.plea).toBeUndefined();
    off();
  });
});

describe('what is said in act one', () => {
  it('is said once, and only in its own time', () => {
    const sim = dive();
    sim.depth = 100;
    saveStore.data.limbs!.push('rope');
    const wise = MOMENTS.find((m) => m.id === 'let-go')!;
    expect(wise.when(sim)).toBe(true);
    hear('let-go');
    hear('let-go');
    expect(saveStore.data.heard!.filter((id) => id === 'let-go')).toHaveLength(1);
    delete saveStore.data.limbs;
    expect(wise.when(sim)).toBe(false);
    saveStore.data.highestBossCleared = 3;
    saveStore.data.story.step = 6;
    for (const depth of [100, 220, 320, 345]) {
      sim.depth = depth;
      for (const m of MOMENTS) expect(m.when(sim), m.id).toBe(false);
    }
  });

  it('begins with a death that is worth congratulating', () => {
    const d = saveStore.data;
    d.story.told = ['intro'];
    expect(talkWaiting()).toBeNull();
    d.runsPlayed = 1;
    expect(talkWaiting()?.id).toBe('first-death');
    d.story.told.push('first-death');
    expect(talkWaiting()).toBeNull();
    d.story.told.pop();
    delete d.limbs;
    expect(talkWaiting()).toBeNull();
  });

  it('has a voice for every word, in both languages', () => {
    for (const id of Object.keys(ACT)) for (const l of ['sv', 'en'] as const) {
      expect(ACT_SECONDS[l][id], `${l} ${id}`).toBeGreaterThan(0.2);
      expect(existsSync(`public/audio/lines/${l}/${id}.mp3`), `${l} ${id}`).toBe(true);
    }
    for (const line of ANVIL) {
      const r = recording(line)!;
      expect(r.marks).toHaveLength(line[1].split(/\s+/).length);
      expect(r.marks[0]).toBe(0);
    }
  });
});
