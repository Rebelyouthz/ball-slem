import { feat } from '../../rpg/Emblems';
import { artUrl } from '../../assets/artFiles';
import { sfx } from '../../audio/AudioEngine';
import { back, type Cell, type Dir, E, N, Pipes, type PipeEvent, ROOMS, S, SIZE, STEP, WEST } from '../../game/detours/Pipes';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { DetourScreen, type Finger } from './DetourScreen';

/** The part of the painting that is shown: the middle room and a little of its neighbours. */
const VIEW = { x: 470, y: 196, w: 690, h: 560 } as const;
/** The upper left corner of the pipes, and the size of a piece. */
const GRID = { x: 600, y: 268, s: 98 } as const;
const { sin, cos, PI, min, max, random, abs, hypot } = Math;

interface Drop { x: number; y: number; vx: number; vy: number; r: number; life: number; color: string }

export interface PipesPlan {
  again: boolean;
  done(): void;
}

/** Lut holds the valve. Vex is the gasket. */
export class PipesScreen extends DetourScreen {
  private pipes = new Pipes();
  private plan: PipesPlan | null = null;
  private board = new Image();
  private drops: Drop[] = Array.from({ length: 120 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, r: 0, life: 0, color: '' }));
  private nextDrop = 0;
  private shake = 0;
  private hold = 0;
  private t = 0;
  private hot: { x: number; y: number } | null = null;
  private floorGone = 0;
  private ended = 0;

  prepare(plan: PipesPlan): void {
    this.plan = plan;
    this.pipes = new Pipes();
    this.pipes.on = (e, x, y) => this.happened(e, x, y);
    this.board.src = artUrl('dt-pipes');
    for (const d of this.drops) d.life = 0;
    this.shake = this.hold = this.t = this.floorGone = this.ended = 0;
    this.hot = null;
    this.begin(plan.again, 'k9-03', 'k9-04', 'k9-05');
    this.feel('ask', 3);
  }

  protected helper(): string {
    return tr`Låt Lut göra det`;
  }

  paint(): void {
    this.el.innerHTML = this.frame(ROOMS.length, this.pipes.over ? ROOMS.length : this.pipes.room, '');
    this.settle();
    this.aim();
  }

  private aim(): void {
    const { pipes } = this;
    const hole = pipes.cells.flat().some((c) => c.gap && c.full < 1);
    this.tell(
      pipes.won ? tr`Tätt!`
      : pipes.leak ? tr`Det läckte. En gång till.`
      : pipes.wait > 0 ? (this.pipes.plan.to.side === 'floor' ? tr`Något måste brista. Led syran ner i golvet: ${Math.ceil(pipes.wait)}` : tr`Vrid rören rätt. Syran kommer om ${Math.ceil(pipes.wait)}`)
      : hole ? tr`Lägg dig i hålet innan syran är där!` : tr`Håll emot …`
    );
  }

  private cellAt(f: Finger): { x: number; y: number } | null {
    const x = Math.floor((f.x - GRID.x) / GRID.s), y = Math.floor((f.y - GRID.y) / GRID.s);
    return x >= 0 && y >= 0 && x < SIZE && y < SIZE ? { x, y } : null;
  }

  protected touched(f: Finger): void {
    const at = this.cellAt(f);
    if (at) this.pipes.go(at.x, at.y, true);
  }
  protected moved(f: Finger): void {
    this.hot = f.kind === 'mouse' ? this.cellAt(f) : null;
  }

  private burst(x: number, y: number, n: number, color: string, power = 260, towards: Dir | null = null): void {
    for (let i = 0; i < n; i++) {
      const d = this.drops[(this.nextDrop = (this.nextDrop + 1) % this.drops.length)];
      const a = towards ? Math.atan2(STEP[towards][1], STEP[towards][0]) + (random() - 0.5) * 1.1 : random() * PI * 2, v = power * (0.3 + random() * 0.7);
      Object.assign(d, { x, y, vx: cos(a) * v, vy: sin(a) * v - power * 0.2, r: 2 + random() * 5.5, life: 0.6 + random() * 0.6, color });
    }
  }

  private happened(e: PipeEvent, x: number, y: number): void {
    const [cx, cy] = centre(x, y);
    if (e === 'turn') {
      sfx.sound('ratchet', undefined, 0.7, 0.9 + random() * 0.2);
      this.burst(cx, cy, 5, '#3df28f', 130);
      input.rumble(0.2, 0.3, 50);
    } else if (e === 'stuck') sfx.sound('hit-armour', undefined, 0.35);
    else if (e === 'move') sfx.sound('drip', undefined, 0.5);
    else if (e === 'flow') {
      sfx.sound('pipe-steam', undefined, 0.9);
      this.shake = 0.5;
      this.feel('scared', 1.5);
      if (this.pipes.room === ROOMS.length - 1) this.once('k9-06');
    } else if (e === 'fill') {
      const c = this.pipes.at(x, y)!;
      sfx.sound('fry', undefined, c.gap ? 0.7 : 0.25, 1.1);
      if (c.gap) {
        this.burst(cx, cy, 14, '#c6ff3d', 200);
        this.feel('laugh', 1.2);
      }
    } else if (e === 'leak') {
      sfx.sound('steam', undefined, 1);
      sfx.sound('gasp', undefined, 0.8);
      this.shake = 1.2;
      input.rumble(0.9, 0.7, 380);
      this.feel('angry', 1.8);
      if (this.pipes.bad >= 3 && !this.offer) this.offer = true;
      queueMicrotask(() => this.repaint());
    } else if (e === 'room' && this.pipes.won) {
      sfx.jingle('quest-step');
      this.feel('glad', 2);
      this.burst(cx, cy, 26, '#c6ff3d', 380);
      if (this.pipes.plan.to.side === 'floor') {
        this.floorGone = 0.001;
        this.shake = 1.4;
        sfx.sound('crash', undefined, 0.9);
      }
    } else if (e === 'room') {
      this.offer = false;
      queueMicrotask(() => this.repaint());
    } else if (e === 'done') {
      this.ended = 0.001;
      sfx.jingle('quest-done');
      queueMicrotask(() => this.repaint());
    }
  }

  update(dt: number): void {
    const { pipes } = this;
    this.t += dt;
    this.shake = max(0, this.shake - dt * 1.8);
    if (this.floorGone > 0) this.floorGone += dt;
    // A stick or the arrows take one piece at a time.
    const mx = input.moveX, my = input.moveY;
    this.hold -= dt;
    if (hypot(mx, my) < 0.4) this.hold = 0;
    else if (this.hold <= 0) {
      this.hold = 0.2;
      if (abs(mx) > abs(my)) pipes.step(Math.sign(mx), 0);
      else pipes.step(0, Math.sign(my));
    }
    if (input.consumePress('jump') || input.consumePress('fire') || (this.pad && input.consumePress('menuConfirm'))) pipes.turn();
    if (this.busy) pipes.update(dt);
    if (pipes.leak && pipes.leak.t < 0.9) {
      const [x, y] = centre(pipes.leak.x, pipes.leak.y), [dx, dy] = STEP[pipes.leak.dir];
      this.burst(x + dx * 48, y + dy * 48, 3, random() < 0.7 ? '#c6ff3d' : '#f4ffb0', 420, pipes.leak.dir);
    }
    const lies = pipes.at(pipes.x, pipes.y);
    this.aim();
    this.live(dt, pipes.leak ? 'angry' : lies?.gap ? 'scared' : 'plain');
    if (this.ended > 0 && !this.talking && (this.ended += dt) > 0.8) return this.finish();
    this.draw(dt);
  }

  // ---------------------------------------------------------------- The picture

  private draw(dt: number): void {
    this.fit(VIEW.w, VIEW.h, 0.86, 0.84);
    this.view.x -= VIEW.x * this.view.k;
    this.view.y -= VIEW.y * this.view.k;
    const { ctx, pipes, t } = this;
    const { width: w, height: h } = ctx.canvas;
    const jolt = this.calm.matches ? 0 : this.shake;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0a0705';
    ctx.fillRect(0, 0, w, h);
    ctx.setTransform(this.view.k, 0, 0, this.view.k, this.view.x + (random() - 0.5) * jolt * 14, this.view.y + (random() - 0.5) * jolt * 12);
    if (this.board.complete && this.board.naturalWidth) ctx.drawImage(this.board, 0, 0, 1600, 900);
    // The tank boils higher the closer it comes.
    glow(ctx, 330, 470, 330, `rgba(190,255,60,${0.16 + 0.1 * sin(t * 3)})`);
    ctx.fillStyle = 'rgba(3,9,11,.62)';
    ctx.beginPath();
    ctx.roundRect(GRID.x - 12, GRID.y - 12, SIZE * GRID.s + 24, SIZE * GRID.s + 24, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(130,160,170,.16)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= SIZE; i++) {
      ctx.beginPath();
      ctx.moveTo(GRID.x + i * GRID.s, GRID.y);
      ctx.lineTo(GRID.x + i * GRID.s, GRID.y + SIZE * GRID.s);
      ctx.moveTo(GRID.x, GRID.y + i * GRID.s);
      ctx.lineTo(GRID.x + SIZE * GRID.s, GRID.y + i * GRID.s);
      ctx.stroke();
    }
    this.ends();
    pipes.cells.forEach((row, y) => row.forEach((c, x) => this.piece(c, x, y)));
    if (this.hot && pipes.at(this.hot.x, this.hot.y)?.mask) {
      ctx.strokeStyle = 'rgba(255,226,122,.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(GRID.x + this.hot.x * GRID.s + 5, GRID.y + this.hot.y * GRID.s + 5, GRID.s - 10, GRID.s - 10, 10);
      ctx.stroke();
    }
    this.vex();
    this.splash(dt);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const dark = ctx.createRadialGradient(w / 2, h * 0.48, min(w, h) * 0.4, w / 2, h / 2, max(w, h) * 0.66);
    dark.addColorStop(0, 'rgba(0,0,0,0)');
    dark.addColorStop(1, 'rgba(2,5,6,.86)');
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, w, h);
  }

  /** Where it comes from and where it is meant to go. */
  private ends(): void {
    const { ctx, pipes, t } = this;
    const { plan } = pipes;
    const y = GRID.y + (plan.from + 0.5) * GRID.s;
    const flows = pipes.wait <= 0 && !pipes.leak;
    this.tube([[GRID.x - 128, y], [GRID.x, y]], flows ? 1 : pipes.wait < 3 ? 1 - pipes.wait / 3 : 0);
    flange(ctx, GRID.x - 6, y, false);
    const { to } = plan;
    const ex = to.side === 'right' ? GRID.x + SIZE * GRID.s : GRID.x + (to.at + 0.5) * GRID.s;
    const ey = to.side === 'right' ? GRID.y + (to.at + 0.5) * GRID.s : GRID.y + SIZE * GRID.s;
    const out = pipes.won ? min(1, pipes.won * 2) : 0;
    if (to.side === 'right') {
      this.tube([[ex, ey], [ex + 118, ey]], out);
      flange(ctx, ex + 6, ey, false);
    } else {
      // The floor gives way. It was never much of a floor.
      const gone = min(1, this.floorGone * 3);
      ctx.fillStyle = '#050303';
      ctx.beginPath();
      ctx.ellipse(ex, ey + 48, 40 + gone * 62, 13 + gone * 9, 0, 0, 7);
      ctx.fill();
      ctx.strokeStyle = '#d99a1c';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 9]);
      ctx.stroke();
      ctx.setLineDash([]);
      if (out) {
        this.tube([[ex, ey], [ex, ey + 46]], out);
        glow(ctx, ex, ey + 50, 90, 'rgba(198,255,61,.7)');
      }
    }
    if (!pipes.won) {
      const k = 0.5 + 0.5 * sin(t * 5);
      ctx.globalAlpha = 0.45 + 0.55 * k;
      ctx.fillStyle = '#7dffc6';
      const [ax, ay, a] = to.side === 'right' ? [ex + 34 + k * 8, ey, 0] : [ex, ey + 14 + k * 6, PI / 2];
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(-8, -17);
      ctx.lineTo(-8, 17);
      ctx.fill();
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  /** One length of iron with a window in it, and acid as far as it has come. */
  private tube(pts: readonly (readonly [number, number])[], full: number, slime = false): void {
    const { ctx, t } = this;
    const line = (color: string | CanvasGradient, wide: number, share = 1): void => {
      ctx.strokeStyle = color;
      ctx.lineWidth = wide;
      ctx.beginPath();
      const n = max(1, Math.round((pts.length - 1) * share));
      for (let i = 0; i <= n; i++) {
        const last = i === n && share < 1 ? (pts.length - 1) * share - (n - 1) : 1;
        const [x, y] = pts[i], [px, py] = pts[max(0, i - 1)];
        if (i) ctx.lineTo(px + (x - px) * min(1, max(0, last)), py + (y - py) * min(1, max(0, last)));
        else ctx.moveTo(x, y);
      }
      ctx.stroke();
    };
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    line('#04080a', 46);
    line(slime ? '#0d7a48' : '#25443f', 40);
    line(slime ? '#2fd985' : '#3f6b62', 31);
    line(slime ? '#8dffc4' : '#7fa89c', 7);
    line(slime ? 'rgba(6,60,38,.55)' : '#0a1512', 17);
    if (full > 0) {
      line('#8fbf12', 17, full);
      line(`rgba(214,255,90,${0.85 + 0.15 * sin(t * 12)})`, 11, full);
      line('#fbffd8', 3, full);
    }
  }

  private piece(c: Cell, x: number, y: number): void {
    const { ctx, pipes, t } = this;
    const [cx, cy] = centre(x, y);
    if (!c.mask) {
      ctx.strokeStyle = 'rgba(120,100,70,.3)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(cx - 26, cy - 26);
      ctx.lineTo(cx + 26, cy + 26);
      ctx.moveTo(cx + 26, cy - 26);
      ctx.lineTo(cx - 26, cy + 26);
      ctx.stroke();
      return;
    }
    const plugged = c.gap && (pipes.plugs(x, y) || c.full > 0);
    if (c.gap && !plugged) {
      // Somebody has taken it. There is a dotted outline and a question.
      ctx.setLineDash([9, 8]);
      ctx.lineDashOffset = -t * 20;
      ctx.lineWidth = 34;
      ctx.strokeStyle = 'rgba(0,0,0,.4)';
      path(ctx, c.mask, cx, cy);
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.strokeStyle = `rgba(255,120,90,${0.6 + 0.4 * sin(t * 6)})`;
      ctx.beginPath();
      ctx.roundRect(cx - 40, cy - 40, 80, 80, 12);
      ctx.stroke();
      ctx.setLineDash([]);
      return;
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((-c.spin * PI) / 2);
    ctx.translate(-cx, -cy);
    const dirs = ([N, E, S, WEST] as Dir[]).filter((d) => c.mask & d);
    const from = c.full > 0 ? c.inn : dirs[0];
    this.tube(points(from, dirs.find((d) => d !== from)!, cx, cy), c.full, c.gap);
    if (!c.gap) for (const d of dirs) flange(ctx, cx + STEP[d][0] * 43, cy + STEP[d][1] * 43, d === N || d === S);
    ctx.restore();
    if (c.full > 0 && c.full < 1) {
      const [hx, hy] = along(points(c.inn, c.out, cx, cy), c.full);
      glow(ctx, hx, hy, 60, 'rgba(214,255,90,.85)');
    }
    if (c.gap && !pipes.plugs(x, y)) eyes(ctx, cx, cy, 0, 0, t, true);
  }

  /** On his way he is a drop. In a hole he is a pipe with eyes. */
  private vex(): void {
    const { ctx, pipes, t } = this;
    const c = pipes.at(pipes.x, pipes.y);
    const x = GRID.x + (pipes.px + 0.5) * GRID.s, y = GRID.y + (pipes.py + 0.5) * GRID.s;
    if (c?.gap && pipes.plugs(pipes.x, pipes.y)) {
      const strain = c.full > 0 && c.full < 1;
      eyes(ctx, x + (strain ? sin(t * 60) * 2 : 0), y, 0, 0, t, strain);
      if (strain) glow(ctx, x, y, 70, 'rgba(255,240,120,.4)');
      return;
    }
    const v = pipes.px !== pipes.x || pipes.py !== pipes.y;
    ctx.save();
    ctx.translate(x, y + 25);
    ctx.scale(v ? 1.25 : 1 + 0.05 * sin(t * 4), v ? 0.72 : 1 - 0.05 * sin(t * 4));
    ctx.beginPath();
    ctx.moveTo(-36, 12);
    ctx.bezierCurveTo(-40, -10, -24, -25, 0, -25);
    ctx.bezierCurveTo(24, -25, 40, -10, 36, 12);
    ctx.quadraticCurveTo(0, 23, -36, 12);
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#04271a';
    ctx.stroke();
    const g = ctx.createLinearGradient(-20, -26, 16, 18);
    g.addColorStop(0, '#9dffcd');
    g.addColorStop(0.4, '#38e08c');
    g.addColorStop(1, '#0d7a48');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    ctx.beginPath();
    ctx.ellipse(-19, -13, 9, 4, -0.5, 0, 7);
    ctx.fill();
    ctx.restore();
    eyes(ctx, x, y + 17, 0, 0, t, false);
  }

  private splash(dt: number): void {
    const { ctx } = this;
    for (const d of this.drops) {
      if (d.life <= 0) continue;
      d.life -= dt;
      d.vy += 760 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      ctx.globalAlpha = min(1, d.life * 3);
      ctx.fillStyle = '#0c1a08';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r + 1.6, 0, 7);
      ctx.fill();
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  act(act: string): void {
    if (act === 'help') {
      this.offer = false;
      this.pipes.help();
      this.helped = true;
      this.repaint();
    } else if (act === 'out') this.finish();
  }

  protected quit(): void {
    this.finish();
  }

  private helped = false;
  private finish(): void {
    const { plan } = this;
    this.plan = null;
    this.busy = false;
    if (this.pipes.over && !this.helped) feat('mb-polska');
    this.helped = false;
    plan?.done();
  }
}

const centre = (x: number, y: number): [number, number] => [GRID.x + (x + 0.5) * GRID.s, GRID.y + (y + 0.5) * GRID.s];

/** From one side of a piece to the other, round the bend if there is one. */
function points(from: Dir, to: Dir, cx: number, cy: number): [number, number][] {
  const h = GRID.s / 2, [ax, ay] = STEP[from], [bx, by] = STEP[to];
  if (back(from) === to) return [[cx + ax * h, cy + ay * h], [cx, cy], [cx + bx * h, cy + by * h]];
  const out: [number, number][] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10, u = 1 - t;
    out.push([cx + h * (u * u * ax + t * t * bx), cy + h * (u * u * ay + t * t * by)]);
  }
  return out;
}

function along(pts: readonly [number, number][], k: number): [number, number] {
  const at = k * (pts.length - 1), i = min(pts.length - 2, Math.floor(at)), f = at - i;
  return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f];
}

function path(ctx: CanvasRenderingContext2D, mask: number, cx: number, cy: number): void {
  const [a, b] = ([N, E, S, WEST] as Dir[]).filter((d) => mask & d);
  ctx.beginPath();
  for (const [x, y] of points(a, b, cx, cy)) ctx.lineTo(x, y);
}

function flange(ctx: CanvasRenderingContext2D, x: number, y: number, flat: boolean): void {
  const w = flat ? 54 : 13, h = flat ? 13 : 54;
  const g = ctx.createLinearGradient(x - w / 2, y - h / 2, x + (flat ? w / 2 : 0), y + (flat ? 0 : h / 2));
  g.addColorStop(0, '#f0cf83');
  g.addColorStop(0.4, '#b9842f');
  g.addColorStop(1, '#5a3a12');
  ctx.fillStyle = '#04080a';
  ctx.beginPath();
  ctx.roundRect(x - w / 2 - 2.5, y - h / 2 - 2.5, w + 5, h + 5, 5);
  ctx.fill();
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, 4);
  ctx.fill();
}

function eyes(ctx: CanvasRenderingContext2D, x: number, y: number, lx: number, ly: number, t: number, strain: boolean): void {
  const shut = !strain && (t * 0.31) % 1 > 0.965;
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#04271a';
    ctx.beginPath();
    ctx.ellipse(x + side * 11, y, 11, strain ? 7.5 : 12, 0, 0, 7);
    ctx.fill();
    ctx.fillStyle = shut ? '#2fd985' : '#fff';
    ctx.beginPath();
    ctx.ellipse(x + side * 11, y, 8.6, strain ? 5 : 9.6, 0, 0, 7);
    ctx.fill();
    if (shut) continue;
    ctx.fillStyle = '#04130d';
    ctx.beginPath();
    ctx.arc(x + side * 11 + lx, y + ly + 1, 4.4, 0, 7);
    ctx.fill();
    if (!strain) continue;
    ctx.strokeStyle = '#04271a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + side * 21, y - 14);
    ctx.lineTo(x + side * 4, y - 6);
    ctx.stroke();
  }
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}
