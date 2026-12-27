import { flares } from './Flares';
import { SHAFT_L, SHAFT_R } from './Constants';
import { glowSprite } from '../rendering/GlowSprites';
import type { Platform } from '../world/Entities';

/**
 * Zero-GC TypedArray Struct-of-Arrays (SoA) FX Pool!
 * Pre-allocates 6,000 particles, 384 physical gibs, 96 shockwave rings, 96 impact slashes, and 96 floating texts.
 * Zero heap allocations during active 120Hz gameplay.
 */
export type Surface = Pick<Platform, 'x' | 'y' | 'w' | 'broken' | 'spots'>;

/** Blood and oil do not light up. */
const MATTE = new Set(['#dc2626', '#c8162a', '#26313b']);

const MAX_PARTICLES = 6000;
const MAX_GIBS = 384;
const MAX_RINGS = 96;
const MAX_SLASHES = 96;
const MAX_TEXTS = 96;
/** Floating texts rise about 60 px, so starting here keeps them below the depth counter. */
const TEXT_TOP = 210;
/** A move and how many in a row: "Rodeo x7". */
const COUNTS = / x\d+$/;
const TEXTS_AT_ONCE = 5;
/** Seconds left when a text starts to fade. */
const TEXT_EXIT = 0.2;

export class ParticlePool {
  /** Share of everything asked for that is really made. Slow machines get fewer pieces, never none. */
  density = 1;

  // Particles SoA
  public pCount = 0;
  public px = new Float32Array(MAX_PARTICLES);
  public py = new Float32Array(MAX_PARTICLES);
  public pvx = new Float32Array(MAX_PARTICLES);
  public pvy = new Float32Array(MAX_PARTICLES);
  public pr = new Float32Array(MAX_PARTICLES);
  public plife = new Float32Array(MAX_PARTICLES);
  public pmax = new Float32Array(MAX_PARTICLES);
  public pgrav = new Float32Array(MAX_PARTICLES);
  public pflags = new Uint8Array(MAX_PARTICLES); // bit 0: stick, bit 1: matte, bit 2: glow/spark
  public pcolor: string[] = new Array(MAX_PARTICLES).fill('#fff');
  private pCursor = 0;

  // Gibs SoA
  public gx = new Float32Array(MAX_GIBS);
  public gy = new Float32Array(MAX_GIBS);
  public gvx = new Float32Array(MAX_GIBS);
  public gvy = new Float32Array(MAX_GIBS);
  public grot = new Float32Array(MAX_GIBS);
  public gvr = new Float32Array(MAX_GIBS);
  public gw = new Float32Array(MAX_GIBS);
  public gh = new Float32Array(MAX_GIBS);
  public glife = new Float32Array(MAX_GIBS);
  public gcolor: string[] = new Array(MAX_GIBS).fill('#fff');
  private gCursor = 0;

  // Rings SoA
  public rx = new Float32Array(MAX_RINGS);
  public ry = new Float32Array(MAX_RINGS);
  public rr = new Float32Array(MAX_RINGS);
  public rmaxR = new Float32Array(MAX_RINGS);
  public rlife = new Float32Array(MAX_RINGS);
  public rmax = new Float32Array(MAX_RINGS);
  public rcolor: string[] = new Array(MAX_RINGS).fill('#38e8ff');
  private rCursor = 0;

  // Anime Impact Slashes SoA
  public sx = new Float32Array(MAX_SLASHES);
  public sy = new Float32Array(MAX_SLASHES);
  public sang = new Float32Array(MAX_SLASHES);
  public slen = new Float32Array(MAX_SLASHES);
  public slife = new Float32Array(MAX_SLASHES);
  public smax = new Float32Array(MAX_SLASHES);
  public scolor: string[] = new Array(MAX_SLASHES).fill('#fde047');
  private sCursor = 0;

  // Floating Combat Texts SoA
  public tx = new Float32Array(MAX_TEXTS);
  public ty = new Float32Array(MAX_TEXTS);
  public tvy = new Float32Array(MAX_TEXTS);
  public tsize = new Float32Array(MAX_TEXTS);
  public tlife = new Float32Array(MAX_TEXTS);
  public tmax = new Float32Array(MAX_TEXTS);
  public ttext: string[] = new Array(MAX_TEXTS).fill('');
  public tcolor: string[] = new Array(MAX_TEXTS).fill('#fff');
  private tCursor = 0;

  clearAll(): void {
    this.plife.fill(0);
    this.glife.fill(0);
    this.rlife.fill(0);
    this.slife.fill(0);
    this.tlife.fill(0);
  }

  spawnParticles(
    x: number,
    y: number,
    count: number,
    color: string,
    speed = 210,
    size = 4.2,
    gravity = 500,
    stick = false,
    angCenter: number | null = null,
    spread = Math.PI * 2,
    glow = false
  ): void {
    const flags = (stick ? 1 : 0) | (MATTE.has(color) ? 2 : 0) | (glow ? 4 : 0);
    const n = Math.max(1, Math.round(count * this.density));
    for (let i = 0; i < n; i++) {
      const idx = this.pCursor;
      this.pCursor = (this.pCursor + 1) % MAX_PARTICLES;
      const a = angCenter !== null ? angCenter + (Math.random() - 0.5) * spread : Math.random() * Math.PI * 2;
      const sp = speed * (0.28 + Math.random() * 0.94);
      const life = 0.38 + Math.random() * 0.65;
      this.px[idx] = x;
      this.py[idx] = y;
      this.pvx[idx] = Math.cos(a) * sp;
      this.pvy[idx] = Math.sin(a) * sp - (angCenter === null ? speed * 0.18 : 0);
      this.pr[idx] = size * (0.55 + Math.random() * 0.9);
      this.plife[idx] = life;
      this.pmax[idx] = life;
      this.pgrav[idx] = gravity;
      this.pflags[idx] = flags;
      this.pcolor[idx] = color;
    }
  }

  spawnSingleDrip(x: number, y: number, vx: number, vy: number, r: number, color: string, life = 0.55, gravity = 480, stick = true): void {
    const idx = this.pCursor;
    this.pCursor = (this.pCursor + 1) % MAX_PARTICLES;
    this.px[idx] = x;
    this.py[idx] = y;
    this.pvx[idx] = vx;
    this.pvy[idx] = vy;
    this.pr[idx] = r;
    this.plife[idx] = life;
    this.pmax[idx] = life;
    this.pgrav[idx] = gravity;
    this.pflags[idx] = stick ? 1 : 4;
    this.pcolor[idx] = color;
  }

  spawnGibs(x: number, y: number, count: number, c1: string, c2: string): void {
    for (let i = 0; i < count; i++) {
      const idx = this.gCursor;
      this.gCursor = (this.gCursor + 1) % MAX_GIBS;
      const a = -Math.PI * 0.12 - Math.random() * Math.PI * 0.76;
      const sp = 140 + Math.random() * 260;
      this.gx[idx] = x;
      this.gy[idx] = y;
      this.gvx[idx] = Math.cos(a) * sp;
      this.gvy[idx] = Math.sin(a) * sp - 90;
      this.grot[idx] = Math.random() * Math.PI * 2;
      this.gvr[idx] = (Math.random() - 0.5) * 20;
      this.gw[idx] = 5 + Math.random() * 8;
      this.gh[idx] = 4 + Math.random() * 6;
      this.glife[idx] = 1.55 + Math.random() * 0.85;
      this.gcolor[idx] = i % 2 === 0 ? c1 : c2;
    }
  }

  spawnShockwave(x: number, y: number, color = '#38e8ff', maxR = 120, dur = 0.36): void {
    const idx = this.rCursor;
    this.rCursor = (this.rCursor + 1) % MAX_RINGS;
    this.rx[idx] = x;
    this.ry[idx] = y;
    this.rr[idx] = 10;
    this.rmaxR[idx] = maxR;
    this.rlife[idx] = dur;
    this.rmax[idx] = dur;
    this.rcolor[idx] = color;
    // Whatever goes off lights up what is around it.
    flares.add(x, y, color, 60 + maxR * 1.5, Math.min(1.5, 0.35 + maxR / 190), dur * 1.15);
  }

  spawnSlash(x: number, y: number, color = '#fde047', len = 140, ang?: number): void {
    const idx = this.sCursor;
    this.sCursor = (this.sCursor + 1) % MAX_SLASHES;
    this.sx[idx] = x;
    this.sy[idx] = y;
    this.sang[idx] = ang ?? ((Math.random() - 0.5) * 1.5 - 0.35);
    this.slen[idx] = len;
    this.slife[idx] = 0.16;
    this.smax[idx] = 0.16;
    this.scolor[idx] = color;
  }

  spawnText(x: number, y: number, text: string, color = '#fff', size = 16): void {
    const idx = this.tCursor;
    this.tCursor = (this.tCursor + 1) % MAX_TEXTS;
    this.tidyTexts(text);
    // Keep clear of the bars and counters along the top edge of the screen.
    y = Math.max(y, TEXT_TOP);
    const step = size * (y - size * 3 < TEXT_TOP ? 1.25 : -1.25);
    // Several things often happen in one hit. Stack the words instead of printing them on top of
    // each other: move on until the line is free, downwards when there is no room above.
    this.tlife[idx] = 0;
    const half = text.length * size * 0.3;
    // Long words by the wall would lose their ends on an upright phone.
    if (half * 2 < SHAFT_R - SHAFT_L) x = Math.max(SHAFT_L + half, Math.min(SHAFT_R - half, x));
    for (let tries = 0; tries <= TEXTS_AT_ONCE; tries++) {
      let busy = false;
      for (let i = 0; i < MAX_TEXTS && !busy; i++) {
        if (this.tlife[i] <= 0) continue;
        const reach = half + this.ttext[i].length * this.tsize[i] * 0.3;
        busy = Math.abs(this.tx[i] - x) < reach && Math.abs(this.ty[i] - y) < (this.tsize[i] + size) * 0.62;
      }
      if (!busy) break;
      y += step;
    }
    this.tx[idx] = x;
    this.ty[idx] = y;
    this.tvy[idx] = -76;
    this.tsize[idx] = size;
    this.tlife[idx] = 1.18;
    this.tmax[idx] = 1.18;
    this.ttext[idx] = text;
    this.tcolor[idx] = color;
  }

  /** "Rodeo x7" takes the place of "Dubbelvolt x6", and the oldest words leave when there are too many. */
  private tidyTexts(text: string): void {
    const counts = COUNTS.test(text);
    // The same word again takes the place of the first one. Numbers may well be the same.
    const word = text.charCodeAt(0) > 57;
    let alive = 0;
    let oldest = -1;
    for (let i = 0; i < MAX_TEXTS; i++) {
      if (this.tlife[i] <= 0) continue;
      if ((counts && COUNTS.test(this.ttext[i])) || (word && this.ttext[i] === text)) {
        this.tlife[i] = 0;
        continue;
      }
      if (this.tlife[i] <= TEXT_EXIT) continue;
      alive++;
      if (oldest < 0 || this.tlife[i] < this.tlife[oldest]) oldest = i;
    }
    if (alive >= TEXTS_AT_ONCE) this.tlife[oldest] = TEXT_EXIT;
  }

  scrollAll(worldStep: number, left = 0): void {
    if (left !== 0) {
      for (let i = 0; i < MAX_PARTICLES; i++) if (this.plife[i] > 0) this.px[i] -= left;
      for (let i = 0; i < MAX_GIBS; i++) if (this.glife[i] > 0) this.gx[i] -= left;
      for (let i = 0; i < MAX_RINGS; i++) if (this.rlife[i] > 0) this.rx[i] -= left;
      for (let i = 0; i < MAX_SLASHES; i++) if (this.slife[i] > 0) this.sx[i] -= left;
      for (let i = 0; i < MAX_TEXTS; i++) if (this.tlife[i] > 0) this.tx[i] -= left * 0.35;
    }
    if (worldStep === 0) return;
    for (let i = 0; i < MAX_PARTICLES; i++) if (this.plife[i] > 0) this.py[i] -= worldStep;
    for (let i = 0; i < MAX_GIBS; i++) if (this.glife[i] > 0) this.gy[i] -= worldStep;
    for (let i = 0; i < MAX_RINGS; i++) if (this.rlife[i] > 0) this.ry[i] -= worldStep;
    for (let i = 0; i < MAX_SLASHES; i++) if (this.slife[i] > 0) this.sy[i] -= worldStep;
    const textStep = worldStep * 0.35;
    for (let i = 0; i < MAX_TEXTS; i++) if (this.tlife[i] > 0) this.ty[i] -= textStep;
  }

  update(
    dt: number,
    platforms: readonly Surface[],
    onSpill: (plat: Surface, wx: number, color: string) => void
  ): void {
    let activeP = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      let life = this.plife[i];
      if (life <= 0) continue;
      life -= dt;
      if (life <= 0) {
        this.plife[i] = 0;
        continue;
      }
      this.plife[i] = life;
      activeP++;
      const vy = (this.pvy[i] += this.pgrav[i] * dt);
      const x = (this.px[i] += this.pvx[i] * dt);
      const y = (this.py[i] += vy * dt);

      const flags = this.pflags[i];
      if ((flags & 1) !== 0 && vy > 0) {
        for (let pIdx = 0; pIdx < platforms.length; pIdx++) {
          const p = platforms[pIdx];
          if (!p.broken && x > p.x && x < p.x + p.w && Math.abs(y - p.y) < 8) {
            onSpill(p, x, this.pcolor[i]);
            this.plife[i] = 0;
            break;
          }
        }
      }
    }
    this.pCount = activeP;

    for (let i = 0; i < MAX_GIBS; i++) {
      let life = this.glife[i];
      if (life <= 0) continue;
      life -= dt;
      if (life <= 0) {
        this.glife[i] = 0;
        continue;
      }
      this.glife[i] = life;
      const vy = (this.gvy[i] += 680 * dt);
      const x = (this.gx[i] += this.gvx[i] * dt);
      const y = (this.gy[i] += vy * dt);
      this.grot[i] += this.gvr[i] * dt;
      if (x < SHAFT_L + 4 || x > SHAFT_R - 4) this.gvx[i] *= -0.6;
      if (vy > 0) {
        for (let pIdx = 0; pIdx < platforms.length; pIdx++) {
          const p = platforms[pIdx];
          if (!p.broken && x > p.x && x < p.x + p.w && Math.abs(y - p.y) < 8) {
            this.gvy[i] *= -0.45;
            this.gvx[i] *= 0.72;
            this.gy[i] = p.y - 3;
                        break;
          }
        }
      }
    }

    for (let i = 0; i < MAX_RINGS; i++) {
      if (this.rlife[i] <= 0) continue;
      this.rlife[i] -= dt;
      this.rr[i] += (this.rmaxR[i] - this.rr[i]) * 14 * dt;
    }

    for (let i = 0; i < MAX_SLASHES; i++) {
      if (this.slife[i] > 0) this.slife[i] -= dt;
    }

    for (let i = 0; i < MAX_TEXTS; i++) {
      if (this.tlife[i] <= 0) continue;
      this.tlife[i] -= dt;
      this.ty[i] += this.tvy[i] * dt;
    }
  }

  /** `back`: seconds before the latest step that the picture shows. */
  renderWorld(ctx: CanvasRenderingContext2D, back = 0): void {
    // Gibs
    for (let i = 0; i < MAX_GIBS; i++) {
      if (this.glife[i] <= 0) continue;
      ctx.save();
      ctx.translate(this.gx[i] - this.gvx[i] * back, this.gy[i] - this.gvy[i] * back);
      ctx.rotate(this.grot[i]);
      // A wet lump: rounded body, dark underside, a glint on top.
      const hw = this.gw[i] * 0.5;
      const hh = this.gh[i] * 0.5;
      ctx.fillStyle = this.gcolor[i];
      ctx.beginPath();
      ctx.ellipse(0, 0, hw * 1.12, hh * 1.12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(0, hh * 0.25, hw * 0.9, hh * 0.78, 0, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.ellipse(-hw * 0.3, -hh * 0.42, hw * 0.34, hh * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Impact Slashes (with Anime Cross-Flare Star Glint!)
    for (let i = 0; i < MAX_SLASHES; i++) {
      const life = this.slife[i];
      if (life <= 0) continue;
      const p = life / this.smax[i];
      ctx.save();
      ctx.translate(this.sx[i], this.sy[i]);
      ctx.rotate(this.sang[i]);
      ctx.globalAlpha = p;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, 0, this.slen[i] * (1.36 - p * 0.36), 8.2 * p, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = this.scolor[i];
      ctx.lineWidth = 4.6 * p;
      ctx.stroke();
      // Perpendicular core glint
      ctx.beginPath();
      ctx.ellipse(0, 0, 18 * p, this.slen[i] * 0.28 * p, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Dual-Wave Pressure Shockwave Rings
    for (let i = 0; i < MAX_RINGS; i++) {
      const life = this.rlife[i];
      if (life <= 0) continue;
      const p = Math.max(0, life / this.rmax[i]);
      ctx.save();
      ctx.globalAlpha = p;
      ctx.strokeStyle = this.rcolor[i];
      ctx.lineWidth = 4.5 * p + 1.2;
      ctx.beginPath();
      ctx.arc(this.rx[i], this.ry[i], this.rr[i], 0, Math.PI * 2);
      ctx.stroke();
      if (this.rr[i] > 18) {
        ctx.globalAlpha = p * 0.55;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(this.rx[i], this.ry[i], this.rr[i] * 0.78, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Velocity-Stretched Sparks & Additive Neon Particles
    ctx.lineCap = 'round';
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const life = this.plife[i];
      if (life <= 0) continue;
      const alpha = Math.max(0, life / this.pmax[i]);
      const vx = this.pvx[i];
      const vy = this.pvy[i];
      const x = this.px[i] - vx * back;
      const y = this.py[i] - vy * back;
      const r = this.pr[i];
      const spdSq = vx * vx + vy * vy;
      ctx.globalAlpha = alpha;

      if (spdSq > 48000 && !(this.pflags[i] & 2)) {
        // High-velocity neon spark streak.
        ctx.strokeStyle = this.pcolor[i];
        ctx.lineWidth = Math.max(1.6, r * 0.85);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - vx * 0.024, y - vy * 0.024);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Halo and core are copies of one bitmap, cheaper than filling a path per particle.
        const glow = glowSprite(this.pcolor[i]);
        if (!(this.pflags[i] & 2)) {
          ctx.globalAlpha = alpha * 0.5;
          ctx.drawImage(glow, x - r * 3, y - r * 3, r * 6, r * 6);
          ctx.globalAlpha = alpha;
        }
        ctx.fillStyle = this.pcolor[i];
        ctx.beginPath();
        ctx.arc(x, y, r * 0.86, 0, Math.PI * 2);
        ctx.fill();
        if (r > 2.6 && !(this.pflags[i] & 2)) {
          ctx.fillStyle = 'rgba(255,255,255,0.6)';
          ctx.fillRect(x - r * 0.4, y - r * 0.45, r * 0.42, r * 0.36);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  renderTexts(ctx: CanvasRenderingContext2D): void {
    ctx.lineJoin = 'round';
    for (let i = 0; i < MAX_TEXTS; i++) {
      const life = this.tlife[i];
      if (life <= 0) continue;
      const prog = 1 - life / this.tmax[i];
      const sc =
        prog < 0.13
          ? 0.35 + (prog / 0.13) * 1.08
          : prog < 0.26
          ? 1.43 - ((prog - 0.13) / 0.13) * 0.43
          : 1.0;
      ctx.save();
      ctx.translate(this.tx[i], this.ty[i]);
      ctx.scale(sc, sc);
      ctx.globalAlpha = Math.min(1, life * 1.55);
      ctx.font = `900 ${Math.round(this.tsize[i] * 1.3)}px 'Big Shoulders Variable', 'Arial Narrow', sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(2, 6, 16, 0.94)';
      ctx.lineWidth = 4.2;
      ctx.strokeText(this.ttext[i], 0, 0);
      ctx.fillStyle = this.tcolor[i];
      ctx.fillText(this.ttext[i], 0, 0);
      ctx.restore();
    }
  }
}

export const fx = new ParticlePool();
