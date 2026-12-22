import { describe, expect, it } from 'vitest';
import { FLOW_TIERS, LADDER, TRICKS, TrickDirector, TrickTrigger, releaseIsPerfect } from '../src/game/Tricks';
import { saveStore } from '../src/rpg/SaveStore';

const TRIGGERS: TrickTrigger[] = ['stomp', 'perfect', 'bounce', 'double', 'wall', 'release', 'dash', 'roll'];

describe('tricks', () => {
  it('turns whole turns, so Vex always ends upright', () => {
    // Half a turn in all three directions at once is the same as none at all.
    for (const t of TRICKS) {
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
