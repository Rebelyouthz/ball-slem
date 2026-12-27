/**
 * Slime lying on a platform, as a row of heights. Thick slime flows and thin slime sticks, so a
 * splash sinks, spreads, runs over the front in fingers and over the ends, and drips from there.
 * What is left behind is a thin wet film.
 */
export const CELL = 8;
const MOST_CELLS = 96;
/** Thinner than this it does not move any more. */
const FILM = 0.9;
const THICKEST = 12;
/** Cells with more grain than this grow a finger down the front. */
const FINGER = 0.6;

/** A drop leaves the sheet: distance from the left end, distance below the top edge, radius. */
export type Drip = (rx: number, down: number, r: number, drift: number, ink: number) => void;

export class SlimeSheet {
  /** Cells in use. */
  n = 0;
  width = 0;
  readonly height = new Float32Array(MOST_CELLS);
  /** How far the finger of each cell has run down the front. */
  readonly run = new Float32Array(MOST_CELLS);
  readonly grain = new Float32Array(MOST_CELLS);
  /** What each cell is made of. Mixed liquids keep the colour there is most of. */
  readonly ink = new Uint8Array(MOST_CELLS);
  /** Something else than gel lies here. */
  tinted = false;
  /** What hangs over each end: amount and length. */
  readonly endAmount = new Float32Array(2);
  readonly endRun = new Float32Array(2);
  // The pendant tips share the acceleration of this ledge. Lean is in local
  // horizontal pixels per pixel of hanging length, positive towards the right.
  private lean = 0;
  private swing = 0;
  private lastVx = 0;

  tipX(i: number): number {
    return (i + .5) * this.width / this.n + (this.grain[i] - .8) * 9 + this.run[i] * this.lean;
  }

  edgeX(end: number): number {
    return (end ? this.width + 1 : -1) + this.endRun[end] * this.lean;
  }

  /** Seconds left before it has set. A sheet at rest costs nothing. */
  awake = 0;
  /** Counts up whenever the shape changes. */
  revision = 0;

  constructor(private random: () => number = Math.random) {}

  lay(width: number): this {
    this.width = width;
    this.lean = this.swing = this.lastVx = 0;
    this.n = Math.max(2, Math.min(MOST_CELLS, Math.round(width / CELL)));
    this.height.fill(0);
    this.run.fill(0);
    this.endAmount.fill(0);
    this.endRun.fill(0);
    this.ink.fill(0);
    this.tinted = false;
    // Fingers stand at uneven distances and never side by side, where they would only look like one wide one.
    let next = 1 + Math.floor(this.random() * 2);
    for (let i = 0; i < this.n; i++) {
      const g = this.random();
      if (i === next) {
        this.grain[i] = FINGER + 0.02 + g * (1 - FINGER);
        next += 2 + Math.floor(this.random() * this.random() * 7);
      } else this.grain[i] = g * FINGER;
    }
    this.awake = 0;
    this.revision++;
    return this;
  }

  get wet(): boolean {
    return this.awake > 0;
  }

  /** `amount` is an area in square pixels, laid out as a soft heap `spread` px to each side. */
  pour(rx: number, amount: number, spread: number, ink = 0): void {
    if (this.n === 0 || amount <= 0) return;
    const at = (Math.max(0, Math.min(this.width, rx)) / this.width) * this.n - 0.5;
    const reach = Math.max(0.6, spread / CELL);
    const from = Math.max(0, Math.floor(at - reach));
    const to = Math.min(this.n - 1, Math.ceil(at + reach));
    let sum = 0;
    for (let i = from; i <= to; i++) sum += share(i - at, reach);
    if (sum <= 0) return;
    if (ink) this.tinted = true;
    for (let i = from; i <= to; i++) {
      const more = ((amount / CELL) * share(i - at, reach)) / sum;
      if (more > this.height[i] * 0.55) this.ink[i] = ink;
      this.height[i] = Math.min(THICKEST, this.height[i] + (((amount / CELL) * share(i - at, reach)) / sum) * (1 - (0.75 * this.height[i]) / THICKEST));
    }
    // Whatever lands past the last stone hangs over the end at once.
    if (rx < spread * 0.6) this.endAmount[0] += amount * 0.22;
    if (this.width - rx < spread * 0.6) this.endAmount[1] += amount * 0.22;
    this.awake = 7;
    this.revision++;
  }

  /** Wets the surface up to a thin film, and no more however often it is passed. */
  smear(rx: number, thick: number): void {
    if (this.n === 0) return;
    const i = Math.max(0, Math.min(this.n - 1, Math.floor((rx / this.width) * this.n)));
    if (this.height[i] >= thick) return;
    this.height[i] = Math.min(thick, this.height[i] + 0.9);
    this.awake = Math.max(this.awake, 1.5);
    this.revision++;
  }

  /** `tilt` is the slope of the platform, positive when the right side is lower. */
  step(dt: number, tilt: number, drip: Drip, vx = 0): void {
    if (this.awake <= 0) return;
    this.awake -= dt;
    this.revision++;
    const { height: h, run, grain, n } = this;
    // A brake throws the tip ahead of the root. Gravity then draws it back
    // towards vertical in world space, even when the rock itself is tilted.
    const vertical = tilt / Math.sqrt(Math.max(.5, 1 - tilt * tilt));
    this.swing += (this.lastVx - vx) / 30;
    this.lastVx = vx;
    this.swing = Math.max(-9, Math.min(9, this.swing + (vertical - this.lean) * 136 * dt)) * Math.exp(-8 * dt);
    this.lean = Math.max(-.62, Math.min(.62, this.lean + this.swing * dt));

    for (let i = 0; i < n - 1; i++) {
      const slope = (h[i] - h[i + 1]) / CELL + tilt * 1.6;
      const from = slope > 0 ? i : i + 1;
      const loose = h[from] - FILM;
      if (loose <= 0) continue;
      const most = (loose * CELL) / 5;
      const flow = Math.max(-most, Math.min(most, slope * loose * loose * 15 * dt)) / CELL;
      h[i] -= flow;
      h[i + 1] += flow;
      if (this.tinted) {
        // A thin film takes the colour of what runs over it.
        const to = slope > 0 ? i + 1 : i;
        if (h[to] < h[from] * 0.62) this.ink[to] = this.ink[from];
      }
    }

    for (let i = 0; i < n; i++) {
      if (grain[i] < FINGER) continue;
      const full = Math.max(0, h[i] - 1.3) * (0.4 + grain[i]) * 7.5;
      if (full > run[i]) {
        // Quick at first, then slower the thinner the thread gets.
        const more = Math.min(12 + (grain[i] - FINGER) * 85, full) - run[i];
        const grow = Math.max(0, more) * 1.7 * dt;
        run[i] += grow;
        h[i] -= grow * 0.09;
      }
      if (run[i] > 12 + grain[i] * 11 && h[i] > 2.4) {
        drip(this.tipX(i), run[i] + 3, 2.2 + grain[i] * 1.3, this.swing * run[i], this.ink[i]);
        run[i] -= 7;
        h[i] -= 1.1;
      }
    }

    for (let e = 0; e < 2; e++) {
      const i = e === 0 ? 0 : n - 1;
      const loose = h[i] - FILM;
      if (loose > 0) {
        const out = Math.min(loose * 0.2, loose * loose * (1 + Math.max(0, (e === 0 ? -tilt : tilt) * 8)) * 0.7 * dt);
        h[i] -= out;
        this.endAmount[e] += out * CELL;
      }
      const full = Math.min(34, this.endAmount[e] * 0.3);
      if (full > this.endRun[e]) this.endRun[e] += (full - this.endRun[e]) * 1.5 * dt;
      if (this.endRun[e] > 21 && this.endAmount[e] > 82) {
        drip(this.edgeX(e), this.endRun[e] + 2, 3.3, this.swing * this.endRun[e], this.ink[i]);
        this.endAmount[e] -= 38;
        this.endRun[e] -= 9;
      }
    }
  }
}

const share = (d: number, reach: number) => Math.max(0, 1 - (d / reach) * (d / reach));

/** Sheets are big enough for any platform, so they are lent out and taken back. */
const spare: SlimeSheet[] = [];
export const borrowSheet = (width: number): SlimeSheet => (spare.pop() ?? new SlimeSheet()).lay(width);
export const returnSheet = (sheet: SlimeSheet): void => {
  if (spare.length < 32) spare.push(sheet);
};
