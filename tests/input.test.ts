import { afterEach, describe, expect, it, vi } from 'vitest';
import { InputManager } from '../src/input/InputManager';
import { TwinPull } from '../src/input/TwinPull';
import { DEAD, VirtualStick } from '../src/input/VirtualStick';
import { Whirl } from '../src/input/Whirl';

describe('a stick on the glass', () => {
  const held = (dx: number, dy: number) => {
    const s = new VirtualStick(50);
    s.press(1, 100, 100, 0);
    s.move(100 + dx, 100 + dy, 16);
    return s;
  };

  it('ignores a thumb that only trembles', () => {
    const s = held(50 * DEAD * 0.9, 0);
    expect(s.x).toBe(0);
    expect(s.dragged).toBe(false);
  });

  it('starts softly at the edge of the dead zone and reaches full strength', () => {
    expect(held(50 * DEAD + 1, 0).x).toBeLessThan(0.05);
    expect(held(50, 0).x).toBeCloseTo(1, 5);
    expect(held(0, -50).y).toBeCloseTo(-1, 5);
  });

  it('is never stronger than full, also on the diagonal', () => {
    const s = held(50, 50);
    expect(Math.hypot(s.x, s.y)).toBeCloseTo(1, 5);
  });

  it('comes along when the thumb slides too far, so turning around is quick', () => {
    const s = held(200, 0);
    expect(s.baseX).toBeCloseTo(230, 5);
    s.move(230, 100, 32);
    expect(s.x).toBe(0);
  });

  it('never wanders off over the rest of the screen', () => {
    const s = new VirtualStick(50);
    s.tie(100, 700, 20, 10);
    s.press(1, 105, 640, 0);
    expect(s.baseY).toBe(690);
    s.move(160, 200, 16);
    s.move(300, 100, 32);
    expect([s.baseX, s.baseY]).toEqual([120, 690]);
    expect(Math.hypot(s.x, s.y)).toBeCloseTo(1, 5);
  });

  it('is at rest after it is let go', () => {
    const s = held(50, 0);
    s.release();
    expect([s.x, s.y, s.pointer]).toEqual([0, 0, null]);
  });
});

describe('whirling the aim', () => {
  /** Turns at `speed` radians a second for a while and tells how often it went off, and which way. */
  const turn = (speed: number, seconds: number, wobble = 0) => {
    const w = new Whirl();
    const hits: number[] = [];
    for (let t = 0; t < seconds; t += 1 / 60) {
      const a = speed * t + Math.sin(t * 9) * wobble;
      const hit = w.update(1 / 60, Math.cos(a), Math.sin(a), true);
      if (hit) hits.push(hit);
    }
    return hits;
  };

  it('goes off for a quick lap either way, once per lap', () => {
    // A thumb takes about six tenths of a second for a lap.
    expect(turn(10.4, 0.62)).toEqual([1]);
    expect(turn(8, 0.85)).toEqual([1]);
    expect(turn(13, 0.62)).toEqual([1]);
    expect(turn(-13, 0.62)).toEqual([-1]);
    expect(turn(13, 1.2).length).toBe(2);
  });

  it('does not go off while following a target, or for a flick across', () => {
    expect(turn(2.6, 6)).toEqual([]);
    expect(turn(0, 4, 1.4)).toEqual([]);
    expect(turn(16, 0.25)).toEqual([]);
  });
});

describe('both sticks down', () => {
  const pull = (steps: [number, number][]): number => {
    const twin = new TwinPull();
    return steps.filter(([l, r]) => twin.update(0.05, 0, l, 0, r)).length;
  };

  it('counts once when they go together, also a little apart', () => {
    expect(pull([[0, 0], [1, 1], [1, 1], [1, 1]])).toBe(1);
    expect(pull([[0, 0], [1, 0], [1, 0.2], [1, 1], [1, 1]])).toBe(1);
    expect(pull([[1, 1], [0, 0], [1, 1]])).toBe(2);
  });

  it('is not the same as diving with one and aiming down with the other later', () => {
    expect(pull([...Array.from({ length: 12 }, (): [number, number] => [1, 0]), [1, 1], [1, 1]])).toBe(0);
    expect(pull([[1, 0], [1, 0], [0, 1], [0, 1]])).toBe(0);
  });
});

describe('the flick that jumps', () => {
  const flick = (events: [number, number][]) => {
    const s = new VirtualStick(50);
    s.press(1, 100, 100, 0);
    for (const [t, dy] of events) s.move(100, 100 + dy, t);
    return s;
  };

  it('works from a thumb that has been still for a long time', () => {
    const s = flick([[2000, -25], [2016, -50]]);
    expect(s.update(0.016)).toBe(true);
    expect(s.update(0.016)).toBe(false);
  });

  it('works when the browser only delivers one event', () => {
    expect(flick([[2000, -50]]).update(0.016)).toBe(true);
  });

  it('does not go off when the thumb is pushed up slowly', () => {
    expect(flick([[100, -10], [300, -24], [500, -32], [700, -50]]).update(0.016)).toBe(false);
  });

  it('does not go off to the side', () => {
    const s = new VirtualStick(50);
    s.press(1, 100, 100, 0);
    s.move(150, 60, 16);
    expect(s.update(0.016)).toBe(false);
  });

  it('does not go off for a thumb that lands over the middle', () => {
    const s = new VirtualStick(50);
    s.tie(100, 100, 10, 5);
    s.press(1, 100, 62, 0);
    s.move(100, 40, 16);
    expect(s.update(0.016)).toBe(false);
  });

  it('is ready again once the thumb has come back', () => {
    const s = flick([[16, -50]]);
    s.update(0.016);
    s.move(100, 45, 200);
    s.move(100, 100, 220);
    s.move(100, 40, 240);
    expect(s.update(0.016)).toBe(true);
  });
});

describe('a gamepad', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** One frame with these buttons down and the sticks like this. */
  const frame = (buttons: number[], axes = [0, 0, 0, 0]) => {
    const pad = {
      id: 'Xbox Wireless Controller',
      connected: true,
      mapping: 'standard',
      axes,
      buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: buttons.includes(i), value: buttons.includes(i) ? 1 : 0 })),
    };
    vi.stubGlobal('navigator', { getGamepads: () => [pad], maxTouchPoints: 0 });
    vi.stubGlobal('window', { screen: { width: 1280, height: 720 } });
    vi.stubGlobal('document', { documentElement: { classList: { toggle() {}, add() {}, remove() {} }, dataset: {} } });
    const input = new InputManager();
    input.poll(1 / 60, 400, 400);
    return input;
  };

  it('has everything that happens often under the index fingers', () => {
    expect(frame([5]).isHeld('jump')).toBe(true);
    expect(frame([4]).isHeld('grapple')).toBe(true);
    expect(frame([7]).isHeld('fire')).toBe(true);
    expect(frame([6]).isHeld('dash')).toBe(true);
  });

  it('does one thing per button', () => {
    const input = frame([5]);
    for (const other of ['grapple', 'fire', 'dash', 'chrono', 'slam'] as const) expect(input.isHeld(other)).toBe(false);
  });

  it('steers with the left stick and aims with the right', () => {
    const input = frame([], [1, 0, 0, -1]);
    expect(input.moveX).toBeCloseTo(1, 1);
    expect(input.aimY).toBeCloseTo(-1, 5);
    expect(input.hasManualAim).toBe(true);
    expect(input.isHeld('fire')).toBe(false);
  });

  it('leaves the aim to the game when the right stick is alone', () => {
    expect(frame([], [1, 0, 0, 0]).hasManualAim).toBe(false);
  });
});
