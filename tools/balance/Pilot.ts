import { CEIL_SPIKE_H, SHAFT_L, SHAFT_R } from '../../src/core/Constants';
import type { GameSimulation } from '../../src/game/GameSimulation';
import { ActionName, input } from '../../src/input/InputManager';
import { rpg } from '../../src/rpg/Progression';
import { callDoor, Door, doorX } from '../../src/game/rooms/Door';
import { timeToHit } from '../../src/game/Timing';
import type { BossEntity, Enemy, Gear, Platform } from '../../src/world/Entities';
import { burns, onPatch, spikeRise } from '../../src/world/Ground';

/**
 * A stand-in for a player. It only presses the same buttons a thumb can press, looks at the shaft a
 * few times a second and makes mistakes. It is not here to play well: it is here to play the same way
 * every time, so two versions of the balance can be compared.
 */
export interface Habits {
  name: string;
  /** Seconds between two looks at the shaft. */
  react: number;
  /** Share of dangers that are seen in time. */
  alert: number;
  /** Share of stomps that get the timed jump. */
  timing: number;
  /** Share of the time the trigger is held when there is something to hit. */
  trigger: number;
  /** How far, in px, the thumb misses the place it steers to. */
  slip: number;
  /** Share of loot close by that is worth a detour. */
  greed: number;
}

export const HABITS: Record<'new' | 'usual' | 'skilled' | 'expert' | 'diver', Habits> = {
  new: { name: 'Nybörjare', react: 0.3, alert: 0.5, timing: 0.15, trigger: 0.5, slip: 46, greed: 0.45 },
  usual: { name: 'Van', react: 0.2, alert: 0.74, timing: 0.4, trigger: 0.72, slip: 26, greed: 0.65 },
  skilled: { name: 'Skicklig', react: 0.13, alert: 0.9, timing: 0.7, trigger: 0.9, slip: 12, greed: 0.8 },
  // Somebody who plays a lot, looks far ahead and only wants down.
  expert: { name: 'Expert', react: 0.07, alert: 0.97, timing: 0.86, trigger: 0.95, slip: 6, greed: 0.3 },
  // Only ever holds down. See Diver.ts.
  diver: { name: 'Dykare', react: 0.12, alert: 0.85, timing: 0.5, trigger: 0.85, slip: 10, greed: 0 },
};

const hands = input as unknown as {
  held: Record<ActionName, boolean>;
  justPressedFrame: Record<ActionName, boolean>;
};

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** The part of a deck that can be stood on: a patch of spikes, lava or acid takes one end of it. */
export function safePart(pl: Platform): [number, number] {
  const t = pl.patch;
  if (!t || t.kind === 'water' || t.rest > 0) return [pl.x, pl.x + pl.w];
  const from = pl.x + t.rx;
  return from - pl.x > pl.x + pl.w - from - t.w ? [pl.x, from] : [from + t.w, pl.x + pl.w];
}

export class Pilot {
  private look = 0;
  private goalX = 0;
  /** The door Vex is on the way in through. */
  private door: Door | null = null;
  private dive = false;
  private shoot = false;
  private jumpFor = 0;
  /** The head Vex is about to land on, and when to press. */
  private head: Enemy | BossEntity | null = null;
  private headY = 0;
  private pressAt = 0;
  private pressed = false;
  /** The ledge at the end of a long fall, and when to press for it. */
  private ground: Platform | null = null;
  private landAt = NaN;
  /** What the left stick is doing for the landing, -1 up and 1 down, and for how much longer. */
  private stick = 0;
  private stickFor = 0;
  /** Dangers that were overlooked. Not noticed once means not noticed at all. */
  private readonly missed = new WeakMap<object, boolean>();
  private readonly passedBy = new WeakMap<object, boolean>();

  constructor(
    private readonly sim: GameSimulation,
    private readonly habits: Habits,
    private readonly dice: () => number
  ) {}

  /** Lets go of everything. */
  rest(): void {
    input.moveX = input.moveY = 0;
    input.hasManualAim = false;
    for (const k in hands.held) hands.held[k as ActionName] = false;
    input.clearPresses();
    this.look = 0;
  }

  /** Runs right before a step of the dive. */
  play(dt: number): void {
    const { sim } = this;
    const p = sim.player;
    this.look -= dt;
    this.jumpFor -= dt;
    if (this.look <= 0) {
      this.look = this.habits.react * (0.75 + this.dice() * 0.5);
      this.think();
    }
    this.hit();
    this.land(dt);
    const dx = this.goalX - p.x;
    // Press the action button by the chosen door.
    const door = this.sim.rooms.doors.find((d) => d === this.door && d.floor === p.groundPlat && !d.used);
    if (door && !door.called && Math.abs(p.x - doorX(door)) < 40) callDoor(sim, door);
    input.moveX = door?.called || Math.abs(dx) < 7 ? 0 : clamp(dx / 40, -1, 1);
    input.moveY = this.stick || (this.dive ? 1 : 0);
    hands.held.jump = this.jumpFor > 0;
    hands.held.fire = this.shoot;
  }

  private press(a: ActionName): void {
    hands.justPressedFrame[a] = true;
    if (a === 'jump') this.jumpFor = 0.32;
  }

  private sees(danger: object): boolean {
    let missed = this.missed.get(danger);
    if (missed === undefined) this.missed.set(danger, (missed = this.dice() > this.habits.alert));
    return !missed;
  }

  private wants(loot: object): boolean {
    let no = this.passedBy.get(loot);
    if (no === undefined) this.passedBy.set(loot, (no = this.dice() > this.habits.greed));
    return !no;
  }

  private steer(x: number, slip = this.habits.slip): void {
    this.goalX = clamp(x + (this.dice() - 0.5) * 2 * slip, SHAFT_L + 26, SHAFT_R - 26);
  }

  /** How far Vex can go to each side: a wall in the middle of the shaft may be in the way. */
  private lane(y = this.sim.player.y): [number, number] {
    const p = this.sim.player;
    let lo = SHAFT_L;
    let hi = SHAFT_R;
    for (const d of this.sim.rooms.dividers) {
      if (y < d.y - 10 || p.y > d.y + d.h) continue;
      if (d.x < p.x) lo = Math.max(lo, d.x + d.half);
      else hi = Math.min(hi, d.x - d.half);
    }
    return [lo, hi];
  }

  private cutOff(x: number, y: number): boolean {
    if (!this.sim.rooms.dividers.length) return false;
    const [lo, hi] = this.lane(y);
    return x < lo || x > hi;
  }

  private think(): void {
    const { sim } = this;
    const p = sim.player;
    const saws = p.y - p.r - CEIL_SPIKE_H;
    const hurry = saws < 120;
    this.dive = false;
    this.shoot = false;
    if (sim.checkpointPhase === 'active_bridge') {
      // A ledge may still hang above the bridge.
      return p.onGround && sim.bridge.y - p.y > 60 ? this.stand(false) : this.steer(p.x);
    }

    const near = this.closest();
    input.hasManualAim = false;
    if (sim.arena && sim.arena.stage !== 'fall') return this.fight();

    // A shot straight down holds Vex up in the air, which is the wrong way when the saws are close.
    const down = near ? (near.y - p.y) / Math.max(1, Math.hypot(near.x - p.x, near.y - p.y)) : 0;
    this.shoot = !!near && this.dice() < this.habits.trigger && (p.onGround || down < 0.35) && rpg.plasma > 8;

    if (p.onGround) this.stand(hurry);
    else this.drop(hurry);
  }

  private closest(): Enemy | null {
    const p = this.sim.player;
    let best: Enemy | null = null;
    let bd = 430;
    for (const e of this.sim.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  /** On a ledge: out of the way of what comes, over to what glitters, then off the right edge. */
  private stand(hurry: boolean): void {
    const { sim } = this;
    const p = sim.player;
    const pl = p.groundPlat;
    if (!pl) return;
    if (!hurry && this.visit(pl)) return;
    const [lo, hi] = this.lane();

    for (const e of sim.enemies) {
      if (e.dead || Math.abs(e.y - p.y) > 60 || !this.sees(e)) continue;
      const gap = Math.abs(e.x - p.x) - e.r - p.r;
      if (gap > 0 && gap < 95 && !hurry) {
        // Up and onto its head.
        this.press('jump');
        this.steer(e.x);
        return;
      }
    }

    if (!hurry) {
      for (const pr of sim.worldProps) {
        if (pr.broken || pr.opened || pr.plat !== pl || pr.type === 'vent' || pr.type === 'autodoc' || pr.type === 'tnt') continue;
        const locked = !pr.free && (pr.type === 'chest_gold' || pr.type === 'chest_cyber' || pr.type === 'chest_mythic');
        if (this.cutOff(pr.x, pr.y)) continue;
        if (locked && rpg.keys < (pr.type === 'chest_mythic' ? 2 : 1)) continue;
        if (!this.wants(pr)) continue;
        return this.steer(pr.x);
      }
      for (const pk of sim.pickups) {
        if (Math.abs(pk.y - p.y) > 60 || pk.x < pl.x - 10 || pk.x > pl.x + pl.w + 10 || this.cutOff(pk.x, pk.y) || !this.wants(pk)) continue;
        return this.steer(pk.x);
      }
    }

    // Points about to come up all along the deck: up in the air until they are out, or off.
    const spikes = pl.patch?.kind === 'spikes' && pl.patch.rest > 0 ? spikeRise(pl.patch) : 0;
    if (spikes > 0.05 && spikes < 0.9 && this.sees(pl) && onPatch(pl, p.x)) this.press('jump');

    const next = this.nextLedge(pl);
    const [from, to] = this.reach(pl);
    const left = from - p.r - 14;
    const right = to + p.r + 14;
    const [okL, okR] = this.sees(pl) ? safePart(pl) : [pl.x, pl.x + pl.w];
    let canLeft = left > lo + p.r;
    let canRight = right < hi - p.r;
    if (canLeft && canRight) {
      // Not across what hurts.
      if (okL > pl.x) canLeft = false;
      else if (okR < pl.x + pl.w) canRight = false;
    } else if (p.x > okL && p.x < okR && ((canLeft && okL > pl.x && p.x - okL < 40) || (canRight && okR < pl.x + pl.w && okR - p.x < 40))) this.press('jump');
    const aim = next ? next.x + next.w / 2 : p.x;
    const goLeft = canLeft && (!canRight || Math.abs(aim - left) + Math.abs(p.x - left) < Math.abs(aim - right) + Math.abs(p.x - right));
    if (!hurry) {
      // Not off the edge while a gear is about to come by.
      const x = goLeft ? left : right;
      const g = this.gearNear(x, pl.y - 50, pl.y + 130);
      if (g && Math.abs(p.x - x) < 90) return this.steer(goLeft ? pl.x + p.r + 14 : pl.x + pl.w - p.r - 14, 4);
    }
    // Edges are easy to find, so the thumb is only allowed to miss outwards.
    this.goalX = goLeft ? left - this.dice() * this.habits.slip : right + this.dice() * this.habits.slip;
    // A dash that starts at the edge flies over the gap and lands on the next ledge just as high up.
    if (hurry && p.dashCdTimer <= 0 && Math.abs(this.goalX - p.x) > 170 && this.dice() < this.habits.alert) this.press('dash');
  }

  /** The ledge together with those beside it that leave no room to fall in between. */
  private reach(pl: Platform): [number, number] {
    let from = pl.x;
    let to = pl.x + pl.w;
    for (let again = true; again; ) {
      again = false;
      for (const o of this.sim.platforms) {
        if (o.broken || o.slack || Math.abs(o.y - pl.y) > 34) continue;
        if (o.x < from && o.x + o.w > from - 54) {
          from = o.x;
          again = true;
        }
        if (o.x + o.w > to && o.x < to + 54) {
          to = o.x + o.w;
          again = true;
        }
      }
    }
    return [from, to];
  }

  /** Something to do on this ledge: stones to play, or goods to buy. */
  private visit(pl: Platform): boolean {
    const { sim } = this;
    const p = sim.player;
    for (const s of sim.rooms.stalls) {
      if (s.floor !== pl) continue;
      for (const w of s.goods) {
        if (w.sold || rpg.gems < w.price || !this.wants(w) || (w.kind === 'heal' && rpg.hp > rpg.maxHp * 0.75)) continue;
        this.steer(w.x, 8);
        return true;
      }
    }
    for (const d of sim.rooms.doors) {
      if (d.floor !== pl || d.used || (!d.item && !this.wants(d))) continue;
      this.door = d;
      this.steer(doorX(d) + d.side * 90, 2);
      return true;
    }
    for (const v of sim.rooms.vaults) {
      if (v.floor !== pl || !v.stones.length || v.state === 'open' || v.calm < 0 || !this.wants(v)) continue;
      const stone = v.stones[v.tune[v.got]];
      const gap = Math.abs(stone.x - p.x);
      // From a bit away, so there is speed to land on it with.
      if (gap > 34 && gap < 150) this.press('jump');
      this.steer(gap < 34 ? stone.x + (p.x < stone.x ? -80 : 80) : stone.x, 10);
      return true;
    }
    return false;
  }

  /** Off one stone and over to the next. */
  private melody(): boolean {
    const p = this.sim.player;
    for (const v of this.sim.rooms.vaults) {
      if (!v.stones.length || v.state === 'open' || v.calm < 0 || p.y > v.floor.y || v.floor.y - p.y > 190 || !this.wants(v)) continue;
      const stone = v.stones[v.tune[v.got]];
      this.steer(stone.x, 10);
      return true;
    }
    return false;
  }

  /** A gear that is at `x` between two heights, or will be in a moment. */
  private gearNear(x: number, top: number, bottom: number): Gear | null {
    const p = this.sim.player;
    for (const g of this.sim.gears) {
      if (g.y + g.r < top || g.y - g.r > bottom || !this.sees(g)) continue;
      const vx = g.fromX === undefined ? 0 : (g.x - g.fromX) * 120;
      const soon = g.x + vx * 0.18;
      const near = g.r + p.r + 16;
      if (Math.abs(g.x - x) < near || Math.abs(soon - x) < near || (g.x - x) * (soon - x) < 0) return g;
    }
    return null;
  }

  /** In the air: steer to a ledge that carries, or onto somebody's head. */
  private drop(hurry: boolean): void {
    const { sim } = this;
    const p = sim.player;
    if (!hurry && this.melody()) return;
    this.dive = hurry || (p.vy > 60 && this.dice() < 0.35);
    const gear = this.gearNear(p.x, p.y - 20, p.y + 190);
    if (gear) {
      const side = p.x < gear.x ? -1 : 1;
      const room = side < 0 ? gear.x - SHAFT_L : SHAFT_R - gear.x;
      return this.steer(gear.x + (room > gear.r + 60 ? side : -side) * (gear.r + p.r + 34));
    }

    // Every bounce gives height back. Close to the saws, or on a shell that does not give, get off.
    const high = p.y - p.r - CEIL_SPIKE_H < 170;
    let prey: Enemy | null = null;
    let bd = 230;
    for (const e of sim.enemies) {
      if (e.dead || e.y < p.y + 6 || this.cutOff(e.x, e.y) || !this.sees(e)) continue;
      const d = Math.hypot((e.x - p.x) * 1.5, e.y - p.y);
      if (d < bd) {
        bd = d;
        prey = e;
      }
    }
    if (prey) {
      const shell = (prey.type === 'beetle' || prey.elite === 'shielded') && prey.flippedTimer <= 0;
      if (shell || high) {
        const side = p.x < prey.x ? -1 : 1;
        const room = side < 0 ? prey.x - SHAFT_L : SHAFT_R - prey.x;
        this.steer(prey.x + (room > 110 ? side : -side) * (prey.r + p.r + 60));
        return;
      }
      if (p.vy > 0) {
        this.steer(prey.x + prey.vx * 0.12);
        this.mark(prey, prey.y - prey.r);
        return;
      }
    }
    if (hurry && p.dashCdTimer <= 0 && p.y - p.r - CEIL_SPIKE_H < 46 && this.dice() < this.habits.alert) {
      this.press('dash');
    }
    if (this.clear()) return;
    const next = this.nextLedge(null);
    if (next) {
      const [a, b] = this.sees(next) ? safePart(next) : [next.x, next.x + next.w];
      this.steer(clamp(p.x, Math.min(a + 24, (a + b) / 2), Math.max(b - 24, (a + b) / 2)));
    }
    else this.steer(p.x);
  }

  /** Steers past a ledge right below that hurts, or that throws Vex back up at the saws. */
  private clear(): boolean {
    const p = this.sim.player;
    const [lo, hi] = this.lane();
    for (const pl of this.sim.platforms) {
      if (pl.broken || pl.slack || pl.y < p.y + p.r + 16 || pl.y > p.y + 260 || p.x < pl.x - 34 || p.x > pl.x + pl.w + 34) continue;
      const timed = pl.patch?.kind === 'spikes' && pl.patch.rest > 0;
      const bad = burns(pl) || timed || (pl.type === 'bounce' && p.y < 360);
      if (!bad && pl.patch && pl.patch.kind !== 'water' && this.sees(pl)) {
        const [a, b] = safePart(pl);
        this.steer(clamp(p.x, a + 26, b - 26));
        return true;
      }
      if (!bad || !this.sees(pl)) return false;
      const left = pl.x - p.r - 18;
      const right = pl.x + pl.w + p.r + 18;
      const goLeft = left > lo + p.r && (right > hi - p.r || p.x - left < right - p.x);
      this.steer(goLeft ? left - this.habits.slip : right + this.habits.slip);
      return true;
    }
    return false;
  }

  /** Which way to go where the shaft splits. The gold is for those who feel strong. */
  private taste(pl: Platform): number {
    for (const f of this.sim.rooms.forks) {
      if (pl.y < f.y + 40 || this.sim.player.y > f.y + 60) continue;
      const wild = (pl.x + pl.w / 2 < (SHAFT_L + SHAFT_R) / 2) === (f.danger === 'L');
      const bold = this.wants(f) && rpg.hp > rpg.maxHp * 0.45;
      return wild === bold ? 0 : 420;
    }
    return 0;
  }

  private nextLedge(from: Platform | null): Platform | null {
    const { sim } = this;
    const p = sim.player;
    let best: Platform | null = null;
    let score = Infinity;
    for (const pl of sim.platforms) {
      // The ledge Vex has just rolled off is still right beside; going back to it leads nowhere.
      if (pl === from || pl.broken || pl.slack || pl.y < p.y + p.r + 16 || pl.y > p.y + 330 || this.cutOff(pl.x + pl.w / 2, pl.y)) continue;
      const mid = clamp(p.x, pl.x + 20, pl.x + pl.w - 20);
      let s = Math.abs(mid - p.x) + (pl.y - p.y) * 0.8;
      if (burns(pl) && this.sees(pl)) s += pl.type === 'lava' ? 900 : 420;
      if (pl.patch?.kind === 'spikes' && pl.patch.rest > 0 && this.sees(pl)) s += 260;
      else if (pl.patch && pl.patch.kind !== 'water') s += 40;
      if (pl.type === 'bounce') s += 240;
      s += this.taste(pl);
      if (pl.hasLaserGate && this.sees(pl)) s += 260;
      for (const pr of sim.worldProps) if (pr.plat === pl && pr.type === 'vent' && Math.abs(pr.x - mid) < 50) s += 160;
      for (const e of sim.enemies) if (!e.dead && e.plat === pl && this.sees(e)) s += 90;
      for (const pr of sim.worldProps) {
        if (pr.plat !== pl || pr.broken || pr.opened || !this.wants(pr)) continue;
        if (pr.type === 'chest_wood' || (pr.type.startsWith('chest') && rpg.keys > 0)) s -= 150;
      }
      if (s < score) {
        score = s;
        best = pl;
      }
    }
    return best;
  }

  /** On the floor of a boss: get out of the way of what is coming, use what the room offers, land on the head. */
  private fight(): void {
    const { sim, habits } = this;
    const p = sim.player;
    const a = sim.arena!;
    const b = sim.activeBoss;
    if (!b || a.stage !== 'fight') return this.steer(clamp(p.x, SHAFT_L + 140, SHAFT_R - 140));
    const floor = a.floor.y;
    const low = p.y > floor - 70;
    const dx = b.x - p.x;
    const stunned = b.actionState === 'stunned';
    this.shoot = rpg.plasma > 5 && this.dice() < habits.trigger;
    if (this.dice() < habits.alert && this.dodge(floor, low, dx)) return;

    // On the way down with the head underneath: that is what one is here for.
    if (!p.onGround && p.y < b.y - b.r * 0.3 && Math.abs(dx) < 260) {
      this.steer(b.x + b.vx * 0.12);
      this.mark(b, b.y - b.r);
      return;
    }
    if (this.useMachine(b.x, floor)) return;
    const reach = floor - b.y < 100;
    if (reach && p.onGround && Math.abs(dx) < (stunned ? 170 : 120) && (stunned || this.dice() < habits.timing)) {
      this.press('jump');
      this.steer(b.x);
      return;
    }
    if (stunned && reach) return this.steer(b.x - Math.sign(dx) * 90);
    // Too high up from the floor: by way of a spring.
    if (!reach || this.dice() < 0.3) {
      const pads = a.ledges.filter((l) => l.type === 'bounce');
      const pad = pads.reduce((m, l) => (Math.abs(l.x + l.w / 2 - p.x) < Math.abs(m.x + m.w / 2 - p.x) ? l : m));
      return this.steer(pad.x + pad.w / 2);
    }
    this.steer(p.x + (dx > 0 ? -1 : 1) * (Math.abs(dx) < 260 ? 180 : 0));
  }

  /** True when something has to be dodged right now. */
  private dodge(floor: number, low: boolean, dx: number): boolean {
    const { sim } = this;
    const p = sim.player;
    const b = sim.activeBoss!;
    const flee = (x: number) => {
      let side = p.x < x ? -1 : 1;
      if ((side < 0 ? p.x - SHAFT_L : SHAFT_R - p.x) < 80) side = -side;
      this.steer(p.x + side * 170);
      return true;
    };
    for (const s of sim.arena!.strikes) {
      if (!s.alive) continue;
      const gap = s.x - p.x;
      if (s.kind === 'wave' && low && p.onGround && Math.abs(gap) < 150 && gap * s.vx < 0) {
        this.press('jump');
        return true;
      }
      if (s.kind === 'spike' && low && Math.abs(gap) < 70 && s.warn > 0 && s.warn < 0.16 && p.onGround) {
        this.press('jump');
        return true;
      }
      if (s.kind !== 'wave' && s.kind !== 'spike' && s.kind !== 'ray' && s.kind !== 'glob' && Math.abs(gap) < s.w / 2 + 44 && low) return flee(s.x);
      if (s.kind === 'ray' && s.life > 0.5 && low && p.onGround && Math.abs(s.x2 - p.x) < 130) {
        this.press('jump');
        return true;
      }
    }
    if (b.move === 'flood' && b.actionState !== 'idle' && low) {
      const ledge = sim.arena!.ledges[p.x < (SHAFT_L + SHAFT_R) / 2 ? 0 : 1];
      this.steer(ledge.x + ledge.w / 2);
      return true;
    }
    if (b.move === 'rush' && b.actionState === 'attack' && low && dx * b.vx < 0 && Math.abs(dx) < 250) {
      if (p.onGround) this.press('jump');
      this.steer(p.x);
      return true;
    }
    if (b.actionState === 'telegraph' && b.move === 'slam') return flee(b.aimX);
    if (b.actionState === 'telegraph' && (b.move === 'hammer' || b.move === 'rush') && Math.abs(dx) < 220) return flee(b.x);
    if (b.actionState === 'telegraph' && b.move === 'lance') {
      // Draw the beam onto a ready mirror, then dodge once the aim locks.
      if (b.stateTimer > .3 && this.habits.timing >= .65) {
        const ready = sim.arena!.devices.filter(d => d.kind === 'mirror' && d.state === 'ready');
        ready.sort((a,c) => Math.abs(a.x-p.x) - Math.abs(c.x-p.x));
        if (ready.length) {
          const mirror = ready[0];
          this.steer(mirror.x + Math.sign(mirror.x - b.x) * 47);
          return true;
        }
      }
      return flee(b.aimX);
    }
    if (floor - b.y < 110 && Math.abs(dx) < 105 && low && b.actionState !== 'stunned') {
      if (p.dashCdTimer <= 0 && this.dice() < 0.4) this.press('dash');
      return flee(b.x);
    }
    return false;
  }

  /** Shoots or steps on what the arena offers when the boss is where it helps. */
  private useMachine(bx: number, floor: number): boolean {
    const { sim } = this;
    const p = sim.player;
    input.hasManualAim = false;
    for (const d of sim.arena!.devices) {
      if (d.state !== 'ready' || !this.sees(d)) continue;
      const gap = Math.abs(bx - d.x);
      if ((d.kind === 'weight' || d.kind === 'icicle') && gap < 60) {
        input.hasManualAim = true;
        input.aimX = d.x - p.x;
        input.aimY = d.y - 34 - p.y;
        this.shoot = true;
        return false;
      }
      const worth = d.kind === 'barrel' ? gap > 120 : d.kind === 'coil' ? d.charge >= 1 : d.kind === 'vent' && gap < 130;
      if (worth && Math.abs(p.x - d.x) < 330 && p.y > floor - 90) {
        this.steer(d.x);
        return true;
      }
    }
    return false;
  }

  /** Plans the press that turns a landing on a head into a timed one. Once for every head. */
  private mark(head: Enemy | BossEntity, top: number): void {
    if (this.head === head && this.headY - this.sim.player.y < 400 && !this.pressed) {
      this.headY = top;
      return;
    }
    if (this.head === head && this.pressed && this.sim.player.vy > 0) return;
    this.head = head;
    this.headY = top;
    this.pressed = this.dice() > this.habits.timing + 0.2;
    const off = (this.dice() + this.dice() - 1) * (1 - this.habits.timing) * 0.24;
    this.pressAt = 0.055 + off;
  }

  /** Up before the ground and down on it. Once for every ledge, well or badly timed. */
  private land(dt: number): void {
    const { sim, habits } = this;
    const { ahead, player: p } = sim;
    if (this.stick !== 0 && (this.stickFor -= dt) <= 0) this.stick = 0;
    if (p.onGround && p.judge <= 0 && this.stick <= 0) this.ground = null;
    if (ahead.height <= 1 || !ahead.floor) {
      if (this.stick < 0 && p.judge <= 0) this.stick = 0;
    } else if (ahead.floor !== this.ground) {
      this.ground = ahead.floor;
      const tries = this.dice() < habits.timing + 0.2;
      this.landAt = tries ? (this.dice() + this.dice() - 1) * (1 - habits.timing) * 0.5 : NaN;
    }
    if (Number.isNaN(this.landAt) || !this.ground) return;
    const left = p.judge > 0 ? p.judge - 0.11 : ahead.left;
    if (left <= this.landAt) {
      this.landAt = NaN;
      this.stick = 1;
      this.stickFor = 0.1;
    } else if (this.stick === 0 && left < this.landAt + 0.24) {
      this.stick = -1;
      this.stickFor = 0.6;
    }
  }

  private hit(): void {
    const p = this.sim.player;
    if (!this.head) return;
    if (p.vy < 0 && this.pressed) this.head = null;
    else if (!this.pressed && p.vy > 0 && timeToHit(this.headY - p.y - p.r, p.vy) < this.pressAt) {
      this.pressed = true;
      this.press('jump');
    }
  }
}
