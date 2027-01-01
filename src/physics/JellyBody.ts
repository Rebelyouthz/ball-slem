/**
 * Vex's skin as a ring of soft masses. The rules move one point, the middle of the body. The ring
 * hangs on to it with weak springs, so it arrives late, swings past and settles: flat when the
 * middle stops dead against a floor, long when it shoots off, quivering afterwards.
 *
 * Positions are in world axes around the middle, y down. Nothing in here knows about drawing.
 */
import type { CeilingContact } from './CeilingContact';

export const RING = 36;
export const RING_COS = Float32Array.from({ length: RING }, (_, i) => Math.cos((i / RING) * Math.PI * 2));
export const RING_SIN = Float32Array.from({ length: RING }, (_, i) => Math.sin((i / RING) * Math.PI * 2));

/** What acts on the ring during a step. */
export interface JellyDrive {
  vx: number;
  vy: number;
  r: number;
  /** The shape the whole body wants: 1 is round. */
  squishX: number;
  squishY: number;
  /** Leans the top sideways. */
  shear: number;
  onGround: boolean;
  ceiling?: CeilingContact;
  /** -1, 0 or 1: pressed against a wall on that side. */
  wall: number;
  /** Where the floor ends and the walls stand, measured from the middle. */
  ledgeL: number;
  ledgeR: number;
  wallL: number;
  wallR: number;
  /** Unit direction of the line Vex hangs from, or 0, 0. */
  pullX: number;
  pullY: number;
}

const SPRING = 205;
const DAMP = 13;
/** Neighbours drag each other along, which turns a dent into a wave that runs around the body. */
const SKIN = 620;
const SKIN_DAMP = 5;
const PRESSURE = 2600;
/** How much of a change in speed the skin does not take part in. */
const LAG = 0.15;
const STEP = 1 / 120;

/** Drops that hang from the skin. */
export const HANGING = 4;
const DROP_SPRING = 240;
const DROP_DAMP = 7;

/**
 * Where on the ring a direction is, 0 up to RING. An arm that has been turned round and round is many laps away from
 * where it began, in either direction, and has to end up on the ring all the same.
 */
const around = (angle: number): number => {
  const lap = angle / (Math.PI * 2);
  return Number.isFinite(lap) ? ((lap - Math.floor(lap)) * RING) % RING : 0;
};

export class JellyBody {
  readonly x = new Float32Array(RING);
  readonly y = new Float32Array(RING);
  private vx = new Float32Array(RING);
  private vy = new Float32Array(RING);
  private tx = new Float32Array(RING);
  private ty = new Float32Array(RING);

  /** Middle and proportions of the shape right now, so what floats inside can follow. */
  midX = 0;
  midY = 0;
  wide = 1;
  tall = 1;

  /** Hanging drops: size 0..1, root on the ring in radians, tip around the middle. */
  readonly dropSize = new Float32Array(HANGING);
  readonly dropRoot = new Float32Array(HANGING);
  readonly dropX = new Float32Array(HANGING);
  readonly dropY = new Float32Array(HANGING);
  private dropVx = new Float32Array(HANGING);
  private dropVy = new Float32Array(HANGING);
  private nextDrop = 0;
  /** Called when a drop lets go: place and speed around the middle, and radius. */
  shed: ((x: number, y: number, vx: number, vy: number, r: number) => void) | null = null;

  /** 1 while the floor carries the body. Fades when it leaves. */
  private ground = 0;
  private lastVx = 0;
  private lastVy = 0;
  private time = 0;

  constructor(private r = 20, private random: () => number = Math.random) {
    this.reset(r);
  }

  reset(r: number): void {
    this.r = r;
    for (let i = 0; i < RING; i++) {
      this.x[i] = RING_COS[i] * r;
      this.y[i] = RING_SIN[i] * r;
    }
    this.vx.fill(0);
    this.vy.fill(0);
    this.dropSize.fill(0);
    this.ground = 0;
    this.lastVx = this.lastVy = 0;
    this.measure();
  }

  update(dt: number, d: JellyDrive): void {
    const steps = Math.min(4, Math.max(1, Math.ceil(dt / STEP - 0.01)));
    const h = Math.min(dt, STEP * 4) / steps;
    // A sudden change in speed is felt once, however many steps it is spread over.
    const jx = Math.max(-1100, Math.min(1100, d.vx - this.lastVx));
    const jy = Math.max(-1100, Math.min(1100, d.vy - this.lastVy));
    this.lastVx = d.vx;
    this.lastVy = d.vy;
    this.lag(jx, jy);
    for (let s = 0; s < steps; s++) this.step(h, d);
    this.measure();
    this.hang(Math.min(dt, STEP * 4), d, jx, jy);
  }

  private lag(jx: number, jy: number): void {
    const j = Math.hypot(jx, jy);
    if (j < 0.5) return;
    const ux = jx / j;
    const uy = jy / j;
    for (let i = 0; i < RING; i++) {
      // The side that is left behind stays behind longest, so the body is drawn out and not just moved.
      const behind = 0.5 - 0.5 * (RING_COS[i] * ux + RING_SIN[i] * uy);
      const w = LAG * (0.35 + behind * behind * 1.3);
      this.vx[i] -= jx * w;
      this.vy[i] -= jy * w;
    }
  }

  private step(dt: number, d: JellyDrive): void {
    const { x, y, vx, vy, tx, ty } = this;
    const r = (this.r = d.r);
    this.time += dt;
    this.ground += ((d.onGround ? 1 : 0) - this.ground) * (1 - Math.exp(-dt * (d.onGround ? 70 : 16)));
    this.aim(d);

    let area = 0;
    let want = 0;
    for (let i = 0; i < RING; i++) {
      const n = i + 1 === RING ? 0 : i + 1;
      area += x[i] * y[n] - x[n] * y[i];
      want += tx[i] * ty[n] - tx[n] * ty[i];
    }
    // Gel does not shrink: what is pressed down in one place comes out in another.
    const push = Math.max(-0.4, Math.min(0.6, 1 - area / Math.max(1, want))) * PRESSURE;

    const floor = r - 0.8;
    for (let i = 0; i < RING; i++) {
      const p = i === 0 ? RING - 1 : i - 1;
      const n = i + 1 === RING ? 0 : i + 1;
      const offX = x[i] - tx[i];
      const offY = y[i] - ty[i];
      const nx = (x[p] - tx[p] + x[n] - tx[n]) * 0.5 - offX;
      const ny = (y[p] - ty[p] + y[n] - ty[n]) * 0.5 - offY;
      let ax = -offX * SPRING - vx[i] * DAMP + nx * SKIN + ((vx[p] + vx[n]) * 0.5 - vx[i]) * SKIN_DAMP;
      let ay = -offY * SPRING - vy[i] * DAMP + ny * SKIN + ((vy[p] + vy[n]) * 0.5 - vy[i]) * SKIN_DAMP;
      // Outwards is at a right angle to the line between the neighbours.
      const ex = x[n] - x[p];
      const ey = y[n] - y[p];
      const el = Math.sqrt(ex * ex + ey * ey) || 1;
      ax += (ey / el) * push;
      ay -= (ex / el) * push;

      vx[i] += ax * dt;
      vy[i] += ay * dt;
      const nextX = x[i] + vx[i] * dt;
      if (d.onGround && nextX > d.ledgeL && nextX < d.ledgeR && y[i] + vy[i] * dt >= floor) {
        // The floor holds on to what touches it, and drags it backwards when Vex runs.
        vy[i] = Math.min(0, vy[i]);
        vx[i] += (-d.vx * 0.5 - vx[i]) * Math.min(1, dt * 9);
        y[i] = floor;
      }
      x[i] += vx[i] * dt;
      y[i] += vy[i] * dt;
      if (x[i] < d.wallL) {
        x[i] = d.wallL;
        vx[i] = Math.max(0, vx[i]);
      } else if (x[i] > d.wallR) {
        x[i] = d.wallR;
        vx[i] = Math.min(0, vx[i]);
      }
      const roof = d.ceiling;
      if (roof && x[i] >= roof.left && x[i] <= roof.right && y[i] < roof.at(x[i])) {
        // Remove only velocity into the underside. Keep tangential motion on a slope.
        y[i] = roof.at(x[i]);
        const m = roof.slope;
        const into = Math.min(0, vy[i] - vx[i] * m) / (1 + m * m);
        vx[i] += m * into;
        vy[i] -= into;
      }
    }
  }

  /** The shape the ring is on its way to. */
  private aim(d: JellyDrive): void {
    const { tx, ty, ground } = this;
    const r = d.r + 1.2;
    const sx = d.squishX;
    const sy = d.squishY;
    const t = this.time;
    const speed = Math.hypot(d.vx, d.vy);
    const ux = speed > 1 ? d.vx / speed : 0;
    const uy = speed > 1 ? d.vy / speed : 0;
    // Drawn out along the way it flies, with a tail. On a floor friction does that job.
    const fly = Math.min(0.3, speed / 2700) * (1 - ground * 0.75);
    const slosh = 0.75 + Math.min(1, speed / 420) * 1.1;
    const flat = Math.max(0, 1 - sy);
    const hangs = d.pullX !== 0 || d.pullY !== 0;

    for (let i = 0; i < RING; i++) {
      const c = RING_COS[i];
      const s = RING_SIN[i];
      const a = (i / RING) * Math.PI * 2;
      const below = s > 0 ? s : 0;
      // Lying on a floor the lower half fills out towards the corners, like a drop on glass.
      const sag = below > 0 ? below + (Math.pow(below, 0.66) - below) * ground : s;
      let px = c * r * sx * (1 + ground * below * (0.05 + flat * 0.26));
      let py = sag * r * sy;
      if (speed > 20) {
        const along = c * ux + s * uy;
        const across = -c * uy + s * ux;
        const tail = along < 0 ? along * along * -along * 1.1 : 0;
        const da = (along - tail) * r * fly;
        const dc = -across * r * fly * 0.55;
        px += ux * da - uy * dc;
        py += uy * da + ux * dc;
      }
      if (hangs) {
        // A neck towards the line, and a heavy belly on the far side.
        const up = c * d.pullX + s * d.pullY;
        const neck = up > 0 ? Math.pow(up, 7) * 12 : 0;
        const belly = up < 0 ? up * up * 3.4 : 0;
        px += d.pullX * neck + c * belly;
        py += d.pullY * neck + s * belly;
      }
      const wave =
        Math.sin(2 * a + t * 2.3) * 0.8 + Math.sin(3 * a - t * 3.1) * 0.75 + Math.sin(5 * a + t * 4.3) * 0.3;
      px += c * wave * slosh;
      py += s * wave * slosh * (1 - ground * below);
      // Standing, the feet stay on the floor and the top does the moving.
      py += ground * d.r * (1 - sy);
      px += d.shear * (d.r - py);
      if (d.wall !== 0) {
        px += d.wall * d.r * (1 - sx) * (1 - ground);
        // Only the part of the skin next to the stone lags a vertical slide.
        // On release the same springs as the rest of the body pull it free.
        const gap = d.wall < 0 ? px - d.wallL : d.wallR - px;
        if (gap < r * .42) {
          const grip = Math.max(0, 1 - Math.max(0, gap) / (r * .42));
          py -= Math.max(-r * .41, Math.min(r * .41, d.vy * .052)) * grip * grip * (1 - ground);
        }
      }
      const roof = d.ceiling;
      if (roof) {
        // The crown sticks while the belly sags. A moving ledge tugs on the wet side.
        px -= r * .23 * roof.drag * Math.max(0, -s) ** 2;
        py += r * (.13 + .17 * roof.load) * below;
        if (px >= roof.left && px <= roof.right) {
          const contact = roof.at(px);
          const grip = Math.min(1, Math.max(0, (-s - .45) * 3.5));
          py = Math.max(contact, py + (contact - py) * grip);
        }
      }
      if (d.onGround) {
        const past = Math.max(d.ledgeL - px, px - d.ledgeR);
        // Beyond the edge nothing holds the gel up. It bends over the corner like something left in the sun: the
        // belly hugs the side of the rock, the shoulder follows, and a heavy lip swells at the lowest point.
        if (past > 0) {
          const side = px > d.ledgeR ? 1 : -1;
          const k = Math.min(1, past / (r * 1.15));
          const heavy = 1 + 0.13 * Math.sin(t * 2.1) + 0.07 * Math.sin(t * 3.7 + 1);
          const round = Math.pow(below, 0.42);
          py += k * (0.4 + 0.6 * k) * r * (0.16 + 0.79 * round) * heavy;
          px -= side * past * (0.2 + 0.1 * below);
          // The lowest part fills out instead of ending in a point.
          if (below > 0) py -= below * below * below * k * r * 0.1;
          // A dent where the corner is.
          const corner = Math.max(0, 1 - Math.abs(past - 3) / 7) * below;
          py -= corner * 2.4;
        }
        else if (py > d.r - 0.8) py = d.r - 0.8;
      }
      tx[i] = px;
      ty[i] = py;
    }
  }

  private measure(): void {
    let mx = 0;
    let my = 0;
    for (let i = 0; i < RING; i++) {
      mx += this.x[i];
      my += this.y[i];
    }
    mx /= RING;
    my /= RING;
    let xx = 0;
    let yy = 0;
    for (let i = 0; i < RING; i++) {
      xx += (this.x[i] - mx) * (this.x[i] - mx);
      yy += (this.y[i] - my) * (this.y[i] - my);
    }
    this.midX = mx;
    this.midY = my;
    this.wide = Math.max(0.4, Math.min(2, Math.sqrt((2 * xx) / RING) / this.r));
    this.tall = Math.max(0.35, Math.min(2, Math.sqrt((2 * yy) / RING) / this.r));
  }

  /** Something hit the whole body: part of the way to the new shape at once, the rest in a swing. */
  squash(sx: number, sy: number): void {
    for (let i = 0; i < RING; i++) {
      const c = RING_COS[i] * this.r;
      const s = RING_SIN[i] * this.r;
      const dx = c * (sx - 1);
      const dy = s * (sy - 1) + this.ground * this.r * (1 - sy);
      this.x[i] += dx * 0.34;
      this.y[i] += dy * 0.34;
      this.vx[i] += dx * 5;
      this.vy[i] += dy * 5;
    }
  }

  /** A shove in one direction. The side it lands on gives way the most. */
  shove(dx: number, dy: number): void {
    const p = Math.hypot(dx, dy);
    if (p < 1) return;
    for (let i = 0; i < RING; i++) {
      const facing = -(RING_COS[i] * dx + RING_SIN[i] * dy) / p;
      const w = facing > 0 ? 0.25 + facing * facing * facing : 0.25;
      this.vx[i] += dx * w;
      this.vy[i] += dy * w;
    }
  }

  /** How far out the skin is in a direction. */
  reach(angle: number): number {
    const at = around(angle);
    const i = Math.floor(at) % RING;
    const n = (i + 1) % RING;
    const k = at - Math.floor(at);
    const px = this.x[i] + (this.x[n] - this.x[i]) * k - this.midX;
    const py = this.y[i] + (this.y[n] - this.y[i]) * k - this.midY;
    return Math.hypot(px, py);
  }

  skinX(angle: number): number {
    const at = around(angle);
    const i = Math.floor(at) % RING;
    return this.x[i] + (this.x[(i + 1) % RING] - this.x[i]) * (at - Math.floor(at));
  }

  skinY(angle: number): number {
    const at = around(angle);
    const i = Math.floor(at) % RING;
    return this.y[i] + (this.y[(i + 1) % RING] - this.y[i]) * (at - Math.floor(at));
  }

  // ---------------------------------------------------------------- Drops

  /** Drops swell where the gel gathers, stretch their thread and let go. */
  private hang(dt: number, d: JellyDrive, jx: number, jy: number): void {
    // Down for a body at rest, backwards for one that flies fast.
    let gx = -d.vx * 0.0021;
    let gy = 1 - d.vy * 0.0021;
    const g = Math.hypot(gx, gy) || 1;
    gx /= g;
    gy /= g;
    const free = !d.onGround;
    const speed = Math.hypot(d.vx, d.vy);
    this.nextDrop -= dt * (free ? 1 + speed / 260 : 0.5);
    for (let i = 0; i < HANGING; i++) {
      if (this.dropSize[i] <= 0) {
        if (!free || this.nextDrop > 0) continue;
        this.nextDrop = 0.12 + this.random() * 0.22;
        this.dropRoot[i] = Math.atan2(gy, gx) + (this.random() - 0.5) * 1.9;
        this.dropSize[i] = 0.02;
        this.dropX[i] = this.skinX(this.dropRoot[i]);
        this.dropY[i] = this.skinY(this.dropRoot[i]);
        this.dropVx[i] = this.dropVy[i] = 0;
        continue;
      }
      // Back on a floor the drop is drawn up into the body again.
      this.dropSize[i] += free ? dt * (0.8 + speed / 330) : -dt * 6;
      if (this.dropSize[i] <= 0) {
        this.dropSize[i] = 0;
        continue;
      }
      const m = Math.min(1, this.dropSize[i]);
      const rootX = this.skinX(this.dropRoot[i]);
      const rootY = this.skinY(this.dropRoot[i]);
      const rest = m * m * 11;
      this.dropVx[i] -= jx * 0.55;
      this.dropVy[i] -= jy * 0.55;
      this.dropVx[i] += ((rootX + gx * rest - this.dropX[i]) * DROP_SPRING - this.dropVx[i] * DROP_DAMP) * dt;
      this.dropVy[i] += ((rootY + gy * rest - this.dropY[i]) * DROP_SPRING - this.dropVy[i] * DROP_DAMP) * dt;
      this.dropX[i] += this.dropVx[i] * dt;
      this.dropY[i] += this.dropVy[i] * dt;
      if (!free) {
        // The floor is in the way, so nothing falls through it.
        this.dropY[i] = Math.min(this.dropY[i], d.r - 1);
        continue;
      }
      const long = Math.hypot(this.dropX[i] - rootX, this.dropY[i] - rootY);
      if (long > 24 || (m >= 1 && long > 9)) {
        this.shed?.(this.dropX[i], this.dropY[i], this.dropVx[i], this.dropVy[i], 1.7 + m * 1.9 + this.random() * 1.1);
        this.dropSize[i] = 0;
      }
    }
    if (this.nextDrop < 0) this.nextDrop = 0;
  }
}
