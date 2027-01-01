import { TAU } from './shared';

/**
 * Vex's face as a rig. Every expression is a set of numbers, and springs carry the face from one to
 * the next, so any expression can turn into any other without a cut.
 */
const KEYS = [
  'brow', // how visible the brows are
  'tilt', // 1 angry, -1 worried
  'raise', // brows up
  'arch', // one brow higher than the other
  'lid', // upper lid down
  'squint', // lower lid up, the happy kind
  'wink', // shuts the eye away from the target
  'eye', // eye size
  'pupil', // pupil size
  'width', // mouth
  'open',
  'smile', // 1 smile, -1 frown
  'skew', // smirk
  'round', // o-shaped rather than smile-shaped
  'teeth',
  'tongue',
  'wave', // wobbly mouth
  'blush',
  'sweat',
  'tear',
  'star', // stars in the eyes
  'dizzy', // spirals in the eyes
  'pinch', // > <
  'heart', // hearts in the eyes
  'coin', // coins in the eyes
  'cross', // both eyes on the nose
  'cheeks', // puffed out, holding the breath
  'lick', // the tongue hangs out of a corner
] as const;
type Key = (typeof KEYS)[number];
const K = Object.fromEntries(KEYS.map((k, i) => [k, i])) as Record<Key, number>;

const REST: Partial<Record<Key, number>> = { eye: 1, pupil: 1, width: 1, smile: 0.75 };
const mood = (m: Partial<Record<Key, number>>): Float32Array =>
  Float32Array.from(KEYS, (k) => m[k] ?? REST[k] ?? 0);

export const MOODS = {
  calm: mood({}),
  menace: mood({ brow: 1, arch: 1, wink: 1, eye: 1.18, pupil: 0.65, blush: 0.9, teeth: 1, open: 0.72, width: 1.5, smile: 1, skew: 0.7, lick: 0.7 }),
  content: mood({ squint: 0.3, smile: 1, blush: 0.35 }),
  happy: mood({ squint: 1, smile: 1, open: 0.5, width: 1.1, blush: 0.55, tongue: 0.5 }),
  joy: mood({ brow: 0.7, raise: 0.6, eye: 1.1, smile: 1, open: 0.8, width: 1.2, tongue: 0.9 }),
  whee: mood({ brow: 0.6, raise: 0.8, eye: 1.12, squint: 0.2, smile: 1, open: 1.05, width: 1.25, tongue: 1, teeth: 0.4 }),
  stars: mood({ brow: 0.6, raise: 0.9, eye: 1.24, star: 1, smile: 1, open: 0.75, width: 1.2, teeth: 0.45, blush: 0.4 }),
  triumph: mood({ squint: 1, smile: 1, open: 1, width: 1.35, teeth: 0.45, tongue: 0.7, blush: 0.6 }),
  cocky: mood({ brow: 0.7, tilt: 0.35, lid: 0.12, smile: 1, open: 0.42, width: 1.2, teeth: 0.6, skew: 0.35 }),
  cool: mood({ brow: 0.9, raise: 0.1, arch: 0.8, lid: 0.44, smile: 0.7, width: 1.05, skew: 1 }),
  fierce: mood({ brow: 1, tilt: 0.95, lid: 0.24, smile: 0.9, open: 0.55, width: 1.3, teeth: 0.55, pupil: 0.85 }),
  aim: mood({ brow: 1, tilt: 0.65, lid: 0.14, wink: 1, smile: 0.25, width: 0.85, skew: 0.8, pupil: 0.8 }),
  focus: mood({ brow: 0.8, tilt: 0.5, lid: 0.2, smile: 0.2, width: 0.75 }),
  grit: mood({ brow: 1, tilt: 0.85, lid: 0.28, squint: 0.26, teeth: 1, open: 0.52, smile: 0, width: 1.2, pupil: 0.85 }),
  strain: mood({ brow: 0.8, tilt: 0.4, squint: 0.85, lid: 0.2, teeth: 1, open: 0.32, smile: 0.35, width: 0.95 }),
  wow: mood({ brow: 0.9, raise: 1, eye: 1.2, pupil: 0.75, smile: 0, open: 0.55, width: 0.6, round: 1 }),
  falling: mood({ brow: 0.8, raise: 0.9, eye: 1.2, pupil: 0.62, smile: -0.2, open: 0.9, width: 0.85, round: 0.85, sweat: 0.4 }),
  scared: mood({ brow: 1, raise: 1, tilt: -0.9, eye: 1.26, pupil: 0.45, smile: -0.4, width: 1.05, wave: 1, sweat: 1 }),
  hurt: mood({ brow: 1, tilt: 0.5, pinch: 1, smile: -0.8, open: 0.8, width: 1.1, teeth: 0.5, tear: 0.4 }),
  dizzy: mood({ brow: 0.6, tilt: -0.6, eye: 1.12, dizzy: 1, smile: -0.2, wave: 1, width: 0.95, sweat: 0.5 }),
  weary: mood({ brow: 0.9, tilt: -0.75, lid: 0.4, smile: -0.55, open: 0.22, width: 0.72, sweat: 0.85 }),
  sick: mood({ brow: 0.8, tilt: -0.5, lid: 0.34, smile: -0.5, wave: 1, width: 1 }),
  curious: mood({ brow: 0.8, raise: 0.5, arch: 0.9, eye: 1.06, pupil: 1.08, smile: 0.25, width: 0.6, skew: 0.4 }),
  yawn: mood({ brow: 0.6, raise: 0.5, lid: 0.62, squint: 0.34, open: 1.3, round: 1, width: 0.95, smile: 0, tongue: 0.7, tear: 0.4 }),
  sleepy: mood({ lid: 0.58, smile: 0.25, width: 0.7 }),
  doze: mood({ lid: 1, smile: 0.35, width: 0.55, blush: 0.2 }),
  whistle: mood({ squint: 0.95, open: 0.24, round: 1, smile: 0, width: 0.4, blush: 0.35 }),
  proud: mood({ brow: 0.8, raise: 0.8, squint: 1, smile: 1, width: 1.15, skew: 0.35, blush: 0.45 }),
  cheeky: mood({ brow: 0.6, arch: 0.7, wink: 1, smile: 1, open: 0.3, width: 1.05, lick: 1, blush: 0.3 }),
  evil: mood({ brow: 1, tilt: 1, lid: 0.32, pupil: 0.62, smile: 1, open: 0.72, width: 1.5, teeth: 1 }),
  crosseyed: mood({ brow: 0.7, raise: 0.5, tilt: -0.3, eye: 1.2, pupil: 0.8, cross: 1, smile: -0.1, open: 0.3, width: 0.85, lick: 0.9 }),
  love: mood({ brow: 0.5, raise: 0.8, eye: 1.2, heart: 1, smile: 1, open: 0.55, width: 1.1, tongue: 0.8, blush: 0.9 }),
  rich: mood({ brow: 0.7, raise: 1, eye: 1.24, coin: 1, smile: 1, open: 0.85, width: 1.3, teeth: 0.45, tongue: 0.6 }),
  rush: mood({ brow: 1, raise: 0.9, tilt: 0.2, eye: 1.08, pupil: 0.66, squint: 0.3, smile: 0.8, open: 1.05, width: 1.58, teeth: 0.5, tear: 0.6 }),
  puffed: mood({ brow: 0.8, raise: 0.7, tilt: -0.2, eye: 1.16, pupil: 0.78, cheeks: 1, smile: 0, width: 0.34 }),
  shiver: mood({ brow: 0.9, tilt: -0.85, lid: 0.16, pupil: 0.7, smile: -0.1, open: 0.3, width: 0.85, teeth: 1 }),
  angry: mood({ brow: 1, tilt: 1, lid: 0.3, pupil: 0.8, smile: -0.7, open: 0.34, width: 1.05, teeth: 1, blush: 0.4 }),
  shock: mood({ brow: 1, raise: 1, eye: 1.34, pupil: 0.4, smile: 0, open: 1.35, round: 0.85, width: 0.8 }),
  sob: mood({ brow: 1, tilt: -1, squint: 0.45, eye: 1.05, smile: -1, open: 0.6, width: 1, tear: 1 }),
  dazed: mood({ brow: 0.7, raise: 0.4, tilt: -0.5, eye: 1.14, dizzy: 1, smile: 0.1, open: 0.34, width: 0.95, lick: 1, sweat: 0.6 }),
  wince: mood({ brow: 1, tilt: -0.6, wink: 1, squint: 0.55, teeth: 1, open: 0.42, smile: -0.35, width: 1.15, tear: 0.5 }),
  phew: mood({ brow: 0.8, raise: 0.7, tilt: -0.35, squint: 0.96, open: 0.42, round: 1, smile: 0, width: 0.5, sweat: 1, blush: 0.4 }),
  smug: mood({ brow: 1, raise: 0.35, arch: 1, lid: 0.5, smile: 1, open: 0.2, width: 1.35, teeth: 0.7, skew: 0.8, blush: 0.25 }),
  starry: mood({ brow: 0.8, raise: 1, eye: 1.36, star: 1, smile: 0.5, open: 1.2, round: 0.5, width: 1.1, tongue: 0.6, blush: 0.6 }),
  goofy: mood({ brow: 0.7, raise: 0.9, arch: 0.6, eye: 1.26, pupil: 0.85, cross: 1, smile: 1, open: 0.6, width: 1.45, teeth: 1, blush: 0.5 }),
  bliss: mood({ brow: 0.5, raise: 0.8, squint: 1, smile: 1, open: 0.7, width: 1.25, tongue: 0.9, lick: 0.7, blush: 1 }),
  rage: mood({ brow: 1, tilt: 1, eye: 1.14, pupil: 0.44, smile: -0.7, open: 0.95, width: 1.4, teeth: 1, blush: 1, sweat: 0.3 }),
  brave: mood({ brow: 1, tilt: -0.85, squint: 0.4, smile: 0.85, open: 0.28, width: 1.15, teeth: 1, wave: 0.35, tear: 1 }),
  panic: mood({ brow: 1, raise: 1, tilt: -1, eye: 1.4, pupil: 0.32, smile: -0.5, open: 1.1, width: 1.25, teeth: 0.7, sweat: 1, tear: 0.5 }),
  yuck: mood({ brow: 1, arch: 1, tilt: 0.2, lid: 0.3, wink: 0.55, smile: -0.9, open: 0.2, width: 1.1, lick: 1 }),
  sly: mood({ brow: 1, arch: 0.85, lid: 0.42, pupil: 0.72, smile: 1, open: 0.18, width: 1.3, teeth: 0.55, skew: 1 }),
  yum: mood({ brow: 0.5, raise: 0.6, squint: 0.35, smile: 1, width: 1.1, lick: 1, blush: 0.4 }),
} satisfies Record<string, Float32Array>;
export type Mood = keyof typeof MOODS;

export interface FaceColors {
  skin: string;
  outline: string;
  iris: string;
  /** Colour of the eye with the optic implant, if there is one. */
  irisRight: string;
  rim: string;
}

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const INK = '#021c15';
const EYE_Y = -5.2;

export class VexFace {
  current: Mood = 'calm';
  private at = Float32Array.from(MOODS.calm);
  private speed = new Float32Array(KEYS.length);
  private gazeX = 0;
  private gazeY = 0;
  /** How bloodshot the eyes are, 0..1. */
  sore = 0;
  private blink = 0;
  private blinkIn = 2;
  private time = 0;
  private puffAge = 1;

  /** Set while Vex says something: the mouth follows the voice, and the rest of the face keeps the mood. */
  speech: { open: number; wide: number } | null = null;
  private said = 0;
  private saidOpen = 0;
  private saidWide = 1;

  /** `gazeX`/`gazeY` are -1..1. A stiffer `snap` makes the change more sudden. */
  update(dt: number, next: Mood, gazeX: number, gazeY: number, snap = 1): void {
    this.puffAge = next === 'puffed' ? (this.current === next ? this.puffAge + dt : 0) : 1;
    this.current = next;
    this.time += dt;
    const to = MOODS[next];
    const k = 430 * snap;
    const c = 28 * Math.sqrt(snap);
    for (let i = 0; i < to.length; i++) {
      this.speed[i] += ((to[i] - this.at[i]) * k - this.speed[i] * c) * dt;
      this.at[i] += this.speed[i] * dt;
    }
    const sp = this.speech;
    this.said += ((sp ? 1 : 0) - this.said) * (1 - Math.exp(-dt * 13));
    this.saidOpen += ((sp?.open ?? 0) - this.saidOpen) * (1 - Math.exp(-dt * ((sp?.open ?? 0) > this.saidOpen ? 38 : 21)));
    this.saidWide += ((sp?.wide ?? 1) - this.saidWide) * (1 - Math.exp(-dt * 16));
    // Eyes jump to a new point and rest there, they do not slide.
    const quick = 1 - Math.exp(-dt * 26);
    this.gazeX += (clamp(gazeX, -1, 1) - this.gazeX) * quick;
    this.gazeY += (clamp(gazeY, -1, 1) - this.gazeY) * quick;

    this.blinkIn -= dt;
    // One blink in five comes as a pair.
    if (this.blinkIn <= 0) this.blinkIn = Math.random() < 0.2 ? 0.24 : 1.9 + Math.random() * 3.2;
    this.blink = this.blinkIn < 0.13 ? Math.sin((this.blinkIn / 0.13) * Math.PI) : 0;
  }

  /** Straight to an expression, for a first frame or a still picture. */
  set(next: Mood): void {
    this.current = next;
    this.at.set(MOODS[next]);
    this.speed.fill(0);
    this.blink = 0;
  }

  value(key: Key): number {
    return this.at[K[key]];
  }

  /** Draws around (0, 0), the middle of the body, facing the viewer. */
  draw(ctx: CanvasRenderingContext2D, r: number, facing: number, col: FaceColors, ridge: string | null, loose=false): void {
    const v = this.at;
    const span = r * 0.35;
    const lookX = this.gazeX * 5;
    const lookY = this.gazeY * 4.5;
    ctx.save();
    ctx.translate(lookX * 0.86, lookY * 0.86);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const blush = clamp(v[K.blush], 0, 1);
    if (blush > 0.03) {
      ctx.fillStyle = `rgba(255, 138, 150, ${(blush * 0.85).toFixed(3)})`;
      for (const side of SIDES) {
        ctx.beginPath();
        ctx.ellipse(side * (span + 5.4), 2.9, 2.7, 1.6, 0, 0, TAU);
        ctx.fill();
      }
    }

    // The eye that winks is the one away from where Vex is looking.
    for (const side of SIDES) {
      if (loose && side===1) {
        ctx.beginPath();
        ctx.ellipse(span,EYE_Y,5.6,4.7,0,0,TAU);
        ctx.fillStyle='#061d27';
        ctx.fill();
        ctx.strokeStyle='#94ffda';
        ctx.lineWidth=1.25;
        ctx.stroke();
      } else this.eye(ctx, side, side * span, lookX, lookY, side === -facing, col);
    }
    this.brows(ctx, span, ridge, facing);
    this.mouth(ctx, facing);
    this.lick(ctx, facing);
    this.drops(ctx, span);
    ctx.restore();
  }

  private eye(
    ctx: CanvasRenderingContext2D,
    side: number,
    x: number,
    lookX: number,
    lookY: number,
    winks: boolean,
    col: FaceColors
  ): void {
    const v = this.at;
    const size = clamp(v[K.eye], 0.6, 1.4);
    const pinch = v[K.pinch];
    if (pinch > 0.45) {
      // Squeezed shut: > <
      const w = 4.4 * pinch;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x + side * w * 0.7, EYE_Y - w * 0.72);
      ctx.lineTo(x - side * w * 0.75, EYE_Y);
      ctx.lineTo(x + side * w * 0.7, EYE_Y + w * 0.72);
      ctx.stroke();
      return;
    }
    const wink = winks ? clamp(v[K.wink], 0, 1) : 0;
    const lid = clamp(Math.max(v[K.lid], this.blink, wink * 0.62), 0, 1);
    const squint = clamp(Math.max(v[K.squint], wink * 0.5), 0, 1);
    const rx = 4.7 * size;
    const ry = 5.7 * size;

    if (lid + squint > 0.93) {
      // Shut. Pulled up from below it is a happy arch, closed from above it rests.
      const arch = squint > lid ? -3.6 * squint : 1.7;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      const y = EYE_Y + (arch < 0 ? 1.5 : 0.6);
      ctx.beginPath();
      ctx.moveTo(x - rx * 0.86, y);
      ctx.quadraticCurveTo(x, y + arch * 1.7, x + rx * 0.86, y);
      ctx.stroke();
      return;
    }

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, EYE_Y, rx, ry, 0, 0, TAU);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = col.outline;
    ctx.stroke();
    ctx.clip();
    ctx.fillRect(x - rx, EYE_Y - ry, rx * 2, ry * 2);
    ctx.fillStyle = 'rgba(40, 74, 82, 0.26)';
    ctx.beginPath();
    ctx.ellipse(x, EYE_Y - ry * 0.95, rx * 1.1, ry * 0.62, 0, 0, TAU);
    ctx.fill();

    if (this.sore > 0.06) {
      // Red from the corners in, and veins that beat.
      const beat = 0.8 + 0.2 * Math.sin(this.time * 7);
      ctx.fillStyle = `rgba(255, 92, 100, ${0.34 * this.sore * beat})`;
      ctx.fillRect(x - rx, EYE_Y - ry, rx * 2, ry * 2);
      ctx.strokeStyle = `rgba(206, 22, 44, ${Math.min(1, this.sore * 1.2)})`;
      ctx.lineWidth = 0.55 + this.sore * 0.35;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = i * 1.047 + side * 0.4;
        const long = 0.42 + 0.2 * ((i * 7) % 3) * this.sore;
        const ex = Math.cos(a);
        const ey = Math.sin(a);
        ctx.moveTo(x + ex * rx, EYE_Y + ey * ry);
        ctx.quadraticCurveTo(x + Math.cos(a + 0.3) * rx * 0.75, EYE_Y + Math.sin(a + 0.3) * ry * 0.75, x + ex * rx * (1 - long), EYE_Y + ey * ry * (1 - long));
      }
      ctx.stroke();
    }

    const cross = clamp(v[K.cross], 0, 1);
    const gx = x + clamp(lookX * 0.52, -2.5, 2.5) * (1 - cross) - side * 2.5 * cross;
    const gy = EYE_Y + 0.2 + clamp(lookY * 0.62, -2.7, 2.7) * (1 - cross) + 1.3 * cross;
    const dizzy = v[K.dizzy];
    const star = clamp(v[K.star], 0, 1);
    if (dizzy > 0.5) this.spiral(ctx, x, EYE_Y, rx * 0.84, side);
    else {
      const pupil = clamp(v[K.pupil], 0.35, 1.3);
      ctx.fillStyle = side > 0 ? col.irisRight : col.iris;
      ctx.beginPath();
      ctx.arc(gx, gy, 3.1 * (0.55 + pupil * 0.45), 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#04120e';
      ctx.beginPath();
      ctx.arc(gx, gy, 2.05 * pupil, 0, TAU);
      ctx.fill();
      if (star > 0.05) {
        ctx.fillStyle = '#ffd84d';
        star5(ctx, gx, gy, 4.3 * star, this.time * 1.4 * side);
        ctx.fill();
      }
      const heart = clamp(v[K.heart], 0, 1);
      if (heart > 0.05) {
        ctx.fillStyle = '#ff4d78';
        heartShape(ctx, gx, gy, 3.5 * heart * (1 + Math.sin(this.time * 9) * 0.1));
        ctx.fill();
      }
      const coin = clamp(v[K.coin], 0, 1);
      if (coin > 0.05) this.coin(ctx, gx, gy, 3.9 * coin);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(gx + 1, gy - 1.4, 1.05, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(gx - 1, gy + 1.3, 0.5, 0, TAU);
      ctx.fill();
    }

    // Lids are gel, so they have the colour of the skin.
    ctx.fillStyle = col.skin;
    ctx.strokeStyle = col.outline;
    ctx.lineWidth = 1.5;
    if (lid > 0.02) {
      const y = EYE_Y - ry + lid * ry * 2;
      const slope = clamp(v[K.tilt], -1, 1) * ry * 0.42;
      const inner = x - side * rx * 1.2;
      const outer = x + side * rx * 1.2;
      ctx.beginPath();
      ctx.moveTo(inner, EYE_Y - ry * 2);
      ctx.lineTo(inner, y + slope);
      ctx.quadraticCurveTo(x, y - 1.2, outer, y - slope);
      ctx.lineTo(outer, EYE_Y - ry * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (squint > 0.02) {
      ctx.lineWidth = 1;
      const y = EYE_Y + ry - squint * ry * 1.7;
      ctx.beginPath();
      ctx.moveTo(x - rx * 1.2, EYE_Y + ry * 2);
      ctx.lineTo(x - rx * 1.2, y + 2.4);
      ctx.quadraticCurveTo(x, y - 2.4, x + rx * 1.2, y + 2.4);
      ctx.lineTo(x + rx * 1.2, EYE_Y + ry * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  /** A gold coin that turns around its upright axis. */
  private coin(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    const w = Math.abs(Math.cos(this.time * 5)) * 0.7 + 0.3;
    ctx.fillStyle = '#b86a08';
    ctx.beginPath();
    ctx.ellipse(x, y, r * w, r, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffcf40';
    ctx.beginPath();
    ctx.ellipse(x - 0.3, y - 0.2, r * w * 0.86, r * 0.86, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#b86a08';
    ctx.fillRect(x - 0.6 * w, y - r * 0.5, 1.2 * w, r);
  }

  private spiral(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, side: number): void {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = 0; i <= 22; i++) {
      const a = side * (i * 0.62 + this.time * 7);
      const d = (i / 22) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.stroke();
  }

  private brows(ctx: CanvasRenderingContext2D, span: number, ridge: string | null, facing: number): void {
    const v = this.at;
    const show = clamp(v[K.brow], 0, 1);
    const tilt = clamp(v[K.tilt], -1, 1) * 2.5;
    const y = -12.6 - clamp(v[K.raise], 0, 1) * 2.6 - (v[K.eye] - 1) * 5 + clamp(v[K.lid], 0, 1) * 1.4;
    if (ridge) {
      // The armoured ridge of a late evolution moves like brows do.
      ctx.beginPath();
      ctx.moveTo(-12, y + 1.8 - tilt);
      ctx.lineTo(0, y + 3.6 + Math.max(0, tilt) * 0.7);
      ctx.lineTo(12, y + 1.8 - tilt);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.8;
      ctx.stroke();
      ctx.strokeStyle = ridge;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      return;
    }
    if (show < 0.05) return;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5 * show;
    for (const side of SIDES) {
      const lift = side === facing ? -v[K.arch] * 2.3 : v[K.arch] * 0.7;
      ctx.beginPath();
      ctx.moveTo(side * (span - 3.4), y + tilt + lift);
      ctx.quadraticCurveTo(side * (span + 0.4), y - 1.5 + lift, side * (span + 4.2), y - tilt * 0.6 + 0.6 + lift);
      ctx.stroke();
    }
  }

  private mouth(ctx: CanvasRenderingContext2D, facing: number): void {
    const v = this.at;
    const said = this.said;
    const mix = (a: number, b: number): number => a + (b - a) * said;
    const w = 5 * mix(clamp(v[K.width], 0.25, 1.6), clamp(0.55 * v[K.width] + 0.5, 0.7, 1.3) * this.saidWide);
    const smile = clamp(v[K.smile], -1, 1) * (1 - 0.3 * said);
    const open = clamp(mix(v[K.open], this.saidOpen * 1.02), 0, 1.4);
    const round = clamp(mix(v[K.round], (1.02 - this.saidWide) * 3.2 * Math.min(1, this.saidOpen * 2)), 0, 1);
    const skew = v[K.skew] * facing * 1.7;
    const y = 6.4;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    // Two quick rebounds as the air moves into the cheeks.
    const recoil = this.puffAge < .44 ? Math.sin(this.puffAge * TAU / .22) * .24 * (1 - this.puffAge / .44) : 0;
    const cheeks = clamp(v[K.cheeks], 0, 1) * (1 + recoil);
    if (cheeks > 0.04) {
      // Full of air: two bulges in the light of the skin, and hardly a mouth between them.
      ctx.lineWidth = 1.7;
      for (const side of SIDES) {
        const cx = side * (6.6 + Math.sin(this.time * 6) * 0.3);
        ctx.fillStyle = `rgba(214, 255, 236, ${(0.34 * cheeks).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(cx, y - 0.4, 5 * cheeks, 4.5 * cheeks, 0, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(cx, y - 0.4, 5 * cheeks, 4.5 * cheeks, 0, side > 0 ? -1.2 : Math.PI - 1.25, side > 0 ? 1.25 : Math.PI + 1.2);
        ctx.stroke();
      }
      ctx.lineWidth = 2;
    }

    if (v[K.wave] > 0.4 && open < 0.3 && said < 0.4) {
      ctx.beginPath();
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const px = (t * 2 - 1) * w;
        const py = y + 1 + Math.sin(t * Math.PI * 5 + this.time * 16) * 1.25 * v[K.wave];
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      return;
    }

    const cornerL = y - smile * 2 + skew;
    const cornerR = y - smile * 2 - skew;
    const lip = y + smile * 3.4 - round * open * 6;
    ctx.beginPath();
    if (open < 0.1) {
      ctx.moveTo(-w, cornerL);
      ctx.quadraticCurveTo(0, lip + smile * 1.6, w, cornerR);
      ctx.stroke();
      return;
    }
    const jaw = y + smile * 2.2 + open * (9.5 - round * 1.5) + (smile < 0 ? 1 : 0);
    const cx = w * (0.55 + round * 0.42);
    ctx.moveTo(-w, cornerL);
    ctx.bezierCurveTo(-cx, lip, cx, lip, w, cornerR);
    ctx.bezierCurveTo(cx * 1.15, jaw, -cx * 1.15, jaw, -w, cornerL);
    ctx.closePath();
    ctx.fillStyle = '#4a0a18';
    ctx.fill();
    ctx.save();
    ctx.clip();
    const tongue = Math.max(clamp(v[K.tongue], 0, 1), said * 0.75);
    if (tongue > 0.05) {
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      // Three quarters of the way to the control points is where the lower lip really is.
      const floor = jaw * 0.75 + (y - smile * 2) * 0.25;
      ctx.ellipse(0, floor + 0.8, w * 0.56, 2.6 * tongue + open * 0.9, 0, 0, TAU);
      ctx.fill();
    }
    // Clenched teeth and words do not go together.
    const teeth = Math.min(clamp(v[K.teeth], 0, 1), 1 - said * 0.5);
    if (teeth > 0.8) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-w - 1, y - 6, w * 2 + 2, 18);
      ctx.strokeStyle = 'rgba(2, 28, 21, 0.55)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      const mid = (lip + jaw) / 2 + smile * 0.5;
      ctx.moveTo(-w, mid);
      ctx.lineTo(w, mid);
      for (let i = -1; i <= 1; i++) {
        ctx.moveTo(i * w * 0.46, y - 6);
        ctx.lineTo(i * w * 0.46, y + 12);
      }
      ctx.stroke();
    } else if (teeth > 0.05) {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(-w - 1, cornerL - 4);
      ctx.lineTo(-w, cornerL);
      ctx.bezierCurveTo(-cx, lip + teeth * 4.2, cx, lip + teeth * 4.2, w, cornerR);
      ctx.lineTo(w + 1, cornerR - 4);
      ctx.fill();
    }
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(-w, cornerL);
    ctx.bezierCurveTo(-cx, lip, cx, lip, w, cornerR);
    ctx.bezierCurveTo(cx * 1.15, jaw, -cx * 1.15, jaw, -w, cornerL);
    ctx.closePath();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;
    ctx.stroke();
  }

  /** The tongue out of the corner of the mouth, on the side Vex faces. It sways a little by itself. */
  private lick(ctx: CanvasRenderingContext2D, facing: number): void {
    const out = clamp(this.at[K.lick], 0, 1);
    if (out < 0.08) return;
    const w = 5 * clamp(this.at[K.width], 0.25, 1.6);
    const smile = clamp(this.at[K.smile], -1, 1);
    ctx.save();
    ctx.translate(facing * w * 0.42, 7.4 + smile * 1.1 + clamp(this.at[K.open], 0, 1) * 2.4);
    ctx.rotate(-facing * (0.34 + Math.sin(this.time * 7) * 0.12));
    const long = 6.2 * out;
    ctx.fillStyle = '#ff6f8c';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-2.4, 0);
    ctx.bezierCurveTo(-3, long * 0.9, -1.8, long * 1.2, 0, long * 1.2);
    ctx.bezierCurveTo(1.8, long * 1.2, 3, long * 0.9, 2.4, 0);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(150, 22, 58, 0.75)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(0, 0.4);
    ctx.lineTo(0, long * 0.75);
    ctx.stroke();
    ctx.restore();
  }

  private drops(ctx: CanvasRenderingContext2D, span: number): void {
    const sweat = clamp(this.at[K.sweat], 0, 1);
    const tear = clamp(this.at[K.tear], 0, 1);
    if (sweat > 0.1) {
      const t = (this.time * 0.9) % 1;
      ctx.globalAlpha *= sweat * (1 - t * t);
      drop(ctx, span + 7.4, -11 + t * 9, 2.5);
      ctx.globalAlpha /= sweat * (1 - t * t) || 1;
    }
    if (tear > 0.1) {
      for (const side of SIDES) {
        const t = (this.time * 1.3 + (side > 0 ? 0.4 : 0)) % 1;
        ctx.save();
        ctx.globalAlpha *= tear * (1 - t);
        drop(ctx, side * (span + 3 + t * 5), -1.5 + t * 9, 2.2);
        ctx.restore();
      }
    }
  }
}

const SIDES = [-1, 1] as const;

function drop(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.fillStyle = '#a5ecff';
  ctx.strokeStyle = 'rgba(6, 60, 84, 0.8)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(x, y - r * 1.9);
  ctx.quadraticCurveTo(x + r * 1.25, y, x, y + r);
  ctx.quadraticCurveTo(x - r * 1.25, y, x, y - r * 1.9);
  ctx.fill();
  ctx.stroke();
}

function heartShape(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y + r);
  ctx.bezierCurveTo(x - r * 1.7, y - r * 0.1, x - r * 0.9, y - r * 1.25, x, y - r * 0.42);
  ctx.bezierCurveTo(x + r * 0.9, y - r * 1.25, x + r * 1.7, y - r * 0.1, x, y + r);
}

export function star5(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, turn: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = turn - Math.PI / 2 + (i * Math.PI) / 5;
    const d = i % 2 ? r * 0.46 : r;
    if (i === 0) ctx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    else ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
}
