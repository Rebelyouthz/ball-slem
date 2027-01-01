import { H, SHAFT_L, SHAFT_R, UPRIGHT, W } from '../../core/Constants';
import type { Cue } from '../../game/school/Lessons';
import type { School } from '../../game/school/School';
import { input } from '../../input/InputManager';
import { moveById } from '../../rpg/Mastery';
import { drawGlow } from '../GlowSprites';
import { type Act, actWidth, drawAct } from './KeySign';
import { drawStamp, makeCanvas, rrect, WORLD_FONT, worldArt } from './WorldArt';

type Ctx = CanvasRenderingContext2D;

/** How far down in the painting the floor is where things stand on it. */
const STAND = 0.84;

/** The gym, as One remembers it: the painting, the mats on the walls, and One himself, who fades a little with every piece he gives away. */
export class SchoolArt {
  private mat: HTMLCanvasElement | null = null;
  private matFor = 0;
  private hush = 0;
  private grow = 0;
  private roomWidth = 0;
  private roomTop = 0;

  back(ctx: Ctx, s: School, t: number, surround: HTMLElement | null): void {
    const { floor } = s;
    const img = worldArt.image('zone-gym');
    ctx.fillStyle = '#1a0f09';
    ctx.fillRect(-40, -40, W + 80, H + 80);
    if (img) {
      const h = Math.max(floor / STAND, H * 0.6);
      const w = (img.naturalWidth / img.naturalHeight) * h;
      // Extend the painting alone past the playfield. A fixed background keeps its
      // beams aligned with the two wings even when the camera follows the swing.
      const screen = !UPRIGHT && surround ? innerWidth / Math.max(1, innerHeight) * H : 0;
      const wide = Math.max(w, W + 60, screen);
      const tall = (wide / w) * h;
      const top = floor - tall * STAND;
      if (screen > W && surround) {
        if (wide !== this.roomWidth || top !== this.roomTop) {
          this.roomWidth = wide;
          this.roomTop = top;
          surround.style.setProperty('--room-width', (wide / H * 100) + 'vh');
          surround.style.setProperty('--room-top', (top / H * 100) + 'vh');
        }
        ctx.save();
        ctx.setTransform(ctx.canvas.width / W, 0, 0, ctx.canvas.height / H, 0, 0);
        ctx.drawImage(img, (W - wide) / 2, top, wide, tall);
        ctx.restore();
      } else ctx.drawImage(img, W / 2 - wide * 0.46, top, wide, tall);
      const end = top + tall;
      if (screen <= W && end < H + 40) {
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
    if (s.lesson.id === 'wall') this.mats(ctx, floor);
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
  front(ctx: Ctx, s: School, t: number, wx: number, wy: number, goo?: Ctx): void {
    this.hush += ((s.waiting ? 1 : 0) - this.hush) * 0.18;
    const { color } = moveById(s.lesson.id);
    if (this.hush > 0.02) {
      const g = ctx.createRadialGradient(wx, wy, 60, wx, wy, Math.max(W, H) * 0.62);
      g.addColorStop(0, 'rgba(3,8,14,0)');
      g.addColorStop(0.4, `rgba(3,8,14,${0.42 * this.hush})`);
      g.addColorStop(1, `rgba(3,8,14,${0.82 * this.hush})`);
      ctx.fillStyle = g;
      ctx.fillRect(-60, -60, W + 120, H + 120);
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
    }
    this.sign(ctx, s, cue, t, wx, wy, color, goo);
  }

  /**
   * Over Vex, slowly and at full speed: the key or the stick as it looks in the hand, doing what the hand is to do, and
   * what it is called. It lights up at the moment. Down in the shaft there is nothing of the kind.
   */
  private sign(ctx: Ctx, s: School, cue: Cue, t: number, wx: number, wy: number, color: string, goo?: Ctx): void {
    const now = s.waiting || (s.now && s.phase === 'try');
    this.grow += ((now ? 1 : 0) - this.grow) * 0.3;
    const scale = (W < H ? 1.16 : 1) * (1 + this.grow * 0.2);
    const size = 58 * scale;
    const font = 25 * scale;
    // Two ways to do it take turns, at the pace of a reader.
    const turn = cue.ways?.[Math.floor(t / 1.7) % cue.ways.length];
    const text = turn?.text ?? cue.text;
    const acts: Act[] = cue.how === 'rest' ? [] : [
      // A keyboard has no slant: it takes two keys.
      ...(turn && input.device === 'kb' ? [{ key: turn.way < 0 ? ('land' as const) : ('catch' as const), how: 'hold' as const, way: null }] : []),
      ...(cue.and ? [{ key: cue.and, how: 'tap' as const, way: cue.and === 'catch' ? Math.PI / 2 : null }] : []),
      { key: cue.key, how: cue.how ?? 'tap', way: turn && input.device !== 'kb' ? turn.way : s.way },
    ];
    const gap = 12 * scale;
    let keys = 0;
    for (const a of acts) keys += actWidth(ctx, a, size) + gap;
    ctx.font = `800 ${font}px ${WORLD_FONT}`;
    ctx.textAlign = 'left';
    const words = Math.max(ctx.measureText(text).width, ...(cue.ways ?? []).map((o) => ctx.measureText(o.text).width));
    const w = keys + words + gap * 2;
    const h = acts.length ? size + 14 * scale : font + 20 * scale;
    // The signs of the page take the top of an upright room.
    // On the line everything worth looking at is above him: the line itself, the lamp, and the ring that turns to gold.
    const over = cue.key !== 'grapple' && wy - 74 - h > (W < H ? 150 : 96);
    const y = over ? wy - 62 - h / 2 : wy + 74 + h / 2;
    const x = Math.max(10, Math.min(W - 10 - w, wx - w / 2));
    ctx.save();
    // WebGL composites slime after the room. Keep the button and words legible mid-swing.
    goo?.clearRect(x, y - h / 2, w, h);
    ctx.globalAlpha = 0.94;
    ctx.fillStyle = '#081117';
    ctx.strokeStyle = now ? color : 'rgba(150,176,190,0.45)';
    ctx.lineWidth = now ? 4 : 2.4;
    ctx.beginPath();
    ctx.roundRect(x, y - h / 2, w, h, 15 * scale);
    ctx.fill();
    ctx.stroke();
    // A tip that points at who it is about.
    const tip = Math.max(x + 26, Math.min(x + w - 26, wx));
    const edge = y + (over ? h / 2 : -h / 2);
    const out = over ? 12 : -12;
    ctx.beginPath();
    ctx.moveTo(tip - 12, edge);
    ctx.lineTo(tip, edge + out);
    ctx.lineTo(tip + 12, edge);
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = 1;
    let at = x + gap;
    for (const a of acts) {
      drawAct(ctx, a, at, y, size, t, now, color);
      at += actWidth(ctx, a, size) + gap;
    }
    ctx.font = `800 ${font}px ${WORLD_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, at, y + 1);
    ctx.textBaseline = 'alphabetic';
    ctx.restore();
  }
}
