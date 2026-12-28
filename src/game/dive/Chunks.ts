import { sfx } from '../../audio/AudioEngine';
import type { SoundName } from '../../audio/SoundBank';
import { H, SHAFT_L, SHAFT_R } from '../../core/Constants';
import { sheetOffset, sheetY, slime } from '../../core/SlimeDrops';
import type { Enemy, EnemyType, Platform } from '../../world/Entities';
import { MATTER } from '../../world/Foes';
import { GEL, INKS, inkOf } from '../../world/Inks';
import { spill } from './Slime';

/**
 * What is left of somebody: pieces cut out of their own picture, an eye or two, and now and then a part that has not
 * understood that it is over. Only for show. Nothing here can hit, block or be picked up.
 */
export type Cut = 'burst' | 'halves' | 'slices' | 'belt' | 'whole';
/** How many pieces each way of coming apart gives. The picture is cut in as many. */
export const PIECES: Record<Cut, number> = { burst: 5, halves: 2, slices: 3, belt: 2, whole: 1 };
/** Painted parts, from `sl_*` in the art folder. */
export type LoosePart = 'eye' | 'eye_red' | 'eye_string' | 'eye_crack' | 'hand' | 'fist' | 'thumb' | 'wave' | 'crawl' | 'point' | 'teeth' | 'tongue' | 'brows' | 'drop' | 'heart' | 'blob';
type Small = 'eyeball' | 'bolt' | 'spring' | 'gear' | 'shard' | 'tooth' | 'bone';

export interface Chunk {
  live: boolean;
  /** One of three: a piece of a picture, a painted part, or something small that is drawn. */
  of?: EnemyType | 'vex';
  cut: Cut;
  piece: number;
  part?: LoosePart;
  small?: Small;
  x: number;
  y: number;
  vx: number;
  vy: number;
  turn: number;
  spin: number;
  /** Half its height, and how large it is drawn. */
  r: number;
  age: number;
  life: number;
  ink: number;
  /** Seconds it still drips. */
  wet: number;
  drop: number;
  /** Flat for a moment after it hit something. */
  squash: number;
  rest: Platform | null;
  hits: number;
  /** Runs, crawls or looks around once it has landed. */
  act?: 'run' | 'crawl' | 'look' | 'sink' | 'beat';
  dir: number;
  mirror: boolean;
}

const MOST = 72;
const make = (): Chunk => ({ live: false, cut: 'burst', piece: 0, x: 0, y: 0, vx: 0, vy: 0, turn: 0, spin: 0, r: 8, age: 0, life: 2, ink: GEL, wet: 0, drop: 0, squash: 0, rest: null, hits: 0, dir: 1, mirror: false });
const { random, sign, min, max, abs, cos, sin, PI } = Math;
const spread = (n: number) => (random() - 0.5) * 2 * n;

export class Chunks {
  readonly all: Chunk[] = Array.from({ length: MOST }, make);
  private cursor = 0;
  alive = 0;

  clear(): void {
    for (const c of this.all) c.live = false;
    this.alive = 0;
  }

  add(x: number, y: number, vx: number, vy: number, r: number, life: number): Chunk {
    const c = this.all[this.cursor];
    this.cursor = (this.cursor + 1) % MOST;
    if (!c.live) this.alive++;
    Object.assign(c, make(), { live: true, x, y, vx, vy, r, life, spin: spread(9) + vx * 0.012, turn: 0, dir: sign(vx) || 1 });
    return c;
  }

  scroll(by: number, left = 0): void {
    if (this.alive) for (const c of this.all) {
      c.y -= by;
      c.x -= left;
    }
  }

  update(dt: number, platforms: readonly Platform[]): void {
    if (!this.alive) return;
    for (const c of this.all) {
      if (!c.live) continue;
      c.age += dt;
      c.squash = max(0, c.squash - dt * 6);
      if (c.age >= c.life || c.y > H + 90) {
        c.live = false;
        this.alive--;
        continue;
      }
      if (c.wet > 0) {
        c.wet -= dt;
        c.drop -= dt;
        if (c.drop <= 0) {
          c.drop = 0.045 + random() * 0.09;
          if (c.rest) spill(c.rest, c.x + spread(c.r), INKS[c.ink]);
          else slime.spawn(c.x + spread(c.r * 0.6), c.y + spread(c.r * 0.6), c.vx * 0.45 + spread(30), c.vy * 0.4 + spread(30), 1.1 + random() * 1.9, -1, 1.5, c.ink);
        }
      }
      if (c.rest) this.lie(c, dt, platforms);
      else this.fly(c, dt, platforms);
    }
  }

  private fly(c: Chunk, dt: number, platforms: readonly Platform[]): void {
    const was = c.y;
    c.vy += 1250 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.turn += c.spin * dt;
    if (c.x < SHAFT_L + c.r || c.x > SHAFT_R - c.r) {
      c.x = max(SHAFT_L + c.r, min(SHAFT_R - c.r, c.x));
      if (abs(c.vx) > 90) this.thud(c, abs(c.vx));
      c.vx *= -0.42;
      c.spin *= -0.6;
    }
    if (c.vy <= 0) return;
    const foot = c.r * 0.72;
    for (const pl of platforms) {
      if (pl.broken) continue;
      const rx = sheetOffset(pl, c.x);
      if (rx < 0 || rx > pl.w) continue;
      const top = sheetY(pl, rx) - foot;
      if (was > top + 3 || c.y < top) continue;
      const hard = c.vy;
      c.y = top;
      this.thud(c, hard);
      c.vx *= c.wet > 0 ? 0.45 : 0.7;
      c.vy = -hard * (c.small ? 0.42 : c.act === 'run' ? 0.3 : 0.24);
      c.spin = c.vx * 0.05;
      if (abs(c.vy) < 74) {
        c.rest = pl;
        c.vy = c.spin = 0;
        c.vx *= 0.4;
      }
      return;
    }
  }

  private thud(c: Chunk, hard: number): void {
    c.squash = min(0.8, hard / 620);
    if (c.hits++ > 2) return;
    const level = min(0.5, hard / 1100);
    const sound: SoundName = c.small === 'eyeball' ? 'eyeball' : c.small === 'bolt' || c.small === 'gear' ? 'bolts' : c.small === 'spring' ? 'boing' : c.small === 'shard' ? 'glassbits' : c.small ? 'teeth' : c.act === 'run' ? 'teeth' : 'squelch';
    sfx.sound(sound, c.x, level, 0.9 + random() * 0.3, 0.08);
    if (c.ink !== undefined && c.wet > 0) for (let i = 0; i < 3; i++) slime.spawn(c.x, c.y + c.r * 0.5, spread(120), -40 - random() * hard * 0.22, 1.2 + random() * 1.6, -1, 1, c.ink);
  }

  /** On the ground. Most things just lie there. Some do not know better. */
  private lie(c: Chunk, dt: number, platforms: readonly Platform[]): void {
    const pl = c.rest!;
    c.x += c.vx * dt + (pl.surfaceVx ?? 0) * dt;
    const rx = sheetOffset(pl, c.x);
    if (pl.broken || !platforms.includes(pl) || rx < 0 || rx > pl.w) {
      c.rest = null;
      c.vy = -30;
      return;
    }
    c.y = sheetY(pl, rx) - c.r * 0.72;
    if (c.act === 'run') {
      // Teeth on two small feet: off they go, away from whatever happened.
      c.vx += (c.dir * 175 - c.vx) * min(1, dt * 5);
      c.turn = sin(c.age * 34) * 0.16;
      const step = abs(sin(c.age * 17));
      c.y -= step * 7;
      if (step < 0.1) sfx.sound('teeth', c.x, 0.16, 1.25, 0.16);
      if (c.x < SHAFT_L + 24 || c.x > SHAFT_R - 24) c.dir = c.x < SHAFT_L + 24 ? 1 : -1;
    } else if (c.act === 'crawl') {
      const pull = max(0, sin(c.age * 7));
      c.vx = c.dir * 92 * pull;
      c.squash = 0.3 * pull;
      c.turn = 0;
    } else {
      c.vx *= 1 - min(1, dt * 5);
      if (c.small === 'eyeball' || c.part?.startsWith('eye')) c.turn += (c.vx * dt) / c.r;
      else if (c.act) c.turn *= 1 - min(1, dt * 9);
    }
  }
}

export const chunks = new Chunks();

const METAL = new Set<EnemyType>(['spider', 'drone', 'turret', 'mech', 'gripen', 'scissor', 'worm']);
const GLASS = new Set<EnemyType>(['prism', 'mimic']);
/** Those that have eyes to lose. */
const EYES: Partial<Record<EnemyType, number>> = { bat: 2, beetle: 2, crawler: 2, spore: 1, leech: 1, puff: 2, jelly: 2, thorn: 3, mimic: 2, stamp: 2, frog: 2, floor: 2, fake: 2, worm: 1 };

/** `dir` is the way it was hit, `force` 1 is an ordinary death. */
export function shatter(e: Enemy, dir: number, force: number, cut: Cut = 'burst'): void {
  const ink = inkOf(MATTER[e.type].spill);
  const metal = METAL.has(e.type);
  const glass = GLASS.has(e.type);
  const n = PIECES[cut];
  for (let i = 0; i < n; i++) {
    const a = cut === 'burst' ? ((i + 0.5) / n) * PI * 2 + 0.3 : i ? 0.25 : PI - 0.25;
    const v = (cut === 'burst' ? 150 + random() * 190 : 95) * force;
    const c = chunks.add(e.x + cos(a) * e.r * 0.4, e.y + sin(a) * e.r * 0.4, cos(a) * v + dir * 130 * force + e.vx * 0.2, sin(a) * v * 0.75 - 210 * force, e.r * (cut === 'burst' ? 0.55 : 0.8), 1.7 + random() * 0.8);
    c.of = e.type;
    c.cut = cut;
    c.piece = i;
    c.mirror = e.vx < 0;
    if (cut !== 'burst') c.spin = (i ? 1 : -1) * (2 + random() * 2);
    if (ink !== undefined) {
      c.ink = ink;
      c.wet = metal ? 0.5 : 1.15;
    }
  }
  const bits = metal ? 6 : glass ? 7 : e.type === 'thorn' ? 5 : 0;
  for (let i = 0; i < bits; i++) {
    const c = chunks.add(e.x, e.y, spread(260) + dir * 120, -170 - random() * 280, 3.5 + random() * 3, 1.5 + random());
    c.small = metal ? (['bolt', 'spring', 'gear'] as const)[i % 3] : glass ? 'shard' : 'bone';
    c.ink = GEL;
  }
  if (random() < 0.4 && !metal && !glass) chunks.add(e.x, e.y, spread(180), -260 - random() * 120, 3.2, 1.8).small = 'tooth';
  for (let i = 0; i < (EYES[e.type] ?? 0); i++) {
    const c = chunks.add(e.x + (i - 0.5) * 9, e.y - 6, (i ? 1 : -1) * (70 + random() * 120) + dir * 70, -330 - random() * 150, 6.4, 2.4 + random() * 0.6);
    c.small = 'eyeball';
    c.act = 'look';
    c.ink = ink ?? GEL;
    c.wet = 0.5;
  }
}

/** One painted part of him, on its own from now on. */
function loose(x: number, y: number, name: LoosePart, act: Chunk['act'], dx: number, vy: number, size: number): void {
  const c = chunks.add(x + dx * 0.05, y - 5, dx, vy, size, 3.4);
  c.part = name;
  c.act = act;
  c.wet = 0.6;
  c.dir = sign(dx) || 1;
  if (act === 'run' || act === 'crawl' || act === 'sink') c.spin *= act === 'sink' ? 0 : 0.4;
}

/** Vex himself. The parts he likes best get away. */
export function shatterVex(x: number, y: number, r: number, vx: number, cause: 'saw' | 'pancake' | 'pop', how?: { cut: Cut; force: number; mess: number; tint?: string }): void {
  if (how) {
    // After an act of its own: only what is left of him, and not harder than it deserves.
    if (how.force > 0) for (let i = 0; i < PIECES[how.cut]; i++) {
      const n = PIECES[how.cut], a = how.cut === 'belt' ? (i ? PI / 2 : -PI / 2) : how.cut === 'halves' ? (i ? 0 : PI) : ((i + 0.5) / n) * PI * 2 + 0.3;
      const c = chunks.add(x + cos(a) * r * 0.5, y + sin(a) * r * 0.4, cos(a) * 330 * how.force + vx * 0.1, sin(a) * 200 * how.force - 250 * how.force, r * (n === 2 ? 0.8 : 0.5), 1.9 + random() * 0.5);
      c.of = 'vex';
      c.cut = how.cut;
      c.piece = i;
      c.wet = how.mess ? 1.4 : 0;
      c.spin *= how.force;
    }
    if (how.force === 0 && how.cut !== 'whole') return;
    // In what is left of him a thumb goes down last, and it is up.
    if (how.cut === 'whole') return loose(x, y, 'thumb', 'sink', 6, -60, 12);
    if (!how.mess) return;
  } else if (cause !== 'pancake') {
    const cut: Cut = cause === 'saw' ? 'slices' : 'burst';
    const n = PIECES[cut];
    for (let i = 0; i < n; i++) {
      const side = cut === 'slices' ? i - 1 : cos(((i + 0.5) / n) * PI * 2 + 0.3);
      const up = cut === 'slices' ? 0 : sin(((i + 0.5) / n) * PI * 2 + 0.3);
      const c = chunks.add(x + side * r * 0.55, y + up * r * 0.45, side * (cut === 'slices' ? 105 : 270) + vx * 0.12, up * 200 - (cut === 'slices' ? 150 + i * 60 : 230), r * (cut === 'slices' ? 0.9 : 0.5), 1.9 + random() * 0.5);
      c.of = 'vex';
      c.cut = cut;
      c.piece = i;
      c.wet = 1.7;
      if (cut === 'slices') c.spin = side * 1.6 + spread(0.5);
    }
  }
  const part = (name: LoosePart, act: Chunk['act'], dx: number, vy: number, size: number) => loose(x, y, name, act, dx, vy, size);
  const away = random() < 0.5 ? -1 : 1;
  part('teeth', 'run', away * (110 + random() * 80), -300 - random() * 90, 11);
  part(cause === 'pancake' ? 'thumb' : random() < 0.5 ? 'crawl' : 'wave', cause === 'pancake' ? 'sink' : 'crawl', -away * (120 + random() * 70), -330 - random() * 80, 11);
  if (random() < 0.6) part('tongue', undefined, spread(150), -360, 9);
  part('heart', 'beat', spread(70), -400 - random() * 60, 12);
  if (cause === 'saw' || random() < 0.35) part('brows', undefined, spread(120), -420, 8);
}
