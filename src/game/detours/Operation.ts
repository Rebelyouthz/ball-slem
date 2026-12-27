/**
 * The operation: Vex cuts himself open, takes out what he has swallowed, puts his first piece of chrome in
 * and sews it all shut. Only rules in here, in a picture that is 1000 wide. Whoever paints it listens to `on`.
 */
export const OP_W = 1000;
export const OP_H = 833;

export type OpStep = 'cut' | 'bubbles' | 'nerves' | 'scrap' | 'eye' | 'heart' | 'sew' | 'done';
export const OP_STEPS: readonly OpStep[] = ['cut', 'bubbles', 'nerves', 'scrap', 'eye', 'heart', 'sew'];
export type OpEvent = 'miss' | 'tickle' | 'slip' | 'grab' | 'out' | 'node' | 'caught' | 'set' | 'beat' | 'stitch' | 'step' | 'done';

/** What the hands do right now. */
export interface Hands {
  /** Where the finger or the mouse is, in the picture. Without one the stick moves the tool. */
  at: { x: number; y: number } | null;
  dx: number;
  dy: number;
  grip: boolean;
  /** The grip began just now. */
  press: boolean;
  /** The other hand holds the wound open. */
  hold: boolean;
}

export interface Thing {
  id: string;
  /** Left, top, width and height where it lies. */
  box: readonly [number, number, number, number];
  x: number;
  y: number;
  state: 'in' | 'held' | 'out';
  slips: number;
  t: number;
}

const thing = (id: string, slips: number, ...box: [number, number, number, number]): Thing => ({ id, box, x: box[0] + box[2] / 2, y: box[1] + box[3] / 2, state: 'in', slips, t: 0 });
const swallowed = (): Thing[] => [thing('coin', 0, 195, 114, 202, 185), thing('button', 0, 698, 76, 198, 190), thing('tooth', 0, 106, 484, 177, 198), thing('fish', 1, 462, 453, 372, 285)];
const scrap = (): Thing[] => [thing('key', 0, 43, 235, 330, 208), thing('spring', 1, 619, 111, 332, 335), thing('screw', 0, 278, 18, 247, 277), thing('bolt', 0, 679, 527, 230, 235), thing('fork', 0, 0, 353, 689, 480)];

type Spot = readonly [number, number];
/** Through the soft points, evenly: a point every few pixels. */
function curve(points: readonly Spot[]): Spot[] {
  const out: Spot[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[Math.max(0, i - 1)], b = points[i], c = points[i + 1], d = points[Math.min(points.length - 1, i + 2)];
    for (let k = 0; k < 40; k++) {
      const t = k / 40;
      const f = (n: 0 | 1): number => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t);
      out.push([f(0), f(1)]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}
/** Where he cuts: a smile. */
export const CUT = curve([[170, 300], [270, 470], [420, 575], [585, 585], [730, 480], [835, 290]]);
/** Where he sews: along the seam in the painting. */
export const SEAM = curve([[75, 800], [250, 640], [470, 470], [660, 290], [850, 45]]);
export const NODES: readonly Spot[] = [[205, 350], [430, 495], [697, 228], [862, 418], [722, 616]];
const WIRES: readonly (readonly [number, number])[] = [[0, 1], [1, 2], [1, 4], [2, 3], [3, 4]];
export const BED: Spot = [500, 455];
export const STITCHES = 8;

export interface Spark {
  wire: number;
  /** 0..1 along it. */
  at: number;
  way: 1 | -1;
  pace: number;
}

const REACH = 48;
const apart = (ax: number, ay: number, bx: number, by: number): number => Math.hypot(ax - bx, ay - by);

export class Operation {
  step: OpStep = 'cut';
  /** Seconds into this step, and all in all. */
  t = 0;
  time = 0;
  x = 500;
  y = 300;
  misses = 0;
  /** Misses in this step. */
  bad = 0;
  /** Seconds the hand is shaking and can do nothing. */
  hurt = 0;
  /** 0..1 how open the wound is. */
  open = 1;
  /** Index of the point he has cut or sewn to. */
  done = 0;
  cutting = false;
  things: Thing[] = [];
  held: Thing | null = null;
  /** Nodes joined, and whether the thread is in his hand. */
  joined = 0;
  wired = false;
  sparks: Spark[] = [];
  eye = { x: 500, y: 300, vx: 0, vy: 0, slips: 1 };
  /** The piece that was chosen, whether it lies in its bed, and how many beats it has got. */
  chrome: string | null = null;
  chromeAt = { x: 500, y: 760, held: false, set: false };
  beats = 0;
  /** Seconds to the next beat, and how long there is between them. */
  beat = 0;
  period = 1.1;
  on: (e: OpEvent, x: number, y: number) => void = () => {};

  /** Which wound needs a second hand. */
  get needsHold(): boolean {
    return this.step === 'bubbles' || this.step === 'scrap';
  }

  get medal(): 'gold' | 'silver' | 'bronze' {
    return this.misses <= 1 ? 'gold' : this.misses <= 5 ? 'silver' : 'bronze';
  }

  choose(id: string): void {
    if (this.step === 'heart' && !this.chrome) this.chrome = id;
  }

  /** Skarv does this one himself. */
  help(): void {
    if (this.step === 'heart') this.chrome ??= 'core_biosync';
    if (this.step !== 'done') this.next();
  }

  update(dt: number, h: Hands): void {
    if (this.step === 'done') return;
    this.t += dt;
    this.time += dt;
    this.hurt = Math.max(0, this.hurt - dt);
    if (h.at) {
      this.x = h.at.x;
      this.y = h.at.y;
    } else {
      this.x += h.dx * 560 * dt;
      this.y += h.dy * 560 * dt;
    }
    this.x = Math.max(-70, Math.min(OP_W + 70, this.x));
    this.y = Math.max(-70, Math.min(OP_H + 70, this.y));
    this.open = this.needsHold ? Math.max(0.12, Math.min(1, this.open + (h.hold ? 2.4 : -0.85) * dt)) : Math.min(1, this.open + dt * 2);
    if (this.step === 'cut') this.cut(h);
    else if (this.step === 'bubbles' || this.step === 'scrap') this.pick(dt, h);
    else if (this.step === 'nerves') this.join(dt, h);
    else if (this.step === 'eye') this.chase(dt, h);
    else if (this.step === 'heart') this.heart(dt, h);
    else this.sew(h);
  }

  private next(): void {
    this.step = OP_STEPS[OP_STEPS.indexOf(this.step) + 1] ?? 'done';
    this.t = this.done = this.bad = 0;
    this.hurt = 0;
    this.held = null;
    this.cutting = this.wired = false;
    this.open = this.needsHold ? 0.3 : 1;
    this.things = this.step === 'bubbles' ? swallowed() : this.step === 'scrap' ? scrap() : [];
    if (this.step === 'nerves') this.sparks = WIRES.map((_, wire) => ({ wire, at: (wire * 0.37) % 1, way: wire % 2 ? 1 : -1, pace: 0.34 + (wire % 3) * 0.07 }));
    if (this.step === 'eye') this.eye = { x: 640, y: 260, vx: -260, vy: 180, slips: 1 };
    this.on(this.step === 'done' ? 'done' : 'step', this.x, this.y);
  }

  private miss(what: OpEvent = 'miss'): void {
    this.misses++;
    this.bad++;
    this.hurt = 0.55;
    this.on(what, this.x, this.y);
  }

  /** Follow the line, not faster than the knife can take it. */
  private cut(h: Hands): void {
    if (this.hurt > 0 || !h.grip) {
      this.cutting = false;
      return;
    }
    const last = CUT.length - 1;
    let best = this.done, near = Infinity;
    for (let i = Math.max(0, this.done - 3); i <= Math.min(last, this.done + 9); i++) {
      const d = apart(this.x, this.y, CUT[i][0], CUT[i][1]);
      if (d < near) {
        near = d;
        best = i;
      }
    }
    if (!this.cutting) {
      this.cutting = near < REACH;
      return;
    }
    if (near > REACH * 1.45) {
      // He keeps what he has cut, except for the last bit.
      this.done = Math.max(0, this.done - 14);
      this.cutting = false;
      return this.miss();
    }
    this.done = Math.max(this.done, best);
    if (this.done >= last - 1) this.next();
  }

  private pick(dt: number, h: Hands): void {
    const o = this.held;
    if (o) {
      o.t += dt;
      const heavy = this.step === 'scrap' ? 7 : 13;
      o.x += (this.x - o.x) * Math.min(1, heavy * dt);
      o.y += (this.y - o.y) * Math.min(1, heavy * dt);
      const drop = (): void => {
        o.state = 'in';
        o.x = o.box[0] + o.box[2] / 2;
        o.y = o.box[1] + o.box[3] / 2;
        this.held = null;
      };
      if (o.slips > 0 && o.t > 0.75) {
        o.slips--;
        this.on('slip', o.x, o.y);
        drop();
      } else if (this.open < 0.24) {
        drop();
        this.miss();
      } else if (!h.grip) drop();
      else if (o.x < 40 || o.x > OP_W - 40 || o.y < 40 || o.y > OP_H - 40) {
        o.state = 'out';
        this.held = null;
        this.on('out', o.x, o.y);
        if (this.things.every((k) => k.state === 'out')) this.next();
      }
      return;
    }
    if (!h.grip || this.hurt > 0 || this.open < 0.5) return;
    let best: Thing | null = null, near = Infinity;
    for (const k of this.things) {
      const d = apart(this.x, this.y, k.x, k.y);
      if (k.state === 'in' && d < near && d < Math.min(150, Math.max(k.box[2], k.box[3]) * 0.48)) {
        best = k;
        near = d;
      }
    }
    if (!best) return;
    best.state = 'held';
    best.t = 0;
    this.held = best;
    this.on('grab', best.x, best.y);
  }

  sparkAt(s: Spark): Spot {
    const [a, b] = WIRES[s.wire];
    return [NODES[a][0] + (NODES[b][0] - NODES[a][0]) * s.at, NODES[a][1] + (NODES[b][1] - NODES[a][1]) * s.at];
  }

  /** From knot to knot with the thread, without touching what runs in the nerves. */
  private join(dt: number, h: Hands): void {
    for (const s of this.sparks) {
      s.at += s.way * s.pace * dt;
      if (s.at > 0.9 || s.at < 0.1) {
        s.way = s.at > 0.5 ? -1 : 1;
        s.at = Math.max(0.1, Math.min(0.9, s.at));
      }
    }
    if (this.hurt > 0 || !h.grip) {
      this.wired = false;
      return;
    }
    const from = NODES[Math.max(0, this.joined - 1)];
    if (!this.wired) {
      if (apart(this.x, this.y, from[0], from[1]) > REACH * 1.2) return;
      this.wired = true;
      if (!this.joined) {
        this.joined = 1;
        this.on('node', from[0], from[1]);
      }
      return;
    }
    if (this.sparks.some((s) => apart(this.x, this.y, ...this.sparkAt(s)) < 36)) {
      this.wired = false;
      return this.miss('tickle');
    }
    const to = NODES[this.joined];
    if (apart(this.x, this.y, to[0], to[1]) > REACH) return;
    this.joined++;
    this.on('node', to[0], to[1]);
    if (this.joined >= NODES.length) this.next();
  }

  /** It is always the eye. It runs from the hand, but it gets tired. */
  private chase(dt: number, h: Hands): void {
    const e = this.eye;
    const d = Math.max(1, apart(this.x, this.y, e.x, e.y));
    const tired = Math.max(0.32, 1 - this.t / 16);
    if (d < 280) {
      const push = (1 - d / 280) * 3600 * tired;
      e.vx += ((e.x - this.x) / d) * push * dt;
      e.vy += ((e.y - this.y) / d) * push * dt;
    }
    const speed = Math.hypot(e.vx, e.vy);
    const top = 640 * tired;
    if (speed > top) {
      e.vx *= top / speed;
      e.vy *= top / speed;
    }
    e.vx *= 1 - Math.min(1, dt * 0.9);
    e.vy *= 1 - Math.min(1, dt * 0.9);
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.x < 90 || e.x > OP_W - 90) {
      e.x = Math.max(90, Math.min(OP_W - 90, e.x));
      e.vx *= -0.9;
    }
    if (e.y < 90 || e.y > OP_H - 90) {
      e.y = Math.max(90, Math.min(OP_H - 90, e.y));
      e.vy *= -0.9;
    }
    if (!h.grip || this.hurt > 0 || d > 66) return;
    if (e.slips > 0) {
      e.slips--;
      this.hurt = 0.4;
      e.vx = e.x < 500 ? 620 : -620;
      e.vy = e.y < 416 ? 420 : -420;
      return this.on('slip', e.x, e.y);
    }
    this.on('caught', e.x, e.y);
    this.next();
  }

  private heart(dt: number, h: Hands): void {
    if (!this.chrome) return;
    const c = this.chromeAt;
    if (!c.set) {
      c.held = h.grip && (c.held || apart(this.x, this.y, c.x, c.y) < 130);
      if (c.held) {
        c.x += (this.x - c.x) * Math.min(1, 12 * dt);
        c.y += (this.y - c.y) * Math.min(1, 12 * dt);
      }
      if (apart(c.x, c.y, BED[0], BED[1]) > 54) return;
      Object.assign(c, { x: BED[0], y: BED[1], held: false, set: true });
      this.beat = this.period * 2;
      return this.on('set', ...BED);
    }
    this.beat -= dt;
    if (this.beat < -0.2) {
      // Nobody pushed. The heart waits for the next one.
      this.beat += this.period;
      if (this.beats) {
        this.beats--;
        this.miss();
      }
      return;
    }
    if (!h.press || this.hurt > 0) return;
    if (Math.abs(this.beat) < 0.17) {
      this.beats++;
      this.period = 1.1 - this.beats * 0.13;
      this.beat = Math.max(0, this.beat) + this.period;
      this.on('beat', ...BED);
      if (this.beats >= 4) this.next();
    } else if (this.beat < this.period * 0.72) {
      this.beats = Math.max(0, this.beats - 1);
      this.miss();
    }
  }

  /** Where the needle goes next: over and under, while the belly breathes. */
  stitchAt(i: number): Spot {
    const k = Math.round(((i + 0.5) / STITCHES) * (SEAM.length - 1));
    const [x, y] = SEAM[k], [ax, ay] = SEAM[Math.max(0, k - 2)], [bx, by] = SEAM[Math.min(SEAM.length - 1, k + 2)];
    const l = Math.hypot(bx - ax, by - ay) || 1;
    const out = (i % 2 ? 1 : -1) * (74 + 16 * Math.sin(this.t * 3.4));
    return [Math.max(50, Math.min(OP_W - 50, x - ((by - ay) / l) * out)), Math.max(50, Math.min(OP_H - 50, y + ((bx - ax) / l) * out))];
  }

  private sew(h: Hands): void {
    if (!h.grip || this.hurt > 0) return;
    const [x, y] = this.stitchAt(this.done);
    if (apart(this.x, this.y, x, y) > REACH) return;
    this.done++;
    this.on('stitch', x, y);
    if (this.done >= STITCHES) this.next();
  }
}
