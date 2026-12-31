import { W } from '../../core/Constants';
import { tr } from '../../i18n';
import { SlimeActor } from '../SlimeActor';
import { WORLD_FONT, worldArt, type WorldPicture } from './WorldArt';

type Ctx = CanvasRenderingContext2D;
export type LessonId = 'hop' | 'shoot' | 'stomp';

const WIDE = 360;
const TALL = 224;
/** The floor inside the bubble, down from its middle. */
const FLOOR = 54;
const { sin, PI, max, min } = Math;
const part = (a: number, b: number, t: number): number => max(0, min(1, (t - a) / (b - a)));
/** Up and down again between two places. */
const arc = (k: number, up: number, from = 0, to = 0): number => from + (to - from) * k + 4 * k * (1 - k) * up;

/**
 * What Vex thinks about what has to be done: a small Vex who does it, over and over, with one short line under it.
 * A picture of the move says more than a sentence about it, and nobody has to read while they are falling.
 */
export class LessonBubble {
  private vex: SlimeActor | null = null;
  private last = 0;
  private shown = 0;
  private id: LessonId | null = null;
  private from = 0;

  /** `x` and `y` are the middle of the bubble, `px` and `py` whoever is thinking. */
  draw(ctx: Ctx, id: LessonId, x: number, y: number, px: number, py: number, time: number, color: string): void {
    const dt = max(0, min(0.05, time - this.last));
    if (this.id !== id || time - this.last > 0.4 || time < this.last) {
      this.id = id;
      this.from = time;
      this.shown = 0;
    }
    this.last = time;
    this.shown = min(1, this.shown + dt * 4);
    if (!this.vex) {
      this.vex = new SlimeActor();
      this.vex.sync();
    }
    const { vex } = this;
    vex.state.bare = id !== 'shoot';
    vex.state.portrait = id !== 'shoot';
    const k = this.shown, pop = k * (1 + 0.24 * sin(k * PI));
    const cx = max(WIDE / 2 + 26, min(W - WIDE / 2 - 26, x)), cy = y + sin(time * 1.7) * 3;

    ctx.save();
    // The thought, from the head and up.
    for (let i = 0; i < 3; i++) {
      const u = 0.24 + i * 0.25, r = 5 + i * 4;
      const bx = px + (cx - px) * u * 0.7, by = py - 30 + (cy + TALL / 2 - py + 30) * u;
      if (by < cy + TALL / 2 + r) continue;
      ctx.beginPath();
      ctx.arc(bx, by, r * pop, 0, PI * 2);
      ctx.fillStyle = 'rgba(9,17,22,.94)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.fill();
      ctx.stroke();
    }
    ctx.translate(cx, cy);
    ctx.scale(pop, pop);
    ctx.beginPath();
    ctx.roundRect(-WIDE / 2, -TALL / 2, WIDE, TALL, 34);
    ctx.fillStyle = 'rgba(9,17,22,.94)';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.13)';
    ctx.fillRect(-WIDE / 2 + 22, FLOOR, WIDE - 44, 3);
    const line = this[id](ctx, vex, (time - this.from) % (id === 'stomp' ? 3.1 : 2.5), color);
    ctx.font = `800 30px ${WORLD_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.fillText(line, id === 'stomp' ? 16 : 0, FLOOR + 31, WIDE - 84);
    ctx.restore();
    vex.update(dt);
  }

  private pic(ctx: Ctx, id: WorldPicture, x: number, foot: number, wide: number, flat = 1): void {
    const img = worldArt.image(id);
    if (!img) return;
    const tall = ((wide * img.height) / img.width) * flat, w = wide * (2 - flat);
    ctx.drawImage(img, x - w / 2, foot - tall, w, tall);
  }

  /** The way it goes, as dots with a head on the last one. What has been done is lit. */
  private way(ctx: Ctx, x0: number, x1: number, y0: number, y1: number, up: number, done: number, color: string): void {
    for (let i = 1; i < 10; i++) {
      const k = i / 10;
      ctx.globalAlpha = k <= done ? 1 : 0.34;
      ctx.beginPath();
      ctx.arc(x0 + (x1 - x0) * k, FLOOR - 14 - arc(k, up, y0, y1), 2.8, 0, PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private step(ctx: Ctx, n: number, x: number, y: number, on: boolean, color: string): void {
    ctx.beginPath();
    ctx.arc(x, y, on ? 15 : 12, 0, PI * 2);
    ctx.fillStyle = on ? color : '#2a3942';
    ctx.fill();
    ctx.font = `900 19px ${WORLD_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = on ? '#10181d' : '#9fb2bd';
    ctx.fillText(String(n), x, y + 1);
  }

  private hop(ctx: Ctx, vex: SlimeActor, t: number, color: string): string {
    const k = part(0.7, 1.4, t), x = -112 + 224 * k;
    this.way(ctx, -112, 112, 0, 0, 84, k, color);
    this.pic(ctx, 'pr_crate', 0, FLOOR + 2, 54);
    vex.draw(ctx, x, FLOOR - arc(k, 84), 1);
    return tr`Hoppa över!`;
  }

  private shoot(ctx: Ctx, vex: SlimeActor, t: number, color: string): string {
    const hits = [0.5, 0.95, 1.4].filter((at) => t > at + 0.26).length, open = hits > 2;
    ctx.save();
    if (open) ctx.translate(0, part(1.66, 2.1, t) ** 2 * 60);
    ctx.globalAlpha = open ? 1 - part(1.8, 2.15, t) : 1;
    this.pic(ctx, 'rb_box', 100 + (hits && !open ? sin(t * 70) * 1.6 : 0), FLOOR - 26, 62);
    ctx.restore();
    ctx.fillStyle = color;
    for (const at of [0.5, 0.95, 1.4]) {
      const k = (t - at) / 0.26;
      if (k <= 0 || k >= 1) continue;
      ctx.beginPath();
      ctx.ellipse(-74 + 150 * k, FLOOR - 24 - 26 * k, 11, 5, -0.17, 0, PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 3; i++) this.step(ctx, i + 1, -30 + i * 32, -68, hits > i, color);
    vex.draw(ctx, -112, FLOOR, 1);
    return tr`Skjut låset tre gånger!`;
  }

  private stomp(ctx: Ctx, vex: SlimeActor, t: number, color: string): string {
    const head = 36, worm = -36;
    const a = part(0.55, 1.05, t), b = part(1.05, 1.95, t), hit = t > 1.05;
    this.way(ctx, -124, worm, 0, head, 52, a, color);
    this.way(ctx, worm, 126, head, 0, 92, b, color);
    for (const up of [0, 36]) this.pic(ctx, 'pr_crate', 62 + (up ? 2 : 0), FLOOR + 2 - up, 43);
    const flat = hit ? 1 - 0.45 * Math.exp(-(t - 1.05) * 7) : 1;
    this.pic(ctx, 'en_crawler', worm + (hit ? 0 : sin(t * 5) * 2), FLOOR + 2, 78, flat);
    vex.draw(ctx, b > 0 ? worm + (126 - worm) * b : -124 + (worm + 124) * a, FLOOR - (b > 0 ? arc(b, 92, head, 0) : arc(a, 52, 0, head)), 0.92);
    this.step(ctx, t < 1.05 ? 1 : 2, -WIDE / 2 + 36, FLOOR + 30, true, color);
    return t < 1.05 ? tr`Hoppa på masken` : tr`Studsa över lådorna!`;
  }
}
