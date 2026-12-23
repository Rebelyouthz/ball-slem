import { wipeDisk } from '../tools/balance/browser';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LYING, SHAFT_L, setStage, W } from '../src/core/Constants';
import { bus } from '../src/core/EventBus';
import { uprightShape } from '../src/core/StageFit';
import { GameSimulation } from '../src/game/GameSimulation';
import { HOUSES, LENGTH, PEOPLE_AT, PIT } from '../src/game/home/Layout';
import { buildRoom } from '../src/game/rooms/Rooms';
import { input } from '../src/input/InputManager';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { BUILDINGS } from '../src/rpg/Settlement';
import { chatWith, finishStep, houseOpen, isHome, newStory, stepsDone, storyStep, talkHeld, talkWaiting, wakeLine } from '../src/rpg/Story';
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
  it('goes one step at a time, in order, all the way to Overseer-9', () => {
    expect(finishStep('smith')).toBeNull();
    for (const [i, s] of STORY.entries()) {
      expect(storyStep()).toBe(s);
      expect(finishStep(s.id)).toBe(s);
      expect(finishStep(s.id)).toBeNull();
      expect(stepsDone()).toBe(i + 1);
    }
    expect(storyStep()).toBeNull();
    expect(STORY.at(-1)!.id).toBe('overseer');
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

  it('has a roof or a plank to stand on wherever one is painted', () => {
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
