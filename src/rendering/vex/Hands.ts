import type { CeilingContact } from '../../physics/CeilingContact';
import { thrown, type TrickDef } from '../../game/Tricks';
import { SIZE } from './gel';
import { TAU } from './shared';
import { along, STANCES, type StanceId } from './Stances';

export const PALM = 4.9 * SIZE;

/** What the free hand has to know. Places are around the middle of Vex. */
export interface HandInput {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  facing: number;
  onGround: boolean;
  grappleActive: boolean;
  grappleX: number;
  grappleY: number;
  trick: TrickDef | null;
  trickT: number;
  trickDir: number;
  dashTimer: number;
  meteorSlamActive: boolean;
  hurtAnim: number;
  aimAngle: number;
  firing: boolean;
  wallStick: number;
  /** The underside Vex holds on to, seen from the middle of the body. */
  ceiling?: CeilingContact;
  /** 0..2, how dangerous the fall is. */
  fear?: number;
  /** A wall right beside Vex in the air. */
  touching?: number;
  flying?: boolean;
  flow?: number;
  stance?: StanceId | null;
  stanceT?: number;
  /** 1 reaching up before the ground, 2 down for it. */
  reaching?: number;
  farewell?: number;
  /** Something to hold on to, or both arms in the air. */
  holds?: { x: number; y: number; up: boolean };
}

export type Gesture = 'wave' | 'rest' | 'run' | 'rope' | 'ceiling' | 'plant' | 'wall' | 'tuck' | 'spread' | 'flail' | 'steady' | 'trail' | 'up' | 'out' | 'act' | 'raise' | 'catch' | 'hold';

/**
 * The free hand. The other one carries the weapon and goes where the aim goes; this one shows what
 * Vex is doing: it swings along on a run, holds the line, meets the rock overhead, touches the ground
 * in a roll and waves about in a long fall. It hangs on a spring, so every change is a movement.
 */
export class FreeHand {
  x = -20;
  y = 8;
  /** Which way the fingers point. */
  angle = Math.PI / 2;
  /** 0 an open hand, 1 a fist. */
  grip = 0.4;
  gesture: Gesture = 'rest';
  /** Radians around the body where the arm grows out. */
  root = Math.PI;

  /** How far in front of the body it is, below zero behind it. */
  depth = 1;

  private vx = 0;
  private vy = 0;
  private stride = 0;
  private time = 0;
  /** The side of the body the hand belongs on: across from the weapon. Changes with a little patience. */
  private side = -1;

  update(dt: number, s: HandInput, weaponX: number, weaponY: number, reach: (a: number) => number, spin?: (x: number, y: number) => readonly [number, number, number]): void {
    this.time += dt;
    this.stride += s.vx * dt * 0.055;
    // In a turn and in the acting after it the hands do not change sides.
    if (Math.abs(weaponX) > 7 && !s.trick && !s.stance && !s.reaching) this.side = weaponX > 0 ? -1 : 1;
    const { side, time } = this;

    let a = side > 0 ? 0.5 : Math.PI - 0.5;
    let far = reach(a) + 2.6;
    let grip = 0.45;
    let point = Math.PI / 2;
    let stiff = 760;
    let soft = 40;
    let depth = 1;
    let tx: number | null = null;
    let ty = 0;

    const g = (this.gesture = this.choose(s));
    switch (g) {
      case 'wave': {
        const swing = Math.sin(s.farewell! * 15);
        tx = side * (s.r + 6 + swing * 5);
        ty = -s.r * .85 + Math.abs(swing) * 3;
        point = -Math.PI / 2 + side * (.18 + .6 * swing);
        grip = .02;
        stiff = 1400;
        soft = 58;
        break;
      }
      case 'ceiling':
        tx = s.ceiling!.handX(side, s.r);
        ty = s.ceiling!.handY(side, tx) + 2;
        point = -Math.PI / 2 + Math.atan(s.ceiling!.slope);
        grip = 0;
        stiff = 2600;
        soft = 88;
        break;
      case 'rope':
        a = Math.atan2(s.grappleY - s.y, s.grappleX - s.x);
        far = reach(a) + 13;
        point = a;
        grip = 1;
        stiff = 2400;
        soft = 84;
        break;
      case 'plant':
        tx = s.trickDir * s.r * (0.9 - s.trickT * 2.2);
        ty = s.r - 2;
        point = Math.PI / 2 - s.trickDir * 0.5;
        grip = 0;
        stiff = 2400;
        soft = 84;
        break;
      case 'wall': {
        const w = s.wallStick || s.touching!;
        tx = w * (s.r + 1);
        ty = -s.r * 0.35;
        point = w > 0 ? -0.5 : Math.PI + 0.5;
        grip = 0;
        stiff = 1900;
        soft = 74;
        break;
      }
      case 'tuck':
      case 'spread': {
        const t = s.trick!;
        // Fixed to the body, so it goes along in every flip and every spin, also around the back.
        const from = side > 0 ? -0.35 : Math.PI + 0.35;
        const open = Math.sin(Math.min(1, s.trickT) * Math.PI);
        far = s.r + (g === 'tuck' ? 2 : 4 + (6 + (s.flow ?? 0) * 5) * open) * (t.shape === 'star' ? 1.25 : 1);
        if (spin) {
          const [sx, sy, sz] = spin(Math.cos(from) * far, Math.sin(from) * far);
          tx = sx;
          ty = sy;
          depth = sz / far;
          a = Math.atan2(sy, sx);
        } else a = from;
        point = a;
        grip = g === 'tuck' ? 0.9 : 0;
        stiff = 2000;
        soft = 76;
        break;
      }
      case 'hold':
        tx = s.holds!.x;
        ty = s.holds!.y;
        point = s.holds!.up ? -Math.PI / 2 - 0.25 : Math.PI / 2;
        grip = s.holds!.up ? 0 : 0.55;
        stiff = 2200;
        soft = 72;
        break;
      case 'act': {
        const st = STANCES[s.stance!];
        const k = s.stanceT ?? 0;
        const sh = st.shake && k > 0.5 ? Math.sin(time * 42) * st.shake : 0;
        tx = side * s.r * (along(st.freeX, k) + sh);
        ty = s.r * along(st.freeY, k);
        point = Math.atan2(ty, tx);
        // Flat on the rock the fingers point outwards.
        if (ty > s.r * 0.7) point = side > 0 ? 0.5 : Math.PI - 0.5;
        grip = st.grip;
        stiff = 2200;
        soft = 80;
        break;
      }
      case 'raise':
      case 'catch':
        tx = side * s.r * (g === 'raise' ? 0.95 : 1.05);
        ty = s.r * (g === 'raise' ? -1.25 : 0.98);
        point = g === 'raise' ? -Math.PI / 2 : Math.PI / 2;
        grip = 0;
        stiff = 2600;
        soft = 86;
        break;
      case 'trail':
        a = Math.atan2(-s.vy, -s.vx) + side * 0.35;
        far = reach(a) + 8;
        point = a;
        grip = 0.2;
        break;
      case 'flail': {
        const wild = Math.min(1.6, s.fear!);
        a = (side > 0 ? -0.75 : Math.PI + 0.75) + Math.sin(time * (17 + wild * 5)) * 0.42 * wild;
        far = reach(a) + 8;
        point = a;
        grip = 0;
        stiff = 1500;
        break;
      }
      case 'steady':
        // Under the barrel, so the shots go where they should.
        tx = weaponX + Math.cos(s.aimAngle) * 11.5 - Math.sin(s.aimAngle) * (Math.cos(s.aimAngle) < 0 ? -4.5 : 4.5);
        ty = weaponY + Math.sin(s.aimAngle) * 11.5 + Math.cos(s.aimAngle) * (Math.cos(s.aimAngle) < 0 ? -4.5 : 4.5);
        point = s.aimAngle;
        grip = 0.75;
        stiff = 1500;
        soft = 62;
        break;
      case 'up':
        a = side > 0 ? -1.02 : Math.PI + 1.02;
        far = reach(a) + 6;
        point = a;
        grip = 0.1;
        break;
      case 'out':
        a = side > 0 ? -0.42 : Math.PI + 0.42;
        a += Math.sin(time * 9) * 0.07;
        far = reach(a) + 6.5;
        point = a;
        grip = 0.05;
        break;
      case 'run': {
        const swing = Math.sin(this.stride);
        a = side > 0 ? 0.28 - swing * 0.72 : Math.PI - 0.28 + swing * 0.72;
        far = reach(a) + 4.5;
        point = a + 0.3 * swing;
        grip = 0.8;
        stiff = 1300;
        soft = 58;
        break;
      }
      default:
        a += Math.sin(time * 2.1) * 0.06 * side;
        point = Math.PI / 2 - side * 0.4;
    }

    if (tx === null) {
      tx = Math.cos(a) * far;
      ty = Math.sin(a) * far;
    }
    this.depth = depth;
    // On a floor the hand stays above it.
    if (s.onGround && g !== 'plant') ty = Math.min(ty, s.r - PALM - 0.5);
    // A spring this hard flies apart in long steps, and then the hand is gone for good, and the line that starts in it.
    const parts = Math.max(1, Math.min(12, Math.ceil(dt * 110)));
    const h = Math.min(dt, 0.1) / parts;
    for (let i = 0; i < parts; i++) {
      this.vx += ((tx - this.x) * stiff - this.vx * soft) * h;
      this.vy += ((ty - this.y) * stiff - this.vy * soft) * h;
      this.x += this.vx * h;
      this.y += this.vy * h;
    }
    if (!(Math.hypot(this.x - tx, this.y - ty) < 400) || !Number.isFinite(this.vx + this.vy)) {
      this.x = Number.isFinite(tx) ? tx : 0;
      this.y = Number.isFinite(ty) ? ty : 0;
      this.vx = this.vy = 0;
    }
    if (!Number.isFinite(this.angle)) this.angle = 0;
    let turn = point - this.angle;
    turn -= Math.round(turn / TAU) * TAU;
    const ease = 1 - Math.exp(-dt * 22);
    this.angle += turn * ease;
    this.grip += (grip - this.grip) * ease;

    // The arm grows out where the hand is, but never from right under it: it leans on the shoulder.
    this.root = Math.atan2(this.y, this.x);
  }

  /** -1 or 1: the side of the body this hand is on. */
  sideOf(): number {
    return this.side;
  }

  private choose(s: HandInput): Gesture {
    if (s.ceiling !== undefined) return 'ceiling';
    if (s.holds) return 'hold';
    if (s.grappleActive) return 'rope';
    if (s.stance && s.onGround && !s.trick) return 'act';
    if (s.reaching && !s.onGround) return s.reaching === 1 ? 'raise' : 'catch';
    if (s.trick) {
      if (s.trick.gun === 'grab' || s.trick.gun === 'whirl') return 'steady';
      if (thrown(s.trick.gun)) return 'up';
      if (s.trick.id === 'roll' && s.trickT < 0.4 && s.onGround) return 'plant';
      return s.trick.shape === 'star' || s.trick.shape === 'none' || s.trick.shape === 'comet' ? 'spread' : 'tuck';
    }
    if (s.dashTimer > 0 || s.meteorSlamActive) return 'trail';
    if (s.hurtAnim > 0.1) return 'up';
    if (s.wallStick || s.touching) return 'wall';
    if ((s.fear ?? 0) > 0.15) return 'flail';
    if (s.farewell !== undefined && s.farewell < .85) return 'wave';
    if (s.firing) return 'steady';
    if (!s.onGround) return s.flying ? 'out' : s.vy < -110 ? 'up' : 'out';
    return Math.abs(s.vx) > 55 ? 'run' : 'rest';
  }

  /** An open palm with fingers, that closes to a fist. */
  draw(ctx: CanvasRenderingContext2D, x: number, y: number, hi: string, mid: string, outline: string): void {
    const r = PALM;
    const open = 1 - this.grip;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.angle);
    // The thumb is on the side towards the body.
    if (this.x * Math.sin(this.angle) - this.y * Math.cos(this.angle) > 0) ctx.scale(1, -1);
    for (let pass = 0; pass < 2; pass++) {
      const e = pass === 0 ? 1.5 : 0;
      ctx.fillStyle = pass === 0 ? outline : mid;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.92 + e, r + e, 0, 0, TAU);
      for (let i = -1; i <= 1; i++) {
        const f = i * (0.34 + open * 0.24);
        const out = r * (0.5 + open * 0.62) - Math.abs(i) * 0.7;
        const fx = Math.cos(f) * out;
        const fy = Math.sin(f) * out + i * r * 0.2;
        ctx.moveTo(fx + r, fy);
        ctx.ellipse(fx, fy, r * (0.42 + open * 0.2) + e, r * 0.3 + e, f, 0, TAU);
      }
      const ta = 1.15 - this.grip * 0.55;
      const tx = Math.cos(ta) * r * (0.7 + open * 0.3);
      const ty = Math.sin(ta) * r * (0.8 + open * 0.25);
      ctx.moveTo(tx + r, ty);
      ctx.ellipse(tx, ty, r * 0.42 + e, r * 0.28 + e, ta, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = hi;
    ctx.beginPath();
    ctx.ellipse(-r * 0.1, -r * 0.3, r * 0.44, r * 0.3, -0.3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.2, -r * 0.42, 1.2, 0.8, -0.4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}
