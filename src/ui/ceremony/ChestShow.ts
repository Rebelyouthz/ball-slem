import { sfx } from '../../audio/AudioEngine';
import { drawGlow, glowSprite, rgba } from '../../rendering/GlowSprites';
import type { RewardChestTier } from '../../rpg/catalog/Chests';
import { anyChest, CHEST_KINDS, isClassic, type ChestKind } from '../../rpg/catalog/ChestKinds';
import type { SoundName } from '../../audio/SoundBank';
import { picture } from './Pictures';

/** Seconds: in the air, still on the floor, and then it rattles until it cannot hold any longer. */
const FALL = 0.3;
const CALM = 0.12;
const RATTLE: Record<RewardChestTier, number> = { wood: 0.4, gold: 0.62, cyber: 0.68, mythic: 0.86 };

interface ChestLook {
  /** Where the lid meets the box on the closed picture, from left to right, in shares of the picture. */
  seam: readonly (readonly [number, number])[];
  /** How far down the picture stands on the floor, closed and open. */
  foot: number;
  openFoot: number;
  /** The middle of the opening on the open picture. */
  mouth: readonly [number, number];
  light: string;
  heavy: number;
}

const CLASSIC: Record<RewardChestTier, ChestLook> = {
  wood: { seam: [[0.03, 0.365], [0.36, 0.455], [0.97, 0.385]], foot: 0.89, openFoot: 0.95, mouth: [0.5, 0.47], light: '#ffc24d', heavy: 0.3 },
  gold: { seam: [[0.03, 0.43], [0.32, 0.505], [0.97, 0.43]], foot: 0.87, openFoot: 0.935, mouth: [0.49, 0.5], light: '#ffdc6b', heavy: 0.6 },
  cyber: { seam: [[0.04, 0.25], [0.42, 0.36], [0.96, 0.25]], foot: 0.93, openFoot: 0.955, mouth: [0.49, 0.53], light: '#5df0ff', heavy: 0.75 },
  mythic: { seam: [[0.03, 0.445], [0.5, 0.485], [0.96, 0.455]], foot: 0.835, openFoot: 0.965, mouth: [0.53, 0.58], light: '#d79bff', heavy: 1 },
};

const LOOKS = Object.fromEntries((Object.keys(CHEST_KINDS) as ChestKind[]).map((k) => {
  const { mouth, light, heavy } = CHEST_KINDS[k];
  return [k, isClassic(k) ? CLASSIC[k] : { seam: [], foot: 1, openFoot: 1, mouth, light, heavy }];
})) as unknown as Record<ChestKind, ChestLook>;

const DUST = 22;

const beams = new Map<string, HTMLCanvasElement>();
/** Light that stands up out of the chest and widens: soft at the sides and gone at the top. Painted once per colour. */
function beamSprite(color: string): HTMLCanvasElement {
  let c = beams.get(color);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = 128;
  c.height = 160;
  const g = c.getContext('2d')!;
  for (let y = 0; y < c.height; y++) {
    const k = 1 - y / c.height;
    const half = 15 + k * 49;
    const row = g.createLinearGradient(64 - half, 0, 64 + half, 0);
    const a = (1 - k) ** 1.15;
    for (let i = 0; i <= 8; i++) row.addColorStop(i / 8, rgba(color, a * Math.sin((i / 8) * Math.PI) ** 1.7));
    g.fillStyle = row;
    g.fillRect(0, y, c.width, 1);
  }
  beams.set(color, c);
  return c;
}

/** Those that are no square pictures keep their shape inside the same room. */
const fit = (pic: HTMLImageElement, size: number): [number, number] => {
  const k = (size * 0.9) / Math.max(pic.naturalWidth, pic.naturalHeight);
  return [pic.naturalWidth * k, pic.naturalHeight * k];
};

/** The chest itself: falls down, rattles, and is thrown open from the inside. */
export class ChestShow {
  private tier: RewardChestTier = 'wood';
  private kind: ChestKind = 'wood';
  private t = 0;
  private openT = -1;
  private landed = false;
  private hops = 0;
  private dust = Array.from({ length: DUST }, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, size: 0 }));
  /** Told when it hits the floor, so the rest of the screen can feel it too. */
  onLand: () => void = () => {};

  start(tier: RewardChestTier, kind = anyChest(tier)): void {
    this.tier = tier;
    this.kind = kind;
    sfx.want('chest');
    this.t = 0;
    this.openT = -1;
    this.landed = false;
    this.hops = 0;
    for (const d of this.dust) d.life = 0;
    picture(`chest_${kind}`);
    picture(`chest_${kind}_open`);
  }

  get opensAt(): number {
    return FALL + CALM + RATTLE[this.tier];
  }

  get look(): ChestLook {
    return LOOKS[this.kind];
  }

  mouthAt(cx: number, floor: number, size: number): { x: number; y: number } {
    const { mouth, openFoot } = this.look;
    const pic = isClassic(this.kind) ? null : picture(`chest_${this.kind}_open`);
    if (pic) {
      const [w, h] = fit(pic, size);
      return { x: cx + (mouth[0] - 0.5) * w, y: floor + (mouth[1] - 1) * h };
    }
    return { x: cx + (mouth[0] - 0.5) * size, y: floor + (mouth[1] - openFoot) * size };
  }

  open(): void {
    this.openT = 0;
    this.landed = true;
    sfx.playChest('open', this.look.heavy);
    if (!isClassic(this.kind)) sfx.sound(`chest-${this.kind}` as SoundName, undefined, 0.95, 1, 0.3, 'impact');
  }

  private puff(size: number, strong: number): void {
    for (const d of this.dust) {
      const side = Math.random() < 0.5 ? -1 : 1;
      d.x = side * size * (0.2 + Math.random() * 0.24);
      d.y = 0;
      d.vx = side * size * (0.5 + Math.random() * 1.3) * strong;
      d.vy = -size * Math.random() * 0.42 * strong;
      d.life = 0.5 + Math.random() * 0.4;
      d.size = size * (0.07 + Math.random() * 0.1);
    }
  }

  update(dt: number, size: number): void {
    this.t += dt;
    if (this.openT >= 0) this.openT += dt;
    if (!this.landed && this.t >= FALL) {
      this.landed = true;
      this.puff(size, 0.7 + this.look.heavy * 0.5);
      sfx.playChest('land', this.look.heavy);
      this.onLand();
    }
    for (const d of this.dust) {
      if (d.life <= 0) continue;
      d.life -= dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= 1 - Math.min(1, dt * 4.5);
      d.size += size * dt * 0.12;
    }
    if (this.openT < 0) {
      const hop = Math.floor(this.rattle * 3);
      if (this.rattle > 0 && hop >= this.hops && this.hops < 3) {
        this.hops++;
        sfx.playChest('rattle', this.look.heavy);
      }
    }
  }

  /** 0 while it stands still, 1 right before it opens. */
  private get rattle(): number {
    return Math.max(0, Math.min(1, (this.t - FALL - CALM) / RATTLE[this.tier]));
  }

  draw(ctx: CanvasRenderingContext2D, cx: number, floor: number, size: number, accent: string): void {
    const look = this.look;
    const fall = Math.min(1, this.t / FALL);
    const high = this.landed ? 0 : (1 - fall * fall) * (floor + size * 0.4);
    const near = this.landed ? 1 : fall ** 3;
    // The floor: a pool of light with the shadow of the chest in it.
    const lit = this.openT >= 0 ? Math.min(1, this.openT * 5) : 0.18 + 0.3 * this.rattle;
    drawGlow(ctx, this.openT >= 0 ? look.light : accent, cx, floor + size * 0.02, size * (0.95 + lit * 0.45), 0.2 + lit * 0.4, size * 0.24);
    drawGlow(ctx, '#000000', cx, floor + size * 0.01, size * (0.72 - (1 - near) * 0.3), 0.95 * near, size * 0.12);

    ctx.save();
    ctx.translate(cx, floor - high);
    if (this.openT >= 0) this.drawOpen(ctx, size);
    else this.drawShut(ctx, size);
    ctx.restore();

    for (const d of this.dust) {
      if (d.life <= 0) continue;
      drawGlow(ctx, '#b9aa92', cx + d.x, floor + d.y, d.size, Math.min(1, d.life * 1.6) * 0.42);
    }
  }

  private drawShut(ctx: CanvasRenderingContext2D, size: number): void {
    const { foot, seam, light, heavy } = this.look;
    const pic = picture(`chest_${this.kind}`);
    if (!pic) return;
    if (this.landed) {
      const s = this.t - FALL;
      const squash = 0.24 * Math.exp(-9 * s) * Math.cos(24 * s);
      ctx.scale(1 + squash * 0.8, 1 - squash);
    } else ctx.rotate(0.09 * (1 - this.t / FALL));
    if (!isClassic(this.kind)) return this.drawOdd(ctx, pic, size);
    const k = this.rattle;
    const wave = k > 0 ? Math.abs(Math.sin(k * Math.PI * 3)) : 0;
    const force = 0.35 + k * 0.65;
    if (k > 0) {
      ctx.translate(0, -wave * size * (0.075 - heavy * 0.025) * force);
      ctx.rotate(Math.sin(this.t * 61) * 0.035 * force);
      // Something presses from the inside.
      ctx.scale(1 + k * k * 0.05, 1 + wave * 0.035 * force);
    }
    const x0 = -size / 2;
    const y0 = -foot * size;
    ctx.imageSmoothingQuality = 'high';
    const lift = wave * (0.02 + k * 0.1);
    if (lift < 0.004) {
      ctx.drawImage(pic, x0, y0, size, size);
      return;
    }
    const at = (p: readonly [number, number]): [number, number] => [x0 + p[0] * size, y0 + p[1] * size];
    const [hx, hy] = at(seam[0]);
    const line = (): void => seam.forEach((p, i) => (i ? ctx.lineTo(...at(p)) : ctx.moveTo(...at(p))));
    // The box.
    ctx.save();
    ctx.beginPath();
    line();
    ctx.lineTo(x0 + size * 1.1, y0 + seam[2][1] * size);
    ctx.lineTo(x0 + size * 1.1, y0 + size * 1.1);
    ctx.lineTo(x0 - size * 0.1, y0 + size * 1.1);
    ctx.lineTo(x0 - size * 0.1, hy);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(pic, x0, y0, size, size);
    ctx.restore();
    // What shines out of the crack.
    const turn = (p: readonly [number, number]): [number, number] => {
      const [px, py] = at(p);
      const c = Math.cos(-lift);
      const s = Math.sin(-lift);
      return [hx + (px - hx) * c - (py - hy) * s, hy + (px - hx) * s + (py - hy) * c];
    };
    ctx.fillStyle = '#fff3c9';
    ctx.beginPath();
    line();
    for (let i = seam.length - 1; i > 0; i--) ctx.lineTo(...turn(seam[i]));
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    const [mx, my] = at(seam[1]);
    const [ex, ey] = at(seam[2]);
    for (let i = 0; i < 5; i++) {
      const f = i / 4;
      drawGlow(ctx, light, mx + (ex - mx) * f, my + (ey - my) * f - size * lift * 0.3 * f, size * (0.16 + 0.14 * f * wave), 0.3 + force * 0.5);
    }
    ctx.globalCompositeOperation = 'source-over';
    // The lid, up on its hinge.
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(-lift);
    ctx.translate(-hx, -hy);
    ctx.beginPath();
    line();
    ctx.lineTo(x0 + size * 1.1, y0 + seam[2][1] * size);
    ctx.lineTo(x0 + size * 1.1, y0 - size * 0.1);
    ctx.lineTo(x0 - size * 0.1, y0 - size * 0.1);
    ctx.lineTo(x0 - size * 0.1, hy);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(pic, x0, y0, size, size);
    ctx.restore();
  }

  /** Everything that is no box with a lid fights in its own way against being opened. */
  private drawOdd(ctx: CanvasRenderingContext2D, pic: HTMLImageElement, size: number): void {
    const k = this.rattle;
    const { t } = this;
    const { act, light, mouth } = CHEST_KINDS[this.kind];
    const force = k > 0 ? 0.35 + k * 0.65 : 0;
    const [w, h] = fit(pic, size);
    const wave = Math.abs(Math.sin(k * Math.PI * 4));
    switch (act) {
      case 'panic':
        ctx.translate(Math.sin(t * 74) * size * 0.022 * force, -wave * size * 0.035 * force);
        ctx.scale(1 - wave * 0.05 * force, 1 + wave * 0.09 * force);
        break;
      case 'chomp':
        ctx.rotate(Math.sin(k * Math.PI * 4) * 0.05);
        ctx.scale(1 - wave * 0.04, 1 + wave * 0.2 * force);
        break;
      case 'tick':
        ctx.rotate(Math.sign(Math.sin(k * Math.PI * 14)) * 0.055 * force);
        break;
      case 'swing':
        ctx.translate(0, -h);
        ctx.rotate(Math.sin(k * Math.PI * 5) * 0.24 * force);
        ctx.translate(0, h);
        break;
      case 'crack':
        // Heavy. It does not hop, it gives way a click at a time.
        ctx.translate(Math.sin(Math.floor(k * 9) * 2.4) * size * 0.014 * force, 0);
        ctx.scale(1 + k * k * 0.05, 1);
        break;
      case 'breathe': {
        const beat = Math.max(0, Math.sin(k * Math.PI * 6)) ** 4 * force;
        ctx.scale(1 + beat * 0.13, 1 + beat * 0.1);
        break;
      }
      case 'float':
        ctx.translate(0, -size * 0.1 * k * k + Math.sin(t * 30) * size * 0.006 * force);
        ctx.rotate(Math.sin(t * 17) * 0.035 * force);
        break;
      case 'lean':
        ctx.rotate(-Math.sin(k * Math.PI * 3) * 0.13 * force);
        break;
      case 'grab':
        ctx.scale(1 + wave * 0.08 * force, 1 - wave * 0.1 * force);
        ctx.rotate(Math.sin(k * Math.PI * 4) * 0.07);
        break;
      default:
        ctx.translate(0, -wave * size * 0.07 * force);
        ctx.rotate(Math.sin(t * 61) * 0.04 * force);
        ctx.scale(1 + k * k * 0.05, 1 + wave * 0.05 * force);
    }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(pic, -w / 2, -h, w, h);
    if (k <= 0) return;
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, light, (mouth[0] - 0.5) * w, (mouth[1] - 1) * h, size * (0.16 + 0.3 * k * wave), 0.25 + k * 0.6);
    ctx.globalCompositeOperation = 'source-over';
  }

  private drawOpen(ctx: CanvasRenderingContext2D, size: number): void {
    const { openFoot, mouth, light } = this.look;
    const s = this.openT;
    const pic = picture(`chest_${this.kind}_open`);
    const stretch = 0.3 * Math.exp(-7.5 * s) * Math.cos(23 * s);
    ctx.save();
    ctx.scale(1 - stretch * 0.6, 1 + stretch);
    ctx.imageSmoothingQuality = 'high';
    if (pic && isClassic(this.kind)) ctx.drawImage(pic, -size / 2, -openFoot * size, size, size);
    else if (pic) {
      const { act } = CHEST_KINDS[this.kind];
      const [w, h] = fit(pic, size);
      if (act === 'float') ctx.translate(0, -size * 0.04 * (1 - Math.exp(-3 * s)) * (1 + 0.25 * Math.sin(s * 3)));
      if (act === 'chomp') ctx.scale(1, 1 + Math.exp(-2.2 * s) * 0.12 * Math.sin(s * 34));
      if (act === 'grab' || act === 'breathe') ctx.scale(1 + 0.03 * Math.sin(s * 5), 1 - 0.02 * Math.sin(s * 5));
      ctx.drawImage(pic, -w / 2, -h, w, h);
    }
    ctx.restore();
    // Light standing straight up out of it: blinding first, then a warm glow that breathes.
    const own = isClassic(this.kind) || !pic ? [size, size] : fit(pic, size);
    const my = (mouth[1] - openFoot) * own[1];
    const mx = (mouth[0] - 0.5) * own[0];
    const strong = Math.max(0.2 + 0.05 * Math.sin(s * 3), 1 - s * 1.5);
    const tall = size * (1.25 + 0.5 * strong);
    ctx.globalCompositeOperation = 'lighter';
    const beam = beamSprite(light);
    for (const [wide, high, full] of [[1.35, 1, 0.55], [0.74, 1.12, 0.8]] as const) {
      ctx.globalAlpha = Math.min(1, full * strong);
      ctx.drawImage(beam, mx - (wide * size) / 2, my - tall * high, wide * size, tall * high + size * 0.05);
    }
    ctx.globalAlpha = 1;
    drawGlow(ctx, light, mx, my, size * 0.5, 0.3 + strong * 0.7, size * 0.24);
    if (s < 0.24) {
      const k = 1 - s / 0.24;
      ctx.globalAlpha = k;
      const r = size * (1.1 + (1 - k) * 0.9);
      ctx.drawImage(glowSprite('#ffffff'), mx - r, my - r, r * 2, r * 2);
      ctx.globalAlpha = 1;
    }
    ctx.globalCompositeOperation = 'source-over';
  }
}
