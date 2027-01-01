/**
 * Nova does everything Vex does, one second later. He has the upper road and she has the lower one, and the same
 * steps have to be right on both. Measured in tiles and in steps of a sixtieth, so that she copies him exactly.
 */

export const STEP = 1 / 60;
/** Steps she is behind. */
export const LATE = 60;
export const COLS = 18;
const PACE = 4.2;
const GRAVITY = 27;
const HOP = 9.6;
const AGAIN = 9;
/** Half as wide as he is. */
export const HALF = 0.36;
const FALL = -4.5;
const NAP = 0.7;

export interface Road {
  /** One sign for each tile: `#` floor, `.` a hole, `1` and `2` steps up. */
  ground: string;
  start: number;
  lamp: number;
  /** Bars that are only up while Vex stands on his plate. */
  gate?: number;
}
export interface Room {
  vex: Road;
  nova: Road;
  plate?: number;
  /** She stands the other way around: his right is her left. */
  mirror?: boolean;
  /** Too wide for one jump. */
  wide?: boolean;
}

export const ROOMS: readonly Room[] = [
  // She keeps rolling for a second after he has stopped. A wall answers the question.
  { vex: { ground: '############2#####', start: 2, lamp: 10 }, nova: { ground: '########2#########', start: 2, lamp: 7 } },
  // Two holes, and not in the same place.
  { vex: { ground: '#####..###########', start: 1.5, lamp: 15 }, nova: { ground: '#########..#######', start: 1.5, lamp: 15 } },
  // He pushes at a wall so that she can walk on.
  { vex: { ground: '########2#########', start: 2, lamp: 1 }, plate: 7, nova: { ground: '#######1##########', start: 2, lamp: 14, gate: 11 } },
  // The other way around.
  { vex: { ground: '#######..#########', start: 1.5, lamp: 15.5 }, nova: { ground: '#####..###########', start: 16, lamp: 2 }, mirror: true },
  // Nobody can jump that far. Once.
  { vex: { ground: '######.....#######', start: 2, lamp: 15 }, nova: { ground: '######.....#######', start: 2, lamp: 15 }, wide: true },
];

export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ground: boolean;
  /** Jumps left in the air. */
  spare: number;
  lit: boolean;
  face: 1 | -1;
  /** Seconds since it last landed, jumped and bumped into something. For whoever draws it. */
  landed: number;
  hopped: number;
  bumped: number;
  flips: number;
  /** Speed that takes her exactly as far as she has to, until she lands. */
  glide: number;
}
interface Press { x: number; jump: boolean }

export type EchoEvent = 'hop' | 'again' | 'land' | 'bump' | 'lamp' | 'fall' | 'gate' | 'room' | 'learned' | 'done';

const body = (r: Road): Body => ({ x: r.start, y: 0, vx: 0, vy: 0, ground: true, spare: 0, lit: false, face: 1, landed: 9, hopped: 9, bumped: 9, flips: 0, glide: 0 });
export const height = (r: Road, x: number): number => {
  const c = r.ground[Math.floor(x)] ?? '2';
  return c === '#' ? 0 : c === '.' ? -99 : c === '1' ? 1 : 2.6;
};

export class Echo {
  room = 0;
  vex = body(ROOMS[0].vex);
  nova = body(ROOMS[0].nova);
  /** What he has pressed, for her to repeat. */
  past: Press[] = [];
  /** How far up the bars are. */
  gate = 0;
  won = 0;
  fell: { who: 'vex' | 'nova'; t: number } | null = null;
  falls = 0;
  /** She has found out, and then he has. */
  novaCan = false;
  vexCan = false;
  over = false;
  on: (e: EchoEvent, who: 'vex' | 'nova' | null) => void = () => {};
  private left = 0;
  private jump = false;

  get plan(): Room {
    return ROOMS[Math.min(this.room, ROOMS.length - 1)];
  }
  get plated(): boolean {
    const { plate } = this.plan;
    return plate !== undefined && this.vex.ground && Math.abs(this.vex.x - plate - 0.5) < 0.75;
  }

  restart(): void {
    const { plan } = this;
    this.vex = body(plan.vex);
    this.nova = body(plan.nova);
    if (plan.mirror) this.nova.face = -1;
    this.past = [];
    this.gate = 0;
    this.fell = null;
    this.jump = false;
  }

  hop(): void {
    this.jump = true;
  }

  /** Real seconds. What is left over is kept for the next time. */
  update(dt: number, push: number): void {
    this.left += Math.min(dt, 0.1);
    while (this.left >= STEP) {
      this.left -= STEP;
      this.step(push);
    }
  }

  step(push: number): void {
    if (this.over) return;
    if (this.won > 0) {
      this.won += STEP;
      if (this.won > 1.5) this.next();
      return;
    }
    if (this.fell) {
      this.fell.t += STEP;
      if (this.fell.t > NAP) this.again();
      if (!this.plan.wide) return;
    }
    const press: Press = { x: Math.abs(push) < 0.25 ? 0 : Math.sign(push), jump: this.jump };
    this.jump = false;
    this.past.push(press);
    const was = this.plated;
    if (this.fell?.who !== 'vex') this.walk(this.vex, this.plan.vex, press, 'vex');
    const then = this.past[this.past.length - 1 - LATE];
    if (then && this.fell?.who !== 'nova') this.walk(this.nova, this.plan.nova, this.plan.mirror ? { ...then, x: -then.x } : then, 'nova');
    if (this.plated !== was) this.on('gate', null);
    this.gate = Math.max(0, Math.min(1, this.gate + (this.plated ? STEP : -STEP) * 5));
    if (this.vex.lit && this.nova.lit && this.vex.ground && this.nova.ground) {
      this.won = STEP;
      this.on('room', null);
    }
  }

  private walk(b: Body, r: Road, p: Press, who: 'vex' | 'nova'): void {
    b.landed += STEP;
    b.hopped += STEP;
    b.bumped += STEP;
    // Whoever has got home in the wide room sits down and waits.
    if (this.plan.wide && b.lit && b.ground) p = { x: 0, jump: false };
    // She has found out something nobody has shown her, and does not wait to be told where to go.
    else if (who === 'nova' && this.plan.wide && this.novaCan && this.fell) p = { x: 1, jump: false };
    b.vx += (p.x * PACE - b.vx) * Math.min(1, STEP * (b.ground ? 16 : 9));
    if (b.glide) b.vx = b.glide;
    if (p.x) b.face = p.x as 1 | -1;
    if (p.jump && b.ground) {
      b.vy = HOP;
      b.ground = false;
      b.hopped = 0;
      b.spare = (who === 'vex' ? this.vexCan : this.novaCan) ? 1 : 0;
      this.on('hop', who);
    } else if (p.jump && b.spare > 0) this.twice(b, who);
    // Over the wide hole she notices that it is not enough, and does something about it.
    if (who === 'nova' && this.plan.wide && !this.novaCan && !b.ground && b.vy < -3.2 && height(r, b.x) < -9) {
      this.novaCan = true;
      this.twice(b, who);
      const edge = r.ground.lastIndexOf('.') + 1.7;
      b.vx = b.glide = Math.max(PACE, (edge - b.x) / 0.66);
    }
    const next = b.x + b.vx * STEP;
    const side = next + Math.sign(b.vx) * HALF;
    const wall = height(r, side) > b.y + 0.02 && height(r, side) > -9;
    const bars = r.gate !== undefined && this.gate < 0.7 && Math.abs(side - r.gate) < 0.2 && Math.abs(next - r.gate) < Math.abs(b.x - r.gate);
    if (wall || bars || side < 0 || side > COLS) {
      if (Math.abs(b.vx) > 2) {
        b.bumped = 0;
        this.on('bump', who);
      }
      b.vx = 0;
    } else b.x = next;
    // He holds on with whatever part of him is still over the floor.
    const floor = Math.max(height(r, b.x - HALF * 0.7), height(r, b.x + HALF * 0.7));
    if (b.ground && floor < b.y - 0.02) b.ground = false;
    if (!b.ground) {
      b.vy -= GRAVITY * STEP;
      b.y += b.vy * STEP;
      if (b.vy <= 0 && b.y <= floor && b.y > floor - 0.6) {
        b.y = floor;
        b.vy = 0;
        b.ground = true;
        b.glide = 0;
        b.landed = 0;
        b.spare = 0;
        this.on('land', who);
      }
    }
    if (!b.lit && b.ground && Math.abs(b.x - r.lamp) < 0.6) {
      b.lit = true;
      this.on('lamp', who);
    }
    if (b.y < FALL && !this.fell) {
      this.fell = { who, t: 0 };
      this.falls++;
      this.on('fall', who);
    }
  }

  private twice(b: Body, who: 'vex' | 'nova'): void {
    b.vy = AGAIN;
    b.spare = 0;
    b.hopped = 0;
    b.flips++;
    this.on('again', who);
  }

  /** One does it again. Not the falling. */
  private again(): void {
    const f = this.fell!;
    if (!this.plan.wide) return this.restart();
    // In the wide room she goes on with what he did, and gets across. Then he may try what he has seen.
    if (f.who === 'vex' && !this.nova.lit && f.t < 7) return;
    const { nova } = this;
    this.restart();
    if (!this.novaCan) return;
    if (nova.lit) this.nova = nova;
    if (this.vexCan) return;
    this.vexCan = true;
    this.on('learned', 'vex');
  }

  private next(): void {
    this.won = 0;
    this.room++;
    this.falls = 0;
    if (this.room >= ROOMS.length) {
      this.over = true;
      this.on('done', null);
      return;
    }
    this.restart();
  }

  /** Somebody carries both of them over. */
  help(): void {
    if (this.over || this.won > 0) return;
    if (this.plan.wide) this.novaCan = this.vexCan = true;
    this.vex.lit = this.nova.lit = true;
    this.fell = null;
    this.won = STEP;
    this.on('room', null);
  }
}
