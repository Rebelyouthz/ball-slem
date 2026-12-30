import { sfx } from '../audio/AudioEngine';
import { cardFace, jumpFace, ropeFace, shieldFace } from './KeyCues';
import { arrange, padShape, touchKeys, type TouchKey as Button } from '../input/TouchLayout';
import { saveStore } from '../rpg/SaveStore';
import { SlimeDrops } from '../core/SlimeDrops';
import type { GameSimulation } from '../game/GameSimulation';
import { buttonArt, keyNames } from './GelKey';
import { KeyFeedback } from './KeyFeedback';
import { input } from '../input/InputManager';
import { DEAD, DEAD_AIM, VirtualStick } from '../input/VirtualStick';
import { JellyBody, JellyDrive, RING } from '../physics/JellyBody';
import { rgba } from '../rendering/GlowSprites';
import type { GelPalette } from '../rendering/vex/gel';
import { vexGel } from '../rpg/Looks';
import { TAU } from '../rendering/vex/shared';
import { art } from './Art';

/** Size of a stick's picture and of the canvas around it, in the pad's own em. */
const RING_EM = 17;
const CANVAS_EM = 25;
const TRAVEL_EM = 5.4;
/** How far a stick can wander from its corner: enough to meet a thumb that lands a little wrong. */
const SLACK_X = 2.4;
const SLACK_Y = 1.3;
const MOST_TRAVEL = 46;
/** The gel is worked out in the same units as Vex, then drawn this much larger. */
const KNOB = 21;
const KNOB_EM = 4.1;
/** Inner edge of the painted ring, as part of its size. */
const WELL = 0.345;
/** How long the gel keeps quivering after the thumb is gone, before it stops being redrawn. */
const SETTLE = 1.6;
/** A thumb that only rests on the right stick starts shooting after this long. */
const TAP = 0.09;

const AIM_GEL: GelPalette = { hi: '#ffb13d', mid: '#ee7413', deep: '#8a3206', outline: '#240d02', rim: '#ffe7ad' };

/** A thread that sits on a ring at angle `a`: wide where it holds on, thin on the way, round at the end. */
function web(ctx: CanvasRenderingContext2D, x0: number, y0: number, a: number, w0: number, x1: number, y1: number, w1: number, thin: number, sag = 0): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = dy / len;
  const ny = -dx / len;
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  // Along the ring, to the same side as the thread's own normal.
  const side = -uy * nx + ux * ny >= 0 ? 1 : -1;
  const tx = -uy * side;
  const ty = ux * side;
  ctx.moveTo(x0 + tx * w0, y0 + ty * w0);
  ctx.bezierCurveTo(x0 + dx * 0.16 + nx * thin, y0 + dy * 0.16 + ny * thin + sag, x0 + dx * 0.55 + nx * thin, y0 + dy * 0.55 + ny * thin + sag, x1 + nx * w1, y1 + ny * w1);
  const turn = Math.atan2(ny, nx);
  ctx.arc(x1, y1, w1, turn, turn + Math.PI);
  ctx.bezierCurveTo(x0 + dx * 0.55 - nx * thin, y0 + dy * 0.55 - ny * thin + sag, x0 + dx * 0.16 - nx * thin, y0 + dy * 0.16 - ny * thin + sag, x0 - tx * w0, y0 - ty * w0);
  ctx.bezierCurveTo(x0 - tx * w0 + ux * 4.6, y0 - ty * w0 + uy * 4.6, x0 + tx * w0 + ux * 4.6, y0 + ty * w0 + uy * 4.6, x0 + tx * w0, y0 + ty * w0);
  ctx.closePath();
}

// Gravity bows the middle of a loose horizontal thread. It pulls straight just before it tears.
// This changes only the painted curve, never the stick's reach or the two tear thresholds.
function threadSag(slack: number, horizontal: number): number {
  const t = Math.max(0, Math.min(1, (slack - .4) / .75));
  return 10 * t * (1 - t) * horizontal * horizontal;
}

/** Where the slime holds on, and how wide: no two alike, or it looks like something with five brackets. */
const ARMS: readonly (readonly [angle: number, fat: number])[] = [[0.38, 1.15], [1.72, 1.9], [2.86, 0.75], [4.2, 1.55], [5.42, 0.95]];

/** A stick, its lump of gel and the threads that tie it to the ring. */
class GelStick {
  readonly stick: VirtualStick;
  readonly zone: HTMLElement;
  private box: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private jelly = new JellyBody(KNOB);
  private drops = new SlimeDrops(28);
  private drive: JellyDrive = {
    vx: 0, vy: 0, r: KNOB, squishX: 1, squishY: 1, shear: 0, onGround: false, wall: 0,
    ledgeL: -1e4, ledgeR: 1e4, wallL: -1e4, wallR: 1e4, pullX: 0, pullY: 0,
  };
  /** The knob around the middle of the ring and its speed, in gel units. */
  private x = 0;
  private y = 0;
  private vx = 0;
  private vy = 0;
  private press = 1;
  private pressV = 0;
  private quiet = 0;
  private em = 8;
  private homeX = 0;
  private homeY = 0;
  private atX = 0;
  private atY = 0;
  private motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  /** Threads that were torn off grow back when the knob comes home. */
  private torn = new Float32Array(5);
  private blink = 2;
  private time = 0;

  constructor(root: HTMLElement, readonly kind: 'move' | 'aim', picture: string) {
    this.stick = new VirtualStick(50, kind === 'aim' ? DEAD_AIM : DEAD);
    this.zone = document.createElement('div');
    this.zone.className = `touch-zone touch-zone--${kind}`;
    this.box = document.createElement('div');
    this.box.className = `joy joy--${kind}`;
    this.box.innerHTML = art(picture);
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d')!;
    this.box.append(this.canvas);
    root.append(this.zone, this.box);
    this.jelly.shed = (x, y, vx, vy, r) => this.drops.spawn(this.x + x, this.y + y, vx * 0.5, vy * 0.5 + 20, r, -1, 0.75);
  }

  /** The stick rests in the middle of its home, `x` and `y` from the corner of the pad. */
  place(em: number, x: number, y: number): void {
    this.em = em;
    this.homeX = x;
    this.homeY = y;
    // A thumb is no longer on a tablet than on a phone.
    // Only what steers gets the long way. The aim is a direction, and has to be there at once.
    this.stick.reach = this.kind === 'move' ? input.touchTravel : 1;
    this.stick.travel = Math.min(MOST_TRAVEL, TRAVEL_EM * em) * this.stick.reach;
    this.stick.tie(x, y, SLACK_X * em, SLACK_Y * em);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = Math.round(CANVAS_EM * em * dpr);
    if (this.canvas.width !== size) this.canvas.width = this.canvas.height = size;
    if (this.stick.pointer === null) this.moveBox(x, y);
    this.quiet = 0;
  }

  private moveBox(x: number, y: number): void {
    this.atX = x;
    this.atY = y;
    this.box.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
  }

  poke(strength: number): void {
    this.pressV -= strength;
    this.quiet = 0;
  }

  update(dt: number, gel: GelPalette): void {
    const { stick } = this;
    const held = stick.pointer !== null;
    this.box.classList.toggle('is-held', held);
    const toX = held ? stick.baseX : this.homeX;
    const toY = held ? stick.baseY : this.homeY;
    const k = 1 - Math.exp(-dt * (held ? 34 : 9));
    if (Math.abs(toX - this.atX) + Math.abs(toY - this.atY) > 0.2) this.moveBox(this.atX + (toX - this.atX) * k, this.atY + (toY - this.atY) * k);

    // Counted in the gel's own time: on a slow frame it moves less than the clock, and must not be
    // left standing half way.
    const lived = Math.min(dt, 1 / 15);
    this.quiet = held ? 0 : this.quiet + lived;
    if (this.quiet > SETTLE) return;

    // The knob is a heavy lump on a spring: it arrives a little late and swings past.
    const unit = (KNOB_EM * this.em) / KNOB;
    const reach = (TRAVEL_EM * this.em) / unit;
    const steps = Math.max(1, Math.round(lived * 120));
    const h = lived / steps;
    this.time += dt;
    this.blink -= dt;
    if (this.blink < -0.13) this.blink = 1.4 + Math.random() * 3;
    const d = this.drive;
    for (let i = 0; i < steps; i++) {
      const stiff = held ? 900 : 300;
      const damp = held ? 34 : 13;
      this.vx += ((stick.pushX * reach - this.x) * stiff - this.vx * damp) * h;
      this.vy += ((stick.pushY * reach - this.y) * stiff - this.vy * damp) * h;
      this.x += this.vx * h;
      this.y += this.vy * h;
      this.pressV += (((held ? 0.88 : 1) - this.press) * 330 - this.pressV * 13) * h;
      this.press += this.pressV * h;
      d.vx = this.vx;
      d.vy = this.vy;
      d.squishX = d.squishY = this.press;
      this.jelly.update(h, d);
    }
    this.drops.update(dt, null);
    this.paint(gel, unit);
  }

  private paint(gel: GelPalette, unit: number): void {
    const { ctx, canvas, jelly } = this;
    const dpr = canvas.width / (CANVAS_EM * this.em);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const s = unit * dpr;
    ctx.setTransform(s, 0, 0, s, canvas.width / 2, canvas.height / 2);
    const well = (RING_EM * this.em * WELL) / unit;
    const { x, y } = this;

    // Shadow in the well.
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(x * 0.9 + 2, y * 0.9 + 6, KNOB * 0.98, KNOB * 0.92, 0, 0, TAU);
    ctx.fill();

    const shape = (e: number) => {
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = ARMS[i][0], fat = ARMS[i][1];
        const rx = Math.cos(a) * well;
        const ry = Math.sin(a) * well;
        const dx = x + jelly.midX - rx;
        const dy = y + jelly.midY - ry;
        const far = Math.hypot(dx, dy);
        const gap = far - KNOB;
        const slack = gap / well;
        if (slack > 1.15) {
          // The two ends pull apart. Only the first crossing sheds a linked pair of beads.
          if (this.torn[i] === 0 && this.stick.pointer !== null && !this.motion.matches) {
            const ux = dx / far, uy = dy / far;
            const bx = rx + ux * gap * .5, by = ry + uy * gap * .5;
            const tip = this.drops.spawn(bx, by, ux * 62, uy * 62 - 27, 2.05, -1, .32);
            this.drops.spawn(bx - ux * 3, by - uy * 3, -ux * 52, -uy * 52 - 24, 1.45, tip, .27);
          }
          this.torn[i] = 1;
        } else if (slack < 0.6) this.torn[i] = Math.max(0, this.torn[i] - 0.04);
        const whole = 1 - this.torn[i];
        // Where the knob comes close it swallows the puddle, or the corners would stick out like ears.
        const free = Math.min(1, Math.max(0, (far - KNOB) / (KNOB * 0.45)));
        if (free <= 0) continue;
        if (whole <= 0.02) {
          web(ctx, rx, ry, a, 6.4 * fat * free + e, rx + (dx / far) * 9, ry + (dy / far) * 9, 1.9 + e, 2.4 + e);
          continue;
        }
        const reach = (far - KNOB * 0.72) * whole;
        const thin = Math.max(0.8, 4.6 * (0.45 + fat * 0.55) * (1 - slack * 0.85)) * (0.5 + whole * 0.5);
        web(ctx, rx, ry, a, 8.6 * fat * free + e, rx + (dx / far) * reach, ry + (dy / far) * reach, 4 * whole + 1 + e, thin + e, threadSag(slack, dx / far) * whole);
      }
      // The lump itself.
      ctx.moveTo(x + (jelly.x[RING - 1] + jelly.x[0]) / 2, y + (jelly.y[RING - 1] + jelly.y[0]) / 2);
      for (let i = 0; i < RING; i++) {
        const n = (i + 1) % RING;
        ctx.quadraticCurveTo(x + jelly.x[i], y + jelly.y[i], x + (jelly.x[i] + jelly.x[n]) / 2, y + (jelly.y[i] + jelly.y[n]) / 2);
      }
      ctx.closePath();
    };
    ctx.fillStyle = gel.outline;
    ctx.strokeStyle = gel.outline;
    ctx.lineWidth = 1.6;
    ctx.lineJoin = 'round';
    this.smear(well, 1.6);
    ctx.fill();
    shape(1.2);
    ctx.fill();
    ctx.stroke();
    const cx = x + jelly.midX;
    const cy = y + jelly.midY;
    const body = ctx.createRadialGradient(cx, cy + 2, 2, cx, cy, well * 1.25);
    body.addColorStop(0, gel.mid);
    body.addColorStop(0.36, gel.mid);
    body.addColorStop(0.62, gel.deep);
    body.addColorStop(0.7, gel.mid);
    body.addColorStop(0.79, gel.hi);
    body.addColorStop(0.86, gel.mid);
    body.addColorStop(1, gel.deep);
    ctx.fillStyle = body;
    this.smear(well, 0);
    ctx.fill();
    shape(0);
    ctx.fill();

    // Light that has gone through, a wet window, and the bounce below.
    ctx.save();
    ctx.clip();
    const through = ctx.createRadialGradient(cx + 6, cy + 14, 0, cx + 4, cy + 10, KNOB);
    through.addColorStop(0, rgba(gel.hi, 0.95));
    through.addColorStop(1, rgba(gel.hi, 0));
    ctx.fillStyle = through;
    ctx.fillRect(cx - 40, cy - 40, 80, 80);
    const top = ctx.createRadialGradient(cx - 8, cy - 12, 0, cx - 6, cy - 9, KNOB * 0.95);
    top.addColorStop(0, rgba(gel.rim, 0.62));
    top.addColorStop(1, rgba(gel.rim, 0));
    ctx.fillStyle = top;
    ctx.fillRect(cx - 40, cy - 40, 80, 80);
    ctx.restore();

    ctx.save();
    ctx.translate(cx - jelly.midX * 0.4, cy - jelly.midY * 0.4);
    ctx.scale(jelly.wide, jelly.tall);
    if (this.kind === 'move') this.eyes(gel);
    else this.sight(gel);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.arc(0, 0, KNOB * 0.76, Math.PI * 1.1, Math.PI * 1.36);
    ctx.stroke();
    ctx.lineWidth = 2.7;
    ctx.beginPath();
    ctx.arc(0, 0, KNOB * 0.76, Math.PI * 1.45, Math.PI * 1.47);
    ctx.stroke();
    ctx.strokeStyle = rgba(gel.rim, 0.6);
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(0, 0, KNOB * 0.82, Math.PI * 0.08, Math.PI * 0.34);
    ctx.stroke();
    ctx.restore();

    // Wet light on the smear, up where the lamp is, and a little of it coming back from below.
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, well * 0.965, Math.PI * 1.12, Math.PI * 1.3);
    ctx.moveTo(Math.cos(Math.PI * 1.35) * well * 0.965, Math.sin(Math.PI * 1.35) * well * 0.965);
    ctx.arc(0, 0, well * 0.965, Math.PI * 1.35, Math.PI * 1.38);
    ctx.stroke();
    ctx.strokeStyle = rgba(gel.rim, 0.5);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, well * 0.95, Math.PI * 0.16, Math.PI * 0.42);
    ctx.stroke();
    this.shine(gel, well);
    this.drops.draw(ctx, gel, 0, 0, 0, null);
  }

  /** What has been smeared around the edge: thick here, thin there, heavier at the bottom, and dragged along by the thumb. */
  private smear(well: number, e: number): void {
    const { ctx, stick } = this, now = performance.now() / 1000;
    const steps = 60;
    ctx.beginPath();
    ctx.arc(0, 0, well + 2.5 + e, 0, TAU);
    ctx.closePath();
    for (let k = steps; k >= 0; k--) {
      const a = (k / steps) * TAU, up = Math.cos(a), down = Math.sin(a);
      let deep = 0.075 + 0.045 * Math.sin(a * 3 + 1) + 0.04 * Math.sin(a * 5 + 2.2) + 0.022 * Math.sin(a * 9 + now * 0.6) + 0.05 * Math.max(0, down);
      deep += 0.075 * Math.max(0, -(up * stick.pushX + down * stick.pushY));
      const from = well * (1 - Math.max(0.018, deep)) - e;
      if (k === steps) ctx.moveTo(up * from, down * from);
      else ctx.lineTo(up * from, down * from);
    }
    ctx.closePath();
  }

  /** A line of light along every thread that holds. */
  private shine(gel: GelPalette, well: number): void {
    const { ctx, jelly } = this;
    ctx.strokeStyle = rgba(gel.rim, 0.75);
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      if (this.torn[i] > 0.1) continue;
      const a = ARMS[i][0];
      const rx = Math.cos(a) * well;
      const ry = Math.sin(a) * well;
      const dx = this.x + jelly.midX - rx;
      const dy = this.y + jelly.midY - ry;
      const far = Math.hypot(dx, dy);
      const gap = far - KNOB;
      if (gap < 6) continue;
      // On the side that faces the light, up and to the left.
      const side = -(dy - dx) > 0 ? 1 : -1;
      const w = Math.max(0.4, 2.6 * (1 - (gap / well) * 0.8)) * side;
      const nx = (dy / far) * w;
      const ny = (-dx / far) * w;
      const from = 0.16;
      const to = (gap / far) * 0.92;
      ctx.moveTo(rx + dx * from + nx * 1.3, ry + dy * from + ny * 1.3);
      const sag = threadSag(gap / well, dx / far);
      const mid = (from + to) / 2;
      ctx.quadraticCurveTo(rx + dx * mid + nx, ry + dy * mid + ny + 1.35 * sag, rx + dx * to + nx, ry + dy * to + ny);
    }
    ctx.stroke();
  }

  /** The left stick is a small relative of Vex and looks where it is pushed. */
  private eyes(gel: GelPalette): void {
    const { ctx, stick } = this;
    const lx = stick.pushX * 5;
    const ly = stick.pushY * 4.4;
    const shut = this.blink < 0;
    for (const side of [-1, 1]) {
      const ex = side * 6.6 + lx;
      const ey = -1.5 + ly;
      if (shut) {
        ctx.strokeStyle = gel.outline;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(ex - 3.8, ey);
        ctx.quadraticCurveTo(ex, ey + 2.6, ex + 3.8, ey);
        ctx.stroke();
        continue;
      }
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = gel.outline;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.ellipse(ex, ey, 4.5, 5.4, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#04120e';
      ctx.beginPath();
      ctx.arc(ex + stick.pushX * 1.9, ey + stick.pushY * 2.6, 2.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(ex + stick.pushX * 1.9 + 0.9, ey + stick.pushY * 2.6 - 1.1, 0.95, 0, TAU);
      ctx.fill();
    }
  }

  /** The right stick has a sight set in the gel. */
  private sight(gel: GelPalette): void {
    const { ctx, stick } = this;
    const lx = stick.pushX * 4;
    const ly = stick.pushY * 4;
    // Turns towards where it is pushed.
    const turn = Math.atan2(stick.pushY, stick.pushX);
    ctx.save();
    ctx.translate(lx, ly);
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass === 0 ? gel.outline : '#fff3d6';
      ctx.lineWidth = pass === 0 ? 4.6 : 2.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.arc(0, 0, 8, 0, TAU);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + turn;
        ctx.moveTo(Math.cos(a) * 5.4, Math.sin(a) * 5.4);
        ctx.lineTo(Math.cos(a) * 12.4, Math.sin(a) * 12.4);
      }
      ctx.stroke();
      ctx.fillStyle = pass === 0 ? gel.outline : '#fff3d6';
      ctx.beginPath();
      ctx.arc(0, 0, pass === 0 ? 2.9 : 1.6, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** Two sticks of gel and the painted buttons around them. Only there while a finger is in charge. */
export class TouchPad {
  private root = document.getElementById('touch-controls')!;
  private move: GelStick;
  private aim: GelStick;
  private down = new Set<Button>();
  private feedback = new Map<Button, KeyFeedback>();
  private shown = false;
  private box = new DOMRect();
  /** A quick tap on the right stick still fires one shot. */
  private tapFire = 0;

  constructor(private sim: GameSimulation) {
    this.root.innerHTML = '';
    this.move = new GelStick(this.root, 'move', 'joy_base');
    this.aim = new GelStick(this.root, 'aim', 'joy_aim');
    for (const side of [this.move, this.aim]) this.listen(side);
    for (const id of touchKeys) this.addButton(id);
    window.addEventListener('blur', () => this.reset());
    window.matchMedia('(orientation: portrait)').addEventListener('change', () => this.reset());
    new ResizeObserver(() => this.layout()).observe(this.root);
  }

  private addButton(id: Button): void {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `touch-btn touch-btn--${id}`;
    el.id = `t-${id}`;
    el.tabIndex = -1;
    el.setAttribute('aria-label', keyNames[id]);
    el.innerHTML = buttonArt(id);
    const feedback = new KeyFeedback(id, el);
    this.feedback.set(id, feedback);
    let owner: number | null = null;
    const release = (event: PointerEvent) => {
      if (event.pointerId !== owner) return;
      owner = null;
      input.touch[id] = false;
      this.down.delete(id);
      if(event.type==='pointerup')feedback.release();
      el.classList.remove('is-down');
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (owner !== null && this.down.has(id)) return;
      owner = e.pointerId;
      el.setPointerCapture(e.pointerId);
      input.touch[id] = true;
      this.down.add(id);
      el.classList.add('is-down');
      input.queue(id);
      feedback.press();
      this.tick();
    });
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    this.root.append(el);
  }

  private listen(side: GelStick): void {
    const { zone, stick } = side;
    zone.addEventListener('pointerdown', (e) => {
      if (stick.pointer !== null) return;
      e.preventDefault();
      zone.setPointerCapture(e.pointerId);
      this.box = this.root.getBoundingClientRect();
      stick.press(e.pointerId, e.clientX - this.box.left, e.clientY - this.box.top, e.timeStamp);
      side.poke(4);
      this.tick();
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId === stick.pointer) stick.move(e.clientX - this.box.left, e.clientY - this.box.top, e.timeStamp);
    });
    const release = (e: PointerEvent) => {
      if (e.pointerId !== stick.pointer) return;
      if (e.type === 'pointerup' && side === this.aim && !stick.dragged && stick.age < TAP) {
        this.tapFire = 0.05;
        input.queue('fire');
      }
      stick.release();
    };
    zone.addEventListener('pointerup', release);
    zone.addEventListener('pointercancel', release);
    zone.addEventListener('lostpointercapture', release);
    zone.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** A light tick under the thumb where the phone can do that. */
  private tick(): void {
    if (input.hapticsEnabled) navigator.vibrate?.(8);
  }

  private reset(): void {
    this.move.stick.release();
    this.aim.stick.release();
    this.tapFire = 0;
    this.down.clear();
    for (const effect of this.feedback.values()) effect.reset();
    input.releaseTouch();
    if (input.device === 'touch') input.clearPresses();
  }

  private layout(): void {
    const { width, height } = this.root.getBoundingClientRect();
    if (width === 0) return;
    const em = parseFloat(getComputedStyle(this.root).fontSize);
    const half = (RING_EM * em) / 2;
    this.move.place(em, half + em, height - half - em);
    this.aim.place(em, width - half - em, height - half - em);
    arrange(this.root, this.sim.race ? undefined : saveStore.data.settings.touchLayouts?.[padShape()]);
  }

  /** `live`: a dive is going on and no menu is in the way. */
  update(dt: number, live: boolean): void {
    const show = live && input.device === 'touch';
    if (show !== this.shown) {
      this.shown = show;
      if (show) {
        this.layout();
        sfx.warmKeycaps();
      }
      else this.reset();
    }
    if (!show) return;

    const { touch } = input;
    const left = this.move.stick;
    const right = this.aim.stick;
    const p = this.sim.player;
    // Flicking the left stick up is a small hop, so the right thumb can stay on the aim. The big one has a button.
    if (left.update(dt) && input.flickJump && !p.grappleActive) {
      input.queue('jump');
      input.flicked = true;
      this.tick();
    }
    touch.moveX = left.x;
    touch.moveY = left.y;
    touch.jump = this.down.has('jump');

    right.update(dt);
    this.tapFire -= dt;
    touch.aiming = right.pointer !== null && (right.x !== 0 || right.y !== 0);
    touch.aimX = right.x;
    touch.aimY = right.y;
    const fires = touch.aiming || (right.pointer !== null && right.age > TAP) || this.tapFire > 0;
    touch.fire = fires;
    if (fires && p.weaponRecoil > 0.97) this.aim.poke(1.6);

    this.move.update(dt, vexGel());
    this.aim.update(dt, AIM_GEL);

    const dashDuration = this.sim.race ? 85 / 120 : this.sim.stats.dashCd;
    const { stats, time, race } = this.sim;
    this.feedback.get('dash')!.update(dt, this.down.has('dash'), 1 - Math.max(0, p.dashCdTimer) / dashDuration,
      cardFace('dash', this.sim));
    this.feedback.get('jump')!.update(dt, this.down.has('jump'), 1,
      race ? undefined : cardFace('jump', this.sim, jumpFace(p, stats.perks.fallReach)));
    this.feedback.get('chrono')!.update(dt, this.down.has('chrono'), this.sim.parryCharge,
      race ? undefined : cardFace('chrono', this.sim, shieldFace(!!this.sim.parryTarget, time - this.sim.reflectedAt)));
    this.feedback.get('grapple')!.update(dt, this.down.has('grapple'), 1,
      race ? undefined : cardFace('grapple', this.sim, ropeFace(p, stats.perks.ease, time - this.sim.perfectSwingAt)));
  }
}

/** The button editor gets its own pair. It can stretch the real gel without firing or moving Vex. */
export class StickPreview {
  private move: GelStick;
  private aim: GelStick;

  constructor(root: HTMLElement) {
    this.move = new GelStick(root, 'move', 'joy_base');
    this.aim = new GelStick(root, 'aim', 'joy_aim');
    for (const side of [this.move, this.aim]) {
      const { zone, stick } = side;
      let box: DOMRect;
      zone.addEventListener('pointerdown', e => {
        if (stick.pointer !== null || e.button !== 0) return;
        e.preventDefault();
        zone.setPointerCapture(e.pointerId);
        box = root.getBoundingClientRect();
        stick.press(e.pointerId, e.clientX - box.left, e.clientY - box.top, e.timeStamp);
        side.poke(4);
      });
      zone.addEventListener('pointermove', e => {
        if (e.pointerId === stick.pointer) stick.move(e.clientX - box.left, e.clientY - box.top, e.timeStamp);
      });
      for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
        zone.addEventListener(event, e => {
          if (e.pointerId === stick.pointer) stick.release();
        });
      }
    }
  }

  place(em: number, width: number, height: number) {
    const inset = (RING_EM / 2 + 1) * em;
    this.move.stick.release();
    this.aim.stick.release();
    this.move.place(em, inset, height - inset);
    this.aim.place(em, width - inset, height - inset);
    this.update(0);
  }

  update(dt: number) {
    this.move.stick.update(dt);
    this.aim.stick.update(dt);
    this.move.update(dt, vexGel());
    this.aim.update(dt, AIM_GEL);
  }
}
