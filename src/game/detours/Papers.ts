/**
 * The personnel file. The archive is only open to the dead, and Vex has to prove it: forms come on a belt, and
 * each of them wants the right stamp. Nothing in here knows what it looks like.
 */

/** Skull, cross and split in two. The same order as the stamps stand on the desk. */
export type Stamp = 0 | 1 | 2;

export interface Form {
  /** Which of the deaths it is about. A number into whatever list the screen has. */
  about: number;
  /** The stamp it wants. Null is lunch: leave it alone. */
  wants: Stamp | null;
  /** The colour of its edge. From the second round on that is no help. */
  edge: Stamp;
  lane: 0 | 1;
  /** 0 is where it comes in, 1 is where it goes out. */
  at: number;
  /** Seconds since it was stamped, or since it slipped past. */
  gone: number;
  got: Stamp | null;
  right: boolean;
}

export interface Round {
  need: number;
  /** Seconds from one end of the belt to the other, before anybody hurries. */
  seconds: number;
  lanes: 1 | 2;
  lies: boolean;
  /** One in this many is a sandwich. 0 for none. */
  lunch: number;
}

export const ROUNDS: readonly Round[] = [
  { need: 7, seconds: 5.2, lanes: 1, lies: false, lunch: 0 },
  { need: 9, seconds: 4.8, lanes: 1, lies: true, lunch: 0 },
  { need: 12, seconds: 5.4, lanes: 2, lies: true, lunch: 5 },
];
/** Rounds and the last one, in duplicate. */
export const STEPS = ROUNDS.length + 1;
/** Where on the belt a form can be stamped. */
export const ZONE = { from: 0.2, to: 0.74 } as const;
export const PENS = 3;
/** Seconds between two stamps that still count as one. */
export const TOGETHER = 0.45;
const GAP = 0.44;
const HURRY = 0.035;
const REST = 1.3;

export type PaperEvent = 'right' | 'wrong' | 'late' | 'lunch' | 'round' | 'again' | 'both' | 'half' | 'done';

export class Papers {
  round = 0;
  forms: Form[] = [];
  done = 0;
  /** Red pens left before the round starts over. */
  pens = PENS;
  streak = 0;
  bad = 0;
  wait = REST;
  /** The last form of them all, and what has hit it. */
  last: { t: number; first: Stamp | null; since: number; split: number } | null = null;
  over = false;
  on: (e: PaperEvent, form: Form | null, stamp: Stamp | null) => void = () => {};
  private made = 0;

  constructor(private readonly kinds: number, private readonly rnd: () => number = Math.random) {}

  get plan(): Round {
    return ROUNDS[Math.min(this.round, ROUNDS.length - 1)];
  }

  /** The one that would be hit now: the furthest gone of those that can be reached. */
  get target(): Form | null {
    let best: Form | null = null;
    for (const f of this.forms) if (f.gone <= 0 && f.at >= ZONE.from && f.at <= ZONE.to && (!best || f.at > best.at)) best = f;
    return best;
  }

  private make(lane: 0 | 1): void {
    const { plan } = this;
    this.made++;
    const wants = Math.floor(this.rnd() * 3) as Stamp;
    // Never the first one of a round, and never two in a row.
    const lunch = plan.lunch > 0 && this.made > 2 && this.made % plan.lunch === 0;
    const edge = !plan.lies ? wants : (((wants + 1 + Math.floor(this.rnd() * 2)) % 3) as Stamp);
    // One in four tells the truth, or the colour would be a hint after all.
    this.forms.push({ about: Math.floor(this.rnd() * this.kinds), wants: lunch ? null : wants, edge: plan.lies && this.rnd() < 0.25 ? wants : edge, lane, at: 0, gone: 0, got: null, right: false });
  }

  stamp(s: Stamp): void {
    if (this.over) return;
    if (this.last) return this.twice(s);
    if (this.wait > 0) return;
    const f = this.target;
    if (!f) return;
    f.got = s;
    f.gone = 0.001;
    f.right = f.wants === s;
    if (f.right) {
      this.done++;
      this.streak++;
      this.on('right', f, s);
      if (this.done >= this.plan.need) this.next();
    } else this.slip(f.wants === null ? 'lunch' : 'wrong', f, s);
  }

  private slip(e: PaperEvent, f: Form, s: Stamp | null): void {
    this.streak = 0;
    this.pens--;
    this.on(e, f, s);
    if (this.pens > 0) return;
    this.bad++;
    this.start(this.round);
    this.on('again', null, null);
  }

  private start(round: number): void {
    this.round = round;
    this.done = this.streak = this.made = 0;
    this.pens = PENS;
    this.wait = REST;
    // What is on the belt is swept off it.
    for (const f of this.forms) if (f.gone <= 0) f.gone = 0.001;
  }

  private next(): void {
    this.start(this.round + 1);
    if (this.round >= ROUNDS.length) this.last = { t: 0, first: null, since: 0, split: 0 };
    this.on('round', null, null);
  }

  /** In duplicate: two different stamps, as good as at once. Half of him takes one, and the other half the other. */
  private twice(s: Stamp): void {
    const l = this.last!;
    if (l.split > 0 || l.t < 0.8) return;
    if (l.first !== null && l.first !== s && l.since <= TOGETHER) {
      l.split = 0.001;
      this.on('both', null, s);
      return;
    }
    l.first = s;
    l.since = 0;
    this.on('half', null, s);
  }

  /** Somebody else holds the stamps for the rest of the round. */
  help(): void {
    if (this.last) {
      this.last.t = Math.max(1, this.last.t);
      this.twice(0);
      this.twice(2);
    } else this.next();
  }

  update(dt: number): void {
    if (this.over) return;
    for (const f of this.forms) if (f.gone > 0) f.gone += dt;
    this.forms = this.forms.filter((f) => f.gone < 0.9);
    if (this.last) {
      const l = this.last;
      l.t += dt;
      l.since += dt;
      if (l.split > 0 && (l.split += dt) > 1.6) {
        this.over = true;
        this.on('done', null, null);
      }
      return;
    }
    if ((this.wait -= dt) > 0) return;
    const { plan } = this;
    const pace = (dt / plan.seconds) * (1 + Math.min(12, this.streak) * HURRY);
    for (const f of [...this.forms]) {
      if (f.gone > 0) continue;
      f.at += pace;
      if (f.at <= ZONE.to) continue;
      f.gone = 0.001;
      if (f.wants === null) {
        f.right = true;
        continue;
      }
      this.slip('late', f, null);
      if (this.wait > 0) return;
    }
    const live = this.forms.filter((f) => f.gone <= 0);
    for (let lane = 0 as 0 | 1; lane < plan.lanes; lane++) {
      const mine = live.filter((f) => f.lane === lane);
      // The other lane is half a step behind, so that there is always one of them that is next.
      const other = live.filter((f) => f.lane !== lane);
      const gap = GAP * (plan.lanes === 2 ? 1.5 : 1);
      if (mine.every((f) => f.at > gap) && other.every((f) => Math.abs(f.at) > gap * 0.45)) {
        this.make(lane);
        break;
      }
    }
  }
}
