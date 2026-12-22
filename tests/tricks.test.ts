import { describe, expect, it } from 'vitest';
import { FLOW_TIERS, TRICKS, TrickDirector, TrickTrigger, releaseIsPerfect } from '../src/game/Tricks';
import { saveStore } from '../src/rpg/Progression';

const TRIGGERS: TrickTrigger[] = ['stomp', 'perfect', 'bounce', 'double', 'wall', 'release', 'dash', 'roll'];

describe('tricks', () => {
  it('turns whole turns, so Vex always ends upright', () => {
    for (const t of TRICKS) for (const n of [t.roll, t.twist, t.tumble]) expect(Number.isInteger(n), t.id).toBe(true);
    expect(new Set(TRICKS.map((t) => t.id)).size).toBe(TRICKS.length);
    expect(new Set(TRICKS.map((t) => t.name)).size).toBe(TRICKS.length);
  });

  it('starts small and opens bigger moves with flow', () => {
    const d = new TrickDirector(() => 0.5);
    expect(d.start('stomp', 1)!.trick.tier).toBe(0);
    d.flow = 100;
    expect(d.start('perfect', 1)!.trick.tier).toBe(3);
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
      for (const trigger of ['stomp', 'perfect', 'bounce', 'release'] as TrickTrigger[]) {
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
