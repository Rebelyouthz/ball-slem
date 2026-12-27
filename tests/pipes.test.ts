import { describe, expect, it } from 'vitest';
import { back, type Dir, Pipes, ROOMS, route, SIZE, STEP, turned } from '../src/game/detours/Pipes';

const DT = 1 / 60;

/** Turns what lies on the way, one after the other, and then goes where he is needed. */
function play(p: Pipes, seconds: number, thinks = 0.35): void {
  let idle = 0;
  for (let i = 0; i < seconds * 60 && !p.over; i++) {
    p.update(DT);
    if ((idle -= DT) > 0 || p.leak || p.won) continue;
    idle = thinks;
    const way = route(p.plan);
    const wrong = way.find(([x, y]) => {
      const c = p.at(x, y)!;
      if (c.gap || c.full) return false;
      const at = way.findIndex(([ax, ay]) => ax === x && ay === y);
      const want = ways(way, at, p);
      return (c.mask & want) !== want;
    });
    // The hole the acid gets to next comes before everything else once it is on its way.
    const hole = way.find(([x, y]) => p.at(x, y)!.gap && p.at(x, y)!.full < 1);
    const head = p.head ? way.findIndex(([x, y]) => x === p.head!.x && y === p.head!.y) : -1;
    const near = hole ? way.findIndex(([x, y]) => x === hole[0] && y === hole[1]) - head : 99;
    if (hole && (near <= 2 || !wrong) && (p.head || !wrong)) {
      if (p.x !== hole[0] || p.y !== hole[1]) p.go(hole[0], hole[1], false);
    } else if (wrong) p.go(wrong[0], wrong[1], true);
  }
}
/** Which sides the piece at `i` has to be open to. */
function ways(way: [number, number][], i: number, p: Pipes): number {
  const [x, y] = way[i];
  const to = (a: number, b: number): number => ([1, 2, 4, 8] as Dir[]).find((d) => STEP[d][0] === a - x && STEP[d][1] === b - y) ?? 0;
  const before = i ? to(...way[i - 1]) : 8;
  const after = i < way.length - 1 ? to(...way[i + 1]) : p.plan.to.side === 'right' ? 2 : 4;
  return before | after;
}

describe('be the pipe', () => {
  it('has a way through every room, past every hole, and never one without them', () => {
    for (const r of ROOMS) {
      const way = route(r);
      expect(way.length).toBeGreaterThan(5);
      for (const [x, y] of r.gaps) expect(way.some(([a, b]) => a === x && b === y), `${x},${y}`).toBe(true);
      // Every piece may be turned any way. Still nobody gets there without being a pipe himself.
      const open = (x: number, y: number): number | null => {
        const c = '─│'.includes(r.plan[y]?.[x] ?? '·') ? 1 : '└┘┐┌'.includes(r.plan[y]?.[x] ?? '·') ? 2 : null;
        return r.gaps.some(([a, b]) => a === x && b === y) ? null : c;
      };
      let out = false;
      const walk = (x: number, y: number, inn: Dir, used: string): void => {
        if ((r.to.side === 'right' && x === SIZE && y === r.to.at) || (r.to.side === 'floor' && y === SIZE && x === r.to.at)) return void (out = true);
        const kind = open(x, y), key = `${x},${y}`;
        if (kind === null || used.includes(key)) return;
        for (const d of [1, 2, 4, 8] as Dir[]) {
          if (d === inn || (kind === 1) !== (d === back(inn))) continue;
          walk(x + STEP[d][0], y + STEP[d][1], back(d), used + key + ';');
        }
      };
      walk(0, r.from, 8, '');
      expect(out).toBe(false);
    }
  });

  it('is done by somebody who thinks for a third of a second, without one leak', () => {
    const p = new Pipes();
    const events: string[] = [];
    p.on = (e) => events.push(e);
    play(p, 150);
    expect(p.over).toBe(true);
    expect(p.misses).toBe(0);
    expect(p.t).toBeGreaterThan(35);
    expect(p.t).toBeLessThan(140);
    expect(events.filter((e) => e === 'done')).toHaveLength(1);
  });

  it('bursts, rewinds and keeps what has been turned', () => {
    const p = new Pipes();
    p.go(0, 0, true);
    for (let i = 0; i < 60; i++) p.update(DT);
    const mask = p.at(0, 0)!.mask;
    expect(mask).toBe(turned(5, 1));
    for (let i = 0; i < 60 * 40 && !p.misses; i++) p.update(DT);
    expect(p.leak).not.toBeNull();
    for (let i = 0; i < 120; i++) p.update(DT);
    expect(p.leak).toBeNull();
    expect(p.wait).toBeGreaterThan(3);
    expect(p.at(0, 0)!.mask).toBe(mask);
    expect(p.at(0, 0)!.full).toBe(0);
  });

  it('leaks when Vex leaves the hole too early', () => {
    const p = new Pipes();
    const [gx, gy] = p.plan.gaps[0];
    p.help = () => {};
    route(p.plan).forEach(([x, y], i, way) => (p.at(x, y)!.mask = ways(way as [number, number][], i, p)));
    p.go(gx, gy, false);
    for (let i = 0; i < 60 * 40 && !(p.head?.x === gx && p.head.y === gy); i++) p.update(DT);
    expect(p.misses).toBe(0);
    p.go(0, 0, false);
    for (let i = 0; i < 30; i++) p.update(DT);
    expect(p.misses).toBe(1);
  });

  it('can always be got through', () => {
    const p = new Pipes();
    for (let k = 0; k < 3; k++) {
      p.help();
      for (let i = 0; i < 130; i++) p.update(DT);
    }
    expect(p.over).toBe(true);
  });
});
