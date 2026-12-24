import { sfx } from '../../audio/AudioEngine';
import type { LootKind, LootLine } from '../../core/EventBus';
import { coinGlint, drawCoin } from '../../rendering/Coin';
import { drawCrystal } from '../../rendering/Crystal';
import { drawGlow } from '../../rendering/GlowSprites';
import { picture } from './Pictures';

/** Where things come out, where they land, and how big everything is. */
export interface Ground {
  mouthX: number;
  mouthY: number;
  floor: number;
  /** Nothing is thrown further out than this. */
  left: number;
  right: number;
  /** 1 is a chest 300 px wide. */
  unit: number;
}

const enum At {
  Off,
  Waiting,
  Air,
  Rest,
  Home,
}

interface Piece {
  at: At;
  kind: LootKind;
  line: number;
  wait: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 0 far back on the floor, 1 closest to the eye. */
  deep: number;
  size: number;
  turn: number;
  spin: number;
  lean: number;
  tip: number;
  /** The way home: from, bend and how far along. */
  fx: number;
  fy: number;
  bx: number;
  by: number;
  t: number;
  pace: number;
  /** Flies past close to the eye, and is not one of those that are counted. */
  near: boolean;
}

const POOL = 132;
const GRAVITY = 1750;
const FLAT = Math.PI / 2;
/** How a coin lies on the floor, seen from a little above. */
const LYING = 1.17;
const COLOR: Partial<Record<LootKind, string>> = { shards: '#2ef79f', gems: '#ff5fd2' };
const PICTURE: Partial<Record<LootKind, string>> = { hp: 'cur_hp', keys: 'cur_key', lives: 'cur_life' };

/** How many pieces an amount is worth on the floor. A lot looks like a lot, a little is still something. */
export function piecesFor(line: LootLine): number {
  const n = line.amount;
  if (n <= 0) return 0;
  if (line.kind === 'gold') return Math.round(Math.max(10, Math.min(72, 6 + 9.5 * Math.log(n + 1))));
  if (line.kind === 'shards' || line.kind === 'gems') return Math.min(16, n);
  if (line.kind === 'hp') return Math.min(6, Math.ceil(n / 4));
  return line.kind === 'blueprint' ? 0 : Math.min(3, n);
}

/** Everything that flies out of a chest: thrown, bounced, left lying and picked up again. Made once and used over and over. */
export class Treasure {
  private pool: Piece[] = Array.from({ length: POOL }, () => ({
    at: At.Off, kind: 'gold', line: 0, wait: 0, x: 0, y: 0, vx: 0, vy: 0, deep: 0, size: 0, turn: 0, spin: 0, lean: 0, tip: 0,
    fx: 0, fy: 0, bx: 0, by: 0, t: 0, pace: 1, near: false,
  }));
  private count = 0;
  private lastRing = 0;
  private clock = 0;

  clear(): void {
    for (const p of this.pool) p.at = At.Off;
    this.count = 0;
  }

  /** Somebody still has to come home. */
  get busy(): boolean {
    for (let i = 0; i < this.count; i++) if (this.pool[i].at !== At.Off && !this.pool[i].near) return true;
    return false;
  }

  /** Fills the pool. Returns how many pieces each line of loot got. */
  throwOut(loot: readonly LootLine[], close: number): number[] {
    this.clear();
    const list: { kind: LootKind; line: number; near: boolean }[] = [];
    const per = loot.map((l, line) => {
      const n = Math.min(piecesFor(l), POOL - close - list.length);
      for (let i = 0; i < n; i++) list.push({ kind: l.kind, line, near: false });
      return n;
    });
    const gold = loot.some((l) => l.kind === 'gold');
    for (let i = 0; i < close && gold; i++) list.push({ kind: 'gold', line: 0, near: true });
    this.count = list.length;
    list.forEach((from, i) => {
      const p = this.pool[i];
      Object.assign(p, from);
      p.at = At.Waiting;
      p.wait = Math.random() ** 1.6 * 0.34;
      p.deep = from.near ? 1.2 : Math.random();
      p.size = from.kind === 'gold' ? 34 : from.kind === 'gems' || from.kind === 'shards' ? 44 : 46;
      p.turn = Math.random() * 6;
      p.spin = (Math.random() < 0.5 ? -1 : 1) * (7 + Math.random() * 13);
      p.lean = (Math.random() - 0.5) * 2;
      p.tip = (Math.random() - 0.5) * 9;
      p.t = 0;
    });
    // Painted from the back to the front without sorting every frame.
    const used = this.pool.splice(0, this.count).sort((a, b) => a.deep - b.deep);
    this.pool.unshift(...used);
    return per;
  }

  private launch(p: Piece, g: Ground): void {
    const u = g.unit;
    p.at = At.Air;
    p.x = g.mouthX + (Math.random() - 0.5) * 90 * u;
    p.y = g.mouthY + (Math.random() - 0.5) * 12 * u;
    const up = (540 + Math.random() * 470) * Math.sqrt(u) * (p.near ? 1.05 : 1);
    p.vy = -up;
    // Aimed at a spot on the floor that is on the screen, however narrow it is.
    const way = Math.random() + Math.random() - 1;
    const reach = Math.min(way < 0 ? g.mouthX - g.left : g.right - g.mouthX, 480 * u);
    const spot = way * reach;
    const air = (up + Math.sqrt(up * up + 2 * GRAVITY * Math.max(0, g.floor - g.mouthY))) / GRAVITY;
    p.vx = (p.near ? Math.sign(way) * (180 + Math.random() * 260) * u : spot) / air;
  }

  /** Off to where they are counted, a few at a time. `rush` when nobody wants to wait. */
  gather(rush: boolean): void {
    let n = 0;
    for (let i = 0; i < this.count; i++) {
      const p = this.pool[i];
      if (p.at === At.Off || p.near) continue;
      if (p.at === At.Home) {
        if (rush) p.pace = Math.max(p.pace, 5);
        continue;
      }
      p.wait = rush ? Math.random() * 0.12 : 0.012 * n + Math.random() * 0.05;
      p.pace = rush ? 4.4 : 1.7 + Math.random() * 0.5;
      p.t = -p.wait * p.pace;
      p.fx = NaN;
      if (p.at === At.Waiting) p.y = NaN;
      p.at = At.Home;
      n++;
    }
  }

  update(dt: number, g: Ground, home: (line: number) => { x: number; y: number }, arrived: (line: number) => void): void {
    this.clock += dt;
    const u = g.unit;
    for (let i = 0; i < this.count; i++) {
      const p = this.pool[i];
      if (p.at === At.Off) continue;
      if (p.at === At.Waiting) {
        p.wait -= dt;
        if (p.wait <= 0) this.launch(p, g);
        continue;
      }
      if (p.at === At.Home) {
        p.t += dt * p.pace;
        if (p.t <= 0) continue;
        const to = home(p.line);
        if (Number.isNaN(p.fx)) {
          if (Number.isNaN(p.y)) {
            p.x = g.mouthX;
            p.y = g.mouthY;
          }
          p.fx = p.x;
          p.fy = p.y;
          // Up first, then in.
          p.bx = p.x + (p.x - to.x) * 0.25;
          p.by = Math.min(p.y, to.y) - (90 + Math.random() * 130) * u;
        }
        const t = Math.min(1, p.t);
        const e = t * t * (2.4 - 1.4 * t);
        p.x = (1 - e) * (1 - e) * p.fx + 2 * (1 - e) * e * p.bx + e * e * to.x;
        p.y = (1 - e) * (1 - e) * p.fy + 2 * (1 - e) * e * p.by + e * e * to.y;
        p.turn += dt * 15;
        p.lean *= 1 - Math.min(1, dt * 7);
        if (t >= 1) {
          p.at = At.Off;
          arrived(p.line);
        }
        continue;
      }
      if (p.at === At.Rest) continue;
      p.vy += GRAVITY * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.turn += p.spin * dt;
      p.lean += p.tip * dt;
      if (p.near) {
        if (p.y > g.floor + 900) p.at = At.Off;
        continue;
      }
      const floor = g.floor + (p.deep - 0.35) * 74 * u - p.size * 0.12 * u;
      if (p.y < floor || p.vy < 0) continue;
      p.y = floor;
      const hard = p.vy;
      if (this.clock - this.lastRing > 0.035 && hard > 130) {
        this.lastRing = this.clock;
        if (p.kind === 'gold') sfx.playCoin(Math.min(1, hard / 1100));
        else sfx.playCoin(Math.min(0.7, hard / 1500), 1.7);
      }
      p.vy = -hard * (0.3 + Math.random() * 0.16);
      p.vx *= 0.62;
      p.spin *= 0.6;
      p.tip = (Math.random() - 0.5) * 7;
      if (hard < 210) this.settle(p);
    }
  }

  private settle(p: Piece): void {
    p.at = At.Rest;
    p.vx = p.vy = 0;
    if (p.kind === 'gold') {
      p.lean = FLAT + (Math.random() - 0.5) * 0.24;
      p.turn = LYING + (Math.random() - 0.5) * 0.2 + (Math.random() < 0.5 ? Math.PI : 0);
    } else if (COLOR[p.kind]) p.lean = FLAT * 0.86 * (Math.random() < 0.5 ? -1 : 1) + (Math.random() - 0.5) * 0.3;
    else p.lean = (Math.random() - 0.5) * 0.5;
  }

  /** `dt` seconds after opening the shadows are what ties everything to the floor. */
  draw(ctx: CanvasRenderingContext2D, g: Ground, front: boolean): void {
    const u = g.unit;
    for (let i = 0; i < this.count; i++) {
      const p = this.pool[i];
      if (p.at === At.Off || p.at === At.Waiting || p.near !== front || (p.at === At.Home && Number.isNaN(p.y))) continue;
      const size = p.size * u * (0.82 + p.deep * 0.34);
      if (!front && p.at !== At.Home) {
        const ground = g.floor + (p.deep - 0.35) * 74 * u;
        const high = Math.max(0, ground - p.y);
        const near = 1 - Math.min(1, high / (260 * u));
        if (near > 0.05) drawGlow(ctx, '#000000', p.x, ground + 1, size * (0.95 - near * 0.2), 0.85 * near, size * 0.26);
      }
      if (p.near) {
        drawCoin(ctx, p.x, p.y, size * 2.1, p.turn, p.lean, true);
        continue;
      }
      const s = p.at === At.Home && p.t > 0 ? size * (1.12 - 0.3 * p.t) : size;
      const color = COLOR[p.kind];
      if (p.kind === 'gold') {
        drawCoin(ctx, p.x, p.y, s, p.turn, p.lean);
        const wink = p.at === At.Rest ? Math.max(0, Math.sin(this.clock * 2.6 + i * 1.9) - 0.94) * 14 : coinGlint(p.turn);
        if (wink > 0.15) drawGlow(ctx, '#fff6cf', p.x - s * 0.12, p.y - s * 0.12, s * 0.62, wink * 0.8);
      } else if (color) {
        drawGlow(ctx, color, p.x, p.y, s * 0.8, 0.34);
        drawCrystal(ctx, color, p.x, p.y, s, p.turn * 0.4, p.lean);
      } else {
        const pic = picture(PICTURE[p.kind] ?? 'cur_gold');
        if (!pic) continue;
        const k = s / Math.max(pic.width, pic.height);
        ctx.save();
        ctx.translate(p.x, p.y - (p.at === At.Rest ? s * 0.3 : 0));
        ctx.rotate(p.lean * 0.5);
        ctx.drawImage(pic, (-pic.width * k) / 2, (-pic.height * k) / 2, pic.width * k, pic.height * k);
        ctx.restore();
      }
    }
  }
}
