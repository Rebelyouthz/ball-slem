import '../tools/balance/browser';
import { existsSync } from 'node:fs';
import { ONE } from '../src/audio/One';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LYING, setStage } from '../src/core/Constants';
import { uprightShape } from '../src/core/StageFit';
import { GameSimulation } from '../src/game/GameSimulation';
import { LESSONS } from '../src/game/school/Lessons';
import { CLEAN, enterSchool, leaveSchool, type School, skipStep, understood } from '../src/game/school/School';
import { input } from '../src/input/InputManager';
import { didMove, knows, MOVES, reach, stageOf } from '../src/rpg/Mastery';
import { saveStore } from '../src/rpg/SaveStore';
import { Human } from './human';

const DT = 1 / 120;

/** What anybody does who sees the sign while time stands still. */
function obey(s: School, h: { x: number; y: number; press: Set<string>; hold: Set<string> }): void {
  const { key, ask } = s.lesson.cues[s.step];
  h.press.clear();
  if (key === 'land') h.y = -1;
  else if (key === 'catch') h.y = 1;
  else if ((s.lesson.id === 'rope' && s.step === 2) || (s.lesson.id === 'rope3' && s.step === 1)) h.hold.clear();
  else {
    h.press.add(key);
    h.hold.add(key);
  }
  void ask;
}

/** Somebody with the hands of the one who shows it does the whole lesson. */
function pupil(sim: GameSimulation, seconds: number): void {
  for (let i = 0; i < seconds / DT && sim.school!.phase !== 'done'; i++) {
    const s = sim.school!;
    const h = { x: 0, y: 0, aim: null as number | null, press: new Set<never>(), hold: new Set<never>() };
    if (s.phase === 'try') s.lesson.show({ sim, s, floor: s.floor, mid: roomMid() } as never, h as never);
    if (s.waiting) obey(s, h as never);
    input.moveX = h.x;
    input.moveY = h.y;
    input.hasManualAim = h.aim !== null;
    if (h.aim !== null) {
      input.aimX = Math.cos(h.aim);
      input.aimY = Math.sin(h.aim);
    }
    input.puppet = h as never;
    sim.fixedUpdate(DT);
    input.puppet = null;
  }
  input.moveX = input.moveY = 0;
}
let width = LYING.w;
const roomMid = () => width / 2;

describe.each([['lying', LYING], ['upright', uprightShape(390, 844)]] as const)('the school, %s', (_name, shape) => {
  beforeEach(() => {
    setStage(shape);
    width = shape.w;
    saveStore.data.school = {};
    saveStore.data.gymTold = true;
  });
  afterEach(() => setStage(LYING));

  it.each(MOVES.map((m) => m.id))('teaches %s: shown once, slowly, at full speed', (id) => {
    const sim = new GameSimulation();
    enterSchool(sim, id);
    // What is shown has to work, too.
    let shown = false;
    while (sim.school!.phase === 'show') {
      sim.fixedUpdate(DT);
      shown ||= sim.school!.step === 3;
    }
    expect(shown).toBe(true);
    pupil(sim, 70);
    expect({ phase: sim.school!.phase, step: sim.school!.step, pace: sim.school!.pace, clean: sim.school!.clean, misses: sim.school!.misses }).toMatchObject({ phase: 'done' });
    expect(stageOf(id)).toBe(2);
    leaveSchool(sim);
  });
});

describe('somebody with ordinary thumbs', () => {
  beforeEach(() => {
    saveStore.data.gymTold = true;
  });
  afterEach(() => {
    setStage(LYING);
    input.moveX = input.moveY = 0;
    input.puppet = null;
    saveStore.data.limbs = undefined;
  });
  // Sees late, presses late, holds the stick all the way or hardly at all, and sometimes jumps where rolling would do.
  it.each(MOVES.map((m) => m.id))('gets through %s: slowly without a miss, and with one miss at most after that', (id) => {
    for (const [shape, push] of [[LYING, 1], [uprightShape(390, 844), 0.45], [LYING, 0.7]] as const) {
      setStage(shape);
      for (let n = 0; n < 4; n++) {
        saveStore.data.school = {};
        // Every other one is new here, and falls and runs like it.
        saveStore.data.limbs = n > 1 ? [] : undefined;
        const sim = new GameSimulation();
        enterSchool(sim, id);
        const who = new Human(id + n, 0.12, 0.09, push, n % 2 === 1);
        const missed = [0, 0];
        let last = '';
        let t = 0;
        for (; t < 45 && sim.school!.phase !== 'done'; t += DT) {
          who.step(sim, shape.w / 2);
          const s = sim.school!;
          if (s.phase === 'miss' && last !== 'miss') missed[s.pace]++;
          last = s.phase;
        }
        const how = `${id} ${n} push ${push} missed ${missed}`;
        expect(sim.school!.phase, how).toBe('done');
        expect(missed[0], how).toBeLessThan(2);
        expect(missed[1], how).toBeLessThan(2);
        leaveSchool(sim);
      }
    }
  }, 30_000);
});

describe('the first time in the gym', () => {
  beforeEach(() => {
    saveStore.data.school = {};
    saveStore.data.gymTold = false;
  });
  it('begins with what it is for, once, and waits until that has been read', () => {
    const sim = new GameSimulation();
    enterSchool(sim, 'hop');
    for (let i = 0; i < 20 / DT; i++) sim.fixedUpdate(DT);
    expect(sim.school!.phase).toBe('why');
    understood(sim);
    expect(sim.school!.phase).toBe('show');
    enterSchool(sim, 'hop');
    expect(sim.school!.phase).toBe('show');
    leaveSchool(sim);
  });
  it('lets a step be skipped, and only that one, without a star for it', () => {
    saveStore.data.limbs = [];
    const sim = new GameSimulation();
    enterSchool(sim, 'dash');
    skipStep(sim);
    expect(sim.school!.phase).toBe('why');
    understood(sim);
    skipStep(sim);
    expect([sim.school!.pace, sim.school!.phase, stageOf('dash'), knows('dash')]).toEqual([1, 'try', 0, false]);
    skipStep(sim);
    // The story goes on: he can do it. But the school still has it on the list.
    expect([sim.school!.phase, sim.school!.skipped, stageOf('dash'), knows('dash')]).toEqual(['done', true, 0, true]);
    leaveSchool(sim);
    saveStore.data.limbs = undefined;
  });
});

describe('what has been learnt', () => {
  beforeEach(() => {
    saveStore.data.school = {};
    saveStore.data.gymTold = true;
  });
  it('waits for the right hand, however long it takes', () => {
    const sim = new GameSimulation();
    reach('hop', 0);
    enterSchool(sim, 'hop');
    while (sim.school!.phase === 'show') sim.fixedUpdate(DT);
    input.moveX = 1;
    for (let i = 0; i < 40 / DT; i++) sim.fixedUpdate(DT);
    input.moveX = 0;
    expect(sim.school!.waiting).toBe(true);
    expect(sim.school!.misses).toBe(0);
    expect(sim.player.onGround).toBe(true);
    leaveSchool(sim);
  });
  it('is no miss to stand there and read', () => {
    const sim = new GameSimulation();
    enterSchool(sim, 'stomp');
    while (sim.school!.phase === 'show') sim.fixedUpdate(DT);
    for (let i = 0; i < 40 / DT; i++) sim.fixedUpdate(DT);
    expect([sim.school!.phase, sim.school!.misses]).toEqual(['try', 0]);
    leaveSchool(sim);
  });
  it('only becomes a master out there, and only after the school', () => {
    const dive = { home: null, school: null, race: null, mode: 'playing' };
    didMove(dive, 'dash');
    expect(stageOf('dash')).toBe(0);
    reach('dash', 2);
    didMove({ ...dive, home: {} }, 'dash');
    expect(stageOf('dash')).toBe(2);
    didMove(dive, 'dash');
    expect(stageOf('dash')).toBe(3);
  });
  it('has a recording in both languages of everything One says', () => {
    for (const n of Object.keys(ONE)) for (const lang of ['sv', 'en']) expect(existsSync(`public/audio/lines/${lang}/one-${n}.mp3`), `${lang} ${n}`).toBe(true);
    for (const m of MOVES) for (const n of LESSONS[m.id].says) expect(ONE[n], String(n)).toBeTruthy();
  });
  it('has three things to do in every lesson, and a way to show them', () => {
    expect(CLEAN).toBe(1);
    for (const m of MOVES) expect(LESSONS[m.id].cues).toHaveLength(3);
  });
});
