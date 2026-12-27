/**
 * Be the pipe. Acid is on its way from the tank, the pipes are turned the wrong way, and some of them are
 * missing. Vex runs between them as a puddle, turns them right, and is himself what is missing.
 */
export const N = 1, E = 2, S = 4, WEST = 8;
export type Dir = 1 | 2 | 4 | 8;
export const SIZE = 4;

const SHAPE: Record<string, number> = { '─': E | WEST, '│': N | S, '└': N | E, '┘': N | WEST, '┐': S | WEST, '┌': S | E, '·': 0 };
export const STEP: Record<Dir, readonly [number, number]> = { [N]: [0, -1], [E]: [1, 0], [S]: [0, 1], [WEST]: [-1, 0] } as Record<Dir, readonly [number, number]>;
export const back = (d: Dir): Dir => (d === N ? S : d === S ? N : d === E ? WEST : E) as Dir;
export const turned = (mask: number, by: number): number => {
  for (let i = 0; i < ((by % 4) + 4) % 4; i++) mask = ((mask << 1) & 15) | (mask >> 3);
  return mask;
};

export interface Room {
  /** How it looks when everything is right. */
  plan: readonly string[];
  /** Pieces that are gone: column and row. */
  gaps: readonly (readonly [number, number])[];
  /** Quarter turns each piece is off by at the start. */
  off: readonly string[];
  /** The row the acid comes in on, from the left. */
  from: number;
  /** Where it is meant to go: out to the right on a row, or down through the floor in a column. */
  to: { side: 'right' | 'floor'; at: number };
  /** Seconds before it comes, and for each piece. */
  wait: number;
  pace: number;
}

export const ROOMS: readonly Room[] = [
  { plan: ['─┐·┘', '┐│··', '·└─┐', '└··└'], gaps: [[2, 2]], off: ['1301', '0100', '0102', '1003'], from: 0, to: { side: 'right', at: 3 }, wait: 11, pace: 1.15 },
  { plan: ['┌─┐┌', '│·││', '│┘└┘', '┘··┐'], gaps: [[0, 1], [3, 2]], off: ['2112', '0011', '1230', '3002'], from: 3, to: { side: 'right', at: 0 }, wait: 12, pace: 1 },
  { plan: ['┐·┌·', '└──┐', '·┌─┘', '┐│·└'], gaps: [[2, 1], [2, 2], [1, 3]], off: ['2010', '1103', '0201', '1002'], from: 0, to: { side: 'floor', at: 1 }, wait: 12, pace: 0.95 },
];

export type PipeEvent = 'turn' | 'move' | 'flow' | 'fill' | 'leak' | 'room' | 'done' | 'stuck';

export interface Cell {
  mask: number;
  gap: boolean;
  /** How full it is, 0..1, and which way the acid came in and went out. */
  full: number;
  inn: Dir;
  out: Dir;
  /** Quarter turns still to be seen: the picture turns after the piece already has. */
  spin: number;
}

/** Seconds a puddle needs from one piece to the next. */
const RUN = 0.09;

export class Pipes {
  room = 0;
  cells: Cell[][] = [];
  /** Where Vex is, where he is going, and how far he has come on the way there. */
  x = 1;
  y = 1;
  px = 1;
  py = 1;
  private way: [number, number][] = [];
  private after = false;
  /** Counts down until the acid comes. */
  wait = 0;
  /** The piece it is in right now. */
  head: { x: number; y: number } | null = null;
  misses = 0;
  bad = 0;
  /** Seconds since it burst, and where. */
  leak: { x: number; y: number; dir: Dir; t: number } | null = null;
  /** Seconds since the room was done. */
  won = 0;
  over = false;
  t = 0;
  on: (e: PipeEvent, x: number, y: number) => void = () => {};

  constructor() {
    this.build();
  }

  get plan(): Room {
    return ROOMS[this.room];
  }
  /** After a few misses everything takes longer. */
  get pace(): number {
    return this.plan.pace * (this.bad >= 2 ? 1.7 : 1);
  }

  private build(): void {
    const { plan, gaps, off, wait } = this.plan;
    this.cells = plan.map((row, y) =>
      [...row].map((c, x) => {
        const gap = gaps.some(([gx, gy]) => gx === x && gy === y);
        return { mask: gap ? SHAPE[c] : turned(SHAPE[c], Number(off[y][x])), gap, full: 0, inn: WEST as Dir, out: E as Dir, spin: 0 };
      })
    );
    this.wait = wait;
    this.head = this.leak = null;
    this.won = this.bad = 0;
    this.way = [];
    this.after = false;
    this.x = this.px = this.y = this.py = 1;
  }

  at(x: number, y: number): Cell | null {
    return this.cells[y]?.[x] ?? null;
  }

  /** To that piece, and `turn` it when he gets there. A second tap on the same one turns it again. */
  go(x: number, y: number, turn: boolean): void {
    const to = this.at(x, y);
    if (!to || this.leak || this.won) return;
    if (this.x === x && this.y === y && !this.way.length) {
      if (turn) this.turn();
      return;
    }
    const last = this.way[this.way.length - 1];
    if (last && last[0] === x && last[1] === y) {
      // Already on his way there. An eager thumb does not hold him up.
      this.after ||= turn && !to.gap;
      return;
    }
    this.way = [];
    let cx = Math.round(this.px), cy = Math.round(this.py);
    // Along the pipes like a drop, not straight across.
    while (cx !== x || cy !== y) {
      if (cx !== x) cx += Math.sign(x - cx);
      else cy += Math.sign(y - cy);
      this.way.push([cx, cy]);
    }
    this.after = turn && !to.gap;
    this.on('move', x, y);
  }

  step(dx: number, dy: number): void {
    const [lx, ly] = this.way[this.way.length - 1] ?? [this.x, this.y];
    const x = Math.max(0, Math.min(SIZE - 1, lx + dx)), y = Math.max(0, Math.min(SIZE - 1, ly + dy));
    if (x !== lx || y !== ly) this.go(x, y, false);
  }

  turn(): void {
    const c = this.at(this.x, this.y)!;
    if (this.leak || this.won) return;
    // What has acid in it does not turn any more, and what is missing cannot.
    if (c.gap || !c.mask || c.full > 0) return this.on('stuck', this.x, this.y);
    c.mask = turned(c.mask, 1);
    c.spin += 1;
    this.on('turn', this.x, this.y);
  }

  /** Vex lies in there right now, and is a pipe. */
  plugs(x: number, y: number): boolean {
    return !this.way.length && this.x === x && this.y === y;
  }

  update(dt: number): void {
    if (this.over) return;
    this.t += dt;
    for (const row of this.cells) for (const c of row) c.spin = Math.max(0, c.spin - dt * 7);
    this.run(dt);
    if (this.leak) {
      this.leak.t += dt;
      if (this.leak.t > 1.5) this.rewind();
      return;
    }
    if (this.won) {
      this.won += dt;
      if (this.won < 1.9) return;
      if (this.room === ROOMS.length - 1) {
        this.over = true;
        return this.on('done', 0, 0);
      }
      this.room++;
      this.build();
      return this.on('room', 0, 0);
    }
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait <= 0) {
        this.on('flow', 0, this.plan.from);
        this.enter(0, this.plan.from, WEST as Dir);
      }
      return;
    }
    const h = this.head!;
    const c = this.at(h.x, h.y)!;
    if (c.gap && !this.plugs(h.x, h.y)) return this.burst(h.x, h.y, c.inn);
    c.full = Math.min(1, c.full + dt / this.pace);
    if (c.full < 1) return;
    this.on('fill', h.x, h.y);
    const [dx, dy] = STEP[c.out];
    const nx = h.x + dx, ny = h.y + dy;
    const { to } = this.plan;
    if ((to.side === 'right' && nx === SIZE && ny === to.at) || (to.side === 'floor' && ny === SIZE && nx === to.at)) {
      this.won = 0.001;
      this.head = null;
      return this.on('room', nx, ny);
    }
    this.enter(nx, ny, back(c.out));
  }

  private run(dt: number): void {
    let left = dt / RUN;
    while (this.way.length && left > 0) {
      const [tx, ty] = this.way[0];
      const d = Math.abs(tx - this.px) + Math.abs(ty - this.py);
      const go = Math.min(d, left);
      this.px += Math.sign(tx - this.px) * Math.min(Math.abs(tx - this.px), go);
      this.py += Math.sign(ty - this.py) * Math.min(Math.abs(ty - this.py), go);
      left -= go;
      if (d > go + 1e-6) return;
      this.x = this.px = tx;
      this.y = this.py = ty;
      this.way.shift();
    }
    if (!this.way.length && this.after) {
      this.after = false;
      this.turn();
    }
  }

  private enter(x: number, y: number, inn: Dir): void {
    const c = this.at(x, y);
    const [dx, dy] = STEP[inn];
    // It bursts where it came from: the last piece that held.
    if (!c || !(c.mask & inn) || c.full > 0 || (c.gap && !this.plugs(x, y))) return this.burst(x + (c ? 0 : dx), y + (c ? 0 : dy), c ? inn : back(inn));
    c.inn = inn;
    c.out = (c.mask & ~inn) as Dir;
    this.head = { x, y };
  }

  private burst(x: number, y: number, dir: Dir): void {
    this.misses++;
    this.bad++;
    this.leak = { x, y, dir, t: 0 };
    this.way = [];
    this.px = this.x;
    this.py = this.y;
    this.on('leak', x, y);
  }

  /** Three seconds back, like a film. What has been turned stays turned. */
  private rewind(): void {
    for (const row of this.cells) for (const c of row) c.full = 0;
    this.leak = this.head = null;
    this.wait = this.bad >= 2 ? 9 : 5;
  }

  /** Lut turns the lot, and holds on to what is missing himself. */
  help(): void {
    if (this.leak || this.won) return;
    this.won = 1;
    this.plan.plan.forEach((row, y) => [...row].forEach((c, x) => (this.cells[y][x].mask = SHAPE[c])));
    this.head = null;
    this.on('room', 0, 0);
  }
}

/** The way through, piece by piece, when everything is turned as in the plan. */
export function route(r: Room): [number, number][] {
  const out: [number, number][] = [];
  let x = 0, y = r.from, inn: Dir = WEST as Dir;
  for (let i = 0; i < 20; i++) {
    const mask = SHAPE[r.plan[y]?.[x] ?? '·'];
    if (!(mask & inn)) return [];
    out.push([x, y]);
    const o = (mask & ~inn) as Dir;
    const [dx, dy] = STEP[o];
    x += dx;
    y += dy;
    if ((r.to.side === 'right' && x === SIZE && y === r.to.at) || (r.to.side === 'floor' && y === SIZE && x === r.to.at)) return out;
    inn = back(o);
  }
  return [];
}
