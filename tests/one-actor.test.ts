import { describe, expect, it } from 'vitest';
import { OneActor } from '../src/rendering/world/OneActor';

describe('One in the gym', () => {
  it('turns only after the student crosses, watches the jump, then peeks', () => {
    const actor = new OneActor();
    const s = { phase: 'try' as const, since: 0, waiting: false, waited: 0 };
    const p = { x: 500, onGround: true, grappleActive: false };
    actor.watch(s, p, 128);
    expect(actor.facing).toBe(1);
    p.x = 120;
    p.onGround = false;
    actor.watch(s, p, 128);
    expect(actor.facing).toBe(1);
    s.since = .29;
    actor.watch(s, p, 128);
    expect(actor.frame).toBe(6);
    s.since = .49;
    p.x = 74;
    actor.watch(s, p, 128);
    expect(actor.facing).toBe(-1);
    expect(actor.frame).toBe(7);
    p.onGround = true;
    actor.watch(s, p, 128);
    expect(actor.frame).toBe(12);
    actor.watch({ ...s }, p, 128);
    expect(actor.frame).toBe(0);
  });

  it('responds to results even in the air, and freezes on pause', () => {
    const actor = new OneActor();
    const p = { x: 300, onGround: false, grappleActive: false };
    const s = { phase: 'miss' as const, since: .43, waiting: false, waited: 0 };
    actor.watch(s, p, 128);
    expect(actor.frame).toBe(10);
    const win = { ...s, phase: 'good' as const, since: .75 };
    actor.watch(win, p, 128);
    expect(actor.frame).toBe(15);
    const pose = { ...actor };
    actor.watch(win, p, 128);
    expect({ ...actor }).toEqual(pose);
  });
});
