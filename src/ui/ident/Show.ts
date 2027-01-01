import { CUE, pose, standing } from './Act';
import { DRIPS, SPECK, SPECKS, type Look } from './Stage';

/** When a painted drip lets go of a drop, and which one it is. */
const FALLS: readonly (readonly [at: number, drip: number])[] = [
  [2.02, 0], [2.36, 10], [2.62, 5], [2.95, 7], [3.2, 1], [3.45, 4], [3.66, 5],
];
/** Gems that catch the light at the accent. */
const GEMS: readonly (readonly [number, number, number])[] = [
  [0.501, 0.112, 0.9], [0.501, 0.352, 1.25], [0.153, 0.498, 0.85], [0.847, 0.498, 0.85], [0.501, 0.815, 1], [0.264, 0.706, 0.45], [0.734, 0.706, 0.45],
];
/** Drips made of gold. The others are red. */
const GOLD = new Set([0, 2, 5, 8, 9, 11, 12, 13]);
const GOLD_PAINT = [0.62, 0.3, 0.045] as const;
const RED_PAINT = [0.5, 0.012, 0.014] as const;
const GREEN = [0.012, 0.4, 0.15] as const;
const GRAVITY = 2300;
/** How big Vex is, as a share of the logo's width. */
export const VEX = 0.2;
/** The quad the logo is drawn on is a little larger than the picture. */
const ROOM = 0.08;

/** Lumps of slime that hit the glass between us and it all. */
export const BLOBS = 7;

const enum Kind { Spark, Drop, Glint, Puff }

interface Bit {
  kind: Kind;
  x: number; y: number; vx: number; vy: number;
  r: number; life: number; max: number;
  red: number; green: number; blue: number;
  /** Where it lands on the floor, a little nearer or further away. */
  ground: number;
  small: boolean;
  on: boolean;
}

const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));
const ease = (a: number, b: number, v: number): number => {
  const k = clamp((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};

/** The intro, moment by moment: what moves, falls, glows and flies. Every piece is reused, nothing is made on the way. */
export class Show {
  t = 0;
  readonly specks = new Float32Array(SPECK * SPECKS);
  count = 0;
  readonly look: Look = {
    time: 0, since: -1, box: { x: 0, y: 0, w: 1, h: 1 }, floor: 1, scale: 1, tilt: [0, 0], shift: [0, 0], trace: 0, fill: 1.1, pulse: 0,
    lit: 0, lamp: -1.4, glow: 0, flash: 0, join: 0, volt: 0, shaft: 0, ring: 0, fringe: 0, fade: 1, sag: new Float32Array(DRIPS.length), rings: new Float32Array(32), slime: null,
    at: new Float32Array(12), vex: new Float32Array(12), wet: new Float32Array(12), act: standing(), goo: 0, spin: 1, fold: 1, blobs: new Float32Array(BLOBS * 4),
  };
  private bits: Bit[] = Array.from({ length: SPECKS - 20 }, () => ({
    kind: Kind.Spark, x: 0, y: 0, vx: 0, vy: 0, r: 0, life: 0, max: 1, red: 0, green: 0, blue: 0, ground: 0, small: false, on: false,
  }));
  private next = 0;
  private fallen = 0;
  /** Seconds since each drip let go, for the spring back. */
  private loose = new Float32Array(DRIPS.length).fill(9);
  private ring = 0;
  private struck = false;
  private splashed = false;
  private fell = false;
  /** When somebody pressed skip. Whatever was going on stops there, and the slime comes at once. */
  private cutAt = Infinity;
  private stuckTo = Array.from({ length: BLOBS }, () => ({ x: 0, y: 0, r: 0, at: Infinity, v: 0 }));
  private w = 1;
  private h = 1;

  resize(w: number, h: number, box: Look['box']): void {
    this.w = w;
    this.h = h;
    this.look.box = box;
    this.look.floor = Math.min(h - 14, box.y + box.h * 1.075);
  }

  private bit(kind: Kind, x: number, y: number, vx: number, vy: number, r: number, life: number, color: readonly [number, number, number], small = true): Bit {
    // Round and round: when all are in use, the oldest makes way.
    const b = this.bits[(this.next = (this.next + 1) % this.bits.length)];
    b.on = true;
    b.kind = kind;
    b.x = x; b.y = y; b.vx = vx; b.vy = vy;
    b.r = r; b.life = b.max = life;
    [b.red, b.green, b.blue] = color;
    b.ground = this.look.floor + Math.random() ** 1.5 * Math.min(this.h - this.look.floor, this.look.box.h * 0.2);
    b.small = small;
    return b;
  }

  /** Straight to the slime. The logo stays as it is. */
  cut(): void {
    if (this.t >= CUE.slime) return;
    this.cutAt = this.t;
    this.t = CUE.slime;
  }

  /** One step. Returns false once everything has run off the screen. */
  step(dt: number): boolean {
    this.t += dt;
    const { t, look } = this;
    const { box } = look;
    const a = Math.min(t, this.cutAt);
    const act = pose(a, -box.x / box.w - 0.14, (look.floor - box.y - box.h / 2) / box.w, look.act);
    look.goo = act.goo;
    if (a >= CUE.hit && !this.splashed) this.splash();
    if (a >= CUE.thud && !this.fell) this.thud();
    if (act.stuck && a < CUE.spun) this.fling(dt, act.yaw);
    const since = t - CUE.blow;
    look.time = t;
    look.since = since;
    this.embers(dt);
    if (since >= 0 && !this.struck) this.blow();
    while (this.fallen < FALLS.length && a >= FALLS[this.fallen][0]) this.letGo(FALLS[this.fallen++][1]);
    this.sag(dt);
    this.fly(dt);
    for (let i = 0; i < 8; i++) if (look.rings[i * 4 + 3] > 0 && (look.rings[i * 4 + 2] += dt) > 2.6) look.rings[i * 4 + 3] = 0;

    // It hangs in the dark, draws back a little, and then comes in hard.
    const pull = ease(0.62, 1.02, t);
    const rush = clamp((t - 1.02) / (CUE.blow - 1.02)) ** 2.6;
    const settle = since > 0 ? Math.exp(-since * 7.5) * Math.cos(since * 27) : 0;
    look.scale = since < 0 ? (1.16 + t * 0.03 + pull * 0.2) * (1 - rush) + 0.965 * rush : 1 - settle * 0.035 + Math.min(since, 6) * 0.0035;
    const accent = t - CUE.accent;
    const hum = accent > 0 ? Math.exp(-accent * 2.6) : 0;
    look.tilt = since < 0
      ? [Math.sin(t * 1.1) * 0.16 * (1 - rush), (0.2 + pull * 0.14) * (1 - rush)]
      : [Math.sin(since * 1.25 + 0.4) * 0.15 * ease(0.1, 1.2, since) + settle * 0.03, Math.sin(since * 0.9) * 0.055 * ease(0.1, 1, since) - settle * 0.06];
    const hit = a - CUE.hit;
    const crash = a - CUE.thud;
    const quake = (since > 0 ? Math.exp(-since * 6.2) * 0.016 : 0) * box.w + (hit > 0 ? Math.exp(-hit * 7) * 0.012 : 0) * box.w + (crash > 0 ? Math.exp(-crash * 6) * 0.02 : 0) * box.w;
    look.shift = [Math.sin(t * 91) * quake + Math.sin(t * 57) * quake * 0.5, Math.cos(t * 83) * quake + quake * 0.6];
    look.trace = -0.12 + ease(0.05, 1.12, t) * 1.15;
    look.fill = t < CUE.enamel ? 1.1 : 1.04 - ease(CUE.enamel, CUE.full, t) * 1.02;
    look.pulse = hum * 1.3 + (t > CUE.full ? 0.16 + 0.13 * Math.sin((t - CUE.full) * 5.2) : 0);
    look.lit = since < 0 ? 0.035 : ease(-0.02, 1.1, since) * 0.97 + 0.03;
    // The lamp goes over once while the metal cools, and once more with the accent.
    look.lamp = t < 3.3 ? -1.5 + ease(1.75, 3.15, t) * 3 : 1.5 - ease(3.45, 4.7, t) * 2.35;
    look.glow = since < 0 ? 0.16 * ease(0.1, 1.1, t) : Math.exp(-since * 1.75) * 1.05 + hum * 0.16;
    look.flash = since < 0 ? 0 : Math.exp(-since * 9.5) * 1.1 + (hit > 0 ? Math.exp(-hit * 8) * 0.7 : 0);
    if (hit > 0) look.glow += Math.exp(-hit * 2.2) * 0.35;
    look.ring = hit > 0 ? hit : Math.max(0, since);
    look.fringe = since < 0 ? rush * 0.6 : Math.exp(-since * 5) * 1.5 + (hit > 0 ? Math.exp(-hit * 6) : 0);
    look.fade = ease(0, 0.35, t);
    // Out of the dark in a thousand pieces. When Vex hits it they come loose again for a moment, and the slime glues them.
    const crack = hit > 0 ? 0.42 * clamp(hit / 0.05) * Math.exp(-hit * 3.4) : 0;
    look.join = since < 0 ? clamp((t - 0.05) / (CUE.blow - 0.07)) : crack > 0.004 ? 1 - crack : 1;
    look.volt = since < 0 ? 0.55 * ease(0.5, 1.2, t) : Math.exp(-since * 2.6) * 1.25 + hum * 0.16;
    look.shaft = since < 0 ? 0.7 * ease(0.2, 1.2, t) : 0.12 + clamp(since / 0.12) * Math.exp(-since * 2.6) * 0.62 + (hit > 0 ? Math.exp(-hit * 2.6) * 1.1 : 0);

    this.slide(dt);
    this.spread(act);
    if (t >= CUE.slime) this.curtain();
    this.pack(accent);
    return t < CUE.end;
  }

  /** The slime from under the logo rises over everything, stands still for the name, swells up like a bubble, and bursts. */
  private curtain(): void {
    const { t, look, h } = this;
    const reach = h * 0.24;
    const up = 1 - (1 - clamp((t - CUE.slime) / (CUE.cover - CUE.slime))) ** 1.5;
    look.slime ??= { front: 0, back: h + reach * 3, surge: 0, covered: false, swell: 0, tear: 0 };
    look.slime.front = h + reach * 0.5 - (h + reach * 2.2) * up;
    look.slime.surge = reach * 1.7 * Math.sin(Math.PI * up ** 0.7);
    look.slime.covered = t >= CUE.cover;
    const air = ease(CUE.swell, CUE.lift, t);
    look.slime.swell = air * (1 + 0.09 * air * Math.sin(t * 62));
    const open = clamp((t - CUE.lift) / (CUE.end - CUE.lift - 0.08));
    look.slime.tear = open > 0 ? Math.max(0.001, 1 - (1 - open) ** 2.1) : 0;
    if (open > 0) look.slime.swell *= 1 - open;
  }

  /** The corners of the logo and of Vex on the screen, once everything has turned the way it should. */
  private spread(act: Look['act']): void {
    const { look, w, h } = this;
    const { box } = look;
    const yaw = look.tilt[0] + act.yaw;
    look.spin = Math.cos(yaw);
    look.fold = Math.max(0.03, Math.cos(act.fall));
    // Seen from behind, the light falls on it as if it had turned half a lap less.
    look.tilt = [Math.asin(Math.sin(yaw)) * (look.spin < 0 ? -1 : 1), look.tilt[1]];
    const scale = look.scale * (1 - act.push * 0.09);
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cx = Math.cos(look.tilt[1]), sx = Math.sin(look.tilt[1]);
    const cz = Math.cos(act.roll), sz = Math.sin(act.roll);
    const cf = Math.cos(act.fall), sf = Math.sin(act.fall);
    const base = box.h * scale * 0.5;
    const ox = ((box.x + box.w / 2 + look.shift[0]) / w) * 2 - 1;
    const oy = ((box.y + box.h / 2 + look.shift[1]) / h) * 2 - 1;
    const put = (to: Float32Array, i: number, qx: number, qy: number): void => {
      let x = (qx - 0.5) * box.w * scale;
      let y = (qy - 0.5) * box.h * scale;
      // Sways around the point it stands on, turns around its middle, and tips over its lower edge.
      const low = y - base;
      [x, y] = [x * cz - low * sz, base + x * sz + low * cz];
      let z = x * sy;
      x *= cy;
      [y, z] = [y * cx - z * sx, y * sx + z * cx];
      const up = base - y;
      y = base - up * cf + Math.abs(sf) * box.h * 0.05;
      z -= up * sf;
      const d = 1 + z / (box.w * 1.9);
      to[i * 3] = ox * d + (x / w) * 2;
      to[i * 3 + 1] = -(oy * d + (y / h) * 2);
      to[i * 3 + 2] = d;
    };
    look.tilt = [look.tilt[0], look.tilt[1] + act.fall * 0.7];
    for (let i = 0; i < 4; i++) put(look.at, i, (i & 1) * (1 + ROOM * 2) - ROOM, (i >> 1) * (1 + ROOM * 2) - ROOM);

    const size = VEX * act.near;
    const ct = Math.cos(act.turn), st = Math.sin(act.turn);
    for (let i = 0; i < 4; i++) {
      // On the floor Vex stands on the lower edge of the picture. On the logo he is stuck by the middle.
      const u = ((i & 1) - 0.5) * size * act.wide;
      const v = ((i >> 1) - (act.stuck ? 0.5 : 1)) * size * act.tall;
      const mid = act.stuck ? 0 : -size * act.tall * 0.5;
      const x = u * ct - (v - mid) * st;
      const y = u * st + (v - mid) * ct + mid;
      if (act.stuck) {
        put(look.vex, i, act.x + x, act.y + (y * box.w) / box.h);
        continue;
      }
      const ground = look.floor + box.h * 0.05;
      const px = box.x + (act.x + x) * box.w;
      const py = ground + (y - act.y) * box.w;
      look.vex.set([(px / w) * 2 - 1, 1 - (py / h) * 2, 1], i * 3);
      look.wet.set([(px / w) * 2 - 1, 1 - ((2 * ground - py) / h) * 2, 1], i * 3);
    }
  }

  /** Straight into the middle of it. Slime in every direction, and some on the glass. */
  private splash(): void {
    this.splashed = true;
    const { box } = this.look;
    const u = box.w / 1000;
    const x = box.x + box.w / 2, y = box.y + box.h * 0.46;
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (260 + Math.random() ** 1.6 * 1500) * Math.sqrt(u);
      this.bit(Kind.Drop, x + Math.cos(a) * 40 * u, y + Math.sin(a) * 30 * u, Math.cos(a) * v, Math.sin(a) * v * 0.8 - 260 * Math.sqrt(u), (3 + Math.random() ** 2.4 * 19) * u, 3, GREEN);
    }
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (500 + Math.random() * 1500) * Math.sqrt(u);
      this.bit(Kind.Spark, x, y, Math.cos(a) * v, Math.sin(a) * v, (1 + Math.random() * 1.4) * Math.max(0.55, u), 0.3 + Math.random() * 0.5, [0.7, 4.2, 1.5]);
    }
    this.stuckTo.forEach((b, i) => {
      const a = (i / BLOBS) * Math.PI * 2 + Math.random() * 0.7;
      b.x = this.w * (0.5 + Math.cos(a) * (0.27 + Math.random() * 0.16));
      b.y = this.h * (0.42 + Math.sin(a) * (0.24 + Math.random() * 0.13));
      b.r = Math.min(this.w, this.h) * (0.02 + Math.random() ** 2 * 0.055);
      b.at = this.t + 0.05 + Math.random() * 0.2;
      b.v = 0;
    });
  }

  /** While it spins, it throws slime around itself. */
  private fling(dt: number, yaw: number): void {
    const { box } = this.look;
    const u = box.w / 1000;
    const speed = Math.max(0, 1 - (this.t - CUE.hit) / (CUE.spun - CUE.hit));
    if (Math.random() > dt * 90 * speed) return;
    const side = Math.random() < 0.5 ? -1 : 1;
    this.bit(Kind.Drop, box.x + box.w * (0.5 + side * 0.4 * Math.abs(Math.cos(yaw))), box.y + box.h * (0.15 + Math.random() * 0.7), side * (300 + Math.random() * 900) * Math.sqrt(u), -(100 + Math.random() * 500) * Math.sqrt(u), (3 + Math.random() ** 2 * 11) * u, 3, GREEN);
  }

  /** It comes down on top of whoever sat on it. */
  private thud(): void {
    this.fell = true;
    const { box, floor } = this.look;
    const u = box.w / 1000;
    for (let i = 0; i < 110; i++) {
      const side = Math.random() * 2 - 1;
      this.bit(Kind.Drop, box.x + box.w * (0.5 + side * 0.45), floor + Math.random() * 20 * u, side * 900 * Math.sqrt(u) + (Math.random() - 0.5) * 300, -(500 + Math.random() * 1700) * Math.sqrt(u), (4 + Math.random() ** 2 * 20) * u, 3, GREEN);
    }
    this.wave(box.x + box.w / 2, floor + box.h * 0.05, 1.7);
  }

  /** What is on the glass hangs on for a moment and then runs. */
  private slide(dt: number): void {
    const { blobs, slime } = this.look;
    const gone = this.t - CUE.lift;
    if (slime?.covered) {
      // The bubble has burst: what was on the glass is thrown out over the edges.
      for (let i = 0; i < BLOBS; i++) {
        const a = (i / BLOBS) * Math.PI * 2 + (i % 3) * 0.31, far = (0.1 + (1 - Math.exp(-gone * 3.4)) * (0.72 + (i % 4) * 0.1)) * Math.hypot(this.w, this.h);
        const r = gone > 0 ? Math.min(this.w, this.h) * (0.035 + (i % 3) * 0.018) * clamp(1.3 - gone * 1.7) : 0;
        blobs.set([this.w / 2 + Math.cos(a) * far, this.h * 0.47 + Math.sin(a) * far + gone * gone * this.h * 0.3, r, 0], i * 4);
      }
      return;
    }
    this.stuckTo.forEach((b, i) => {
      const age = this.t - b.at;
      if (age < 0) return blobs.fill(0, i * 4, i * 4 + 4);
      b.v += (age > 0.3 ? 150 : 14) * dt * (b.r / 40);
      b.y += b.v * dt;
      const pop = 1 + Math.exp(-age * 9) * Math.cos(age * 30) * 0.5;
      blobs.set([b.x, b.y, b.r * Math.min(1, age * 14) * pop, Math.min(2.2, (b.v * age) / b.r)], i * 4);
    });
  }

  /** Glowing dust that rises from the first moment. */
  private embers(dt: number): void {
    const { t, look, w } = this;
    if (Math.random() > dt * (t < CUE.blow ? 34 : 15)) return;
    const { box, floor } = look;
    const heat = 0.5 + Math.random();
    this.bit(Kind.Spark, w / 2 + (Math.random() - 0.5) * Math.min(w, box.w * 1.5), floor + Math.random() * 20, (Math.random() - 0.5) * 34, -box.h * (0.12 + Math.random() * 0.3), box.w * (0.0011 + Math.random() * 0.0015), 1.6 + Math.random() * 1.6, [2.6 * heat, 0.85 * heat, 0.16 * heat]).ground = Infinity;
  }

  private blow(): void {
    this.struck = true;
    const { box, floor } = this.look;
    const u = box.w / 1000;
    const x = box.x + box.w / 2;
    for (let i = 0; i < 190; i++) {
      const side = Math.random() * 2 - 1;
      const a = -Math.PI / 2 + side * 1.75;
      const v = (420 + Math.random() ** 2 * 2500) * Math.sqrt(u);
      const hot = 0.6 + Math.random() * 1.1;
      this.bit(Kind.Spark, x + side * box.w * 0.4, box.y + box.h * (0.3 + Math.random() * 0.5), Math.cos(a) * v, Math.sin(a) * v * 0.8, (1.1 + Math.random() * 1.8) * Math.max(0.55, u), 0.45 + Math.random() * 1.2, [4.6 * hot, 1.9 * hot, 0.42 * hot]);
    }
    for (let i = 0; i < 26; i++) {
      const side = Math.random() * 2 - 1;
      const gold = i % 2 === 0;
      this.bit(Kind.Drop, x + side * box.w * 0.42, box.y + box.h * (0.6 + Math.random() * 0.3), side * 620 * u + (Math.random() - 0.5) * 300 * u, -(240 + Math.random() * 720) * Math.sqrt(u), (3 + Math.random() ** 2 * 11) * u, 3, gold ? GOLD_PAINT : RED_PAINT);
    }
    for (let i = 0; i < 16; i++) {
      const side = i / 7.5 - 1;
      this.bit(Kind.Puff, x + side * box.w * 0.45, floor, side * 210 * u + (Math.random() - 0.5) * 60, -20 - Math.random() * 60 * u, (60 + Math.random() * 90) * u, 0.9 + Math.random() * 0.9, [0.16, 0.09, 0.06]).ground = Infinity;
    }
    this.wave(x, floor + box.h * 0.02, 1.6);
  }

  private wave(x: number, y: number, power: number): void {
    this.ring = (this.ring + 1) % 8;
    this.look.rings.set([x, y, 0, power], this.ring * 4);
  }

  private letGo(i: number): void {
    const { box } = this.look;
    const [x, half, top, tip] = DRIPS[i];
    this.loose[i] = 0;
    const r = Math.min(half * 0.78, 0.0145) * box.w;
    this.bit(Kind.Drop, box.x + x * box.w, box.y + (tip + (tip - top) * 0.24) * box.h, 0, 30, r, 4, GOLD.has(i) ? GOLD_PAINT : RED_PAINT, false);
  }

  /** A drip gets longer and longer, lets go, and swings back like rubber. */
  private sag(dt: number): void {
    const { t, look } = this;
    for (let i = 0; i < DRIPS.length; i++) {
      this.loose[i] += dt;
      let due = 9;
      for (let n = this.fallen; n < FALLS.length; n++) if (FALLS[n][1] === i) { due = FALLS[n][0] - t; break; }
      const pull = clamp(1 - due / 0.62) ** 2.4 * 0.3;
      const l = this.loose[i];
      const back = l < 1.6 ? 0.3 * Math.exp(-l * 6) * Math.cos(l * 24) : 0;
      const since = t - CUE.blow;
      const hit = since > 0 ? Math.exp(-since * 3.6) * Math.cos(since * 19 + i) * 0.17 : 0;
      look.sag[i] = pull + back + hit + Math.sin(t * 2.1 + i * 1.7) * 0.012;
    }
  }

  private fly(dt: number): void {
    const u = this.look.box.w / 1000;
    for (const b of this.bits) {
      if (!b.on) continue;
      if ((b.life -= dt) <= 0) { b.on = false; continue; }
      const floats = b.ground === Infinity;
      if (b.kind === Kind.Puff) {
        b.r += dt * 90 * u;
        b.vx *= Math.exp(-dt * 2.2);
      } else if (floats) b.vx += Math.sin(this.t * 3 + b.max * 40) * 60 * dt;
      else b.vy += GRAVITY * (b.kind === Kind.Spark ? 0.62 : 1) * Math.max(0.5, u) * dt;
      if (b.kind === Kind.Spark && !floats) { b.vx *= Math.exp(-dt * 1.1); b.vy *= Math.exp(-dt * 0.5); }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < b.ground || b.vy < 0) continue;
      if (b.kind === Kind.Spark) {
        b.y = b.ground;
        b.vy *= -0.38;
        b.vx *= 0.7;
        b.life *= 0.6;
        continue;
      }
      b.on = false;
      if (b.small) continue;
      this.wave(b.x, b.ground, clamp(b.r / (9 * u), 0.7, 1.7));
      for (let n = 0; n < 9; n++) {
        const s = n / 4 - 1;
        this.bit(Kind.Drop, b.x, b.ground - 2, s * 250 * u + (Math.random() - 0.5) * 60 * u, -(170 + Math.random() * 330) * Math.sqrt(u), b.r * (0.16 + Math.random() * 0.26), 2, [b.red, b.green, b.blue]).ground = b.ground;
      }
    }
  }

  private put(x: number, y: number, size: number, angle: number, r: number, g: number, b: number, a: number, kind: Kind, stretch: number): void {
    if (this.count >= SPECKS) return;
    const at = this.count++ * SPECK;
    const { specks: s } = this;
    s[at] = x; s[at + 1] = y; s[at + 2] = size; s[at + 3] = angle;
    s[at + 4] = r; s[at + 5] = g; s[at + 6] = b; s[at + 7] = a;
    s[at + 8] = kind; s[at + 9] = stretch;
  }

  /** Dust behind, then drops, then everything that shines. */
  private pack(accent: number): void {
    this.count = 0;
    const { look } = this;
    const { box } = look;
    for (const order of [Kind.Puff, Kind.Drop, Kind.Spark]) {
      for (const b of this.bits) {
        if (!b.on || b.kind !== order) continue;
        const k = b.life / b.max;
        if (order === Kind.Puff) this.put(b.x, b.y, b.r, 0, b.red, b.green, b.blue, Math.min(1, (1 - k) * 8) * k * k * 0.5, order, 0);
        else {
          const speed = Math.hypot(b.vx, b.vy);
          const stretch = order === Kind.Drop ? Math.min(2.4, speed / 620) : Math.min(16, speed / (b.r * 46));
          this.put(b.x, b.y, order === Kind.Drop ? b.r : b.r * (0.6 + 0.4 * k), Math.atan2(b.vy, b.vx), b.red, b.green, b.blue, order === Kind.Drop ? 1 : Math.min(1, k * 1.8), order, stretch);
        }
      }
    }
    const { since } = look;
    if (since > 0 && since < 1.1) this.put(box.x + box.w * 0.5, box.y + box.h * 0.5, box.w * 1.05, 0, 3.4, 1.9, 0.95, Math.exp(-since * 6.5), Kind.Glint, 0);
    GEMS.forEach(([x, y, size], i) => {
      const a = accent - Math.abs(x - 0.5) * 0.35 - (i > 4 ? 0.12 : 0);
      if (a <= 0 || a > 1.2) return;
      const shine = Math.min(1, a * 14) * Math.exp(-a * 4.4);
      // The logo is tilted, so the gems are not quite where they were painted.
      const px = box.x + box.w * (0.5 + (x - 0.5) * look.scale * Math.cos(look.tilt[0]) / (1 + (x - 0.5) * Math.sin(look.tilt[0]) / 1.9));
      this.put(px + look.shift[0], box.y + box.h * (0.5 + (y - 0.5) * look.scale) + look.shift[1], box.w * 0.15 * size, a * 0.5, 2.8, 1.5, 1.15, shine, Kind.Glint, 0);
    });
  }
}
