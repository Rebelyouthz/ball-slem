import { describe, expect, it, vi } from 'vitest';
import { letGo, stepSwing, Swinger, throwLine } from '../src/game/Swing';
import { TRICKS } from '../src/game/Tricks';
import { MOODS, Mood, VexFace } from '../src/rendering/vex/Face';
import { IdleLife } from '../src/rendering/vex/Idle';
import { faceOf } from '../src/rendering/vex/pickMood';
import { easeTrick, VexPose } from '../src/rendering/vex/Pose';

const DT = 1 / 120;

describe('face', () => {
  it('blends every expression into every other without running away', () => {
    const face = new VexFace();
    for (const from of Object.keys(MOODS) as Mood[]) {
      for (const to of Object.keys(MOODS) as Mood[]) {
        face.set(from);
        for (let i = 0; i < 90; i++) face.update(DT, to, 0, 0, 2.4);
        expect(face.value('open')).toBeCloseTo(MOODS[to][10], 1);
        expect(Math.abs(face.value('eye'))).toBeLessThan(1.6);
      }
    }
  });
});

describe('faces for moves', () => {
  it('gives the moves many different ones', () => {
    const seen = new Set(TRICKS.map(faceOf));
    expect(seen.size).toBeGreaterThan(9);
    for (const m of seen) expect(MOODS[m], m).toBeDefined();
  });
});

describe('idle life', () => {
  it('shows different things, falls asleep, and wakes up startled', () => {
    // The same luck every time, or it would sometimes doze off before it has done much.
    let seed = 11;
    const luck = vi.spyOn(Math, 'random').mockImplementation(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
    const idle = new IdleLife();
    const seen = new Set<string>();
    let before: string | null = null;
    for (let i = 0; i < 120 * 60; i++) {
      idle.update(DT, true);
      if (idle.act && idle.act !== before) {
        seen.add(idle.act);
      }
      before = idle.act;
      if (idle.act === 'doze' && idle.t > 0.5) break;
    }
    luck.mockRestore();
    expect(seen.size).toBeGreaterThan(3);
    expect(idle.act).toBe('doze');
    idle.update(DT, false);
    expect(idle.act).toBeNull();
    expect(idle.mood).toBe('wow');
  });

  it('leaves the body at rest when it is switched off', () => {
    const idle = new IdleLife();
    idle.enabled = false;
    for (let i = 0; i < 2000; i++) idle.update(DT, true);
    expect([idle.act, idle.stretch, idle.sway, idle.twirl]).toEqual([null, 0, 0, 0]);
  });
});

describe('pose', () => {
  it('starts and ends every move upright, going forwards all the way', () => {
    for (const ease of ['snap', 'hang', 'steady'] as const) {
      expect(easeTrick(ease, 0)).toBeCloseTo(0);
      expect(easeTrick(ease, 1)).toBeCloseTo(1);
      for (let t = 0; t < 1; t += 0.01) expect(easeTrick(ease, t + 0.01)).toBeGreaterThanOrEqual(easeTrick(ease, t));
    }
    expect([0, 0.5, 1].map((t) => Math.round(easeTrick('there', t) * 1000) / 1000)).toEqual([0, 1, 0]);
    const pose = new VexPose();
    const s = { x: 600, y: 400, vx: 0, vy: 0, onGround: false, grappleActive: false, grappleX: 0, grappleY: 0, trickDir: -1 };
    for (const trick of TRICKS) {
      pose.update(DT, { ...s, trick, trickT: 1 }, 0);
      // What is seen: how the body is turned and flipped in the picture, sideways and upright.
      expect(Math.cos(pose.angle) * Math.cos(pose.twist), trick.id).toBeCloseTo(1, 2);
      expect(Math.cos(pose.angle) * Math.cos(pose.tumble), trick.id).toBeCloseTo(1, 2);
    }
  });
});

describe('swinging', () => {
  const start = (): Swinger => ({ x: 480, y: 500, vx: 200, vy: 100, grappleX: 0, grappleY: 0, lineLength: 0, lineTarget: 0 });
  const run = (p: Swinger, seconds: number, push = 0) => {
    for (let t = 0; t < seconds; t += DT) {
      stepSwing(p, DT, push);
      p.x += p.vx * DT;
      p.y += p.vy * DT;
    }
  };

  it('swings through to the other side of the anchor and stays on the line', () => {
    const p = start();
    throwLine(p, 600, 300);
    run(p, 0.35, 1);
    let right = false;
    for (let i = 0; i < 150; i++) {
      run(p, DT, 1);
      right ||= p.x > 640;
      expect(Math.hypot(p.x - 600, p.y - 300)).toBeLessThan(p.lineLength + 45);
    }
    expect(right).toBe(true);
  });

  it('always throws Vex upwards on release, further when timed', () => {
    const timed = { ...start(), x: 690, y: 360, vx: 420, vy: -260, grappleX: 600, grappleY: 300 };
    const late = { ...timed, vx: -420, vy: 260 };
    expect(letGo(timed, 700, 330)).toBe(true);
    expect(letGo(late, 700, 330)).toBe(false);
    expect(timed.vy).toBeLessThan(late.vy);
    expect(late.vy).toBeLessThan(0);
    expect(timed.vx).toBeGreaterThan(420);
  });
});
