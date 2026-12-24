import type { TrickDef, TrickEase, TrickShape } from '../../game/Tricks';
import { TAU, TIER_COLORS } from './shared';
import { along, STANCES, type StanceId } from './Stances';

/** The part of Vex's state that decides how the body is held. */
export interface PoseInput {
  x: number;
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
  grappleActive: boolean;
  grappleX: number;
  grappleY: number;
  trick: TrickDef | null;
  /** 0..1 through the trick. */
  trickT: number;
  trickDir: number;
  stance?: StanceId | null;
  stanceT?: number;
  stanceDir?: number;
}

/** How far through its turns a move is. 0 at the start and 1 at the end, except for the one that turns back. */
export function easeTrick(ease: TrickEase, t: number): number {
  const c = Math.max(0, Math.min(1, t));
  if (ease === 'snap') return 1 - Math.pow(1 - c, 1.9);
  if (ease === 'flow') return c * 0.62 + c * c * (3 - 2 * c) * 0.38;
  if (ease === 'there') return Math.sin(c * Math.PI);
  if (ease === 'hang') return c + (0.72 / TAU) * Math.sin(TAU * c);
  return c;
}

/** The same turn, the short way around. */
const wrap = (a: number) => a - TAU * Math.round(a / TAU);
const settled = (a: number) => (Math.abs(a) < 0.02 ? 0 : a);

/**
 * Where the body is turned. Rolling turns the outline. Twisting and tumbling turn a round body
 * that looks the same from every side, so there the face travels around it and disappears behind.
 */
export class VexPose {
  angle = 0;
  /** Leans the top sideways while the bottom stays flat on the floor. */
  shear = 0;
  twist = 0;
  tumble = 0;
  shape: TrickShape = 'none';
  /** 0..1 how much of the shape shows. */
  strength = 0;
  /** Seconds since the line was thrown. */
  lineAge = 0;

  /** The part of the turn and the lean that is acting. */
  private actTurn = 0;
  private actLean = 0;

  private lean = 0;
  private leanSpeed = 0;
  private trick: TrickDef | null = null;
  private dir = 1;
  private lastT = 0;
  /** What was left of a move that the next one cut off. It unwinds quickly instead of jumping. */
  private restRoll = 0;
  private restTwist = 0;
  private restTumble = 0;

  get tier(): number {
    return this.trick ? this.trick.tier : 0;
  }

  update(dt: number, s: PoseInput, sway: number): void {
    this.lineAge = s.grappleActive ? this.lineAge + dt : 0;

    // Hanging, the top of the body points along the line. In the air it tips a little into the turn.
    let lean = 0;
    if (s.grappleActive) {
      // All the way around the anchor and on, without snapping back at the top.
      lean = Math.atan2(s.grappleX - s.x, s.y - s.grappleY);
      lean += Math.round((this.lean - lean) / TAU) * TAU;
    }
    else if (!s.onGround) lean = Math.max(-0.3, Math.min(0.3, s.vx * 0.0005));
    if (!s.grappleActive) this.lean = wrap(this.lean);
    this.leanSpeed += ((lean - this.lean) * 190 - this.leanSpeed * 19) * dt;
    this.lean += this.leanSpeed * dt;

    const shear = s.onGround ? Math.max(-0.17, Math.min(0.17, s.vx * 0.00045)) + sway * 0.16 : 0;
    const act = s.stance && s.onGround ? STANCES[s.stance] : null;
    const at = s.stanceT ?? 0;
    const way = s.stanceDir ?? 1;
    const quick = 1 - Math.exp(-dt * 26);
    this.actTurn += ((act ? along(act.turn, at) * way : 0) - this.actTurn) * quick;
    this.actLean += ((act ? along(act.lean, at) * way : 0) - this.actLean) * quick;
    this.shear += (shear + this.actLean - this.shear) * (1 - Math.exp(-dt * (act ? 30 : 13)));

    const cut = this.trick !== null && this.lastT < 0.97 && (s.trick !== this.trick || s.trickT < this.lastT - 0.05);
    if (cut) {
      this.restRoll = wrap(this.angle - this.lean);
      this.restTwist = wrap(this.twist);
      this.restTumble = wrap(this.tumble);
    }
    const ease = Math.exp(-dt * 17);
    this.restRoll *= ease;
    this.restTwist *= ease;
    this.restTumble *= ease;
    this.trick = s.trick;
    this.lastT = s.trickT;
    this.dir = s.trickDir;
    if (s.trick) {
      const turn = easeTrick(s.trick.ease, s.trickT) * TAU;
      this.angle = this.lean + s.trick.roll * turn * s.trickDir + this.restRoll;
      this.twist = s.trick.twist * turn * s.trickDir + this.restTwist;
      this.tumble = s.trick.tumble * turn + this.restTumble;
      this.shape = s.trick.shape;
      this.strength = Math.min(1, Math.sin(s.trickT * Math.PI) * 1.7);
    } else {
      this.angle = this.lean + this.restRoll + settled(this.actTurn);
      this.twist = settled(this.restTwist) + (act?.twist ? wrap(along(act.twist, at) * TAU * way) : 0);
      this.tumble = settled(this.restTumble);
      this.strength = 0;
      this.shape = 'none';
    }
  }

  /** How far a point of the outline moves in or out at angle `a`, seen in the turned body. */
  outline(a: number, vx: number, vy: number): number {
    if (this.strength <= 0) return 0;
    switch (this.shape) {
      case 'ball':
        return -2.6 * this.strength;
      case 'star': {
        const tip = Math.cos((a + Math.PI / 2) * 5);
        return (tip > 0 ? tip * 9.5 : tip * 4.6) * this.strength;
      }
      case 'drill':
        return Math.cos(2 * a) * -6.4 * this.strength;
      case 'disc':
        return Math.cos(2 * a) * 6.8 * this.strength;
      case 'kite':
        // Laid out flat along the way it flies.
        return Math.cos(2 * (a + this.angle - Math.atan2(vy, vx))) * 7.4 * this.strength;
      case 'comet': {
        const behind = -Math.cos(a + this.angle - Math.atan2(vy, vx));
        return (behind > 0 ? behind * behind * behind * 14 : behind * 1.5) * this.strength;
      }
      default:
        return 0;
    }
  }

  /**
   * Bands of light that follow the turn. Drawn twice: the far half before the body and the near
   * half after it, so they really go around.
   */
  bands(ctx: CanvasRenderingContext2D, r: number, near: boolean): void {
    const k = this.trick;
    if (!k || this.strength < 0.05) return;
    const color = TIER_COLORS[k.tier];
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'butt';
    ctx.strokeStyle = color;
    if (k.twist !== 0) {
      ctx.save();
      ctx.rotate(this.angle);
      const rows = k.shape === 'drill' ? 3 : k.tier >= 1 ? 2 : 1;
      for (let i = 0; i < rows; i++) {
        const y = (i - (rows - 1) / 2) * r * 0.74;
        const wide = Math.sqrt(Math.max(0.2, 1 - (y / (r * 1.5)) ** 2)) * (r + 8) * (k.shape === 'disc' ? 1.28 : 1);
        this.band(ctx, 0, y, wide, wide * 0.3, this.twist + i * 2.1 + Math.PI / 2, -Math.sign(k.twist) * this.dir, near);
      }
      ctx.restore();
    }
    if (k.tumble !== 0) this.band(ctx, 0, 0, (r + 8) * 0.3, r + 8, this.tumble, -1, near);
    if (k.roll !== 0 && !near) {
      const way = -Math.sign(k.roll) * this.dir;
      const arms = k.tier >= 2 ? 3 : 2;
      for (let i = 0; i < arms; i++) this.band(ctx, 0, 0, r + 8, r + 8, this.angle + (i / arms) * TAU, way, null);
    }
    ctx.restore();
  }

  /** One tapered streak along an ellipse. `near` picks a half, null draws all of it. */
  private band(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    rx: number,
    ry: number,
    head: number,
    way: number,
    near: boolean | null
  ): void {
    const parts = 8;
    const reach = 1.9;
    const upright = ry > rx;
    for (let i = 0; i < parts; i++) {
      const a = head + way * (i / parts) * reach;
      const b = head + way * ((i + 1.02) / parts) * reach;
      const isNear = upright ? Math.cos((a + b) / 2) > 0 : Math.sin((a + b) / 2) > 0;
      if (near !== null && isNear !== near) continue;
      const fade = 1 - i / parts;
      ctx.globalAlpha = fade * fade * 0.85 * this.strength;
      ctx.lineWidth = 0.8 + fade * 3.6;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, a, b, way < 0);
      ctx.stroke();
    }
  }
}
