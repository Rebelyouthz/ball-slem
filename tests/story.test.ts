import { wipeDisk } from '../tools/balance/browser';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LYING, SHAFT_L, setStage, W } from '../src/core/Constants';
import { bus } from '../src/core/EventBus';
import { uprightShape } from '../src/core/StageFit';
import { GameSimulation } from '../src/game/GameSimulation';
import { sendTo, spotAt } from '../src/game/home/Guide';
import { hasRoof, installed, paidPercent, power, hoistPose, project, SEALED, CONNECTED } from '../src/game/home/Construction';
import { callLift, celebrateHouse, layHouse, reshapeHome } from '../src/game/home/Home';
import { HOUSES, LENGTH, LIFT_X, PEOPLE_AT, PIT } from '../src/game/home/Layout';
import { outpostAfter } from '../src/game/dive/Checkpoints';
import { buildRoom, stopAhead } from '../src/game/rooms/Rooms';
import { input } from '../src/input/InputManager';
import { liftStop, payLift, Stop } from '../src/rpg/Lift';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { BUILDINGS } from '../src/rpg/Settlement';
import { chatWith, finishStep, houseOpen, isHome, newStory, stepsDone, storyGoal, storyHouse, storyStep, talkHeld, talkWaiting, wakeLine } from '../src/rpg/Story';
import { CHATS, INTRO, NOT_YET, PEOPLE, STORY } from '../src/rpg/catalog/Story';
import { BOSS_ROSTER } from '../src/world/Entities';

const STEP = 1 / 120;
const SHAPES = [LYING, uprightShape(390, 844)];
const KEY = 'abyssal_slime_roguelite_v5';

beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
  saveStore.data.settings.tutorialEnabled = false;
  setStage(LYING);
  input.moveX = input.moveY = 0;
  input.clearPresses();
});
afterEach(() => setStage(LYING));

/** The buttons, pressed from the inside. */
const hands = input as unknown as { held: Record<string, boolean>; justPressedFrame: Record<string, boolean> };

const run = (sim: GameSimulation, seconds: number, step?: () => void) => {
  for (let i = 0; i < seconds * 120; i++) {
    step?.();
    sim.fixedUpdate(STEP);
  }
};

describe('the story', () => {
  it('goes one step at a time, in order, all the way down to the heart', () => {
    expect(finishStep('smith')).toBeNull();
    for (const [i, s] of STORY.entries()) {
      expect(storyStep()).toBe(s);
      expect(finishStep(s.id)).toBe(s);
      expect(finishStep(s.id)).toBeNull();
      expect(stepsDone()).toBe(i + 1);
    }
    expect(storyStep()).toBeNull();
    expect(STORY.at(-1)!.id).toBe('mother');
    expect(STORY.findIndex((s) => s.id === 'overseer')).toBe(7);
  });

  it('goes deeper and pays better for every chapter, and none of them lies where a boss stands', () => {
    for (const [i, s] of STORY.entries()) {
      if (i) {
        expect(s.depth).toBeGreaterThan(STORY[i - 1].depth);
        expect(s.gold).toBeGreaterThan(STORY[i - 1].gold);
      }
      if (s.door) for (const b of BOSS_ROSTER) expect(Math.abs(b.depth - s.depth)).toBeGreaterThan(40);
    }
  });

  it('gives every house but the first an owner to bring home', () => {
    const houses = STORY.flatMap((s) => (s.house ? [s.house] : []));
    expect(new Set(houses).size).toBe(houses.length);
    expect(BUILDINGS.map((b) => b.id).filter((id) => !houses.includes(id))).toEqual(['genelab']);
    expect(BUILDINGS.filter((b) => houseOpen(b.id)).map((b) => b.id)).toEqual(['genelab']);
    for (const s of STORY) finishStep(s.id);
    expect(BUILDINGS.every((b) => houseOpen(b.id))).toBe(true);
    expect(PEOPLE_AT.every((o) => isHome(o.who))).toBe(true);
  });

  it('is told in the order it happened, and only once', () => {
    expect(talkWaiting()).toEqual({ id: 'intro', lines: INTRO });
    finishStep('key');
    finishStep('smith');
    const heard: string[] = [];
    for (let t = talkWaiting(); t; t = talkWaiting()) {
      heard.push(t.id);
      talkHeld(t.id);
    }
    expect(heard).toEqual(['intro', 'key', 'smith']);
  });

  it('fits on the panel, whoever speaks', () => {
    const lines = [...INTRO, ...NOT_YET, ...STORY.flatMap((s) => [...s.found, ...s.home])];
    for (const [who, text] of lines) {
      expect(PEOPLE[who]).toBeDefined();
      expect(text.length).toBeLessThanOrEqual(150);
    }
    for (const c of CHATS) expect(c.text.length).toBeLessThanOrEqual(140);
  });

  it('gives everybody at home something to say, and not the same thing twice in a row', () => {
    for (let done = 0; done <= STORY.length; done++) {
      saveStore.data.story = { ...newStory(), step: done };
      for (const { who } of PEOPLE_AT) {
        if (!isHome(who)) continue;
        const [first] = chatWith(who);
        const [second] = chatWith(who);
        expect(first?.[1]).toBeTruthy();
        expect(second[1]).not.toBe(first[1]);
      }
    }
    for (const cause of ['sågarna', 'Ett kugghjul', 'Lavan', 'Syran', 'Spikarna', 'En kraschlandning', '']) expect(wakeLine(cause, 3)).toBeTruthy();
  });
});

describe('the door of the chapter', () => {
  /** A dive with nothing in it but rooms. */
  const dive = () => {
    const sim = new GameSimulation();
    sim.startRun('STORY');
    sim.platforms = [];
    sim.rooms.nextAt = 1e9;
    sim.nextCheckpointDepth = 1e9;
    sim.nextBossRosterIdx = BOSS_ROSTER.length;
    sim.nextEndlessBossDepth = 1e9;
    return sim;
  };

  it('is there when Vex is deep enough, comes back when it was missed, and covers most of the shaft', () => {
    for (const shape of SHAPES) {
      setStage(shape);
      const sim = dive();
      const found: number[] = [];
      for (let depth = 0; depth < 900; depth += 3) {
        sim.depth = depth;
        if (buildRoom(sim, 900) !== null) found.push(depth);
      }
      expect(found.length).toBeGreaterThan(2);
      expect(found[0]).toBeLessThan(STORY[0].depth);
      const [door] = sim.rooms.doors;
      expect(door.step).toBe(STORY[0]);
      expect(door.floor.w).toBeGreaterThan((shape.upright ? 0.7 : 0.4) * (W - 2 * SHAFT_L));
    }
  });

  it('is not in the shaft of the day, which is the same for everybody', () => {
    const sim = new GameSimulation();
    sim.startRun('DAILY', true);
    expect(sim.storyAt).toBe(Infinity);
  });
});

describe('Randen', () => {
  it('has a hole that a beginner without a rope can jump, slow legs and all', () => {
    for (const lead of [10, 34, 50]) {
      saveStore.data.limbs = ['hop', 'shoot', 'stomp', 'land'];
      const sim = new GameSimulation();
      sim.goHome();
      run(sim, 1.5);
      const p = sim.player;
      const at = () => p.x - sim.home!.left;
      p.x = sim.home!.left + PIT.x + PIT.w + 420;
      input.moveX = -1;
      let jumped = false;
      let fast = 0;
      run(sim, 4, () => {
        fast = Math.max(fast, -p.vx);
        hands.held.jump = jumped && at() > PIT.x;
        if (jumped || at() > PIT.x + PIT.w + lead) return;
        jumped = true;
        hands.justPressedFrame.jump = true;
      });
      input.moveX = 0;
      hands.held.jump = false;
      saveStore.data.limbs = undefined;
      expect(fast).toBeLessThan(400);
      expect([lead, at() < PIT.x]).toEqual([lead, true]);
    }
  });

  it('is where Vex wakes up, whole, and nothing there hurts', () => {
    for (const shape of SHAPES) {
      setStage(shape);
      const sim = new GameSimulation();
      sim.goHome();
      expect(sim.mode).toBe('playing');
      expect(sim.home).not.toBeNull();
      run(sim, 1.5);
      expect(sim.player.onGround).toBe(true);
      expect(rpg.hp).toBe(rpg.maxHp);
      const at = () => sim.player.x - sim.home!.left;
      input.moveX = 1;
      run(sim, 5);
      expect(at()).toBeGreaterThan(LENGTH - 80);
      // One good jump carries over the hole.
      input.moveX = -1;
      let jumped = false;
      run(sim, 9, () => {
        hands.held.jump = jumped && at() > PIT.x;
        if (jumped || at() > PIT.x + PIT.w + 34) return;
        jumped = true;
        hands.justPressedFrame.jump = true;
      });
      expect(at()).toBeLessThan(80);
      expect(rpg.hp).toBe(rpg.maxHp);
      input.moveX = 0;
      hands.held.jump = false;
    }
  });

  it('never leaves invisible roofs over vacant sites, even after turning the phone', () => {
    const sim = new GameSimulation();
    sim.goHome();
    const plot = HOUSES.find(o => o.id === 'genelab')!;
    const roofs = () => sim.platforms.filter(pl => pl.rock === 'floor' && pl.y < sim.home!.floor);
    expect(roofs()).toHaveLength(0);
    saveStore.data.gold = 39;
    expect(saveStore.layGold(plot.id)).toBe(true);
    layHouse(sim, plot.id, 0);
    run(sim, 6);
    expect(roofs()).toHaveLength(0);
    expect(power(plot.id, sim.home!.built)).toBe(0);
    const paid = saveStore.getBuildingDone(plot.id);
    const phase = installed(plot.id, 1, null);
    saveStore.data.gold = 1;
    expect(saveStore.upgradeBuilding(plot.id)).toBe(true);
    celebrateHouse(sim, plot.id, paid);
    expect(installed(plot.id, 1, sim.home!.built)).toBeCloseTo(phase);
    reshapeHome(sim, SHAPES[1]);
    expect(roofs()).toHaveLength(0);
    run(sim, 1.4);
    expect(roofs()).toHaveLength(plot.roofs.length);
    expect(power(plot.id, sim.home!.built)).toBeCloseTo(1);
    reshapeHome(sim, LYING);
    expect(roofs()).toHaveLength(plot.roofs.length);
    expect(saveStore.data.gold).toBe(0);
  });

  it('carries a second project and a return home without charging twice or losing the first roof', () => {
    const sim = new GameSimulation();
    sim.goHome();
    saveStore.data.gold = 100;
    expect(saveStore.upgradeBuilding('genelab')).toBe(true);
    celebrateHouse(sim, 'genelab');
    run(sim, 1.4);
    expect(hasRoof('genelab', sim.home!.built)).toBe(false);
    expect(saveStore.upgradeBuilding('clinic')).toBe(true);
    celebrateHouse(sim, 'clinic');
    expect(hasRoof('genelab', sim.home!.built)).toBe(true);
    expect(hasRoof('clinic', sim.home!.built)).toBe(false);
    const count = () => sim.platforms.filter(pl => pl.rock === 'floor' && pl.y < sim.home!.floor).length;
    expect(count()).toBe(5);
    saveStore.load();
    sim.goHome();
    expect(count()).toBe(6);
    expect(saveStore.data.gold).toBe(0);
  });

  it('keeps installed equipment visible while a third level is paid in parts', () => {
    const sim = new GameSimulation();
    saveStore.data.settlement.mast = 2;
    sim.goHome();
    saveStore.data.gold = 800;
    expect(saveStore.layGold('mast')).toBe(true);
    layHouse(sim, 'mast', 0);
    run(sim, 2.4);
    expect(power('mast', sim.home!.built)).toBe(2);
    expect(installed('mast', 2, sim.home!.built)).toBe(1);
    expect(installed('mast', 3, sim.home!.built)).toBeCloseTo(.44);
    expect(paidPercent(sim.home!.built!)).toBe(50);
    const paid = saveStore.getBuildingDone('mast');
    saveStore.data.gold = 800;
    expect(saveStore.upgradeBuilding('mast')).toBe(true);
    celebrateHouse(sim, 'mast', paid);
    expect(power('mast', sim.home!.built)).toBe(2);
    run(sim, 2.6);
    expect(power('mast', sim.home!.built)).toBe(3);
    expect(paidPercent(sim.home!.built!)).toBe(100);
  });

  it('has a roof or a plank to stand on wherever one is painted', () => {
    for (const o of HOUSES) saveStore.data.settlement[o.id] = 1;
    const sim = new GameSimulation();
    sim.goHome();
    run(sim, 1);
    for (const o of HOUSES) {
      for (const [dx, up] of o.roofs) {
        const h = sim.home!;
        const p = sim.player;
        // Carried there slowly enough for the camera to keep up.
        const to = () => h.left + o.x + dx;
        for (let i = 0; i < 400 && Math.abs(p.x - to()) > 1; i++) {
          Object.assign(p, { x: p.x + Math.max(-30, Math.min(30, to() - p.x)), y: h.floor - up - p.r - 60, vx: 0, vy: 0 });
          sim.fixedUpdate(STEP);
        }
        Object.assign(p, { x: to(), y: h.floor - up - p.r - 14, vx: 0, vy: 60, onGround: false, groundPlat: null });
        run(sim, 0.35);
        expect(p.onGround, `${o.id} ${dx} ${up}`).toBe(true);
        expect(Math.abs(p.y + p.r - (h.floor - up))).toBeLessThan(6);
      }
    }
  });

  it('takes Vex to whatever is tapped, also over the hole and down from a roof', () => {
    saveStore.data.settlement.clinic = 1;
    for (const shape of SHAPES) {
      setStage(shape);
      const sim = new GameSimulation();
      sim.goHome();
      run(sim, 1.2);
      const h = sim.home!;
      const go = (kind: string, id?: string) => {
        const s = h.spots.find((o) => o.kind === kind && (!id || (o as { id?: string }).id === id))!;
        h.arrived = null;
        sendTo(h, s);
        run(sim, 6.5, () => {
          if (h.arrived) input.moveX = 0;
        });
        expect(sim.home, `${kind} ${id}`).toBe(h);
        expect(h.arrived, `${kind} ${id}`).toBe(s);
        expect(h.near, `${kind} ${id}`).not.toBeNull();
      };
      go('board');
      go('house', 'forge');
      go('house', 'clinic');
      const clinic = HOUSES.find((o) => o.id === 'clinic')!;
      Object.assign(sim.player, { y: h.floor - clinic.roofs[0][1] - 40, vy: 0, onGround: false, groundPlat: null });
      run(sim, 0.5);
      expect(sim.player.y).toBeLessThan(h.floor - 200);
      go('house', 'clinic');
      expect(spotAt(h, h.left + clinic.x, h.floor - 100)).toMatchObject({ kind: 'house', id: 'clinic' });
      expect(spotAt(h, h.left + PIT.x + 40, h.floor - 420)).toBeNull();
    }
    setStage(LYING);
  });

  it('starts a dive for whoever jumps into the hole', () => {
    const sim = new GameSimulation();
    sim.goHome();
    let dives = 0;
    const off = bus.on('home:dive', () => {
      dives++;
      sim.startRun();
    });
    const h = sim.home!;
    Object.assign(sim.player, { x: h.left + PIT.x + PIT.w / 2, y: h.floor - 60, vx: 0, vy: 0 });
    run(sim, 1.6);
    off();
    expect(dives).toBe(1);
    expect(sim.home).toBeNull();
    expect(sim.mode).toBe('playing');
    expect(SHAFT_L).toBeGreaterThan(0);
  });

  it('can be left by any other door too, with the shaft as it should be', () => {
    const sim = new GameSimulation();
    sim.goHome();
    sim.startRun('ELSEWHERE');
    expect(sim.home).toBeNull();
    expect(SHAFT_L).toBeGreaterThan(0);
    sim.goHome();
    sim.leaveHome();
    expect(sim.home).toBeNull();
    expect(SHAFT_L).toBeGreaterThan(0);
  });
});

describe('a dive', () => {
  it('finds one chapter at most: where the next one is gets told at home', () => {
    saveStore.data.story = { step: 0, told: ['intro'], chats: {} };
    expect(storyGoal()?.id).toBe('key');
    finishStep('key');
    expect(storyStep()?.id).toBe('smith');
    expect(storyGoal()).toBeNull();
    const sim = new GameSimulation();
    sim.startRun('NEWS');
    expect(sim.storyAt).toBe(Infinity);
    expect(talkWaiting()?.id).toBe('key');
    expect(talkHeld('key')).toBe(0);
    // Skarv is home. Now there has to be a clinic to tell the next thing in.
    expect(storyGoal()).toBeNull();
    expect(storyHouse()).toBe('clinic');
    expect(talkWaiting()).toBeNull();
    saveStore.data.settlement.clinic = 1;
    expect(storyHouse()).toBeNull();
    expect(talkWaiting()?.id).toBe('key+');
    const shards = saveStore.data.coreShards;
    const gift = talkHeld('key+');
    expect(gift).toBeGreaterThan(0);
    expect(saveStore.data.coreShards).toBe(shards + gift);
    expect(talkHeld('key+')).toBe(0);
    sim.startRun('NEWS');
    expect(storyGoal()?.id).toBe('smith');
    expect(sim.storyAt).toBe(300);
  });
});

describe('the lift', () => {
  /** That far into the story, with everything told at home. */
  const at = (step: number) => {
    const done = STORY.slice(0, step);
    for (const s of done) if (s.house) saveStore.data.settlement[s.house] = 1;
    return (saveStore.data.story = { step, told: ['intro', ...done.flatMap((s) => [s.id, `${s.id}+`])], chats: {} });
  };

  it('goes to the deepest place somebody was found, once the radio works', () => {
    const stops = STORY.map((_, i) => (at(i), liftStop()?.depth ?? 0));
    // Overseer-9 has no door to stop at, so the chapter after it starts where the one before did.
    expect(stops).toEqual([0, 0, 0, 620, 1000, 1500, 2050, 2650, 2650, 3350, 3850]);
    at(STORY.length);
    expect(liftStop()?.depth).toBe(4350);
  });

  it('costs gold, and nothing when there is not enough', () => {
    at(4);
    const stop = liftStop()!;
    saveStore.data.gold = stop.fare - 1;
    expect(payLift(stop)).toBe(false);
    expect(saveStore.data.gold).toBe(stop.fare - 1);
    saveStore.data.gold = stop.fare + 3;
    expect(payLift(stop)).toBe(true);
    expect(saveStore.data.gold).toBe(3);
  });

  it('hangs in the hole at home, carries Vex, and leaves room to jump beside it', () => {
    at(3);
    const sim = new GameSimulation();
    sim.goHome();
    run(sim, 1.5);
    const h = sim.home!;
    const p = sim.player;
    input.moveX = -1;
    for (let i = 0; i < 900 && p.x > h.left + LIFT_X + 8; i++) sim.fixedUpdate(STEP);
    input.moveX = 0;
    p.vx = 0;
    run(sim, 0.4);
    expect(p.groundPlat).toBe(h.lift);
    expect(h.near?.kind).toBe('lift');
    const rides: (Stop | null)[] = [];
    const off = bus.on('home:dive', (stop) => {
      rides.push(stop);
      if (stop) sim.rideDown(stop);
      else sim.startRun();
    });
    callLift(sim, liftStop()!);
    run(sim, 2);
    expect(rides.map((r) => r?.depth)).toEqual([620]);
    expect(sim.depth).toBeGreaterThanOrEqual(620);
    // The other way down is still there.
    sim.goHome();
    Object.assign(p, { x: sim.home!.left + PIT.x + 50, y: sim.home!.floor - 60, vx: 0, vy: 0 });
    run(sim, 1.6);
    off();
    expect(rides).toEqual([expect.anything(), null]);
    expect(sim.depth).toBeLessThan(100);
  });

  it('stops at an outpost past the bosses above it, with mutations and crystals for the way', () => {
    for (let step = 3; step < STORY.length; step++) {
      at(step);
      const stop = liftStop()!;
      const sim = new GameSimulation();
      let drafts = 0;
      let docked = 0;
      const off = [bus.on('levelup:draft', () => void drafts++), bus.on('outpost:arrived', () => void docked++)];
      sim.rideDown(stop);
      off.forEach((f) => f());
      expect([drafts, docked]).toEqual([stop.levels, 1]);
      expect(rpg.level).toBe(1 + stop.levels);
      expect(rpg.gems).toBe(stop.gems);
      expect(sim.checkpointPhase).toBe('active_bridge');
      expect(sim.looseEye).toBeNull();
      expect(stopAhead(sim)).toBeGreaterThanOrEqual(stop.depth);
      expect(BOSS_ROSTER[sim.nextBossRosterIdx]?.depth ?? sim.nextEndlessBossDepth).toBeGreaterThan(stop.depth);
      expect(BOSS_ROSTER[sim.nextBossRosterIdx - 1].depth).toBeLessThanOrEqual(stop.depth);
      run(sim, 1);
      expect(sim.depth).toBeCloseTo(stop.depth, 0);
      // One outpost at least on the way, and the last of them close to what the story is about.
      const posts: number[] = [];
      while (posts.length < 6 && (posts.at(-1) ?? 0) < STORY[step].depth - 60) {
        posts.push(outpostAfter(sim));
        sim.depth = sim.nextCheckpointDepth = posts.at(-1)!;
      }
      expect(posts.at(-1), STORY[step].id).toBe(STORY[step].depth - 60);
    }
  });
});

describe('saves from before the story', () => {
  const old = { version: 5, gold: 900, coreShards: 80, runsPlayed: 40, bestDepth: 1400, metaLevels: { meta_hp: 3 }, unlockedClasses: ['toxic', 'plasma'], unlockedImplants: ['core_naked', 'thr_naked', 'wpn_pistol', 'mem_naked', 'opt_naked', 'wpn_shotgun'] };
  const load = () => {
    localStorage.setItem(KEY, JSON.stringify(old));
    saveStore.data = newSave();
    saveStore.load();
  };

  it('keep everything, and the way into the rooms that were in use', () => {
    load();
    const d = saveStore.data;
    expect([d.gold, d.coreShards, d.bestDepth]).toEqual([900, 80, 1400]);
    expect(d.story).toEqual(newStory());
    expect(d.settlement.genelab).toBe(1);
    expect(d.settlement.forge).toBe(1);
    expect(d.settlement.pods).toBe(1);
    expect(d.settlement.vault ?? 0).toBe(0);
  });

  it('are put aside when somebody starts over, and can be brought back', () => {
    load();
    expect(saveStore.hasOld).toBe(false);
    saveStore.startOver();
    expect(saveStore.data.gold).toBe(0);
    expect(saveStore.data.bestDepth).toBe(0);
    expect(saveStore.hasOld).toBe(true);
    saveStore.data.gold = 12;
    saveStore.bringBack();
    expect(saveStore.data.gold).toBe(900);
    expect(saveStore.data.metaLevels.meta_hp).toBe(3);
    // And the other way around.
    saveStore.bringBack();
    expect(saveStore.data.gold).toBe(12);
  });
});

it('brakes each load before seating it and tightens the shadow as the gap closes', () => {
  const high = hoistPose(.1,1);
  const mid = hoistPose(.51,1);
  const low = hoistPose(.8,1);
  expect(high.contact).toBeLessThan(mid.contact);
  expect(low.contact).toBeGreaterThan(mid.contact);
  expect(low.lift).toBeLessThan(1);
  expect(hoistPose(.86,-1).lift).toBeGreaterThan(hoistPose(.95,-1).lift);
  expect(Math.abs(hoistPose(1,-1).roll)).toBe(0);
  expect(hoistPose(1,1).lift).toBeCloseTo(0);
});

it.each([0,.66,.92,.975])('preserves one building payment when quitting at %f', phase => {
  saveStore.data.gold = saveStore.getBuildingCost('clinic')! + 13;
  expect(saveStore.upgradeBuilding('clinic')).toBe(true);
  const work = project('clinic',0,true);
  work.t = phase * work.duration;
  expect(hasRoof('clinic',work)).toBe(phase >= SEALED);
  if (phase <= CONNECTED) expect(power('clinic',work)).toBe(0);
  else expect(power('clinic',work)).toBeCloseTo(.5);
  saveStore.data = newSave();
  saveStore.load();
  expect(saveStore.data.gold).toBe(13);
  expect(saveStore.getBuildingLevel('clinic')).toBe(1);
  expect(hasRoof('clinic',null)).toBe(true);
  expect(power('clinic',null)).toBe(1);
});
