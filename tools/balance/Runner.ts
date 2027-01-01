import { callOut, wayOut } from '../../src/game/side/Run';
import { aimPoint, findAnchor } from '../../src/game/dive/Rope';
import type { GameSimulation } from '../../src/game/GameSimulation';
import { FALL_PULL, GRAVITY, HOP_SPEED } from '../../src/game/Gravity';
import type { Pit } from '../../src/game/side/Tunnel';
import { ActionName, input } from '../../src/input/InputManager';
import type { Gear, Platform } from '../../src/world/Entities';
import { SPIKE_WARN } from '../../src/world/Ground';
import type { Habits } from './Pilot';

const hands = input as unknown as { held: Record<ActionName, boolean>; justPressedFrame: Record<ActionName, boolean> };

/** Something to get to next: a stone, a head, a slab, or the ground on the other side. */
interface Hold {
  l: number;
  r: number;
  y: number;
  /** Speed sideways. */
  v: number;
  head?: boolean;
}

type Plan = 'run' | 'jump' | 'wait';
const STEP = 0.035;
const AHEAD = 1.35;

/** Plays a tunnel: runs right, looks a second ahead, hops, swings, and waits when it has to. */
export class Runner {
  private jumpFor = 0;
  private late = 0;
  private roped = false;
  private waited = 0;
  private readonly missed = new WeakMap<object, boolean>();

  constructor(
    private readonly sim: GameSimulation,
    private readonly habits: Habits,
    private readonly dice: () => number
  ) {}

  play(dt: number): void {
    const { sim } = this;
    const t = sim.side!;
    const p = sim.player;
    if (!t.leaving && wayOut(sim) && t.exitX - p.x < 100) callOut(sim);
    this.jumpFor -= dt;
    let mx = 1;
    input.moveY = 0;
    if (p.grappleActive) mx = this.swing();
    else {
      this.roped = false;
      const pit = t.pits.find((o) => o.x + o.w > p.x && o.x - p.x < 120);
      if (pit && (p.x > pit.x - 120)) mx = this.cross(pit, dt);
      else mx = this.dodge(dt);
    }
    // Flown past the thing at the end: back for it, and then to the door.
    const z = t.prize;
    input.moveX = z.id && !z.taken && p.x > z.x + 8 ? -1 : mx;
    hands.held.jump = this.jumpFor > 0;
    hands.held.grapple = this.roped;
    hands.held.fire = false;
  }

  private press(a: ActionName): void {
    hands.justPressedFrame[a] = true;
    if (a === 'jump') {
      this.jumpFor = 0.34;
      this.late = this.dice() * this.habits.react * 0.13;
    }
  }

  private sees(o: object): boolean {
    let no = this.missed.get(o);
    if (no === undefined) this.missed.set(o, (no = this.dice() > 1 - (1 - this.habits.alert) * 0.4));
    return !no;
  }

  // ---------------------------------------------------------------- Saws, spikes and heads

  private dodge(dt: number): number {
    const p = this.sim.player;
    if (!p.onGround) return 1;
    if (this.clear('run')) {
      this.waited = 0;
      return 1;
    }
    if (this.late > 0) {
      this.late -= dt;
      return 1;
    }
    if (this.clear('jump')) {
      this.press('jump');
      return 1;
    }
    this.waited += dt;
    const t = this.sim.side!;
    if (this.clear('wait') && this.waited < 2.4 && p.x > t.saw + 130) return Math.abs(p.vx) > 60 ? -0.4 : 0;
    if (this.waited < 0.8 && p.x > t.saw + 220) return -1;
    this.press('jump');
    return 1;
  }

  private clear(plan: Plan): boolean {
    const { sim } = this;
    const p = sim.player;
    const floor = p.y + p.r;
    const top = sim.stats.moveSpeed * 1.65;
    let x = p.x;
    let vx = p.vx;
    // Standing still only has to be safe for as long as it takes to look again.
    const until = plan === 'wait' ? 0.45 : AHEAD;
    let landed = 0;
    for (let t = STEP; t < until; t += STEP) {
      vx = plan === 'wait' ? Math.max(0, vx - 1550 * STEP) : Math.min(top, vx + 1440 * STEP);
      x += vx * STEP;
      // What can be hopped over is dealt with when it is close. What hangs has to be gone all the way.
      const near = plan !== 'run' || t < 0.36;
      let y = p.y;
      let down = false;
      if (plan === 'jump') {
        const rise = HOP_SPEED / GRAVITY;
        if (t < rise) y -= HOP_SPEED * t - (GRAVITY * t * t) / 2;
        else {
          const f = t - rise;
          y = Math.min(p.y, y - (HOP_SPEED * rise) / 2 + (GRAVITY * FALL_PULL * f * f) / 2);
          down = y < p.y;
          if (!down && (landed += STEP) > 0.12) return true;
        }
      }
      for (const g of sim.gears) {
        if ((g.kind === 'rail' && !near) || Math.abs(g.midX - x) > 400 || !this.sees(g)) continue;
        const [gx, gy] = gearAt(g, t);
        if (Math.hypot(gx - x, gy - y) < g.r * 0.9 + p.r * 0.76 + 5 + t * 24) return false;
      }
      for (const e of sim.enemies) {
        if (!near || e.dead || Math.abs(e.x - x) > 200 || !this.sees(e)) continue;
        const touch = Math.hypot(e.x + e.vx * t * 0.5 - x, e.y - y) < e.r + p.r * 0.9 + 4;
        if (touch && !(down && y < e.y - 14)) return false;
      }
      if (!near || floor - y - p.r > 6) continue;
      for (const pl of sim.platforms) {
        const s = pl.patch;
        if (s?.kind !== 'spikes' || x < pl.x + s.rx - 4 || x > pl.x + s.rx + s.w + 4 || !this.sees(pl)) continue;
        const at = (s.t + t) % (s.rest + SPIKE_WARN + s.out);
        if (at > s.rest + SPIKE_WARN - 0.08) return false;
      }
    }
    return true;
  }

  // ---------------------------------------------------------------- Pits

  private holds(pit: Pit): Hold[] {
    const { sim } = this;
    const out: Hold[] = [];
    for (const pl of sim.platforms) {
      if (pl.rock || pl.broken || pl.x + pl.w < pit.x || pl.x > pit.x + pit.w) continue;
      out.push({ l: pl.x, r: pl.x + pl.w, y: pl.y, v: pl.type === 'moving' ? pl.vx : 0 });
    }
    for (const e of sim.enemies) {
      if (!e.dead && e.type === 'spore' && e.x > pit.x && e.x < pit.x + pit.w) out.push({ l: e.x - e.r, r: e.x + e.r, y: e.y - e.r, v: 0, head: true });
    }
    out.sort((a, b) => a.l - b.l);
    out.push({ l: pit.x + pit.w, r: pit.x + pit.w + 400, y: sim.side!.floor, v: 0 });
    return out;
  }

  private cross(pit: Pit, dt: number): number {
    const { sim } = this;
    const p = sim.player;
    const list = this.holds(pit);
    if (p.onGround) {
      const on: Pick<Platform, 'x' | 'w' | 'y'> = p.groundPlat!;
      const edge = p.groundPlat!.rock ? pit.x : on.x + on.w;
      const next = list.find((h) => h.l > p.x + 8 && h.l > edge - 4);
      if (!next) return this.dodge(dt);
      const gap = next.l - edge;
      const ok = gap < 205 && on.y - next.y < 64;
      if (next.v !== 0 && gap > 130) {
        // Wait for the slab to come.
        const back = edge - 34 - p.x;
        return Math.abs(back) < 8 ? 0 : Math.max(-1, Math.min(1, back / 30));
      }
      if (p.x > edge - 13 && (this.late -= dt) <= 0) this.press('jump');
      void ok;
      return 1;
    }
    // In the air: is there something that can be reached from here?
    const fall = (y: number): number => {
      const h = y - p.r - p.y;
      const g = GRAVITY * (p.vy > 0 ? FALL_PULL : 1);
      const d = p.vy * p.vy + 2 * g * h;
      return d < 0 ? -1 : (-p.vy + Math.sqrt(d)) / g;
    };
    const top = Math.max(sim.stats.moveSpeed * 1.5, Math.abs(p.vx));
    for (let i = list.length - 1; i >= 0; i--) {
      const h = list[i];
      if (h.r < p.x - 20) break;
      const time = fall(h.y);
      if (time < 0) continue;
      const l = h.l + h.v * time;
      const r = h.r + h.v * time;
      if (p.x + top * time * 0.86 < l + 6 || p.x - top * time * 0.7 > r) continue;
      const want = Math.max(l + (h.head ? h.r - h.l : Math.min(34, r - l)) / 2, Math.min(r - 14, p.x + p.vx * time * 0.6));
      // Never past a head in the way of something better, and never too far.
      return Math.max(-1, Math.min(1, (want - p.x - p.vx * time * 0.5) / 26));
    }
    // With something to land on, the line is for when that was missed.
    if (p.vy > (list.length > 1 ? 120 : -260) && p.lineRest <= 0 && findAnchor(sim) && aimPoint.x > p.x - 20) {
      this.press('grapple');
      this.roped = true;
    }
    return 1;
  }

  private swing(): number {
    const p = this.sim.player;
    this.roped = true;
    const right = p.vx > 0;
    const angle = Math.atan2(p.x - p.grappleX, p.y - p.grappleY);
    if (right && angle > 0.62 + this.dice() * this.habits.react && p.vy < -40) this.roped = false;
    return Math.abs(angle) > 1 && !right ? 1 : right ? 1 : angle < 0 ? 0.2 : -1;
  }
}

function gearAt(g: Gear, t: number): [number, number] {
  const a = Math.cos(g.phase + g.pace * t) * g.reach;
  if (g.kind === 'rail') return [g.midX - a, g.y];
  return [g.midX + Math.sin(a) * g.chain, g.midY + Math.cos(a) * g.chain];
}
