import { describe, expect, it } from 'vitest';
import { COLS, Echo, type EchoEvent, height, LATE, ROOMS } from '../src/game/detours/Echo';

type Move = readonly [push: number, hop: boolean];
/** A third of a second of each. */
const CHUNK = 15;
const MOVES: readonly Move[] = [[1, false], [1, true], [0, false], [-1, false], [-1, true]];

function run(e: Echo, m: Move): void {
  if (m[1]) e.hop();
  for (let i = 0; i < CHUNK; i++) e.step(m[0]);
}
const copy = (e: Echo): Echo => {
  const c = new Echo();
  Object.assign(c, e, { vex: { ...e.vex }, nova: { ...e.nova }, past: e.past.slice(-LATE - 2), fell: e.fell && { ...e.fell } });
  return c;
};

/** Looks for a way through a room, the closest to both lamps first. */
function solve(room: number, most = 60000): Move[] | null {
  const first = new Echo();
  first.room = room;
  first.restart();
  const far = (e: Echo): number => (e.vex.lit ? 0 : Math.abs(e.vex.x - e.plan.vex.lamp) + 3) + (e.nova.lit ? 0 : Math.abs(e.nova.x - e.plan.nova.lamp) + 3);
  const key = (e: Echo, way: Move[]): string => [e.vex, e.nova].map((b) => `${b.x.toFixed(1)},${b.y.toFixed(1)},${+b.lit}`).join('|') + way.slice(-4).map((m) => m[0] + (m[1] ? 'j' : '')).join('');
  const seen = new Set<string>();
  const open: { e: Echo; way: Move[]; cost: number }[][] = [];
  const put = (e: Echo, way: Move[]): void => {
    const cost = Math.round(way.length * 0.5 + far(e) * 1.6);
    (open[cost] ??= []).push({ e, way, cost });
  };
  put(first, []);
  for (let n = 0; n < most; n++) {
    const pile = open.find((p) => p?.length);
    if (!pile) return null;
    const { e, way } = pile.pop()!;
    for (const m of MOVES) {
      const c = copy(e);
      run(c, m);
      const longer = [...way, m];
      if (c.won > 0) return longer;
      if (c.fell || longer.length > 70) continue;
      const k = key(c, longer);
      if (seen.has(k)) continue;
      seen.add(k);
      put(c, longer);
    }
  }
  return null;
}

describe('Nova copies', () => {
  it('has roads that are as long as the picture, with somewhere to stand at both ends', () => {
    for (const r of ROOMS) for (const road of [r.vex, r.nova]) {
      expect(road.ground).toHaveLength(COLS);
      expect(height(road, road.start)).toBe(0);
      expect(height(road, road.lamp)).toBe(0);
    }
  });

  it.each([0, 1, 2, 3])('can get both of them home in room %i', (room) => {
    const way = solve(room);
    expect(way).not.toBeNull();
    // Not over in a moment, and not a whole evening either.
    expect(way!.length * CHUNK / 60).toBeGreaterThan(2);
    expect(way!.length * CHUNK / 60).toBeLessThan(14);
  }, 30000);

  it('does not work to only look at himself', () => {
    const e = new Echo();
    e.room = 1;
    e.restart();
    // Jumps his own hole and nothing else.
    for (let i = 0; i < 600 && !e.fell && !e.won; i++) {
      if (e.vex.ground && e.vex.x > 4.5 && e.vex.x < 5) e.hop();
      e.step(1);
    }
    expect(e.fell?.who).toBe('nova');
  });

  it('is exactly one second behind him where the roads are the same', () => {
    const e = new Echo();
    e.room = 4;
    e.restart();
    const his: number[] = [];
    for (let i = 0; i < 200; i++) {
      e.step(i < 40 ? 1 : i < 60 ? -1 : 0);
      his.push(e.vex.x);
      if (i > LATE) expect(e.nova.x).toBeCloseTo(his[i - LATE], 6);
    }
  });

  it('teaches him to jump twice: he falls, she does not, and then he can', () => {
    const e = new Echo();
    e.room = 4;
    e.restart();
    const said: string[] = [];
    e.on = (what: EchoEvent, who) => said.push(`${what}:${who}`);
    const cross = (twice: boolean): void => {
      let done = false;
      for (let i = 0; i < 60 * 9 && !e.won; i++) {
        if (e.vex.ground && !done && e.vex.x > 5.4) {
          e.hop();
          done = true;
        } else if (twice && !e.vex.ground && e.vex.vy < -3 && e.vex.spare) e.hop();
        e.step(e.vex.x < 15 && !e.fell ? 1 : 0);
        if (!twice && said.includes('learned:vex')) return;
      }
    };
    cross(false);
    expect(said).toContain('fall:vex');
    expect(said).toContain('again:nova');
    expect(said).toContain('learned:vex');
    expect(e.nova.lit).toBe(true);
    cross(true);
    expect(e.won).toBeGreaterThan(0);
  });

  it('gets her across also when he only rolled over the edge', () => {
    const e = new Echo();
    e.room = 4;
    e.restart();
    for (let i = 0; i < 60 * 8 && !e.vexCan; i++) e.step(e.fell ? 0 : 1);
    expect(e.vexCan).toBe(true);
    expect(e.nova.lit).toBe(true);
  });

  it('can be left to somebody else, all the way to the end', () => {
    const e = new Echo();
    for (let i = 0; i < 60 * 30 && !e.over; i++) {
      if (!e.won) e.help();
      e.step(0);
    }
    expect(e.over).toBe(true);
    expect(e.vexCan).toBe(true);
  });
});
