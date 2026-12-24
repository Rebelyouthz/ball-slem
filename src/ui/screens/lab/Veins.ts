import { rgba } from '../../../rendering/GlowSprites';

/** How far a pod has come: what is behind it, what can grow now, and what is alive. */
export type PodState = 'locked' | 'open' | 'alive' | 'asleep';

export interface Pod {
  id: string;
  el: HTMLElement;
  needs: readonly string[];
  state: PodState;
}

interface Bulb {
  x: number;
  y: number;
  r: number;
}
/** One strand of gel, from the pod it grows out of to the pod it feeds. */
interface Strand {
  from: Bulb;
  to: Bulb;
  id: string;
  state: PodState;
  seed: number;
}

const STEPS = 20;
const TAU = Math.PI * 2;
/** Seconds a new strand takes to reach its pod. */
const GROW = 0.62;

const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
/** `a` with `share` of `b` in it. */
function blend(a: string, b: string, share: number): string {
  return `#${[0, 1, 2].map((i) => Math.round(channel(a, i) * (1 - share) + channel(b, i) * share).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * The gel between the pods of one branch. It lies in the scrolling sheet itself, so it never lags
 * behind the pods, and only the branches in sight are drawn.
 */
export class Veins {
  private ctx: CanvasRenderingContext2D;
  private bulbs = new Map<string, Bulb>();
  private strands: Strand[] = [];
  private w = 0;
  private h = 0;
  /** True when the branch grows to the right, as it does on a phone that lies down. */
  private sideways = false;
  private growing = '';
  private grown = 1;
  private readonly rim: string;
  private readonly deep: string;
  private readonly light: string;
  private readonly spine = new Float32Array((STEPS + 1) * 5);

  constructor(private canvas: HTMLCanvasElement, private pods: readonly Pod[], private color: string) {
    this.ctx = canvas.getContext('2d')!;
    this.rim = blend(color, '#02070a', 0.78);
    this.deep = blend(color, '#04261d', 0.42);
    this.light = blend(color, '#ffffff', 0.55);
  }

  /** Finds the pods again. Called when the branch gets another size, never while it is drawn. */
  measure(): void {
    const { canvas } = this;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.w = canvas.clientWidth;
    this.h = canvas.clientHeight;
    if (this.w < 2) return;
    canvas.width = Math.round(this.w * dpr);
    canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.sideways = getComputedStyle(canvas).getPropertyValue('--grows').trim() === 'right';
    const at = canvas.getBoundingClientRect();
    this.bulbs.clear();
    this.strands = [];
    for (const p of this.pods) {
      const b = p.el.getBoundingClientRect();
      this.bulbs.set(p.id, { x: b.left + b.width / 2 - at.left, y: b.top + b.height / 2 - at.top, r: b.width / 2 });
    }
    this.pods.forEach((p, i) => {
      const to = this.bulbs.get(p.id)!;
      const root = this.sideways ? { x: -14, y: to.y, r: 0 } : { x: to.x, y: -14, r: 0 };
      const from = p.needs.length ? p.needs.map((n) => this.bulbs.get(n)!) : [root];
      from.forEach((f, k) => this.strands.push({ from: f, to, id: p.id, state: p.state, seed: i * 2.4 + k * 1.3 }));
    });
  }

  grow(id: string): void {
    this.growing = id;
    this.grown = 0;
  }

  draw(time: number, dt: number): void {
    if (this.w < 2) return;
    const { ctx } = this;
    if (this.growing) {
      this.grown = Math.min(1, this.grown + dt / GROW);
      if (this.grown >= 1) this.growing = '';
    }
    ctx.clearRect(0, 0, this.w, this.h);
    for (const s of this.strands) if (s.state === 'locked' || s.state === 'open') this.dry(s, time);

    const gel = new Path2D();
    const core = new Path2D();
    const shine = new Path2D();
    const wet = this.strands.filter((s) => s.state === 'alive' || s.state === 'asleep');
    const eased = 1 - (1 - this.grown) ** 3;
    for (const s of wet) this.strand(s, time, s.id === this.growing ? eased : 1, gel, core, shine);
    for (const p of this.pods) if (p.state === 'alive' || p.state === 'asleep') this.halo(this.bulbs.get(p.id)!, time, p.id === this.growing ? eased : 1, gel, shine);

    ctx.save();
    ctx.translate(0, 5);
    ctx.fillStyle = 'rgba(1,4,7,0.5)';
    ctx.fill(gel);
    ctx.restore();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = this.rim;
    ctx.stroke(gel);
    const g = this.sideways ? ctx.createLinearGradient(0, 0, this.w, 0) : ctx.createLinearGradient(0, 0, 0, this.h);
    g.addColorStop(0, this.color);
    g.addColorStop(1, this.deep);
    ctx.fillStyle = g;
    ctx.fill(gel);
    ctx.fillStyle = rgba(this.light, 0.3);
    ctx.fill(core);
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = 'rgba(255,255,255,0.62)';
    ctx.stroke(shine);
    for (const s of wet) if (s.state === 'alive' && s.id !== this.growing) this.pearl(s, time);
  }

  /** The way a strand would take, scratched into the glass. */
  private dry(s: Strand, time: number): void {
    const { ctx } = this;
    const [ax, ay, bx, by] = this.bend(s);
    ctx.beginPath();
    ctx.moveTo(s.from.x, s.from.y);
    ctx.bezierCurveTo(ax, ay, bx, by, s.to.x, s.to.y);
    ctx.lineCap = 'round';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(2,6,9,0.75)';
    ctx.stroke();
    if (s.state === 'open') {
      // Drops on their way: this is where the tree can grow next.
      ctx.setLineDash([1, 11]);
      ctx.lineDashOffset = -((time * 15) % 12);
      ctx.lineWidth = 4;
      ctx.strokeStyle = rgba(this.color, 0.85);
    } else {
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(118,146,160,0.3)';
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  private bend(s: Strand): [number, number, number, number] {
    const { from: a, to: b } = s;
    if (this.sideways) {
      const m = (b.x - a.x) * 0.52;
      return [a.x + m, a.y, b.x - m, b.y];
    }
    // The name hangs under the pod, so a strand leaves to the side and then falls.
    const m = b.y - a.y;
    return [a.x + (b.x - a.x) * 0.92, a.y + m * 0.14, b.x, b.y - m * 0.5];
  }

  /** Thick where it sticks, thin in the middle, and a lump that wanders along it. */
  private strand(s: Strand, time: number, reach: number, gel: Path2D, core: Path2D, shine: Path2D): void {
    const { from: a, to: b } = s;
    const [ax, ay, bx, by] = this.bend(s);
    const p = this.spine;
    const lump = this.lump(s, time);
    for (let i = 0; i <= STEPS; i++) {
      const t = (i / STEPS) * reach;
      const u = 1 - t;
      const dx = 3 * u * u * (ax - a.x) + 6 * u * t * (bx - ax) + 3 * t * t * (b.x - bx);
      const dy = 3 * u * u * (ay - a.y) + 6 * u * t * (by - ay) + 3 * t * t * (b.y - by);
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const sway = Math.sin(t * Math.PI) * Math.sin(time * 1.1 + s.seed + t * 5) * 2.4;
      const o = i * 5;
      p[o] = u * u * u * a.x + 3 * u * u * t * ax + 3 * u * t * t * bx + t * t * t * b.x + nx * sway;
      p[o + 1] = u * u * u * a.y + 3 * u * u * t * ay + 3 * u * t * t * by + t * t * t * b.y + ny * sway;
      p[o + 2] = nx;
      p[o + 3] = ny;
      const ends = Math.abs(2 * t - 1) ** 2.4;
      let w = 3.1 + ends * 5.2 + 2.6 * Math.exp(-(((t - lump) / 0.075) ** 2));
      // A tip that is still on its way is a drop, not a cut.
      if (reach < 1) w = (w * (1 - (i / STEPS) * 0.45) + 3.4 * Math.exp(-(((i / STEPS - 0.9) / 0.1) ** 2))) * (i === STEPS ? 0.45 : 1);
      p[o + 4] = w;
    }
    const outline = (path: Path2D, share: number) => {
      for (let i = 0; i <= STEPS; i++) {
        const o = i * 5;
        const x = p[o] + p[o + 2] * p[o + 4] * share;
        const y = p[o + 1] + p[o + 3] * p[o + 4] * share;
        if (i) path.lineTo(x, y);
        else path.moveTo(x, y);
      }
      for (let i = STEPS; i >= 0; i--) {
        const o = i * 5;
        path.lineTo(p[o] - p[o + 2] * p[o + 4] * share, p[o + 1] - p[o + 3] * p[o + 4] * share);
      }
      path.closePath();
    };
    outline(gel, 1);
    outline(core, 0.45);
    // The light comes from above and to the left, so the shine sits on whichever side faces it.
    for (let i = 3; i <= STEPS - 3; i++) {
      const o = i * 5;
      const side = p[o + 2] + p[o + 3] < 0 ? 1 : -1;
      const x = p[o] + p[o + 2] * p[o + 4] * 0.5 * side;
      const y = p[o + 1] + p[o + 3] * p[o + 4] * 0.5 * side;
      if (i === 3 || i === 12) shine.moveTo(x, y);
      else if (i !== 11) shine.lineTo(x, y);
    }
  }

  private lump(s: Strand, time: number): number {
    return (((time * 0.21 + s.seed * 0.37) % 1) + 1) % 1;
  }

  /** The gel a living pod sits in. */
  private halo(b: Bulb, time: number, size: number, gel: Path2D, shine: Path2D): void {
    const seed = b.x * 0.7 + b.y;
    const r = (b.r + 5) * (0.4 + size * 0.6);
    for (let i = 0; i <= 36; i++) {
      // Backwards, like the strands. Where two shapes overlap they add up instead of making a hole.
      const a = -(i / 36) * TAU;
      const d = r + Math.sin(a * 2 + time * 1.3 + seed) * 1.3 + Math.sin(a * 3 - time * 0.9 + seed) * 0.8;
      const x = b.x + Math.cos(a) * d;
      const y = b.y + Math.sin(a) * d;
      if (i) gel.lineTo(x, y);
      else gel.moveTo(x, y);
    }
    gel.closePath();
    shine.moveTo(b.x + Math.cos(-2.75) * (r - 2), b.y + Math.sin(-2.75) * (r - 2));
    shine.arc(b.x, b.y, r - 2, -2.75, -1.85);
  }

  /** The glint on the lump, so it is seen to travel. */
  private pearl(s: Strand, time: number): void {
    const t = this.lump(s, time);
    if (t < 0.16 || t > 0.84) return;
    const [ax, ay, bx, by] = this.bend(s);
    const u = 1 - t;
    const x = u * u * u * s.from.x + 3 * u * u * t * ax + 3 * u * t * t * bx + t * t * t * s.to.x;
    const y = u * u * u * s.from.y + 3 * u * u * t * ay + 3 * u * t * t * by + t * t * t * s.to.y;
    this.ctx.fillStyle = rgba('#ffffff', 0.75 * Math.min(1, (0.5 - Math.abs(t - 0.5)) * 8));
    this.ctx.beginPath();
    this.ctx.ellipse(x - 1.6, y - 1.8, 2.1, 1.4, -0.6, 0, TAU);
    this.ctx.fill();
  }
}
