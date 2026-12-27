import { artUrl } from '../assets/artFiles';
import { drawGlow } from '../rendering/GlowSprites';
import { SlimeActor } from '../rendering/SlimeActor';

type Ctx = CanvasRenderingContext2D;
const { sin, cos, PI, max, min, abs, floor } = Math;

/** The stage in its own px: the floor is at 0, and up is less. */
const WIDE = 360;
const TALL = 210;
const FLOOR = 178;
const G = 620;

interface Bit { x: number; y: number; vx: number; vy: number; r: number; left: number; color: string; mark?: string }

/** One new move or way of life, shown by Vex as long as somebody is looking. Every act is a few seconds that start over. */
interface Act {
  lasts: number;
  /** Called once when `t` passes `at`. */
  cues: readonly (readonly [at: number, go: (s: MoveStage) => void])[];
  /** Every frame. */
  step?: (s: MoveStage, t: number, dt: number) => void;
}

const shot = (s: MoveStage, r: number, v: number, a = 0): void => {
  s.bits.push({ x: s.x + 30, y: s.y - 22, vx: cos(a) * v, vy: sin(a) * v, r, left: 1.6, color: '#8dff9f' });
  s.vex.state.weaponRecoil = 1;
  s.vex.poke(0.2 + r * 0.05);
};
const ring = (s: MoveStage, x: number, y: number, color: string, r = 60): void => void s.rings.push({ x, y, r, t: 0, color });

const ACTS: Record<string, Act> = {
  fm_feather: { lasts: 2.6, cues: [[0, (s) => s.at(0, 150)]], step: (s, t) => { if (t < 2.1) s.at(sin(t * 3.4) * 46, max(0, 150 - t * 72)); } },
  fm_anchor: {
    lasts: 2.2,
    cues: [[0.2, (s) => s.vex.hop(420)], [0.86, (s) => s.vex.liftTo(s.vex.height, -900)], [1.06, (s) => { ring(s, 0, 0, '#ffd24a', 150); ring(s, 0, 0, '#ff8a3a', 90); s.shake = 1; s.spray(16, '#ffd24a'); }]],
  },
  fm_ball: { lasts: 2.9, cues: [[0, (s) => s.at(0, 160)], [0.74, (s) => { s.vex.liftTo(1, 330); s.spray(8, '#5dffa0'); }], [1.82, (s) => { s.vex.liftTo(1, 210); s.spray(5, '#5dffa0'); }]] },
  jm_double: { lasts: 2.2, cues: [[0.2, (s) => s.vex.hop(300)], [0.66, (s) => { s.vex.liftTo(s.vex.height, 270); ring(s, s.x, -s.vex.height, '#2ef79f', 46); s.vex.perform('front'); s.spray(8, '#5dffa0'); }]] },
  jm_long: { lasts: 2.2, cues: [[0, (s) => s.at(-130, 0)], [0.6, (s) => s.vex.hop(270)]], step: (s, t, dt) => { if (t < 1.55) s.go(t < 0.6 ? 90 : 235, dt); } },
  jm_bounce: { lasts: 3.2, cues: [[0.15, (s) => s.vex.hop(170)], [0.72, (s) => s.beat(225, 1)], [1.46, (s) => s.beat(285, 2)], [2.4, (s) => s.beat(180, 3)]] },
  rm_sling: { lasts: 2.4, cues: [[1.02, (s) => { s.vex.liftTo(s.vex.height, 300); s.vex.perform('sling'); ring(s, s.x, -s.vex.height, '#c8f04f', 50); }]], step: (s, t, dt) => { if (t < 1.02) s.swing(-1.15 + t * 2.05, 0); else s.go(230, dt); } },
  rm_twin: { lasts: 2.8, cues: [[0.8, (s) => s.vex.liftTo(s.vex.height, 190)], [1.98, (s) => s.vex.liftTo(s.vex.height, 230)]], step: (s, t, dt) => { if (t < 0.8) s.swing(-1.1 + t * 2.1, -80); else if (t < 1.16) s.go(210, dt); else if (t < 1.98) s.swing(-0.75 + (t - 1.16) * 2.1, 80); else s.go(190, dt); } },
  rm_hook: {
    lasts: 2.4,
    cues: [[0, (s) => { s.at(-110, 0); s.foe = 1; }], [1.06, (s) => { s.foe = 0; s.vex.liftTo(s.vex.height, 260); s.vex.perform('front'); s.spray(18, '#ff8a9a', 92, -46); ring(s, 92, -46, '#ffd24a', 70); }]],
    step: (s, t, dt) => { if (t > 0.55 && t < 1.06) { const k = (t - 0.55) / 0.51; s.at(-110 + 202 * k * k, 82 * k); s.line = [92, -44]; } else if (t > 1.06) s.go(-40, dt); },
  },
  bm_tough: { lasts: 1.9, step: (s) => { for (const b of s.bits) if (b.color === '#ff7a5a' && b.x > -44 && b.vx > 0) Object.assign(b, { vx: -210, vy: -190 }); }, cues: [[0.2, (s) => s.throwAt(260)], [0.62, (s) => { ring(s, -16, -24, '#8fd4ff', 54); s.vex.poke(1); s.spray(6, '#cbd5e1', -30, -24); }], [1, (s) => s.throwAt(260)], [1.42, (s) => { ring(s, -16, -24, '#8fd4ff', 54); s.vex.feel('smug', 0.5); }]] },
  bm_heal: { lasts: 2.2, cues: [[0, (s) => s.vex.feel('happy', 2)], ...[0.2, 0.55, 0.9, 1.25, 1.6].map((at, i) => [at, (s: MoveStage) => void s.bits.push({ x: -24 + ((i * 29) % 50), y: -44, vx: 0, vy: -52, r: 11, left: 1.1, color: '#5dffa0', mark: '+' })] as const)] },
  bm_reflex: { lasts: 2.6, cues: [[0.1, (s) => s.throwAt(330)], [1.5, (s) => { s.vex.hop(210); s.vex.feel('cheeky', 1); }]], step: (s, t) => { for (const b of s.bits) if (b.color === '#ff7a5a') b.vx = abs(b.x) < 90 && t < 2 ? 42 : 330; } },
  sm_heavy: { lasts: 2.2, cues: [0.3, 1, 1.7].map((at) => [at, (s: MoveStage) => { shot(s, 13, 250); s.x = -92; s.shake = 0.5; }] as const), step: (s, _, dt) => { s.x += (-80 - s.x) * min(1, dt * 6); } },
  sm_fast: { lasts: 1.6, cues: Array.from({ length: 13 }, (_, i) => [0.1 + i * 0.11, (s: MoveStage) => shot(s, 4.5, 430, sin(i * 2.1) * 0.05)] as const) },
  sm_bounce: { lasts: 2.2, cues: [0.2, 0.9, 1.6].map((at) => [at, (s: MoveStage) => shot(s, 6, 330, -0.72)] as const), step: (s) => { for (const b of s.bits) { if ((b.y < -168 && b.vy < 0) || (b.y > -5 && b.vy > 0)) { b.vy *= -1; ring(s, b.x, b.y, '#8dff9f', 22); } if (b.x > 172 && b.vx > 0) { b.vx *= -1; ring(s, b.x, b.y, '#8dff9f', 22); } } } },
  pm_gems: { lasts: 1.8, cues: Array.from({ length: 9 }, (_, i) => [0.1 + i * 0.16, (s: MoveStage) => s.lure('#e879f9', i)] as const) },
  pm_chest: { lasts: 2, cues: [[0.5, (s) => { s.spray(12, '#ffd24a', 70, -20); s.bits.push({ x: 70, y: -26, vx: -58, vy: -150, r: 15, left: 1.3, color: '#ffd24a', mark: '⚿' }); s.vex.feel('stars', 1.2); }]] },
  pm_safe: { lasts: 2, cues: [[0.2, (s) => s.vex.feel('scared', 0.8)], [0.8, (s) => { s.spray(3, '#ffd24a'); ring(s, 0, -24, '#ffd24a', 62); s.vex.feel('smug', 1.1); }]] },
};
export const hasAct = (id: string): boolean => id in ACTS;

/** Draws one act on a canvas of its own. */
export class MoveStage {
  readonly el = document.createElement('canvas');
  readonly vex = new SlimeActor();
  readonly bits: Bit[] = [];
  readonly rings: { x: number; y: number; r: number; t: number; color: string }[] = [];
  x = 0;
  foe = 0;
  shake = 0;
  line: readonly [number, number] | null = null;
  private ctx = this.el.getContext('2d')!;
  private act: Act;
  private t = 0;
  private enemy = new Image();

  constructor(private id: string, private color: string) {
    this.act = ACTS[id];
    this.el.className = 'better__stage';
    this.el.setAttribute('aria-hidden', 'true');
    if (id === 'rm_hook') this.enemy.src = artUrl('en_crawler');
    this.vex.sync();
    this.start();
  }

  get y(): number {
    return -this.vex.height;
  }

  at(x: number, up: number): void {
    this.x = x;
    if (up > 0) this.vex.liftTo(up, 0);
    else if (this.vex.height > 0) this.vex.settle();
  }

  go(v: number, dt: number): void {
    this.x = max(-150, min(150, this.x + v * dt));
    this.vex.state.vx = v;
  }

  /** On the line, `a` radians out from straight below a hook over `x`. */
  swing(a: number, x: number): void {
    this.x = x + sin(a) * 110;
    this.vex.liftTo(150 - cos(a) * 110);
    this.line = [x, -178];
  }

  beat(v: number, n: number): void {
    this.vex.liftTo(1, v);
    this.spray(3 + n * 3, '#2ef79f');
    ring(this, this.x, 0, '#2ef79f', 26 + n * 16);
  }

  throwAt(v: number): void {
    this.bits.push({ x: -170, y: -24, vx: v, vy: 0, r: 8, left: 1.8, color: '#ff7a5a' });
  }

  lure(color: string, i: number): void {
    const a = i * 2.4;
    const x = cos(a) * 150, y = -90 - sin(a) * 70;
    this.bits.push({ x, y, vx: -x * 1.8, vy: (-24 - y) * 1.8, r: 8, left: 0.56, color, mark: '◆' });
  }

  spray(n: number, color: string, x = this.x, y = this.y): void {
    for (let i = 0; i < n; i++) {
      const a = -PI * (0.1 + (0.8 * (i + Math.random())) / n);
      const v = 90 + Math.random() * 170;
      this.bits.push({ x, y: y - 6, vx: cos(a) * v, vy: sin(a) * v, r: 2 + Math.random() * 3.5, left: 0.7, color });
    }
  }

  private start(): void {
    this.t = 0;
    this.vex.settle();
    this.x = this.id.startsWith('sm_') ? -80 : 0;
    this.foe = 0;
    this.bits.length = 0;
    this.vex.lookAt(90, 0);
    this.vex.state.aimAngle = this.id === 'sm_bounce' ? -0.72 : 0;
  }

  update(dt: number): void {
    const was = this.t;
    this.t += dt;
    if (this.t > this.act.lasts) return this.start();
    this.line = null;
    this.vex.state.vx = 0;
    this.act.step?.(this, this.t, dt);
    for (const [at, go] of this.act.cues) if ((was < at || (at === 0 && was === 0)) && this.t >= at) go(this);
    const s = this.vex.state;
    s.grappleActive = !!this.line;
    if (this.line) {
      s.grappleX = s.x + this.line[0] - this.x;
      s.grappleY = s.y + this.line[1] - this.y;
    }
    this.vex.update(dt);
    this.shake = max(0, this.shake - dt * 3);
    for (const r of this.rings) r.t += dt * 2.6;
    while (this.rings[0]?.t > 1) this.rings.shift();
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.r < 6 && this.id.slice(0, 3) !== 'sm_') b.vy += G * dt;
      if ((b.left -= dt) <= 0) this.bits.splice(i, 1);
    }
    this.draw();
  }

  private draw(): void {
    const c = this.el;
    const rect = c.getBoundingClientRect();
    const dpr = min(2, devicePixelRatio);
    const w = floor(rect.width * dpr);
    if (!w) return;
    if (c.width !== w) {
      c.width = w;
      c.height = floor((w * TALL) / WIDE);
    }
    const { ctx } = this;
    const k = w / WIDE;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.setTransform(k, 0, 0, k, (WIDE / 2) * k + sin(this.t * 90) * this.shake * 4 * k, FLOOR * k);
    drawGlow(ctx, this.color, 0, -60, 190, 0.2);
    this.floor(ctx);
    for (const r of this.rings) {
      ctx.globalAlpha = 1 - r.t;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 5 * (1 - r.t) + 1;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.r * (0.3 + r.t * 0.7), r.r * (0.3 + r.t * 0.7) * (r.y === 0 ? 0.28 : 1), 0, 0, PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (this.foe && this.enemy.naturalWidth) ctx.drawImage(this.enemy, 92 - 34, -62, 68, (68 * this.enemy.naturalHeight) / this.enemy.naturalWidth);
    this.vex.draw(ctx, this.x, 0, 1);
    for (const b of this.bits) {
      ctx.globalAlpha = min(1, b.left * 4);
      if (b.mark) {
        ctx.fillStyle = b.color;
        ctx.font = `900 ${b.r * 2.1}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#05100c';
        ctx.lineWidth = 3;
        ctx.strokeText(b.mark, b.x, b.y);
        ctx.fillText(b.mark, b.x, b.y);
        continue;
      }
      if (b.r > 4) drawGlow(ctx, b.color, b.x, b.y, b.r * 3, 0.5);
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private floor(ctx: Ctx): void {
    const g = ctx.createLinearGradient(-170, 0, 170, 0);
    g.addColorStop(0, 'rgba(70,96,108,0)');
    g.addColorStop(0.2, '#46606c');
    g.addColorStop(0.8, '#46606c');
    g.addColorStop(1, 'rgba(70,96,108,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-170, 0, 340, 7);
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = this.color;
    ctx.fillRect(-110, 0, 220, 1.6);
    ctx.globalAlpha = 1;
  }
}
