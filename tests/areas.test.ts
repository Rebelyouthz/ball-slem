import { wipeDisk } from '../tools/balance/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { LYING, setStage, SHAFT_L, SHAFT_R, W, zoneAt, ZONE_LORE, ZONES } from '../src/core/Constants';
import { bus } from '../src/core/EventBus';
import { SeededRNG } from '../src/core/SeededRNG';
import { uprightShape } from '../src/core/StageFit';
import { killEnemy } from '../src/game/dive/Enemies';
import { AFTER_LIFT, HITS } from '../src/game/dive/Gripen';
import { BEAT, beatLift } from '../src/game/dive/Heartbeat';
import { awaitLanding, touchDown } from '../src/game/dive/Falls';
import { buildWaterfall } from '../src/game/rooms/Waterfall';
import { GameSimulation } from '../src/game/GameSimulation';
import { stopAt } from '../src/rpg/Lift';
import { memoriesUnread, readMemories } from '../src/rpg/Memories';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { finishStep, talkHeld, talkWaiting } from '../src/rpg/Story';
import { ASIDES, MEMORIES } from '../src/rpg/catalog/Memories';
import { PEOPLE, STORY } from '../src/rpg/catalog/Story';
import { makePlatform } from '../src/world/ChunkGenerator';

const STEP = 1 / 120;
beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
  saveStore.data.settings.tutorialEnabled = false;
  setStage(LYING);
});

/** Falls slowly through the middle and cannot be hurt. */
const drift = (sim: GameSimulation, seconds: number, step?: () => boolean | void) => {
  for (let i = 0; i < seconds * 120; i++) {
    rpg.hp = rpg.maxHp;
    Object.assign(sim.player, { x: W / 2, y: 300, vx: 0, vy: 0, invulnTimer: 1 });
    sim.fixedUpdate(STEP);
    if (step?.()) return true;
  }
  return false;
};

describe('the claw drone', () => {
  const met = (depth = 0) => {
    const sim = new GameSimulation();
    sim.startRun('CLAW');
    sim.depth = depth;
    sim.zoneIdx = zoneAt(depth);
    sim.gripen.at = depth;
    drift(sim, 40, () => !!sim.gripen.foe);
    return sim;
  };
  const hit = (sim: GameSimulation) => {
    const foe = sim.gripen.foe!;
    foe.hp = 0;
    killEnemy(sim, foe, false);
    drift(sim, 0.9);
  };

  it('turns up early in the very first dive, and has room for itself', () => {
    const sim = new GameSimulation();
    sim.startRun('FIRST');
    expect(drift(sim, 60, () => !!sim.gripen.foe)).toBe(true);
    expect(sim.depth).toBeGreaterThanOrEqual(62);
    expect(sim.depth).toBeLessThan(110);
  });

  it('lets go of a memory after three hits, and one hard hit is only one', () => {
    const sim = met();
    const found: string[] = [];
    const off = bus.on('memory:found', ({ id }) => found.push(id));
    for (let i = 1; i <= HITS; i++) {
      expect(found).toEqual([]);
      hit(sim);
    }
    off();
    expect(found).toEqual([MEMORIES[0].id]);
    expect(saveStore.data.memories).toEqual(found);
    expect(memoriesUnread()).toBe(1);
    readMemories();
    expect(memoriesUnread()).toBe(0);
    drift(sim, 4);
    expect(sim.gripen.foe).toBeNull();
    expect(sim.gripen.at).toBeGreaterThan(sim.depth + 100);
  });

  it('pays gold where nothing is left to remember', () => {
    saveStore.data.memories = MEMORIES.map((m) => m.id);
    const sim = met();
    const before = saveStore.data.gold;
    for (let i = 0; i < HITS; i++) hit(sim);
    expect(saveStore.data.memories.length).toBe(MEMORIES.length);
    expect(saveStore.data.gold).toBeGreaterThan(before);
  });

  it('never hurts anybody and gives up after a while', () => {
    const sim = met();
    const foe = sim.gripen.foe!;
    sim.enemies = [foe];
    rpg.hp = rpg.maxHp;
    Object.assign(sim.player, { x: foe.x, y: foe.y, vy: 0, invulnTimer: 0 });
    sim.fixedUpdate(STEP);
    expect(rpg.hp).toBe(rpg.maxHp);
    drift(sim, 19);
    expect(sim.gripen.foe).toBeNull();
    expect(saveStore.data.memories).toEqual([]);
  });

  it('stays away from the run of the day, and gives the lift time to leave', () => {
    const daily = new GameSimulation();
    daily.startRun('DAY', true);
    daily.depth = 100;
    drift(daily, 3);
    expect(daily.gripen.foe).toBeNull();
    const sim = new GameSimulation();
    sim.rideDown(stopAt(620));
    expect(sim.gripen.at).toBe(620 + AFTER_LIFT);
  });
});

describe('memories', () => {
  it('lie in areas that exist, in the order of the shaft', () => {
    const at = MEMORIES.map((m) => ZONES.findIndex((z) => z.id === m.zone));
    expect(Math.min(...at)).toBe(0);
    expect(new Set(at).size).toBe(ZONES.length);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(new Set(MEMORIES.map((m) => m.id)).size).toBe(MEMORIES.length);
  });

  it('make people talk at home, each of them once', () => {
    for (const a of ASIDES) for (const [who, text] of a.lines) {
      expect(PEOPLE[who]).toBeDefined();
      expect(text.length).toBeLessThanOrEqual(150);
    }
    const heard = () => {
      const ids: string[] = [];
      for (let t = talkWaiting(); t && ids.length < 60; t = talkWaiting()) {
        ids.push(t.id);
        talkHeld(t.id);
      }
      return ids;
    };
    heard();
    expect(heard()).toEqual([]);
    saveStore.data.memories = ['window'];
    expect(heard()).toEqual(['a_window']);
    expect(heard()).toEqual([]);
    for (const s of STORY) {
      finishStep(s.id);
      if (s.house) saveStore.data.settlement[s.house] = 1;
    }
    saveStore.data.memories = MEMORIES.map((m) => m.id);
    expect(heard()).toEqual(expect.arrayContaining(['a_confess', 'a_all']));
    expect(heard()).toEqual([]);
  });
});

describe('the areas', () => {
  it('follow each other, each with something to say', () => {
    expect(ZONES.map((z) => z.min)).toEqual([...ZONES.map((z) => z.min)].sort((a, b) => a - b));
    expect(ZONE_LORE.length).toBe(ZONES.length);
    expect([0, 179, 180, 1080, 2999, 3000, 9000].map((d) => ZONES[zoneAt(d)].id)).toEqual(['shaft9', 'shaft9', 'glow', 'city', 'core', 'root', 'heart']);
  });

  it('has moss that takes any fall', () => {
    const sim = new GameSimulation();
    sim.startRun('MOSS');
    drift(sim, 0.1);
    const land = (type: 'moss' | 'normal') => {
      rpg.hp = rpg.maxHp;
      sim.mode = 'playing';
      const pl = makePlatform(new SeededRNG('m'), 400, 500, 300, type, 200, 'standard');
      Object.assign(sim.player, { x: 520, y: 480, vy: 1100, drop: 2600, invulnTimer: 0 });
      touchDown(sim, pl, 500, rpg.getStats());
      awaitLanding(sim, 1, rpg.getStats());
      return rpg.hp;
    };
    expect(land('moss')).toBe(rpg.maxHp);
    expect(land('normal')).toBeLessThan(rpg.maxHp);
  });

  it('carries Vex down a waterfall without harm, on every screen', () => {
    for (const shape of [LYING, uprightShape(390, 844)]) {
      setStage(shape);
      const sim = new GameSimulation();
      sim.startRun('FALL');
      drift(sim, 0.1);
      sim.platforms = [];
      sim.enemies = [];
      const end = buildWaterfall(sim, new SeededRNG('w'), 100, 1100, 'standard');
      const f = sim.rooms.falls[0];
      expect(end).toBeGreaterThan(f.y + f.h);
      for (const pl of sim.platforms) {
        expect(pl.x).toBeGreaterThanOrEqual(SHAFT_L - 1);
        expect(pl.x + pl.w).toBeLessThanOrEqual(SHAFT_R + 1);
        if (!pl.patch) expect(pl.x > f.x + f.half || pl.x + pl.w < f.x - f.half).toBe(true);
      }
      sim.enemies = [];
      sim.gears = [];
      rpg.hp = rpg.maxHp;
      Object.assign(sim.player, { x: f.x + 20, y: f.y + 10, vx: 0, vy: 0, drop: 900, invulnTimer: 0, onGround: false });
      let top = 0;
      for (let i = 0; i < 90; i++) {
        sim.fixedUpdate(STEP);
        if (f.ridden) top = Math.max(top, sim.player.drop);
      }
      expect(rpg.hp).toBe(rpg.maxHp);
      expect(top).toBeLessThan(200);
    }
  });

  it('lifts a jump on the beat, and only at the bottom', () => {
    const sim = new GameSimulation();
    sim.startRun('BEAT');
    sim.time = BEAT * 8 + 0.02;
    expect(beatLift(sim)).toBe(1);
    sim.zoneIdx = zoneAt(4000);
    expect(beatLift(sim)).toBeGreaterThan(1.1);
    sim.time = BEAT * 8 + BEAT / 2;
    expect(beatLift(sim)).toBe(1);
  });
});
