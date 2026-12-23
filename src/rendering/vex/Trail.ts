import { TAU } from './shared';

/**
 * The streak and the ghosts behind Vex at speed. Everything lives in fixed arrays that are reused,
 * so a long combo makes no garbage.
 */
const POINTS = 30;
const GHOSTS = 9;

export class VexTrail {
  private x = new Float32Array(POINTS);
  private y = new Float32Array(POINTS);
  private life = new Float32Array(POINTS);
  private head = 0;

  private gx = new Float32Array(GHOSTS);
  private gy = new Float32Array(GHOSTS);
  private ga = new Float32Array(GHOSTS);
  private gw = new Float32Array(GHOSTS);
  private gh = new Float32Array(GHOSTS);
  private gl = new Float32Array(GHOSTS);
  private gc: string[] = new Array(GHOSTS).fill('');
  private next = 0;
  private since = 0;

  clear(): void {
    this.life.fill(0);
    this.gl.fill(0);
  }

  /** The world moved `dy`, and what hangs in the air moves with it. */
  update(dt: number, dy: number, dx = 0): void {
    this.since += dt;
    for (let i = 0; i < POINTS; i++) {
      this.life[i] = Math.max(0, this.life[i] - dt * 3.4);
      this.y[i] -= dy;
      this.x[i] -= dx;
    }
    for (let i = 0; i < GHOSTS; i++) {
      this.gl[i] = Math.max(0, this.gl[i] - dt * 3.6);
      this.gy[i] -= dy;
      this.gx[i] -= dx;
    }
  }

  point(x: number, y: number): void {
    const last = this.head;
    // Standing still adds nothing, and a teleport starts a new streak.
    const d = Math.hypot(x - this.x[last], y - this.y[last]);
    if (this.life[last] > 0 && d < 3) return;
    if (d > 160) this.life.fill(0);
    this.head = (last + 1) % POINTS;
    this.x[this.head] = x;
    this.y[this.head] = y;
    this.life[this.head] = 1;
  }

  ghost(x: number, y: number, angle: number, w: number, h: number, color: string): void {
    if (this.since < 0.036) return;
    this.since = 0;
    const i = this.next;
    this.next = (i + 1) % GHOSTS;
    this.gx[i] = x;
    this.gy[i] = y;
    this.ga[i] = angle;
    this.gw[i] = w;
    this.gh[i] = h;
    this.gl[i] = 1;
    this.gc[i] = color;
  }

  draw(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
    for (let i = 0; i < GHOSTS; i++) {
      if (this.gl[i] <= 0) continue;
      ctx.globalAlpha = this.gl[i] * 0.34;
      ctx.fillStyle = this.gc[i];
      ctx.beginPath();
      ctx.ellipse(this.gx[i], this.gy[i], r * this.gw[i], r * this.gh[i], this.ga[i], 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (this.life[this.head] <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = color;
    this.streak(ctx, x, y, r * 0.62);
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#ffffff';
    this.streak(ctx, x, y, r * 0.16);
    ctx.restore();
  }

  /** Out along one side of the path and back along the other, thinner the older it is. */
  private streak(ctx: CanvasRenderingContext2D, x: number, y: number, width: number): void {
    ctx.beginPath();
    ctx.moveTo(x, y);
    let n = 0;
    while (n < POINTS && this.life[(this.head - n + POINTS) % POINTS] > 0) n++;
    for (let pass = 0; pass < 2; pass++) {
      for (let s = 0; s < n; s++) {
        const k = pass === 0 ? s : n - 1 - s;
        const i = (this.head - k + POINTS) % POINTS;
        const newer = (i + 1) % POINTS;
        const ax = k === 0 ? x : this.x[newer];
        const ay = k === 0 ? y : this.y[newer];
        const dx = ax - this.x[i];
        const dy = ay - this.y[i];
        const len = Math.hypot(dx, dy) || 1;
        const w = ((pass === 0 ? 1 : -1) * width * this.life[i] * this.life[i]) / len;
        ctx.lineTo(this.x[i] - dy * w, this.y[i] + dx * w);
      }
    }
    ctx.closePath();
    ctx.fill();
  }
}
