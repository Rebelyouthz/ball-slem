import { paceOf, TRICKS, TrickDef } from '../game/Tricks';
import { drawGlow } from '../rendering/GlowSprites';
import { SlimeActor } from '../rendering/SlimeActor';
import { faceOf } from '../rendering/vex/pickMood';
import { TIER_COLORS } from '../rendering/vex/shared';
import { VexTrail } from '../rendering/vex/Trail';

type Setting = 'jump' | 'wall' | 'line' | 'ground';

const REST = 0.55;
const LINE = 128;
const ANCHOR = 210;

/** A small stage where Vex shows one move over and over, in the kind of place it is done. */
export class TrickStage {
  private canvas = document.createElement('canvas');
  private ctx = this.canvas.getContext('2d')!;
  private vex = new SlimeActor();
  private trail = new VexTrail();
  private trick: TrickDef = TRICKS[0];
  private setting: Setting = 'jump';
  private t = 0;
  private x = 0;
  private y = 0;
  private went = false;
  private air = 1;
  private done = false;
  private calm = matchMedia('(prefers-reduced-motion: reduce)');

  constructor() {
    new ResizeObserver(() => this.fit()).observe(this.canvas);
  }

  mount(into: HTMLElement): void {
    this.vex.sync();
    into.append(this.canvas);
    this.restart();
  }

  show(id: string, again = false): void {
    const next = TRICKS.find((t) => t.id === id);
    if (!next || (next === this.trick && !again)) return;
    this.trick = next;
    this.restart();
  }

  private restart(): void {
    const on = this.trick.on[0];
    this.setting = on === 'wall' ? 'wall' : on === 'release' || on === 'swing' || on === 'loop' ? 'line' : on === 'dash' || on === 'roll' ? 'ground' : 'jump';
    this.t = 0;
    this.went = false;
    this.done = false;
    this.air = paceOf(this.trick).calm + 0.16;
    this.x = 0;
    this.vex.settle();
    this.trail.clear();
  }

  /** Starts over, or stops after one showing for anyone who has asked for less motion. */
  private finish(): void {
    this.restart();
    this.done = this.calm.matches;
  }

  private fit(): void {
    const r = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, devicePixelRatio);
    this.canvas.width = Math.round(r.width * dpr);
    this.canvas.height = Math.round(r.height * dpr);
  }

  private go(): void {
    if (this.went) return;
    this.went = true;
    // Off the wall and off the line the stage carries Vex to the left.
    const left = this.setting === 'wall' || this.trick.on[0] === 'release';
    this.vex.perform(this.trick.id, left ? -1 : 1);
    this.vex.feel(faceOf(this.trick), paceOf(this.trick).calm);
  }

  update(dt: number): void {
    const { vex } = this;
    const s = vex.state;
    if (!this.done) this.t += dt;
    const t = this.t;
    const beforeX = this.x;
    if (this.setting === 'jump' || this.setting === 'wall') {
      if (t > REST && !this.went) {
        vex.hop(310 * this.air);
        this.go();
      }
      const p = Math.max(0, Math.min(1, (t - REST) / this.air));
      this.x = this.setting === 'wall' ? 92 - p * 150 : 0;
      if (t > REST + this.air + 0.7) this.finish();
    } else if (this.setting === 'ground') {
      const speed = this.trick.on[0] === 'dash' ? 460 : 300;
      const run = 260 / speed;
      const p = Math.max(0, Math.min(1, (t - REST) / Math.max(run, paceOf(this.trick).calm)));
      if (t > REST) this.go();
      this.x = -115 + p * 230;
      s.dashTimer = p > 0 && p < 1 && speed > 400 ? 0.1 : 0;
      if (p >= 1 && t > REST + 1.2) this.finish();
    } else {
      // Two passes on the line, then either a twirl at the turn or a throw upwards.
      const stays = this.trick.on[0] === 'swing' || this.trick.on[0] === 'loop';
      const letGoAt = 1.32;
      const angle = Math.sin(Math.min(t, stays ? 9 : letGoAt) * 3.6 - 1.2) * 0.95;
      if (stays || t < letGoAt) {
        this.x = Math.sin(angle) * LINE;
        this.y = ANCHOR - Math.cos(angle) * LINE;
        s.grappleActive = true;
        vex.liftTo(this.y);
        s.grappleX = s.x - this.x;
        s.grappleY = s.y - (ANCHOR - this.y);
        if (stays && t > 0.72) this.go();
      } else {
        if (!this.went) {
          s.grappleActive = false;
          vex.liftTo(this.y, 250);
          this.go();
        }
        this.x -= 55 * dt;
      }
      if (t > (stays ? 2.1 : letGoAt + paceOf(this.trick).calm + 1.3)) this.finish();
    }
    s.vx = dt > 0 ? (this.x - beforeX) / dt : 0;
    if (Math.abs(s.vx) > 900) s.vx = 0;
    vex.lookAt(90, 0);
    vex.update(dt);
    this.trail.update(dt, 0);
    const lift = -vex.height;
    if (s.trick || s.dashTimer > 0) this.trail.point(this.x, lift - s.r);
    if (s.trick && s.trick.tier >= 1) this.trail.ghost(this.x, lift - s.r, vex.body.pose.angle, 0.94, 0.94, TIER_COLORS[s.trick.tier]);
    this.draw();
  }

  private draw(): void {
    const { ctx, canvas, vex } = this;
    const { width: w, height: h } = canvas;
    if (!w || !h) return;
    const k = Math.min(w / 330, h / 300);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.setTransform(k, 0, 0, k, w / 2, h - 34 * k);

    const color = TIER_COLORS[this.trick.tier];
    drawGlow(ctx, color, 0, -80, 190, 0.16);
    ctx.fillStyle = '#263743';
    ctx.fillRect(-150, 0, 300, 9);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(-150, 0, 300, 2);
    ctx.globalAlpha = 1;
    if (this.setting === 'wall') {
      ctx.fillStyle = '#263743';
      ctx.fillRect(114, -236, 14, 236);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(114, -236, 2, 236);
    }
    if (this.setting === 'line') {
      ctx.strokeStyle = '#8fa3ad';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -ANCHOR - 20, 7, 0, Math.PI * 2);
      ctx.stroke();
    }
    const lift = Math.min(1, vex.height / 150);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.5 * (1 - lift * 0.7)})`;
    ctx.beginPath();
    ctx.ellipse(this.x, 3, 20 * (1 - lift * 0.4), 4, 0, 0, Math.PI * 2);
    ctx.fill();
    this.trail.draw(ctx, this.x, -vex.height - vex.state.r, vex.state.r, color);
    vex.draw(ctx, this.x, 0, 1);
  }
}
