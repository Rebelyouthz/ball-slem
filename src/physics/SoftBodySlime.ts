import { Whims } from '../rendering/vex/Whims';
import type { CeilingContact } from './CeilingContact';
import { LineBeads } from './LineBeads';
import { sfx } from '../audio/AudioEngine';
import { H, SHAFT_L, SHAFT_R, W } from '../core/Constants';
import { type TrickDef, turnsOf } from '../game/Tricks';
import { ComputedSlimewareStats, slimeware } from '../slimeware/SlimewareSystem';
import { rgba } from '../rendering/GlowSprites';
import { GelPalette, gelOf, SIZE } from '../rendering/vex/gel';
import { drawPattern } from '../rendering/vex/pattern';
import { skinById } from '../rpg/catalog/Looks';
import { fitOf } from '../rpg/Mods';
import { limb } from '../rendering/vex/ooze';
import { HANGING, JellyBody, JellyDrive, RING, RING_COS, RING_SIN } from './JellyBody';
import {
  drawCore,
  drawCrest,
  drawMembrane,
  drawMirrorShield,
  drawOptic,
  drawSawBlade,
  drawThrusters,
  drawWeapon,
  drawWetware,
} from '../rendering/SlimeGear';
import { FaceColors, Mood, VexFace } from '../rendering/vex/Face';
import { slime } from '../core/SlimeDrops';
import { idleFoley } from '../audio/IdleFoley';
import { IdleLife } from '../rendering/vex/Idle';
import { FreeHand } from '../rendering/vex/Hands';
import { Wounds } from '../rendering/vex/Wounds';
import { VexPose } from '../rendering/vex/Pose';
import { FEAR_LINE, pickMood } from '../rendering/vex/pickMood';
import { TAU } from '../rendering/vex/shared';
import { along, STANCES, type StanceId } from '../rendering/vex/Stances';

/** Radians. The weapon is carried beside the body and not through the floor. */
const LOWEST_CARRY = 0.42;
const WEAPON_SCALE = 1.7;
const HAND_R = 4.7 * SIZE;
/** Where the hand closes around a weapon, in the weapon's own drawing. */
const GRIP_X = 11;
const GRIP_Y = 2.6;

export interface SlimeRenderState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  facing: number;
  squishX: number;
  squishY: number;
  trick: TrickDef | null;
  /** 0..1 through the trick. */
  trickT: number;
  /** 1 or -1, the way the trick turns. */
  trickDir: number;
  /** 0..1, how well the dive is flowing. */
  flow: number;
  evolutionTier: number; // 0 (naked starter) .. 4 (apex cyber-slime!)
  portrait?: boolean;
  pistolMk?: number;     // 1..5 starter pistol upgrade visual
  skillGlow?: number;    // 0 (no glow) .. 1 (blazing combo / fever skill aura!)
  wallStick: number;
  onGround: boolean;
  /** A line that is on its way out or home with nothing at the end of it: what is left of it, 1..0, and where it goes. */
  cast?: number;
  castX?: number;
  castY?: number;
  /** How far he hangs out over an edge, -1..1, and which way. */
  lean?: number;
  hurtAnim: number;
  invulnTimer: number;
  aimAngle: number;
  weaponRecoil: number;
  /** Nothing in the hand yet. */
  bare?: boolean;
  dashTimer: number;
  meteorSlamActive: boolean;
  chronoFieldTimer: number;
  feverActive: boolean;
  combo: number;
  /** A feeling that something just caused. Null when nothing did. */
  looseEye?: import('../game/dive/LooseEye').LooseEye|null;
  mood: Mood | null;
  /** 0..1 */
  hp: number;
  firing: boolean;
  /** Standing in something nasty. */
  sick: boolean;
  /** Under water. */
  wet?: boolean;
  /** What the mouth does while Vex says something. */
  speech?: { open: number; wide: number } | null;
  /** Something to hold on to, around the middle of the body. */
  holds?: { x: number; y: number; up: boolean };
  /** On ice. */
  cold?: boolean;
  /** Shooting all around: the aim belongs to the shots. */
  ringing?: boolean;
  nucleusX: number;
  nucleusY: number;
  grappleActive: boolean;
  /** How far the line has been upgraded, 0 to 4, and the colour of what is wound around it. */
  lineTier?: number;
  lineInk?: string;
  perfectWindow?: boolean;
  grappleX: number;
  grappleY: number;
  katamariStacks: number;
  missingBlade?:boolean;
  mirrorShieldReady: boolean;
  nearestEnemyX: number | null;
  nearestEnemyY: number | null;
  species?: string;
  /** A colour worn on top of the species. */
  skin?: string;
  /** The aim means something right now: a stick, a mouse or a target points it. */
  aiming?: boolean;
  /** The ends of the floor Vex stands on, in world x. */
  floorL?: number;
  floorR?: number;
  /** Between the walls of the shaft, so they press on the body. */
  inShaft?: boolean;
  /** Hanging by the hands: the underside above, seen from the middle of the body. */
  ceiling?: CeilingContact;
  /** 0..2, how dangerous the fall is. */
  fear?: number;
  /** The acting after a landing and how far through it is. */
  stance?: StanceId | null;
  stanceT?: number;
  stanceDir?: number;
  /** The hands are on the landing: 1 reaching up, 2 down for the ground. */
  reaching?: number;
  farewell?: number;
  cloneGrudge?: number;
  /** A wall right beside Vex in the air. */
  touching?: number;
  /** Signed wall impact and elapsed seconds, independent of the wall kick buffer. */
  wallSlap?: number;
  slapAge?: number;
  /** Thrown by the line. */
  flying?: boolean;
}

/**
 * Vex: gel on a ring of soft masses, painted with whatever cyberware is equipped. The same painter
 * draws the shaft, the title screen and the paper doll.
 */

export class SoftBodySlimeRenderer {
  readonly jelly = new JellyBody();
  private readonly beads = new LineBeads();
  private px = new Float32Array(RING);
  private py = new Float32Array(RING);
  private drive: JellyDrive = {
    vx: 0,
    vy: 0,
    r: 20,
    squishX: 1,
    squishY: 1,
    shear: 0,
    onGround: true,
    wall: 0,
    ledgeL: -1e4,
    ledgeR: 1e4,
    wallL: -1e4,
    wallR: 1e4,
    pullX: 0,
    pullY: 0,
  };
  /** The hand drags behind a quick turn of the aim. The barrel itself never does. */
  private handAngle = 0;
  private handSpeed = 0;
  private lastAim = 0;
  private aimIdle = 9;
  readonly face = new VexFace();
  readonly wounds = new Wounds();
  private whims = new Whims();
  private readonly sitterFace = new VexFace();
  readonly pose = new VexPose();
  readonly free = new FreeHand();
  readonly idle = new IdleLife();

  constructor() {
    if (typeof matchMedia === 'function') this.idle.enabled = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  private faceColors: FaceColors = { skin: '', outline: '', iris: '', irisRight: '', rim: '' };

  updateMembrane(dt: number, s: SlimeRenderState): void {
    this.live(dt, s);
    const d = this.drive;
    const tall = 1 + this.idle.stretch;
    d.vx = s.vx;
    d.vy = s.vy;
    d.r = s.r;
    d.squishX = s.squishX / Math.sqrt(tall);
    d.squishY = s.squishY * tall;
    d.shear = this.pose.shear;
    d.onGround = s.onGround;
    d.wall = s.wallStick;
    d.ceiling = s.ceiling;
    d.ledgeL = s.onGround && s.floorL !== undefined ? s.floorL - s.x : -1e4;
    d.ledgeR = s.onGround && s.floorR !== undefined ? s.floorR - s.x : 1e4;
    d.wallL = s.inShaft ? SHAFT_L - s.x + 1 : -1e4;
    d.wallR = s.inShaft ? SHAFT_R - s.x - 1 : 1e4;
    d.pullX = d.pullY = 0;
    if (s.grappleActive) {
      const dx = s.grappleX - s.x;
      const dy = s.grappleY - s.y;
      const len = Math.hypot(dx, dy) || 1;
      d.pullX = dx / len;
      d.pullY = dy / len;
      if (this.idle.enabled) this.beads.update(dt, dy, len);
    } else this.beads.reset();
    this.jelly.update(dt, d);

    let turn = this.carryAngle(s) - this.handAngle;
    turn -= Math.round(turn / TAU) * TAU;
    this.handSpeed += (turn * 620 - this.handSpeed * 30) * dt;
    this.handAngle += this.handSpeed * dt;
    // Never more than a lap from the middle, however long somebody aims around in the same direction.
    if (!Number.isFinite(this.handAngle + this.handSpeed)) this.handAngle = this.handSpeed = 0;
    else if (Math.abs(this.handAngle) > TAU) this.handAngle -= Math.round(this.handAngle / TAU) * TAU;
    this.reachOut(s);
    this.orbit(dt, s);
    this.free.update(dt, s, this.handX, this.handY, this.reach, this.spin);
    if (!Number.isFinite(this.handX + this.handY)) this.handX = this.handY = 0;
    const out = 0.62 * WEAPON_SCALE * 18;
    this.muzzleX = this.handX + Math.cos(s.aimAngle) * out;
    this.muzzleY = this.handY + Math.sin(s.aimAngle) * out;
  }

  /** Where the hand is, and where shots leave the weapon. Both around the middle of the body. */
  handX = 0;
  handY = 0;
  muzzleX = 0;
  muzzleY = 0;

  private reach = (a: number): number => this.jelly.reach(a);

  private reachOut(s: SlimeRenderState): void {
    const { jelly, handAngle } = this;
    const far = jelly.reach(handAngle) + 3.4;
    const kick = s.weaponRecoil * 3.4;
    this.handX = jelly.midX + Math.cos(handAngle) * far - Math.cos(s.aimAngle) * kick;
    this.handY = jelly.midY + Math.sin(handAngle) * far - Math.sin(s.aimAngle) * kick;
    // On a floor the hand stays above it, however flat the rest of the body is.
    if (s.onGround) this.handY = Math.min(this.handY, s.r - HAND_R - 1.5);
    // Hugged to the belly the weapon goes around with the body.
    const hug = this.hug(s);
    if (hug > 0) {
      const { twist } = this.pose;
      this.handX += (jelly.midX + Math.sin(twist) * s.r * 0.62 - this.handX) * hug;
      this.handY += (jelly.midY + s.r * 0.46 - this.handY) * hug;
    }
    // Both hands hold on to the rock overhead, weapon and all.
    if (s.ceiling !== undefined) {
      const side = -this.free.sideOf();
      this.handX = s.ceiling.handX(side, s.r);
      this.handY = s.ceiling.handY(side, this.handX) + HAND_R * .8;
    }
  }

  /** 0..1, how much the weapon goes around with the body instead of staying where it aims. */
  private ride = 0;
  private rideFrom = 0;
  private ridden: TrickDef | null = null;
  /** How far in front of the middle the weapon is, below zero behind it. */
  private gunDepth = 0;
  /** 0..1, how much the weapon hand acts out a landing, and where it is around the middle. */
  private act = 0;
  private actX = 0;
  private actY = 0;

  /** Where a point of the body that was at (x, y) is after all the turns. The third number is how far in front. */
  private spin = (x: number, y: number): readonly [number, number, number] => {
    const { angle, twist, tumble } = this.pose;
    const cu = Math.cos(tumble);
    const su = Math.sin(tumble);
    const cw = Math.cos(twist);
    const sw = Math.sin(twist);
    const ty = y * cu;
    const tz = -y * su;
    const wx = x * cw + tz * sw;
    const wz = -x * sw + tz * cw;
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    SPUN[0] = wx * ca - ty * sa;
    SPUN[1] = wx * sa + ty * ca;
    SPUN[2] = wz;
    return SPUN;
  };

  /** Takes the weapon hand along in a flip or a spin, and through the acting after a landing. */
  private orbit(dt: number, s: SlimeRenderState): void {
    const { jelly } = this;
    const t = s.trick;
    if (t && t !== this.ridden) {
      // Held out to the side it aimed at, so it sweeps around in a spin just as in a flip.
      const way = -this.free.sideOf();
      const slope = Math.sin(this.handAngle) * 0.45;
      this.rideFrom = way > 0 ? slope : Math.PI - slope;
    }
    this.ridden = t;
    // Whoever shoots aims. Otherwise the arm is part of the body.
    const goes = t && !s.firing && !s.ringing && !s.grappleActive && t.gun !== 'grab' && t.gun !== 'whirl' && t.gun !== 'counter' && s.ceiling === undefined;
    this.ride += ((goes ? 1 : 0) - this.ride) * (1 - Math.exp(-dt * (goes ? 20 : 13)));
    this.gunDepth = 1;
    if (this.ride > 0.01 && t) {
      // Thrown out by the turn: further for the moves that are laid out, close for those that are tucked.
      const out = t.shape === 'ball' || t.shape === 'drill' ? 0.5 : t.shape === 'star' || t.shape === 'kite' ? 9 : 5;
      const far = s.r + 3 + (out + s.flow * 4) * this.pose.strength;
      const [x, y, z] = this.spin(Math.cos(this.rideFrom) * far, Math.sin(this.rideFrom) * far);
      this.gunDepth = z / far;
      this.handX += (jelly.midX + x - this.handX) * this.ride;
      this.handY += (jelly.midY + y - this.handY) * this.ride;
    }
    const st = s.stance && s.onGround ? STANCES[s.stance] : null;
    const reach = !st && !!s.reaching && !s.onGround;
    const wants = (st || reach) && !s.firing;
    this.act += ((wants ? 1 : 0) - this.act) * (1 - Math.exp(-dt * 24));
    if (st || reach) {
      const side = -this.free.sideOf();
      const k = s.stanceT ?? 0;
      const sh = st?.shake && k < 0.7 ? Math.sin(this.idle.clock * 46) * st.shake * 0.5 : 0;
      this.actX = side * s.r * (st ? along(st.gunX, k) + sh : 0.95);
      this.actY = s.r * (st ? along(st.gunY, k) : s.reaching === 1 ? -1.15 : 0.95);
    }
    if (this.act > 0.01) {
      this.handX += (this.actX - this.handX) * this.act;
      this.handY += (this.actY - this.handY) * this.act;
      if (s.onGround) this.handY = Math.min(this.handY, s.r - HAND_R - 1);
    }
  }

  /** 0..1, how close to the body the weapon is held in a spin with both hands on it. */
  private hug(s: SlimeRenderState): number {
    return s.trick?.gun === 'grab' && !s.ringing ? Math.min(1, this.pose.strength * 1.6) : 0;
  }

  private flight = { up: 0, turn: 0, mid: 0 };

  /** The weapon out of the hand: how high, and how many turns it has made. It is always caught pointing the right way. */
  private gunFlight(s: SlimeRenderState): { up: number; turn: number; mid: number } {
    const f = this.flight;
    f.up = f.mid = 0;
    f.turn = this.idle.twirl;
    const tossed = s.trick?.gun === 'toss';
    const t = tossed ? s.trickT : this.idle.toss;
    if (tossed || t > 0) {
      const u = Math.max(0, Math.min(1, (t - 0.1) / 0.72));
      f.up = 4 * u * (1 - u) * (tossed ? 96 : 74);
      f.turn = u * (tossed ? 3 : 2);
    } else if (s.trick?.gun === 'twirl') f.turn = s.trickT * 3;
    else if (s.trick?.gun === 'juggle') {
      const u = Math.max(0, Math.min(1, (s.trickT - 0.05) / 0.85));
      f.up = Math.abs(Math.sin(u * Math.PI * 2)) * (u < 0.5 ? 72 : 112);
      f.turn = u * 5;
    } else if (s.trick?.gun === 'counter') {
      // Let go of right over the middle. It stays there, and goes around the other way.
      const out = Math.min(1, s.trickT / 0.16, (1 - s.trickT) / 0.18);
      const k = out * out * (3 - 2 * out);
      f.up = k * 46;
      f.mid = k;
      f.turn = -s.trickDir * Math.round(turnsOf(s.trick) * 2) * s.trickT;
    }
    return f;
  }

  /** Where around the body the weapon is held. */
  private carryAngle(s: SlimeRenderState): number {
    if (!s.onGround) return s.aimAngle;
    const down = Math.sin(s.aimAngle);
    if (down < Math.sin(LOWEST_CARRY)) return s.aimAngle;
    const side = Math.abs(Math.cos(s.aimAngle)) > 0.06 ? Math.cos(s.aimAngle) : s.facing;
    return side >= 0 ? LOWEST_CARRY : Math.PI - LOWEST_CARRY;
  }

  /** Feelings, idle habits and the way the body is held. */
  private live(dt: number, s: SlimeRenderState): void {
    const { idle, face, pose } = this;
    const threat = s.nearestEnemyX !== null && s.nearestEnemyY !== null;
    let moved = Math.abs(s.aimAngle - this.lastAim);
    if (moved > Math.PI) moved = TAU - moved;
    this.lastAim = s.aimAngle;
    this.aimIdle = moved > 0.004 || s.firing ? 0 : this.aimIdle + dt;
    const resting =
      this.aimIdle > 1.2 &&
      s.onGround &&
      Math.abs(s.vx) < 22 &&
      s.hurtAnim <= 0 &&
      !s.mood &&
      !s.trick &&
      !s.firing &&
      !s.sick &&
      s.y > FEAR_LINE &&
      (!threat || Math.hypot(s.nearestEnemyX! - s.x, s.nearestEnemyY! - s.y) > 175);
    const act = idle.act;
    const before = idle.t;
    idle.update(dt, resting);
    if (this === softSlime && sfx.isPlaying) {
      const from = idle.act === act ? before : 0;
      idleFoley(idle.act, from, idle.t, s.x);
      const now = (at: number) => from < at && idle.t >= at;
      // What comes out of him is the same slime as everything else, and lands where it lands.
      if (idle.act === 'spit' && now(0.55)) {
        slime.spawn(s.x + s.facing * 13, s.y + 5, s.facing * 330, -190, 4.4, -1, 1.7);
        for (let i = 0; i < 4; i++) slime.spawn(s.x + s.facing * 13, s.y + 5, s.facing * (190 + Math.random() * 210), -130 - Math.random() * 120, 1.2 + Math.random() * 1.3, -1, 1.2);
      } else if (idle.act === 'sneeze' && now(0.665)) {
        for (let i = 0; i < 13; i++) slime.spawn(s.x + s.facing * 12, s.y + 3, s.facing * (150 + Math.random() * 330), -40 - Math.random() * 190, 1 + Math.random() * 2.2, -1, 1.2);
      } else if (idle.act === 'bubble' && now(0.79)) {
        for (let i = 0; i < 9; i++) slime.spawn(s.x + s.facing * 15, s.y + 2, Math.cos(i * 0.7) * 150, Math.sin(i * 0.7) * 120 - 60, 1 + Math.random(), -1, 0.9);
      } else if (idle.act === 'burp' && now(0.5)) {
        for (let i = 0; i < 3; i++) slime.spawn(s.x + s.facing * 12, s.y + 6, s.facing * (60 + Math.random() * 90), -60 - Math.random() * 60, 1 + Math.random() * 1.2, -1, 1);
      }
    }
    pose.update(dt, s, idle.sway);

    let gx = s.facing * 0.72 + s.vx * 0.0011;
    let gy = s.vy * 0.0011;
    // The eyes are on the target. Only when nothing has happened for a while do they wander.
    if (s.aiming && !idle.looks) {
      gx = Math.cos(s.aimAngle);
      gy = Math.sin(s.aimAngle);
    } else if (s.y < FEAR_LINE) gy = -1;
    else if (s.grappleActive) {
      gx = (s.grappleX - s.x) * 0.012;
      gy = (s.grappleY - s.y) * 0.012;
    } else if (idle.looks) {
      gx = idle.gazeX;
      gy = idle.gazeY;
    } else if (threat) {
      gx = (s.nearestEnemyX! - s.x) * 0.0075;
      gy = (s.nearestEnemyY! - s.y) * 0.0085;
    }
    if (s.wallSlap && !s.aiming && !s.grappleActive && !threat && s.y > FEAR_LINE && !s.trick) {
      gx = Math.sign(s.wallSlap) * ((s.slapAge ?? 0) < .24 ? 1 : -.85);
      gy = Math.max(-.8, Math.min(.8, s.vy * .003));
    }
    const eye=s.looseEye;
    if(eye) {
      gx=(eye.x-s.x)/45;
      gy=(eye.y-s.y)/50;
    }
    const sore = this === softSlime && (this.wounds.smart > 0 || s.hp < 0.28);
    this.whims.update(dt, sore ? 'sore' : s.lean ? 'hang' : !s.onGround ? (s.vy < 0 ? 'up' : 'down') : Math.abs(s.vx) > 40 ? 'run' : 'still');
    // Over the edge there is only one place to look.
    if (s.lean) {
      gx = Math.sign(s.lean) * 0.8;
      gy = 0.35 + Math.abs(s.lean) * 0.65;
    }
    const whim = idle.act && !sore && !s.lean ? null : this.whims.mood;
    const mood = eye ? eye.phase==='mouth'?'sick':eye.phase==='spit'?'shock':'scared' : pickMood(s, sore || s.lean ? whim : (idle.mood ?? whim));
    if (face.current !== mood && this === softSlime && sfx.isPlaying && !idle.act && mood !== whim) sfx.react(mood, s.x);
    if (s.cloneGrudge !== undefined) {
      const age = s.cloneGrudge;
      this.sitterFace.update(dt, age < .17 ? 'wince' : age < .67 ? 'grit' : 'weary', 0, -.85, 2);
    }
    this.wounds.update(dt, this === softSlime ? s.hp : 1);
    face.sore = this.wounds.sore;
    face.speech = s.speech ?? null;
    face.update(dt, mood, gx, gy, s.hurtAnim > 0 || s.trick ? 2.4 : s.wallSlap ? 1.8 : 1);
  }

  drawSlimeBody(
    ctx: CanvasRenderingContext2D,
    s: SlimeRenderState,
    sw: ComputedSlimewareStats,
    time: number,
    isClone = false
  ): void {
    const gel = gelOf(s.species, s.skin);
    if (!isClone && s.grappleActive) this.drawLine(ctx, s, gel, time);
    else if (!isClone && s.cast! > 0) this.drawCast(ctx, s, gel);

    // 2. Laser sight of the smart optics
    if (!isClone && sw.hasLaserSight && s.hurtAnim <= 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 232, 255, 0.36)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = -time * 65;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + Math.cos(s.aimAngle) * 310, s.y + Math.sin(s.aimAngle) * 310);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 3. Smart-Grip IK Wall Tendrils when close to walls
    if (sw.hasIceGrip && (s.x - SHAFT_L < 60 || SHAFT_R - s.x < 60)) {
      ctx.save();
      ctx.strokeStyle = '#059669';
      ctx.lineWidth = 3;
      for (let i = -1; i <= 1; i++) {
        const wy = s.y + i * 15 + Math.sin(time * 8 + i) * 3.5;
        const wx = s.x - SHAFT_L < 60 ? SHAFT_L : SHAFT_R;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y + i * 5);
        ctx.quadraticCurveTo((s.x + wx) * 0.5, wy + 5, wx, wy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Orbital Saw-Drones & Katamari Scrap Ring
    if (sw.weaponKind === 'saw') {
      const bladeCount = isClone || s.missingBlade ? 2 : 3;
      for (let i = 0; i < bladeCount; i++) {
        const a = time * 6.5 + (i / bladeCount) * Math.PI * 2;
        drawSawBlade(ctx, s.x + Math.cos(a) * (s.r + 20), s.y + Math.sin(a) * (s.r + 20), 9, time * 18, '#2ef79f');
      }
    }

    if (!isClone && s.katamariStacks > 0) {
      for (let i = 0; i < s.katamariStacks; i++) {
        const a = -time * 4.2 + (i / s.katamariStacks) * Math.PI * 2;
        const rx = s.x + Math.cos(a) * (s.r + 13);
        const ry = s.y + Math.sin(a) * (s.r + 13);
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(a * 2);
        ctx.fillStyle = i % 2 === 0 ? '#fbbf24' : '#94a3b8';
        ctx.fillRect(-5, -4, 10, 8);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-5, -4, 10, 8);
        ctx.restore();
      }
    }

    // 5. Charged mirror shield
    if (!isClone && sw.hasMirrorShield && s.mirrorShieldReady) {
      ctx.save();
      ctx.translate(s.x, s.y);
      drawMirrorShield(ctx, s.r, '#e879f9', time);
      ctx.restore();
    }

    // 6. Crisp Aerodynamic Mach-Cone during Dash or Meteor Dive
    if (!isClone && (s.dashTimer > 0 || s.meteorSlamActive)) {
      const ang = s.meteorSlamActive ? Math.PI * 0.5 : Math.atan2(s.vy, s.vx);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(ang);
      ctx.strokeStyle = s.meteorSlamActive ? 'rgba(129,140,248,0.65)' : 'rgba(56,232,255,0.62)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(s.r + 6, 0);
      ctx.lineTo(-s.r - 18, -20);
      ctx.moveTo(s.r + 6, 0);
      ctx.lineTo(-s.r - 18, 20);
      ctx.stroke();
      ctx.restore();
    }

    // 7. Dynamic Performance Skill-Glow & Combo Bio-Lightning ("om man kör bra som fan"!)
    //    0% glow during normal play; gradually ignites an outer power-aura behind Vex's dark outline at high Combos / Fever.
    const skillGlow = Math.max(0, Math.min(1, s.skillGlow ?? (s.feverActive ? 1 : s.combo >= 4 ? (s.combo - 3) / 12 : 0)));
    if (!isClone && skillGlow > 0.02) {
      const auraCol =
        s.combo >= 14 || s.feverActive
          ? '251, 191, 36'
          : s.combo >= 9
          ? '56, 232, 255'
          : '46, 247, 159';
      const pulse = 0.88 + 0.12 * Math.sin(time * 14);
      const outerR = s.r + 10 + skillGlow * 18 * pulse;
      ctx.save();
      const ag = ctx.createRadialGradient(s.x, s.y, s.r * 0.82, s.x, s.y, outerR);
      ag.addColorStop(0, `rgba(${auraCol}, ${(0.34 * skillGlow).toFixed(3)})`);
      ag.addColorStop(0.55, `rgba(${auraCol}, ${(0.16 * skillGlow).toFixed(3)})`);
      ag.addColorStop(1, `rgba(${auraCol}, 0)`);
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(s.x, s.y, outerR, 0, Math.PI * 2);
      ctx.fill();

      // Rising plasma sparks outside Vex when popping off.
      const sparkCount = Math.floor(2 + skillGlow * 4);
      for (let m = 0; m < sparkCount; m++) {
        const ma = time * 4.2 + (m / sparkCount) * Math.PI * 2;
        const mr = s.r + 7 + ((time * 28 + m * 11) % (6 + skillGlow * 11));
        ctx.fillStyle = s.combo >= 14 || s.feverActive ? '#fde047' : '#6ee7b7';
        ctx.globalAlpha = 0.55 * skillGlow;
        ctx.beginPath();
        ctx.arc(s.x + Math.cos(ma) * mr, s.y + Math.sin(ma) * mr - 2, 1.8 + skillGlow * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (!isClone && (s.combo >= 6 || s.feverActive)) {
      const arcColor = s.combo >= 15 ? '#e879f9' : s.combo >= 10 || s.feverActive ? '#f59e0b' : '#38bdf8';
      const arcCount = s.combo >= 15 ? 4 : 2;
      ctx.save();
      ctx.strokeStyle = arcColor;
      ctx.lineWidth = 1.8;
      for (let a = 0; a < arcCount; a++) {
        const baseA = time * 5.5 + (a / arcCount) * Math.PI * 2;
        ctx.beginPath();
        for (let seg = 0; seg <= 4; seg++) {
          const sa = baseA + seg * 0.22;
          const jit = Math.sin(time * 36 + a * 7 + seg * 13) * 3.5;
          const rr = s.r + 6 + jit;
          const px = s.x + Math.cos(sa) * rr;
          const py = s.y + Math.sin(sa) * rr;
          if (seg === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // ---------------------------------------------------------------- Body
    const pose = this.pose;
    const grudge = isClone ? s.cloneGrudge : undefined;
    const face = grudge !== undefined ? this.sitterFace : this.face;
    ctx.save();
    if (isClone) ctx.globalAlpha = 0.78;
    // The body never flickers. That it hurt is seen in the eyes and in the face.

    ctx.translate(s.x, s.y);
    if (isClone) {
      const squash = grudge === undefined ? 0 : .42*Math.exp(-10*grudge)*Math.cos(25*grudge);
      ctx.scale(.78*(1+squash),.78/(1+squash));
    }

    // Thruster exhaust when dashing
    if (s.dashTimer > 0 || s.meteorSlamActive) {
      const plumeAng = s.meteorSlamActive ? -Math.PI / 2 : Math.atan2(-s.vy, -s.vx);
      ctx.save();
      ctx.rotate(plumeAng);
      const pg = ctx.createLinearGradient(s.r * 0.5, 0, s.r + 34, 0);
      pg.addColorStop(0, s.meteorSlamActive ? '#818cf8' : '#38bdf8');
      pg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.moveTo(s.r * 0.5, -10);
      ctx.lineTo(s.r + 36 + Math.sin(time * 48) * 7, 0);
      ctx.lineTo(s.r * 0.5, 10);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (!isClone) pose.bands(ctx, s.r, false);

    const { jelly, px, py } = this;
    const evo = Math.max(0, Math.min(4, s.evolutionTier || 0));
    const coreImp = slimeware.getEquipped('core');
    const wpnImp = slimeware.getEquipped('weapon');
    const thrImp = slimeware.getEquipped('thrusters');
    const memImp = slimeware.getEquipped('membrane');
    const optImp = slimeware.getEquipped('optics');
    const sideways = Math.cos(pose.twist);
    const upright = Math.cos(pose.tumble);

    let cHi = gel.hi;
    let cMid = gel.mid;
    let cDeep = gel.deep;
    let cOutline = gel.outline;
    let cRimIn = gel.rim;

    if (s.hurtAnim > 0) {
      cHi = '#fb7185'; cMid = '#be123c'; cDeep = '#4c0519'; cOutline = '#1f020a'; cRimIn = '#fda4af';
    } else if (s.meteorSlamActive) {
      cHi = '#818cf8'; cMid = '#4338ca'; cDeep = '#1e1b4b'; cOutline = '#0f0d26'; cRimIn = '#c7d2fe';
    } else if (s.feverActive) {
      cHi = '#fbbf24'; cOutline = '#1c1302'; cRimIn = '#fde047';
    } else if (sw.overclockPct > 0) {
      cHi = '#e879f9'; cDeep = '#2e1065'; cOutline = '#14052b'; cRimIn = '#f0abfc';
    }

    // The gel is a shape of its own in world axes. What sits on it follows its middle and its
    // proportions. What floats inside gives way less, so the face can still be read on a pancake.
    const { midX, midY, wide, tall } = jelly;
    const r = s.r / SIZE;
    const lean = -pose.shear;
    const onSkin = () => {
      ctx.translate(midX, midY);
      ctx.transform(1, 0, lean, 1, 0, 0);
      ctx.scale(wide * SIZE, tall * SIZE);
      ctx.rotate(pose.angle);
    };
    const inside = () => {
      ctx.translate(midX, midY);
      ctx.transform(1, 0, lean, 1, 0, 0);
      ctx.scale(Math.pow(wide, 0.6) * SIZE, Math.pow(tall, 0.68) * SIZE);
      ctx.rotate(pose.angle);
    };

    for (let i = 0; i < RING; i++) {
      const out = pose.strength > 0 ? pose.outline((i / RING) * TAU - pose.angle, s.vx, s.vy) * SIZE : 0;
      px[i] = jelly.x[i] + RING_COS[i] * out;
      py[i] = jelly.y[i] + RING_SIN[i] * out;
    }
    const tracePath = () => {
      ctx.beginPath();
      ctx.moveTo((px[RING - 1] + px[0]) * 0.5, (py[RING - 1] + py[0]) * 0.5);
      for (let i = 0; i < RING; i++) {
        const n = (i + 1) % RING;
        ctx.quadraticCurveTo(px[i], py[i], (px[i] + px[n]) * 0.5, (py[i] + py[n]) * 0.5);
      }
      ctx.closePath();
    };

    // Everything that grows out of the body is dark behind it first and in colour on top later,
    // so the outline runs around the whole shape and never across a joint.
    const carry = this.handAngle;
    const shoulder = jelly.reach(carry);
    const { handX, handY, free } = this;
    const handR = HAND_R;
    const grown = (extra: number, only: 'all' | 'front' | 'back' = 'all') => {
      ctx.beginPath();
      const takes = (back: boolean) => only === 'all' || (only === 'back') === back;
      if (takes(behind)) limb(
        ctx,
        midX + Math.cos(carry) * (shoulder - 7),
        midY + Math.sin(carry) * (shoulder - 7),
        6.6 + extra,
        handX,
        handY,
        handR * 0.82 + extra,
        3.9 + extra
      );
      if (isClone) return;
      if (takes(freeBehind)) {
      const from = jelly.reach(free.root);
      const cx = Math.cos(free.root);
      const cy = Math.sin(free.root);
      const long = Math.hypot(free.x, free.y) - from;
      // Stretched far, the arm gets thin in the middle, like gum.
      limb(ctx, midX + cx * (from - 7), midY + cy * (from - 7), 6.4 + extra, free.x, free.y, HAND_R * 0.8 + extra, Math.max(2.3, 4 - Math.max(0, long) * 0.1) + extra);
      }
      if (only === 'back') return;
      for (let i = 0; i < HANGING; i++) {
        const m = Math.min(1, jelly.dropSize[i]);
        if (m <= 0.05) continue;
        const a = jelly.dropRoot[i];
        // From a little inside the skin, so the joint is hidden.
        const x0 = jelly.skinX(a) - Math.cos(a) * 4;
        const y0 = jelly.skinY(a) - Math.sin(a) * 4;
        const long = Math.hypot(jelly.dropX[i] - x0, jelly.dropY[i] - y0);
        limb(
          ctx,
          x0,
          y0,
          2.4 + m * 3.6 + extra,
          jelly.dropX[i],
          jelly.dropY[i],
          1 + m * 2.5 + extra,
          Math.max(0.7, 2.6 - long * 0.08) + extra
        );
      }
    };
    const hug = this.hug(s);
    const rides = this.ride > 0.35 && s.trick !== null;
    const behind = (hug > 0.4 && sideways < -0.05) || (rides && this.gunDepth < -0.12);
    const freeBehind = !isClone && free.depth < -0.12;
    const gun = () => {
      const flight = this.gunFlight(s);
      // Nova has nothing to shoot with. The weapon points exactly where the shot goes, and is never upside down.
      ctx.save();
      ctx.translate(handX + (jelly.midX - handX) * flight.mid, handY + (jelly.midY - s.r * 0.5 - handY) * flight.mid - flight.up);
      if (hug > 0.4) ctx.scale(keepWide(sideways) * (Math.cos(s.aimAngle) < 0 ? -1 : 1), 1);
      else {
        if (rides) {
          // The weapon turns the way the whole body does.
          const turn = pose.angle - Math.round(pose.angle / TAU) * TAU;
          ctx.rotate(turn * this.ride);
          ctx.scale(1 + (keepWide(sideways) - 1) * this.ride, 1 + (keepWide(upright) - 1) * this.ride);
        }
        const show = s.stance && s.onGround ? along(STANCES[s.stance].show, s.stanceT ?? 0) * this.act : 0;
        if (show > 0.01) {
          // Held up for everyone to see.
          let to = (handX < 0 ? -Math.PI * 0.72 : -Math.PI * 0.28) - s.aimAngle;
          to -= Math.round(to / TAU) * TAU;
          ctx.rotate(to * show);
        }
        let points = s.aimAngle;
        if (rides) {
          const to = this.rideFrom - points;
          points += (to - Math.round(to / TAU) * TAU) * this.ride;
        }
        ctx.rotate(points);
        if (Math.cos(points) < 0) ctx.scale(1, -1);
      }
      if (flight.turn !== 0) ctx.rotate(-flight.turn * TAU);
      ctx.scale(WEAPON_SCALE, WEAPON_SCALE);
      ctx.translate(-GRIP_X, -GRIP_Y);
      if (!s.portrait && !s.bare && s.species !== 'nova') drawWeapon(ctx, sw.weaponKind, wpnImp.color, s.pistolMk || 1, evo, s.weaponRecoil * 0.5, time, fitOf(wpnImp.id));
      ctx.restore();
    };
    grown(1.7);
    ctx.fillStyle = cOutline;
    ctx.fill();
    if (behind || freeBehind) {
      // On the far side of the body right now, so all of it is painted before the body is.
      grown(0, 'back');
      ctx.fillStyle = cMid;
      ctx.fill();
      if (freeBehind) free.draw(ctx, free.x, free.y, cHi, cMid, cOutline);
      if (behind) {
        gun();
        if (hug <= 0.4) this.hand(ctx, handX, handY, handR, s.aimAngle, cHi, cMid, cOutline);
      }
    }

    ctx.save();
    onSkin();
    if (pose.twist !== 0 || pose.tumble !== 0) ctx.scale(keepWide(sideways), keepWide(upright));
    if (evo >= 2 || thrImp.id !== 'thr_naked') {
      const burn = s.dashTimer > 0 || s.meteorSlamActive ? 1 : s.onGround ? 0 : 0.6;
      drawThrusters(ctx, thrImp, r, evo, burn, time);
    }
    if (evo >= 3) drawCrest(ctx, r, evo, coreImp.color);
    ctx.restore();

    // Gel, lit from the top left: dark towards the skin, with light gathering at the far side.
    const paint = this.mix(ctx, r, cHi, cMid, cDeep, cRimIn);
    tracePath();
    ctx.save();
    ctx.translate(midX, midY);
    ctx.scale(wide * SIZE, tall * SIZE);
    ctx.save();
    ctx.globalAlpha *= 0.94;
    ctx.fillStyle = paint.base;
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = paint.through;
    ctx.fill();
    ctx.fillStyle = paint.top;
    ctx.fill();

    const pattern = s.skin && s.species !== 'nova' && s.hurtAnim <= 0 ? skinById(s.skin)?.pattern : '';
    if (pattern) {
      ctx.save();
      ctx.clip();
      ctx.rotate(pose.angle);
      drawPattern(ctx, pattern, r, time, gel);
      ctx.restore();
    }
    // Air bubbles drifting up through the gel.
    for (let b = 0; b < 5; b++) {
      const p = (time * (0.11 + b * 0.022) + b * 0.29) % 1;
      const bx = Math.sin(b * 2.6 + p * 4) * r * 0.58;
      const by = r * (0.66 - p * 1.3);
      ctx.fillStyle = rgba(cRimIn, 0.42 * Math.sin(p * Math.PI));
      ctx.beginPath();
      ctx.arc(bx, by, 0.8 + (b % 3) * 0.5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    onSkin();
    // From the second stage on, glowing veins show through.
    if (evo >= 2) {
      ctx.strokeStyle = evo >= 4 ? 'rgba(253,224,71,0.34)' : 'rgba(56,232,255,0.28)';
      ctx.lineWidth = 1.2;
      for (let v = 0; v < evo + 1; v++) {
        const va = (v / (evo + 1)) * TAU + time * 0.8;
        ctx.beginPath();
        ctx.moveTo(0, 2);
        ctx.quadraticCurveTo(
          Math.cos(va + 0.4) * r * 0.48,
          Math.sin(va + 0.4) * r * 0.48,
          Math.cos(va) * r * 0.78,
          Math.sin(va) * r * 0.78
        );
        ctx.stroke();
      }
    }
    if (memImp.id !== 'mem_naked') drawMembrane(ctx, memImp, r, time);
    if (sw.wetwareKind !== 'none') drawWetware(ctx, sw.wetwareKind, r, time);
    // Razor-Gel / Meteor Spikes on Membrane Rim
    if (sw.hasRazorGel || s.meteorSlamActive) {
      ctx.fillStyle = s.meteorSlamActive ? '#a5b4fc' : '#fb7185';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + time * 6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.15) * r, Math.sin(a - 0.15) * r);
        ctx.lineTo(Math.cos(a) * (r + 7.5), Math.sin(a) * (r + 7.5));
        ctx.lineTo(Math.cos(a + 0.15) * r, Math.sin(a + 0.15) * r);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();

    ctx.save();
    inside();
    // It floats inside the gel, so it circles the middle when the body turns.
    ctx.translate(
      Math.sin(pose.twist - s.facing * 0.78) * r * 0.6 + s.nucleusX * 0.5,
      Math.sin(pose.tumble + 0.82) * r * 0.6 + s.nucleusY * 0.5
    );
    drawCore(ctx, coreImp, evo, time, cDeep, cRimIn);
    ctx.restore();

    // Skin: a dark selective outline, then a wet rim that is bright towards the light and
    // where light leaves the body on the other side.
    tracePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = cOutline;
    ctx.stroke();
    grown(0, 'front');
    ctx.fillStyle = cMid;
    ctx.fill();
    tracePath();
    ctx.save();
    ctx.translate(midX, midY);
    ctx.scale(wide * SIZE, tall * SIZE);
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = paint.rim;
    ctx.stroke();

    // Wet highlights: a curved window reflection, a droplet and a soft bounce below. They slide a
    // little against the wobble, the way a reflection does.
    ctx.translate(jelly.midX * -0.12, 0);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.86)';
    ctx.lineWidth = r * 0.18;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.71, Math.PI * 1.12, Math.PI * 1.38);
    ctx.stroke();
    ctx.lineWidth = r * 0.13;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.71, Math.PI * 1.47, Math.PI * 1.49);
    ctx.stroke();
    ctx.strokeStyle = rgba(cRimIn, 0.55);
    ctx.lineWidth = r * 0.08;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, Math.PI * 0.08, Math.PI * 0.32);
    ctx.stroke();
    ctx.restore();
    if (!isClone) this.glints(ctx);
    if (!isClone && this === softSlime) {
      ctx.save();
      tracePath();
      ctx.clip();
      ctx.translate(midX, midY);
      ctx.scale(wide, tall);
      this.wounds.draw(ctx, s.r, cOutline, cRimIn);
      ctx.restore();
    }

    // Holding under the barrel, the free hand is behind the weapon.
    const steadies = free.gesture === 'steady';
    if (!isClone && steadies && !behind && !freeBehind) free.draw(ctx, free.x, free.y, cHi, cMid, cOutline);
    if (!behind) gun();
    if (!behind) this.hand(ctx, handX, handY, handR, s.aimAngle, cHi, cMid, cOutline);
    if (!isClone && !steadies && !freeBehind) free.draw(ctx, free.x, free.y, cHi, cMid, cOutline);

    // The face travels around the body in a twist or a tumble and is gone while it is behind.
    if (sideways * upright > 0.06) {
      const c = this.faceColors;
      const wild = s.feverActive || s.combo >= 5 || (s.trick !== null && s.trick.tier >= 2);
      c.skin = cMid;
      c.outline = cOutline;
      c.iris = wild ? '#d97706' : cMid;
      c.irisRight = !wild && optImp.id !== 'opt_naked' ? optImp.color : c.iris;
      c.rim = cRimIn;
      ctx.save();
      inside();
      ctx.translate(
        Math.sin(pose.twist) * r * 0.74 + s.nucleusX * 0.3,
        Math.sin(pose.tumble) * r * 0.74 + s.nucleusY * 0.3
      );
      if (pose.twist !== 0 || pose.tumble !== 0) ctx.scale(sideways, upright);
      if (s.wallSlap && !isClone && !s.looseEye && !s.trick && !s.firing && !s.aiming && !s.hurtAnim) {
        // The cheeks reach the wall after the skin, then rebound past centre.
        const t = s.slapAge ?? 0;
        const lag = Math.sin(t * 27) * Math.exp(-t * 8) * s.wallSlap;
        ctx.translate(lag * r * .26, 0);
        ctx.scale(1 - Math.abs(lag) * .24, 1 + Math.abs(lag) * .14);
      }
      face.draw(ctx, r, s.facing, c, evo >= 3 ? coreImp.color : null,!!s.looseEye);
      if (!s.looseEye && optImp.id !== 'opt_naked' && face.value('pinch') < 0.45) drawOptic(ctx, optImp, r * 0.35, -5.2, time);
      ctx.restore();
    }

    if (!isClone) {
      pose.bands(ctx, s.r, true);
      this.drawIdleThings(ctx, s, gel, time);
    }
    ctx.restore(); // place in the world
  }

  private paint: {
    ctx: CanvasRenderingContext2D;
    key: string;
    base: CanvasGradient;
    through: CanvasGradient;
    top: CanvasGradient;
    rim: CanvasGradient;
  } | null = null;

  /** The gradients of the gel. They only change with the colours, so they are kept. */
  private mix(ctx: CanvasRenderingContext2D, r: number, hi: string, mid: string, deep: string, rimIn: string) {
    const key = `${r}${hi}${mid}${deep}${rimIn}`;
    if (this.paint && this.paint.ctx === ctx && this.paint.key === key) return this.paint;
    const base = ctx.createRadialGradient(0, r * 0.1, r * 0.1, 0, 0, r + 4);
    base.addColorStop(0, mid);
    base.addColorStop(0.62, mid);
    base.addColorStop(1, deep);
    const through = ctx.createRadialGradient(r * 0.28, r * 0.72, 0, r * 0.2, r * 0.5, r * 0.95);
    through.addColorStop(0, rgba(hi, 0.95));
    through.addColorStop(0.5, rgba(hi, 0.34));
    through.addColorStop(1, rgba(hi, 0));
    const top = ctx.createRadialGradient(-r * 0.4, -r * 0.62, 0, -r * 0.3, -r * 0.45, r * 0.9);
    top.addColorStop(0, rgba(rimIn, 0.6));
    top.addColorStop(1, rgba(rimIn, 0));
    const rim = ctx.createLinearGradient(-r * 0.8, -r * 0.9, r * 0.8, r * 0.9);
    rim.addColorStop(0, rimIn);
    rim.addColorStop(0.42, rgba(hi, 0.5));
    rim.addColorStop(0.62, rgba(hi, 0.4));
    rim.addColorStop(1, rimIn);
    return (this.paint = { ctx, key, base, through, top, rim });
  }

  /** A point of light on every hanging drop. */
  private glints(ctx: CanvasRenderingContext2D): void {
    const { jelly } = this;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    for (let i = 0; i < HANGING; i++) {
      const m = Math.min(1, jelly.dropSize[i]);
      if (m < 0.35) continue;
      const r = 0.5 + m * 0.6;
      const x = jelly.dropX[i] - m * 1.1;
      const y = jelly.dropY[i] - m * 1.1;
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, TAU);
    }
    ctx.fill();
  }

  /** A fist of gel around the grip, with three soft fingers on the near side. */
  private hand(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    aim: number,
    hi: string,
    mid: string,
    outline: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(aim);
    if (Math.cos(aim) < 0) ctx.scale(1, -1);
    for (let pass = 0; pass < 2; pass++) {
      const e = pass === 0 ? 1.5 : 0;
      ctx.fillStyle = pass === 0 ? outline : mid;
      ctx.beginPath();
      ctx.ellipse(-0.6, 1.4, r * 0.92 + e, r + e, 0, 0, TAU);
      for (let i = 0; i < 3; i++) {
        const fy = -1.4 + i * 2.7;
        ctx.moveTo(4 + e, fy);
        ctx.ellipse(1.7, fy, 2.7 + e, 1.45 + e, 0, 0, TAU);
      }
      ctx.fill();
    }
    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let i = 0; i < 2; i++) {
      ctx.moveTo(0.6, -0.05 + i * 2.7);
      ctx.lineTo(4, -0.05 + i * 2.7);
    }
    ctx.stroke();
    ctx.fillStyle = hi;
    ctx.beginPath();
    ctx.ellipse(-1.5, 3.1, r * 0.46, r * 0.34, 0.3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(-2, -1.4, 1.3, 0.9, -0.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /** The gel line: thin where it is stretched, thick where it holds on. */
  /** Out like a tongue, and then it hangs, thinks better of it and snaps back. */
  private drawCast(ctx: CanvasRenderingContext2D, s: SlimeRenderState, gel: GelPalette): void {
    const left = s.cast!;
    const out = left > 0.7 ? 1 - ((left - 0.7) / 0.3) ** 2 : (left / 0.7) ** 1.6;
    if (out < 0.04) return;
    const hx = s.x + this.free.x;
    const hy = s.y + this.free.y;
    const slack = left > 0.7 ? 0 : (0.7 - left) * 150 * out;
    const tx = s.x + s.castX! * out;
    const ty = s.y + s.castY! * out + slack * 0.5;
    const mx = (hx + tx) / 2;
    const my = (hy + ty) / 2 + slack;
    const thick = W < H ? 1.5 : 1.15;
    ctx.save();
    ctx.lineCap = 'round';
    for (const [w, c] of [[8.6 * thick, gel.outline], [5 * thick, gel.hi], [1.5 * thick, rgba(gel.rim, 0.95)]] as const) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.quadraticCurveTo(mx, my, tx, ty);
      ctx.stroke();
    }
    // The sticky end.
    ctx.beginPath();
    ctx.arc(tx, ty, 6.5 * thick, 0, TAU);
    ctx.fillStyle = gel.hi;
    ctx.fill();
    ctx.lineWidth = 1.8 * thick;
    ctx.strokeStyle = gel.outline;
    ctx.stroke();
    ctx.restore();
  }

  /** The middle of the line, whipping or tight, as a path. */
  private along(ctx: CanvasRenderingContext2D, hx: number, hy: number, dx: number, dy: number, nx: number, ny: number, reach: number, whip: number, time: number): void {
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    const steps = whip < 0.5 ? 1 : 12;
    for (let k = 1; k <= steps; k++) {
      const t = (k / steps) * reach;
      const off = steps > 1 ? Math.sin(t * 13 - time * 40) * whip * Math.sin(t * Math.PI) : 0;
      ctx.lineTo(hx + dx * t + nx * off, hy + dy * t + ny * off);
    }
  }

  /** What the skill tree and the gene lab have made of it: strands wound around it, and light that runs along them. */
  private braid(ctx: CanvasRenderingContext2D, hx: number, hy: number, dx: number, dy: number, nx: number, ny: number, reach: number, len: number, wide: number, thick: number, time: number, ink: string, tier: number): void {
    const turns = Math.max(2, Math.round(len / 34)) * Math.PI, steps = Math.min(40, Math.max(10, Math.round(len / 7)));
    ctx.lineWidth = (tier > 3 ? 2 : 1.6) * thick;
    for (let strand = 0; strand < (tier > 2 ? 2 : 1); strand++) {
      ctx.strokeStyle = strand ? '#fffbe6' : ink;
      ctx.beginPath();
      for (let k = 0; k <= steps; k++) {
        const t = (k / steps) * reach, off = Math.sin(t * turns + strand * Math.PI - time * 3) * wide;
        if (k) ctx.lineTo(hx + dx * t + nx * off, hy + dy * t + ny * off);
        else ctx.moveTo(hx + nx * off, hy + ny * off);
      }
      ctx.stroke();
    }
    if (tier < 3) return;
    ctx.fillStyle = tier > 3 ? '#ffe28a' : '#ffffff';
    for (let i = 0; i < 2; i++) {
      const t = (time * 1.4 + i * 0.5) % 1, size = Math.sin(t * Math.PI) * (tier > 3 ? 3.6 : 2.6) * thick;
      if (t > reach) continue;
      ctx.beginPath();
      ctx.arc(hx + dx * (1 - t), hy + dy * (1 - t), size, 0, TAU);
      ctx.fill();
    }
  }

  private drawLine(ctx: CanvasRenderingContext2D, s: SlimeRenderState, gel: GelPalette, time: number): void {
    // From the hand, not from the belly.
    const lost = !Number.isFinite(this.free.x + this.free.y);
    const hx = s.x + (lost ? 0 : this.free.x);
    const hy = s.y + (lost ? 0 : this.free.y);
    const dx = s.grappleX - hx;
    const dy = s.grappleY - hy;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const age = this.pose.lineAge;
    const body = s.perfectWindow ? '#ffca32' : gel.hi;
    const rim = s.perfectWindow ? '#fffbd1' : gel.rim;
    // It shoots out, whips, and then snaps tight.
    const reach = Math.min(1, 0.4 + age / 0.06);
    const whip = Math.exp(-age * 11) * 20;
    // On an upright phone the whole shaft is drawn small, and the line still has to be the clearest thing in it.
    const thick = W < H ? 1.5 : 1.15;
    const thin = (2 + Math.max(0, 2 - len * 0.007)) * thick;
    const tier = s.lineTier ?? 0, ink = s.lineInk ?? rim;
    const steps = 12;
    ctx.save();
    ctx.lineJoin = ctx.lineCap = 'round';
    if (tier > 2) {
      // The finest ones have a light of their own.
      this.along(ctx, hx, hy, dx, dy, nx, ny, reach, whip, time);
      ctx.strokeStyle = rgba(ink, 0.13 + 0.05 * Math.sin(time * 7));
      ctx.lineWidth = thin * 2 + 11 * thick;
      ctx.stroke();
    }
    ctx.beginPath();
    for (let side = 1; side >= -1; side -= 2) {
      for (let k = 0; k <= steps; k++) {
        const t = ((side > 0 ? k : steps - k) / steps) * reach;
        const ends = (2 * t - 1) * (2 * t - 1);
        const w = (thin + ends * ends * 4.4) * side;
        const off = Math.sin(t * 13 - time * 40) * whip * Math.sin(t * Math.PI) + w;
        const px = hx + dx * t + nx * off;
        const py = hy + dy * t + ny * off;
        if (side > 0 && k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
    }
    ctx.closePath();
    ctx.strokeStyle = gel.outline;
    ctx.lineWidth = 3.6 * thick;
    ctx.stroke();
    ctx.fillStyle = body;
    ctx.fill();
    this.along(ctx, hx, hy, dx, dy, nx, ny, reach, whip, time);
    ctx.strokeStyle = rgba(rim, 0.95);
    ctx.lineWidth = 1.5 * thick;
    ctx.stroke();
    if (tier > 1 && whip < 6) this.braid(ctx, hx, hy, dx, dy, nx, ny, reach, len, thin + 1.6 * thick, thick, time, ink, tier);

    if (reach >= 1) {
      // Drops run down the line, and a splat holds it to the anchor.
      const tilt = Math.atan2(dy, dx);
      const stretch = Math.abs(this.beads.speed) / 185;
      const beads = tier > 0 ? 3 : 2;
      for (let i = 0; i < beads; i++) {
        const t = (this.beads.phase + i / beads) % 1;
        const bend = Math.sin(t * 13 - time * 40) * whip * Math.sin(t * Math.PI);
        const x = hx + dx * t + nx * bend;
        const y = hy + dy * t + ny * bend + 1.5 * nx * nx;
        // Blend into the hand and the anchor instead of popping at either end.
        const size = Math.min(1, 10 * t, 10 * (1 - t)) * (i ? .84 : 1);
        ctx.beginPath();
        ctx.ellipse(x,y,(4.6 + stretch * 2.2)*size,(4.3 - stretch)*size,tilt,0,TAU);
        ctx.fillStyle = body;
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(x-.6*size,y-1.2*size,2.1*size,1.15*size,tilt,0,TAU);
        ctx.fillStyle = rim;
        ctx.fill();
      }
      // A single star on the strand echoes the touch button, even with no HUD.
      if (s.perfectWindow) {
        const t = Math.min(.55, 62 / len);
        const offset = Math.sin(t * 13 - time * 40) * whip * Math.sin(t * Math.PI);
        const x = hx + dx*t + nx*offset;
        const y = hy + dy*t + ny*offset;
        ctx.beginPath();
        ctx.moveTo(x,y-11);
        ctx.lineTo(x+3,y-3);
        ctx.lineTo(x+10,y);
        ctx.lineTo(x+3,y+3);
        ctx.lineTo(x,y+11);
        ctx.lineTo(x-3,y+3);
        ctx.lineTo(x-10,y);
        ctx.lineTo(x-3,y-3);
        ctx.closePath();
        ctx.strokeStyle = '#67280b';
        ctx.lineWidth = 2.6;
        ctx.stroke();
        ctx.fillStyle = '#fff491';
        ctx.fill();
      }
      ctx.fillStyle = gel.outline;
      for (let pass = 0; pass < 2; pass++) {
        const grow = pass === 0 ? 1.4 : 0;
        ctx.beginPath();
        ctx.arc(s.grappleX, s.grappleY, 5.6 + grow, 0, TAU);
        for (let i = 0; i < 5; i++) {
          const a = i * 1.26 + 0.4;
          const d = 6.4 + (i % 2) * 2.4;
          ctx.moveTo(s.grappleX + Math.cos(a) * d, s.grappleY + Math.sin(a) * d);
          ctx.arc(s.grappleX + Math.cos(a) * d, s.grappleY + Math.sin(a) * d, 2.7 - (i % 3) * 0.5 + grow, 0, TAU);
        }
        ctx.fill();
        ctx.fillStyle = body;
      }
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(s.grappleX - 1.8, s.grappleY - 2, 1.5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Notes, sleepy z:s and the gel bubble. */
  private drawIdleThings(
    ctx: CanvasRenderingContext2D,
    s: SlimeRenderState,
    gel: GelPalette,
    time: number
  ): void {
    const { idle } = this;
    if (!idle.act) return;
    const top = this.jelly.skinY(-Math.PI / 2);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (idle.act === 'hum' || (idle.act === 'doze' && idle.t > 0.1)) {
      const note = idle.act === 'hum';
      for (let i = 0; i < 3; i++) {
        const t = (time * (note ? 0.62 : 0.4) + i / 3) % 1;
        const size = note ? 1 : 0.55 + t * 0.75;
        ctx.save();
        ctx.globalAlpha *= Math.sin(t * Math.PI);
        ctx.translate(s.facing * (s.r * 0.6 + t * 17 + Math.sin(t * 7 + i) * 4), top + 8 - t * 30);
        ctx.rotate(Math.sin(t * 6 + i * 2) * 0.25);
        ctx.scale(size, size);
        ctx.beginPath();
        if (note) {
          ctx.moveTo(2.4, 4);
          ctx.lineTo(2.4, -6);
          ctx.quadraticCurveTo(3, -3, 6.6, -2.6);
        } else {
          ctx.moveTo(-4, -4.4);
          ctx.lineTo(4, -4.4);
          ctx.lineTo(-4, 4.4);
          ctx.lineTo(4, 4.4);
        }
        ctx.strokeStyle = gel.outline;
        ctx.lineWidth = 4.6;
        ctx.stroke();
        ctx.strokeStyle = gel.rim;
        ctx.lineWidth = 2.1;
        ctx.stroke();
        if (note) {
          ctx.fillStyle = gel.rim;
          ctx.beginPath();
          ctx.ellipse(0, 4.4, 3.1, 2.3, -0.35, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
    } else if (idle.bubble > 0) {
      const b = idle.bubble;
      const x = s.facing * 3;
      const y = 9.5;
      if (b <= 1) {
        const br = 1 + b * 14;
        const cx = x + s.facing * br * 0.86;
        const cy = y - br * 0.2;
        ctx.fillStyle = rgba(gel.hi, 0.34);
        ctx.strokeStyle = gel.rim;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(cx, cy, br, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = Math.max(0.8, br * 0.14);
        ctx.beginPath();
        ctx.arc(cx, cy, br * 0.68, Math.PI * 1.1, Math.PI * 1.42);
        ctx.stroke();
      } else {
        const t = b - 1;
        ctx.globalAlpha *= 1 - t;
        ctx.strokeStyle = gel.rim;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU;
          const d = 12 + t * 13;
          ctx.moveTo(x + s.facing * 12 + Math.cos(a) * d, y - 4 + Math.sin(a) * d);
          ctx.lineTo(x + s.facing * 12 + Math.cos(a) * (d + 5 * (1 - t)), y - 4 + Math.sin(a) * (d + 5 * (1 - t)));
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

/** Gear turned edge-on keeps a little width, so it never flickers out of sight. */
const SPUN: [number, number, number] = [0, 0, 0];
const keepWide = (c: number) => (c < 0 ? Math.min(-0.16, c) : Math.max(0.16, c));

export const softSlime = new SoftBodySlimeRenderer();
