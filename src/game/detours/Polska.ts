/** Seconds into a bar when each beat falls: three, a wait, two. The same as his heart, and as something further down. */
export const BEATS = [0, 0.42, 0.84, 1.75, 2.17] as const;
export const BAR = 2.6;
export const BARS = 9;
/** Bars before the drum is expected to join, and how much quicker each third goes. */
export const LEAD = 1;
const PACE = [1, 1.1, 1.22] as const;
const PERFECT = 0.075;
const GOOD = 0.19;
/** Everybody who can play, Vex not counted. */
export const BAND = 7;

export interface Note {
  /** Seconds from the start. */
  at: number;
  bar: number;
  beat: number;
  /** 0 not yet, 1 near, 2 right on it, -1 too late. */
  hit: number;
}

export type PolskaEvent = 'beat' | 'good' | 'perfect' | 'miss' | 'stray' | 'join' | 'over';

/** The last night: a dance in three and two. Nobody can lose, but the better it goes the more of them get up and play. */
export class Polska {
  readonly notes: Note[] = [];
  readonly starts: number[] = [];
  t = 0;
  right = 0;
  best = 0;
  streak = 0;
  joined = 0;
  over = false;
  auto = false;
  misses = 0;
  on: (e: PolskaEvent, n: Note | null) => void = () => {};
  private sounded = 0;

  constructor() {
    let t = 0;
    for (let bar = 0; bar < BARS + LEAD; bar++) {
      const pace = PACE[Math.max(0, Math.floor((bar - LEAD) / 3))];
      this.starts.push(t);
      BEATS.forEach((b, beat) => this.notes.push({ at: t + b / pace, bar, beat, hit: bar < LEAD ? 1 : 0 }));
      t += BAR / pace;
    }
    this.starts.push(t);
  }

  get length(): number {
    return this.starts[this.starts.length - 1];
  }
  /** The bar that is played, and how far into it. */
  get bar(): number {
    let i = 0;
    while (i < this.starts.length - 2 && this.t >= this.starts[i + 1]) i++;
    return i;
  }
  get share(): number {
    const i = this.bar;
    return Math.min(1, (this.t - this.starts[i]) / (this.starts[i + 1] - this.starts[i]));
  }

  update(dt: number): void {
    if (this.over) return;
    this.t += dt;
    while (this.sounded < this.notes.length && this.t >= this.notes[this.sounded].at) {
      const n = this.notes[this.sounded++];
      this.on('beat', n);
      if (this.auto && !n.hit) this.land(n, 2);
    }
    for (const n of this.notes) if (!n.hit && this.t > n.at + GOOD) {
      n.hit = -1;
      this.streak = 0;
      this.misses++;
      this.on('miss', n);
    }
    if (this.t < this.length) return;
    this.over = true;
    this.on('over', null);
  }

  tap(): void {
    if (this.over || this.auto) return;
    let near: Note | null = null, off = GOOD;
    for (const n of this.notes) {
      const d = Math.abs(n.at - this.t);
      if (!n.hit && d <= off) {
        near = n;
        off = d;
      }
    }
    if (near) this.land(near, off <= PERFECT ? 2 : 1);
    else this.on('stray', null);
  }

  private land(n: Note, how: 1 | 2): void {
    n.hit = how;
    this.right++;
    if (how === 2) this.best++;
    this.streak++;
    this.on(how === 2 ? 'perfect' : 'good', n);
    // One more gets up from the bench for every few that were right.
    const want = Math.min(BAND, Math.floor(this.right / 5));
    if (want <= this.joined) return;
    this.joined = want;
    this.on('join', n);
  }
}
