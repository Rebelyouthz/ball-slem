import { describe, expect, it } from 'vitest';
import { lineFor } from '../src/game/dive/AirTricks';
import { CLEAN, FLOW_TIERS, LADDER, LINE_KEEP, LINES, paceOf, TRICKS, turnsOf, TrickDirector, type TrickLine, type TrickTrigger, releaseIsPerfect } from '../src/game/Tricks';
import { saveStore } from '../src/rpg/SaveStore';

const TRIGGERS: TrickTrigger[] = ['stomp', 'perfect', 'bounce', 'double', 'wall', 'release', 'dash', 'roll'];

describe('tricks', () => {
  it('turns whole turns, so Vex always ends upright', () => {
    // Half a turn in all three directions at once is the same as none at all.
    for (const t of TRICKS) {
      // Out and back again ends where it began, however far that was.
      if (t.ease === 'there') continue;
      const part = [t.roll, t.twist, t.tumble].map((n) => Math.abs(n) % 1);
      expect(part.every((n) => n === 0) || part.every((n) => n === 0.5), t.id).toBe(true);
    }
    expect(new Set(TRICKS.map((t) => t.id)).size).toBe(TRICKS.length);
    expect(new Set(TRICKS.map((t) => t.name)).size).toBe(TRICKS.length);
  });

  it('starts small and opens bigger moves with flow', () => {
    const d = new TrickDirector(() => 0.5);
    expect(d.start('bounce', 1)!.trick.tier).toBe(0);
    d.flow = 100;
    expect(d.start('bounce', 1)!.trick.tier).toBe(3);
  });

  it('climbs one flip per head, from a single one to the biggest', () => {
    const d = new TrickDirector();
    d.flow = 100;
    const seen = LADDER.map(() => d.start('stomp', 1)!.trick.id);
    expect(seen).toEqual(LADDER.map((t) => t.id));
    expect(seen[0]).toBe('front');
    for (let i = 1; i < LADDER.length; i++) expect(LADDER[i].tier).toBeGreaterThanOrEqual(LADDER[i - 1].tier);
    // At the top it goes on with big ones, and never the same twice in a row.
    let before = seen[seen.length - 1];
    for (let i = 0; i < 12; i++) {
      const t = d.start('perfect', 1, true)!.trick;
      expect(t.tier).toBeGreaterThanOrEqual(2);
      expect(t.id).not.toBe(before);
      before = t.id;
    }
  });

  it('skips a step on the spot, but always begins with the simple flip', () => {
    const d = new TrickDirector();
    expect(d.start('perfect', 1, true, 2)!.trick.id).toBe('front');
    expect(d.start('perfect', 1, true, 2)!.trick.id).toBe(LADDER[2].id);
  });

  it('starts over after a landing or a hit, but not after a touch in passing', () => {
    const d = new TrickDirector();
    for (let i = 0; i < 4; i++) d.start('stomp', 1);
    for (let i = 0; i < 6; i++) d.update(1 / 120, true);
    d.update(1 / 120, false);
    expect(d.climb).toBe(4);
    for (let i = 0; i < 30; i++) d.update(1 / 120, true);
    expect(d.start('stomp', 1)!.trick.id).toBe('front');
    d.start('stomp', 1);
    d.hurt();
    expect(d.start('stomp', 1)!.trick.id).toBe('front');
  });

  it('has a move for every trigger once warm, and none for a cold dash', () => {
    const d = new TrickDirector();
    expect(d.start('dash', 1)).toBeNull();
    d.flow = FLOW_TIERS[1];
    for (const t of TRIGGERS) expect(d.start(t, 1), t).not.toBeNull();
    // It has been paid for, so something always has to happen.
    expect(new TrickDirector().start('whirl', 1)).not.toBeNull();
  });

  it('does not show the same move twice in a row when there is a choice', () => {
    const d = new TrickDirector();
    for (const flow of [10, 40, 70, 95]) {
      for (const trigger of ['bounce', 'release'] as TrickTrigger[]) {
        d.reset();
        let before = '';
        for (let i = 0; i < 40; i++) {
          d.flow = flow;
          const id = d.start(trigger, 1)!.trick.id;
          const options = TRICKS.filter((t) => t.tier <= d.tier && t.on.includes(trigger)).length;
          if (options > 1 && i > 0 && flow > 30) expect(id, `${trigger} at ${flow}`).not.toBe(before);
          before = id;
        }
      }
    }
  });

  it('pays more for the first time and for good timing, less for repeating', () => {
    const d = new TrickDirector(() => 0);
    const first = d.start('wall', 1)!.points;
    const again = d.start('wall', 1)!.points;
    d.reset();
    const timed = d.start('wall', 1, true)!.points;
    expect(again).toBeLessThan(first);
    expect(timed).toBeGreaterThan(first);
  });

  it('loses flow when hurt and when standing still, but not at once', () => {
    const d = new TrickDirector();
    d.flow = 80;
    d.update(0.5, true);
    expect(d.flow).toBe(80);
    for (let i = 0; i < 240; i++) d.update(1 / 120, true);
    expect(d.flow).toBeLessThan(65);
    const before = d.flow;
    d.hurt();
    expect(d.flow).toBeLessThan(before / 2);
  });

  it('finishes a move fast on landing', () => {
    const d = new TrickDirector();
    d.start('stomp', 1);
    d.land();
    for (let i = 0; i < 20; i++) d.update(1 / 120, true);
    expect(d.current).toBeNull();
  });

  it('goes one step further along the line for every press, but only as far as the flow allows', () => {
    const run = (d: TrickDirector, line: TrickLine) => {
      const seen: string[] = [];
      for (let i = 0; i < 6; i++) {
        d.current = null;
        seen.push(d.ask(line, 1)!.trick.id);
      }
      return seen;
    };
    for (const line of Object.keys(LINES) as TrickLine[]) {
      const warm = new TrickDirector();
      warm.flow = 100;
      expect(run(warm, line).slice(0, LINES[line].length)).toEqual(LINES[line]);
      const cold = new TrickDirector();
      expect(cold.ask(line, 1)!.trick.tier).toBe(0);
      const tiers = LINES[line].map((id) => TRICKS.find((t) => t.id === id)!.tier);
      for (let i = 1; i < tiers.length; i++) expect(tiers[i]).toBeGreaterThanOrEqual(tiers[i - 1]);
    }
  });

  it('pays for what was finished before the ground, and takes it all when the last one was not', () => {
    const d = new TrickDirector(() => 0);
    d.flow = 60;
    d.ask('front', 1);
    expect(d.ask('front', 1)).toBeNull();
    while (d.progress < 0.62) d.update(1 / 120, false);
    expect(d.ask('front', 1)!.trick.id).toBe('triple');
    expect(d.air.count).toBe(2);
    const flow = d.flow;
    expect(d.land()).toBe(false);
    d.spoil();
    expect(d.air.count).toBe(0);
    expect(d.flow).toBeLessThan(flow * 0.6);
    d.current = null;
    d.ask('spin', 1);
    while (d.progress < CLEAN) d.update(1 / 120, false);
    expect(d.land()).toBe(true);
    expect(d.air.points).toBeGreaterThan(0);
  });

  it('says how many degrees it turns, and turns that many', () => {
    for (const t of TRICKS) {
      const said = /\b(180|360|540|720|900|1080)\b/.exec(t.name);
      if (said) expect(turnsOf(t) * 360, t.name).toBe(Number(said[1]));
      // The eye keeps up: never more than a turn and a half in half a second, however little air there is.
      if (!t.on.some((o) => ['roll', 'dash', 'swing', 'loop'].includes(o))) expect(turnsOf(t) / paceOf(t).fast, t.name).toBeLessThan(3.6);
    }
    expect(paceOf(TRICKS.find((t) => t.id === 'mctwist2')!).calm).toBeGreaterThan(1.2);
  });

  it('multiplies like a pinball table: moves in one jump, a big one, and landings in a row', () => {
    const d = new TrickDirector(() => 0);
    d.flow = 60;
    d.ask('spin', 1);
    expect(d.multiplier()).toBe(1);
    d.current = null;
    d.ask('front', 1);
    expect(d.multiplier()).toBe(2);
    d.clearAir();
    d.extend();
    d.current = null;
    d.ask('grab', 1);
    expect(d.multiplier()).toBe(2);
    // Off a wall or a rope it waits. Standing still ends it.
    for (let i = 0; i < 400; i++) d.update(1 / 120, false);
    expect(d.line).toBe(1);
    for (let t = 0; t < LINE_KEEP + 0.1; t += 1 / 120) d.update(1 / 120, true);
    expect(d.line).toBe(0);
    d.extend();
    d.hurt();
    expect(d.line).toBe(0);
  });

  it('reads the left stick: up for the weapon, down or against for backwards, to the side for forwards', () => {
    expect(lineFor(0, 0, 200)).toBe('spin');
    expect(lineFor(0.1, -0.9, 200)).toBe('grab');
    expect(lineFor(0.8, 0, 200)).toBe('front');
    expect(lineFor(-0.8, 0, 200)).toBe('back');
    expect(lineFor(0, 0.9, 0)).toBe('back');
  });

  it('rewards letting go of the line on the way up', () => {
    expect(releaseIsPerfect(90, 60, 380, -250)).toBe(true);
    expect(releaseIsPerfect(-90, 60, -380, -250)).toBe(true);
    expect(releaseIsPerfect(90, 60, -380, 250)).toBe(false);
    expect(releaseIsPerfect(0, 100, 500, 0)).toBe(false);
    expect(releaseIsPerfect(90, 60, 90, -90)).toBe(false);
  });
});

describe('trick book', () => {
  it('counts how often a move is done', () => {
    saveStore.data.tricks = {};
    expect(saveStore.recordTrick('front')).toBe(true);
    expect(saveStore.recordTrick('front')).toBe(false);
    expect(saveStore.data.tricks.front).toBe(2);
  });
});
