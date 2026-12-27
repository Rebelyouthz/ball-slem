import { sfx } from '../../audio/AudioEngine';
import { input } from '../../input/InputManager';
import { tr } from '../../i18n';
import { drawGlow } from '../../rendering/GlowSprites';
import { worldArt } from '../../rendering/world/WorldArt';
import { grades } from '../../rpg/Grade';
import { Screen } from '../Screen';
import { badge } from '../GradeBadge';

type Ctx = CanvasRenderingContext2D;
const { sin, cos, min, max, PI, random, floor } = Math;

/** Three knocks from underneath, and then it gives. */
const KNOCKS = [0.35, 0.75, 1.1] as const;
const BREAKS = 1.5;
const LASTS = 5.2;
/** Nobody taps this away by accident in the heat of the fight. */
const HOLD = 0.6;
const COLS = 11;
const ROWS = 5;

const LINE: readonly string[] = [
  tr`Grått`, tr`Grönt`, tr`Nu kan saker bli blå`, tr`Nu kan saker bli lila`, tr`Nu kan saker bli guld`, tr`Nu kan saker bli röda`,
];

interface Shard {
  /** Corners around its own middle. */
  shape: [number, number][];
  x: number;
  y: number;
  dx: number;
  dy: number;
  vx: number;
  vy: number;
  a: number;
  spin: number;
  late: number;
}

const back = (t: number): number => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

/** The ceiling over everything that can be found is a real ceiling. Somebody has just been hit so hard that it cracked. */
export class CeilingScreen extends Screen {
  readonly opaque = false;
  private t = 0;
  private from = 1;
  private to = 2;
  private then: (() => void) | null = null;
  private slab: HTMLCanvasElement | null = null;
  private shards: Shard[] = [];
  private cracks: [number, number][][] = [];
  private dust: { x: number; y: number; vx: number; vy: number; r: number; life: number }[] = [];
  private w = 1;
  private h = 1;
  private calm = false;

  constructor(host: import('../Screen').UiHost) {
    super(host, 'ceiling-screen');
  }

  prepare(from: number, to: number, then: () => void): void {
    this.from = from;
    this.to = to;
    this.then = then;
    this.t = 0;
    this.dust = [];
    this.w = 0;
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  paint(): void {
    const color = grades[this.to].color;
    this.el.style.setProperty('--grade', color);
    this.el.innerHTML = `<canvas data-act="skip" data-nav="skip"></canvas><div class="ceiling__words" aria-live="polite"><p>${tr`Taket är höjt`}</p><h2>${LINE[this.to] ?? ''}</h2></div>`;
  }

  /** The slab as one picture, how it breaks, and the cracks on the way there. */
  private build(): void {
    const { w, h } = this;
    const deep = h * 0.56;
    const c = document.createElement('canvas');
    c.width = Math.ceil(w);
    c.height = Math.ceil(deep);
    const g = c.getContext('2d')!;
    g.fillStyle = '#232c30';
    g.fillRect(0, 0, w, deep);
    const rock = worldArt.image('wl_acid') ?? worldArt.image('wl_mine');
    if (rock) {
      const tw = max(260, w / 3.2), th = (rock.naturalHeight / rock.naturalWidth) * tw;
      for (let y = deep; y > -th; y -= th - 2) for (let x = 0; x < w; x += tw - 2) g.drawImage(rock, x, y - th, tw, th);
    }
    const shade = g.createLinearGradient(0, 0, 0, deep);
    shade.addColorStop(0, 'rgba(2,5,7,.8)');
    shade.addColorStop(0.7, 'rgba(2,5,7,.34)');
    shade.addColorStop(1, 'rgba(2,5,7,.04)');
    g.fillStyle = shade;
    g.fillRect(0, 0, w, deep);
    // A lip of light along the edge, in the finest colour there has been so far.
    g.fillStyle = grades[this.from].color;
    g.globalAlpha = 0.85;
    g.fillRect(0, deep - 5, w, 5);
    g.globalAlpha = 1;
    this.slab = c;

    const at = (i: number, j: number): [number, number] => {
      const wild = i > 0 && i < COLS && j > 0 && j < ROWS;
      const s = sin(i * 127.1 + j * 311.7) * 43758.5, u = sin(i * 269.5 + j * 183.3) * 43758.5;
      return [((i + (wild ? (s - floor(s) - 0.5) * 0.8 : 0)) / COLS) * w, ((j + (wild ? (u - floor(u) - 0.5) * 0.8 : 0)) / ROWS) * deep];
    };
    this.shards = [];
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const quad = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      for (const tri of [[quad[0], quad[1], quad[2]], [quad[0], quad[2], quad[3]]]) {
        const x = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, y = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
        const ox = (x - w / 2) / w, oy = (y - deep) / deep;
        this.shards.push({
          shape: tri.map(([a, b]) => [a - x, b - y]), x, y, dx: 0, dy: 0,
          vx: ox * w * 1.5 + (random() - 0.5) * 120, vy: -h * (0.85 + random() * 0.5) * (1 + oy * 0.4), a: 0, spin: (random() - 0.5) * 7,
          late: Math.hypot(ox, oy * 0.6) * 0.32,
        });
      }
    }
    this.cracks = [];
    for (let i = 0; i < 13; i++) {
      let a = PI + (i / 12) * PI, x = w / 2, y = deep;
      const line: [number, number][] = [[x, y]];
      for (let k = 0; k < 9; k++) {
        a += (random() - 0.5) * 0.8;
        const step = (w * 0.055) * (0.6 + random() * 0.8);
        x += cos(a) * step;
        y = min(deep, y + sin(a) * step);
        line.push([x, y]);
      }
      this.cracks.push(line);
    }
  }

  update(dt: number): void {
    const before = this.t;
    this.t += min(dt, 0.05);
    const { t } = this;
    KNOCKS.forEach((k, i) => {
      if (before >= k || t < k) return;
      sfx.sound('knock', undefined, 1, 0.7);
      sfx.sound('boulder', undefined, 0.45 + i * 0.2, 0.8);
      input.rumble(0.35 + i * 0.2, 0.3, 90);
      for (let n = 0; n < 10 + i * 8; n++) this.puff(-60);
    });
    if (before < BREAKS && t >= BREAKS) {
      sfx.sound('boss-boom', undefined, 0.9);
      sfx.sound('glass-break', undefined, 0.8, 0.8);
      sfx.jingle('evolve', 1, 0.15);
      input.rumble(1, 1, 420);
      for (let n = 0; n < 70; n++) this.puff(-460);
    }
    for (const d of this.dust) {
      d.vy += 900 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.life -= dt;
    }
    this.dust = this.dust.filter((d) => d.life > 0);
    this.el.classList.toggle('is-open', t > BREAKS + 0.1);
    this.draw();
    const skip = t > HOLD && (input.consumePress('menuConfirm') || input.consumePress('jump') || input.consumePress('menuBack'));
    if (skip && t < BREAKS) this.t = BREAKS - 0.001;
    else if (skip || t > LASTS) this.done();
  }

  act(): void {
    if (this.t < HOLD) return;
    if (this.t < BREAKS) this.t = BREAKS - 0.001;
    else this.done();
  }
  back(): void {
    this.act();
  }

  private done(): void {
    const { then } = this;
    this.then = null;
    this.slab = null;
    then?.();
    // Kaelen has seen the invoice.
    if (this.to === 3) this.host.sim.script.say('k11-09');
  }

  private puff(up: number): void {
    this.dust.push({ x: this.w * (0.5 + (random() - 0.5) * 0.6), y: this.h * 0.56, vx: (random() - 0.5) * 420, vy: up * random() + 60, r: 1.5 + random() * 5, life: 0.7 + random() * 0.8 });
  }

  private draw(): void {
    const cv = this.el.querySelector('canvas');
    if (!cv) return;
    const w = this.el.clientWidth, h = this.el.clientHeight, dpr = min(2, devicePixelRatio || 1);
    if (this.w !== w || this.h !== h || !this.slab) {
      this.w = w;
      this.h = h;
      cv.width = w * dpr;
      cv.height = h * dpr;
      this.build();
    }
    const ctx: Ctx = cv.getContext('2d')!;
    const { t, to } = this;
    const color = grades[to].color, deep = h * 0.56;
    const open = max(0, t - BREAKS);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = `rgba(3,8,10,${min(0.82, t * 3)})`;
    ctx.fillRect(0, 0, w, h);
    const last = KNOCKS.filter((k) => t >= k).length;
    const since = last ? t - KNOCKS[last - 1] : 9;
    const shake = this.calm ? 0 : max(0, 1 - since * 5) * (3 + last * 3) + max(0, 1 - open * 2.4) * (open ? 16 : 0);
    ctx.translate((random() - 0.5) * shake, (random() - 0.5) * shake);

    const cx = w / 2, cy = h * 0.36, r = min(w * 0.21, h * 0.16);
    if (open) this.light(ctx, cx, cy, r, open, color);
    if (this.slab && open < 1.9) {
      const press = open ? 0 : 1 - min(1, t * 5);
      ctx.save();
      ctx.translate(0, -press * deep);
      if (!open) {
        ctx.drawImage(this.slab, 0, 0);
        this.crack(ctx, last, since, color);
      } else for (const s of this.shards) this.shard(ctx, s, open);
      ctx.restore();
    }
    if (open) this.gem(ctx, cx, cy, r, open);
    for (const d of this.dust) {
      ctx.globalAlpha = min(1, d.life * 2);
      ctx.fillStyle = d.r > 4 ? '#4c585c' : open ? color : '#93a3a6';
      ctx.fillRect(d.x, d.y, d.r, d.r);
    }
    ctx.globalAlpha = 1;
    this.row(ctx, open);
  }

  private crack(ctx: Ctx, n: number, since: number, color: string): void {
    if (!n) return;
    const grow = (n - 1 + min(1, since * 7)) / KNOCKS.length;
    ctx.save();
    ctx.lineJoin = 'round';
    for (const [width, style, alpha] of [[9, color, 0.28 * grow], [4.5, '#04080a', 1], [1.8, color, 0.5 + 0.5 * grow]] as const) {
      ctx.lineWidth = width;
      ctx.strokeStyle = style;
      ctx.globalAlpha = alpha;
      this.cracks.forEach((line, i) => {
        const far = grow * (0.6 + 0.4 * sin(i * 5.1) ** 2) * (line.length - 1);
        ctx.beginPath();
        ctx.moveTo(line[0][0], line[0][1]);
        for (let k = 1; k <= far + 1 && k < line.length; k++) {
          const f = min(1, far - k + 1), [ax, ay] = line[k - 1], [bx, by] = line[k];
          ctx.lineTo(ax + (bx - ax) * f, ay + (by - ay) * f);
        }
        ctx.stroke();
      });
    }
    ctx.restore();
    drawGlow(ctx, color, this.w / 2, this.h * 0.56, 60 + grow * 170, grow * 0.8);
  }

  private shard(ctx: Ctx, s: Shard, open: number): void {
    const t = max(0, open - s.late);
    const x = s.x + s.vx * t, y = s.y + s.vy * t + 1500 * t * t;
    if (y > this.h + 160) return;
    const near = 1 + t * 0.5;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.calm ? 0 : s.spin * t);
    ctx.scale(near, near);
    const path = (dx: number, dy: number): void => {
      ctx.beginPath();
      for (const [a, b] of s.shape) ctx.lineTo(a + dx, b + dy);
      ctx.closePath();
    };
    // Rock is thick: the broken side underneath catches the light from the stone behind it.
    const thick = min(11, 3 + t * 26);
    path(thick * 0.5, thick);
    ctx.fillStyle = '#0a0f12';
    ctx.fill();
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = grades[this.to].color;
    ctx.fill();
    ctx.globalAlpha = 1;
    path(0, 0);
    ctx.save();
    ctx.clip();
    ctx.drawImage(this.slab!, -s.x, -s.y);
    ctx.restore();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#04080a';
    ctx.stroke();
    // Only the edge that faces the stone is lit.
    const [a, b] = s.shape;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = grades[this.to].color;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
    ctx.restore();
  }

  private light(ctx: Ctx, x: number, y: number, r: number, open: number, color: string): void {
    const k = min(1, open * 2.4);
    drawGlow(ctx, color, x, y, r * (3 + k * 3.4), 0.75 * k);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.calm ? 0 : open * 0.16);
    ctx.globalCompositeOperation = 'lighter';
    const far = Math.hypot(this.w, this.h) * 0.62 * k;
    const ray = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, far + 1);
    ray.addColorStop(0, color);
    ray.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ray;
    ctx.globalAlpha = 0.2;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * PI * 2, half = 0.07 + 0.05 * sin(i * 2.6);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(cos(a - half) * far, sin(a - half) * far);
      ctx.lineTo(cos(a + half) * far, sin(a + half) * far);
      ctx.fill();
    }
    ctx.restore();
    if (open < 0.22) {
      ctx.fillStyle = `rgba(255,255,255,${(0.22 - open) * 3})`;
      ctx.fillRect(-40, -40, this.w + 80, this.h + 80);
    }
  }

  private gem(ctx: Ctx, x: number, y: number, r: number, open: number): void {
    const k = back(min(1, open / 0.5));
    const land = max(0, 1 - Math.abs(open - 0.5) * 5) * 0.12;
    ctx.save();
    ctx.translate(x, y + sin(open * 2.2) * 5);
    ctx.scale(k * (1 + land), k * (1 - land));
    badge(ctx, this.to, r, true, open);
    ctx.restore();
  }

  /** All of them in a row: what is open, what has just opened, and what is still over the roof. */
  private row(ctx: Ctx, open: number): void {
    const n = grades.length, r = min(19, this.w / 26), step = r * 2.9, y = this.h * 0.86;
    for (let i = 0; i < n; i++) {
      const fresh = i > this.from && i <= this.to;
      const lit = i <= this.from || (fresh && open > 0.55);
      const pop = fresh && open > 0.55 ? 1 + max(0, 1 - (open - 0.55) * 3.4) * 0.8 : 1;
      ctx.save();
      ctx.translate(this.w / 2 + (i - (n - 1) / 2) * step, y);
      ctx.scale(pop, pop);
      ctx.globalAlpha = min(1, this.t * 2) * (lit ? 1 : 0.5);
      if (fresh && lit) drawGlow(ctx, grades[i].color, 0, 0, r * 2.6, 0.7);
      badge(ctx, i, r, lit, 0);
      ctx.restore();
    }
  }
}
