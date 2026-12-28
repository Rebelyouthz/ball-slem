/** The relay up through everything he has fallen through, with a sleeping child inside him. It cannot be lost. */
export const UP = { metres: 4350, seconds: 78, lanes: 3, rows: 1.02, hurt: 0.9, near: 0.13 } as const;
export const BODIES = ['slices', 'flat', 'hole', 'ice', 'melt', 'fry', 'headless', 'stamp', 'hang', 'eaten', 'shrink', 'patched'] as const;

export type UpThing = 'rock' | 'saw' | 'lamp';
export interface UpRow {
  /** Seconds of climbing away from the start. */
  at: number;
  what: readonly (UpThing | null)[];
  hit: boolean;
  got: boolean;
}
export type UpEvent = 'hop' | 'swap' | 'lamp' | 'last' | 'over';

export class Upward {
  /** Seconds climbed, which is what the rows are measured in. */
  t = 0;
  lane = 1;
  /** Where he really is, on his way to the lane. */
  x = 1;
  rows: UpRow[] = [];
  /** Which body carries now, -1 is Vex himself, and how many have been used. */
  body = -1;
  used = 0;
  lamps = 0;
  safe = 0;
  over = false;
  auto = false;
  on: (e: UpEvent) => void = () => {};
  private slow = 0;
  private lastCall = false;

  constructor(random: () => number = Math.random) {
    let free = 1;
    for (let at = 3; at < UP.seconds - 6; at += UP.rows * (1.16 - (0.34 * at) / UP.seconds)) {
      // One lane is always free, and it can be reached from the one before.
      free = Math.max(0, Math.min(2, free + Math.round(random() * 2 - 1)));
      const hard = at / UP.seconds, what = [0, 1, 2].map((l): UpThing | null => (l === free ? (random() < 0.4 ? 'lamp' : null) : random() < 0.45 + hard * 0.4 ? (random() < 0.4 ? 'saw' : 'rock') : null));
      this.rows.push({ at, what, hit: false, got: false });
    }
  }

  get share(): number {
    return Math.min(1, this.t / UP.seconds);
  }
  get metresLeft(): number {
    return Math.max(0, Math.round(UP.metres * (1 - this.share)));
  }

  go(way: number): void {
    if (this.over || !way) return;
    const to = Math.max(0, Math.min(UP.lanes - 1, this.lane + Math.sign(way)));
    if (to === this.lane) return;
    this.lane = to;
    this.on('hop');
  }

  goTo(lane: number): void {
    if (lane !== this.lane) this.go(lane - this.lane);
  }

  update(dt: number): void {
    if (this.over) return;
    this.safe = Math.max(0, this.safe - dt);
    this.slow = Math.max(0, this.slow - dt);
    this.t += dt * (this.slow > 0 ? 0.62 : 1);
    this.x += (this.lane - this.x) * Math.min(1, dt * 13);
    const next = this.rows.find((r) => r.at > this.t);
    if (this.auto && next && next.at - this.t < 0.7) {
      const good = next.what.findIndex((w) => w === 'lamp'), clear = good >= 0 ? good : next.what.findIndex((w) => !w);
      if (clear >= 0) this.goTo(clear);
    }
    for (const r of this.rows) {
      if (r.at < this.t - 0.4 || r.at > this.t + 0.2) continue;
      if (Math.abs(r.at - this.t) > UP.near) continue;
      const here = r.what[Math.round(this.x)];
      if (here === 'lamp' && !r.got) {
        r.got = true;
        this.lamps++;
        this.on('lamp');
      } else if (here && here !== 'lamp' && !r.hit && this.safe <= 0) {
        // The nearest one who has done this before takes over, in the middle of the leap.
        r.hit = true;
        this.safe = UP.hurt;
        this.slow = 0.5;
        this.body = this.used % BODIES.length;
        this.used++;
        this.on('swap');
      }
    }
    if (!this.lastCall && this.t > UP.seconds - 5) {
      this.lastCall = true;
      this.on('last');
    }
    if (this.t >= UP.seconds) {
      this.over = true;
      this.on('over');
    }
  }
}
