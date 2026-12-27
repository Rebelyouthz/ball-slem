import { H, SHAFT_L, SHAFT_R, W } from '../../core/Constants';
import type { School } from '../../game/school/School';
import { input } from '../../input/InputManager';
import { moveById } from '../../rpg/Mastery';
import { drawGlow } from '../GlowSprites';
import { drawSign, drawStamp, makeCanvas, rrect, WORLD_FONT, worldArt } from './WorldArt';

type Ctx = CanvasRenderingContext2D;

/** How far down in the painting the floor is where things stand on it. */
const STAND = 0.84;

/** The gym, as One remembers it: the painting, the mats on the walls, and One himself, who fades a little with every piece he gives away. */
export class SchoolArt {
  private mat: HTMLCanvasElement | null = null;
  private matFor = 0;
  private hush = 0;
  private shade?: CanvasGradient;
  private shadeRadius = 0;

  back(ctx: Ctx, s: School, t: number): void {
    const { floor } = s;
    const img = worldArt.image('zone-gym');
    ctx.fillStyle = '#1a0f09';
    ctx.fillRect(-40, -40, W + 80, H + 80);
    if (img) {
      const h = Math.max(floor / STAND, H * 0.6);
      const w = (img.naturalWidth / img.naturalHeight) * h;
      const wide = Math.max(w, W + 60);
      const tall = (wide / w) * h;
      const top = floor - tall * STAND;
      ctx.drawImage(img, W / 2 - wide * 0.46, top, wide, tall);
      const end = top + tall;
      if (end < H + 40) {
        const g = ctx.createLinearGradient(0, end - 120, 0, end + 60);
        g.addColorStop(0, 'rgba(26,15,9,0)');
        g.addColorStop(0.66, '#1a0f09');
        g.addColorStop(1, '#0d0704');
        ctx.fillStyle = g;
        ctx.fillRect(-40, end - 120, W + 80, H - end + 200);
      }
    }
    // Moonlight on the left, lanterns on the right, and both of them breathe.
    drawGlow(ctx, '#6fd8ff', W * 0.12, floor - 330, 260, 0.16 + 0.03 * Math.sin(t * 0.7));
    drawGlow(ctx, '#ffb45a', W * 0.9, floor - 300, 260, 0.2 + 0.04 * Math.sin(t * 5.1) * Math.sin(t * 3.3));
    this.mats(ctx, floor);
    this.one(ctx, s, t);
    // Where the feet stand there has to be an edge to stand on.
    ctx.fillStyle = 'rgba(255,214,150,0.16)';
    ctx.fillRect(SHAFT_L, floor - 1, SHAFT_R - SHAFT_L, 2);
  }

  /** The walls Vex can kick off from. */
  private mats(ctx: Ctx, floor: number): void {
    const h = 380;
    if (!this.mat || this.matFor !== SHAFT_L) {
      this.matFor = SHAFT_L;
      const [c, g] = makeCanvas(SHAFT_L * 2, h * 2);
      g.scale(2, 2);
      const steps = 5;
      for (let i = 0; i < steps; i++) {
        const y = (i * h) / steps;
        const f = g.createLinearGradient(0, y, 0, y + h / steps);
        f.addColorStop(0, '#3f8f86');
        f.addColorStop(0.5, '#2a6a66');
        f.addColorStop(1, '#17403f');
        g.fillStyle = f;
        rrect(g, 2, y + 2, SHAFT_L - 4, h / steps - 4, 9);
        g.fill();
        g.lineWidth = 3;
        g.strokeStyle = '#071716';
        g.stroke();
        g.setLineDash([6, 5]);
        g.lineWidth = 1.4;
        g.strokeStyle = 'rgba(200,255,240,0.35)';
        rrect(g, 8, y + 8, SHAFT_L - 16, h / steps - 16, 6);
        g.stroke();
        g.setLineDash([]);
      }
      this.mat = c;
    }
    ctx.drawImage(this.mat, 0, floor - h, SHAFT_L, h);
    ctx.save();
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(this.mat, 0, floor - h, SHAFT_L, h);
    ctx.restore();
  }

  private one(ctx: Ctx, s: School, t: number): void {
    const x = SHAFT_L + 56;
    const talks = Math.max(0, 1 - (t - s.said.at) / 2.6);
    const happy = s.phase === 'good' || s.phase === 'done';
    const hop = happy ? Math.abs(Math.sin(t * 9)) * 12 : 0;
    const breath = Math.sin(t * 2.1) * 0.012 + talks * Math.sin(t * 17) * 0.018;
    drawGlow(ctx, '#000000', x, s.floor + 2, 54 - hop, 0.8, 10);
    drawGlow(ctx, '#7dffb0', x, s.floor - 66, 92, 0.2);
    ctx.save();
    ctx.translate(x, s.floor + 3 - hop);
    ctx.rotate(Math.sin(t * 1.1) * 0.012 + (s.phase === 'miss' ? 0.06 : 0));
    ctx.scale(1 - breath, 1 + breath);
    ctx.globalAlpha = 0.9;
    drawStamp(ctx, 'nb_one', 132, 0, -66);
    ctx.restore();
  }

  /** On top of everything: while time stands still the room goes dark and only the next thing to do is lit. */
  front(ctx: Ctx, s: School, _t: number, wx: number, wy: number): void {
    this.hush += ((s.waiting ? 1 : 0) - this.hush) * 0.18;
    const { color } = moveById(s.lesson.id);
    if (this.hush > 0.02) {
      const radius = Math.max(W, H) * 0.62;
      if (!this.shade || radius !== this.shadeRadius) {
        this.shadeRadius = radius;
        const g = this.shade = ctx.createRadialGradient(0, 0, 60, 0, 0, radius);
        g.addColorStop(0, 'rgba(3,8,14,0)');
        g.addColorStop(0.4, 'rgba(3,8,14,0.42)');
        g.addColorStop(1, 'rgba(3,8,14,0.82)');
      }
      ctx.save();
      ctx.translate(wx, wy);
      ctx.globalAlpha *= this.hush;
      ctx.fillStyle = this.shade;
      ctx.fillRect(-60 - wx, -60 - wy, W + 120, H + 120);
      ctx.restore();
    }
    const cue = s.lesson.cues[s.step];
    if (!cue || (s.phase !== 'try' && s.phase !== 'show')) return;
    if (s.waiting) {
      // A clock that has stopped: one ring that keeps closing in on Vex, and the number of what comes now.
      const k = (s.waited * 1.1) % 1;
      ctx.lineWidth = 3 + 5 * k;
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.3 + 0.7 * k;
      ctx.beginPath();
      ctx.arc(wx, wy, 118 - 78 * k, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      this.arrow(ctx, cue.key, wx, wy, k, color);
    }
    // The landing has a picture of its own beside Vex.
    if (cue.key === 'land' || cue.key === 'catch') return;
    const size = s.waiting ? 38 : 24;
    const up = wy < 190 ? 104 : -86;
    ctx.globalAlpha = s.waiting ? 1 : 0.8;
    const text = `${s.step + 1}  ${cue.text}`;
    ctx.font = `800 ${size}px ${WORLD_FONT}`;
    const width = ctx.measureText(text).width;
    const fit = Math.min(1, (W - 28) / Math.max(1, width));
    const half = width * fit / 2 + 14;
    const x = Math.max(half, Math.min(W - half, wx));
    drawSign(ctx, text, s.waiting ? '#ffffff' : color, x, wy + up, size * fit);
    ctx.globalAlpha = 1;
  }

  /** Which way the stick goes, for the things that are done with a stick. */
  private arrow(ctx: Ctx, key: string, x: number, y: number, k: number, color: string): void {
    const way = key === 'land' ? -1 : key === 'catch' || (key === 'slam' && input.device !== 'kb') ? 1 : 0;
    if (!way) return;
    ctx.fillStyle = color;
    ctx.strokeStyle = '#04080b';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    for (const dx of key === 'slam' ? [-74, 74] : [74]) {
      const at = y + way * (k * 34 - 17);
      ctx.beginPath();
      ctx.moveTo(x + dx, at + way * 34);
      ctx.lineTo(x + dx - 25, at);
      ctx.lineTo(x + dx - 10, at);
      ctx.lineTo(x + dx - 10, at - way * 30);
      ctx.lineTo(x + dx + 10, at - way * 30);
      ctx.lineTo(x + dx + 10, at);
      ctx.lineTo(x + dx + 25, at);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
    }
  }
}
