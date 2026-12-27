import '../tools/balance/browser';
import { existsSync } from 'node:fs';
import { ONE } from '../src/audio/One';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LYING, setStage } from '../src/core/Constants';
import { uprightShape } from '../src/core/StageFit';
import { GameSimulation } from '../src/game/GameSimulation';
import { LESSONS } from '../src/game/school/Lessons';
import { CLEAN, enterSchool, leaveSchool, schoolHelp, type School } from '../src/game/school/School';
import { input } from '../src/input/InputManager';
import { didMove, MOVES, reach, stageOf } from '../src/rpg/Mastery';
import { newSave, saveStore } from '../src/rpg/SaveStore';

const DT = 1 / 120;

/** What anybody does who sees the sign while time stands still. */
function obey(s: School, h: { x: number; y: number; press: Set<string>; hold: Set<string> }): void {
  const { key, ask } = s.lesson.cues[s.step];
  h.press.clear();
  if (key === 'land') h.y = -1;
  else if (key === 'catch') h.y = 1;
  else if (s.lesson.id === 'rope' && s.step === 2) h.hold.clear();
  else {
    h.press.add(key);
    h.hold.add(key);
  }
  void ask;
}

/** Somebody with the hands of the one who shows it does the whole lesson. */
function pupil(sim: GameSimulation, seconds: number, until = () => false): void {
  for (let i = 0; i < seconds / DT && sim.school!.phase !== 'done' && !until(); i++) {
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

describe('what has been learnt', () => {
  beforeEach(() => {
    saveStore.data.school = {};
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
    expect(CLEAN).toBe(2);
    for (const m of MOVES) expect(LESSONS[m.id].cues).toHaveLength(3);
  });
});

describe('optional timing help at school', () => {
  beforeEach(() => {
    saveStore.data = newSave();
    width = LYING.w;
  });
  afterEach(() => {
    saveStore.data = newSave();
    input.moveX = input.moveY = 0;
  });

  function miss(sim: GameSimulation) {
    const s = sim.school!;
    expect(s.phase).toBe('try');
    s.t = 10;
    sim.fixedUpdate(DT);
    expect(s.phase).toBe('miss');
    for (let i = 0; i < 1 / DT && s.phase === 'miss'; i++) sim.fixedUpdate(DT);
    expect(s.phase).toBe('try');
    expect(s.clean).toBe(0);
  }

  it('uses the existing default for absent or unknown settings', () => {
    expect(schoolHelp()).toBe('auto');
    delete saveStore.data.settings.schoolHelp;
    expect(schoolHelp()).toBe('auto');
    Object.assign(saveStore.data.settings, { schoolHelp: 'invalid' });
    expect(schoolHelp()).toBe('auto');
  });

  it('waits after three consecutive misses, then asks for two fresh full-speed runs', () => {
    const sim = new GameSimulation();
    reach('hop', 1);
    enterSchool(sim, 'hop');
    const s = sim.school!;
    miss(sim);
    miss(sim);
    expect(s.help).toBe(false);
    pupil(sim, 8, () => s.clean === 1 && s.phase === 'try');
    expect(s.misses).toBe(0);
    miss(sim);
    miss(sim);
    expect(s.help).toBe(false);
    miss(sim);
    expect(s.help).toBe(true);
    input.moveX = 1;
    for (let i = 0; i < 3 / DT && !s.waiting; i++) sim.fixedUpdate(DT);
    expect(s.waiting).toBe(true);
    pupil(sim, 10, () => s.clean === 1 && s.phase === 'try');
    expect(s.help).toBe(true);
    pupil(sim, 10, () => !s.help);
    expect(s).toMatchObject({ help: false, pace: 1, clean: 0 });
    expect(stageOf('hop')).toBe(1);
    pupil(sim, 8, () => s.clean === 1 && s.phase === 'try');
    expect(stageOf('hop')).toBe(1);
    pupil(sim, 8);
    expect(stageOf('hop')).toBe(2);
    leaveSchool(sim);
  });

  it('always warms up on a revisit and guides the first failed retry', () => {
    saveStore.data.settings.schoolHelp = 'always';
    const sim = new GameSimulation();
    reach('hop', 1);
    enterSchool(sim, 'hop');
    const s = sim.school!;
    expect(s.help).toBe(true);
    pupil(sim, 20, () => !s.help);
    expect(s).toMatchObject({ help: false, pace: 1, clean: 0 });
    expect(stageOf('hop')).toBe(1);
    miss(sim);
    expect(s.help).toBe(true);
    pupil(sim, 30);
    expect(stageOf('hop')).toBe(2);
    leaveSchool(sim);
  });

  it('never skips the slow introduction even when guided retries are disabled', () => {
    saveStore.data.settings.schoolHelp = 'never';
    const sim = new GameSimulation();
    enterSchool(sim, 'hop');
    const s = sim.school!;
    expect(s).toMatchObject({ phase: 'show', pace: 0 });
    pupil(sim, 25, () => s.pace === 1);
    expect(stageOf('hop')).toBe(1);
    for (let i = 0; i < 4; i++) miss(sim);
    expect(s.help).toBe(false);
    expect(stageOf('hop')).toBe(1);
    pupil(sim, 12);
    expect(stageOf('hop')).toBe(2);
    leaveSchool(sim);
  });
});
