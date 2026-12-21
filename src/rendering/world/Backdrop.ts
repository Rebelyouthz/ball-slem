import { H, SHAFT_L, SHAFT_R, W, ZONES } from '../../core/Constants';
import { drawGlow, rgba } from '../GlowSprites';
import { BAKE, makeCanvas, WORLD_FONT, worldArt, WorldPicture } from './WorldArt';

/**
 * The zone's painting, blurred and dark, for the strips beside the play field. Shrinking a picture
 * to a few pixels and enlarging it again is a blur that costs nothing while the game runs.
 */
export function blurredZone(zone: number): string | undefined {
  const img = worldArt.image(zonePicture(zone));
  if (!img) return undefined;
  const [tiny, t] = makeCanvas(36, 24);
  t.drawImage(img, 0, 0, 36, 24);
  const [out, g] = makeCanvas(288, 192);
  g.drawImage(tiny, 0, 0, 288, 192);
  g.fillStyle = 'rgba(2,5,8,0.62)';
  g.fillRect(0, 0, 288, 192);
  return `url(${out.toDataURL('image/webp', 0.8)})`;
}

/** Extra width on each side so camera shake and zoom never show an edge. */
const BLEED = 60;
const FULL_W = W + BLEED * 2;
/** How far two copies of a painting blend into each other. */
const BLEND = 190;

const FAR_SPEED = 4.2;
const MID_SPEED = 10.5;
const MOTES = 90;
const FADE_TIME = 1.8;

export const zonePicture = (idx: number): WorldPicture => `zone-${ZONE_FILE[idx] ?? 'mine'}`;
const ZONE_FILE = ['mine', 'frost', 'acid', 'magma', 'crystal', 'core'] as const;
export const ZONE_PICTURES = ZONE_FILE.map((z) => `zone-${z}`);

/**
 * Everything behind the play field: a painted cave per zone, a layer of mining steel in front of
 * it and drifting dust. The heavy work happens once per zone; a frame is a handful of copies.
 */
export class Backdrop {
  private far = new Map<number, HTMLCanvasElement>();
  private steel = new Map<number, HTMLCanvasElement>();
  private gear: HTMLCanvasElement | null = null;
  private zone = 0;
  private previous = 0;
  private fade = 1;
  private lastTime = 0;
  /** x, y, radius, vx, vy, alpha */
  private motes = new Float32Array(MOTES * 6);

  constructor() {
    for (let i = 0; i < MOTES; i++) {
      const o = i * 6;
      this.motes[o] = Math.random() * W;
      this.motes[o + 1] = Math.random() * H;
      this.motes[o + 2] = 2 + Math.pow(Math.random(), 3) * 8;
      this.motes[o + 3] = (Math.random() - 0.5) * 18;
      this.motes[o + 4] = -(14 + Math.random() * 44);
      this.motes[o + 5] = 0.16 + Math.random() * 0.6;
    }
  }

  /** Start in a zone without a cross-fade. */
  reset(zone: number): void {
    this.zone = this.previous = zone;
    this.fade = 1;
  }

  render(ctx: CanvasRenderingContext2D, zone: number, depth: number, time: number, scroll: number, hot: boolean): void {
    const dt = Math.min(0.05, Math.max(0, time - this.lastTime));
    this.lastTime = time;
    if (zone !== this.zone) {
      this.previous = this.zone;
      this.zone = zone;
      this.fade = 0;
    }
    this.fade = Math.min(1, this.fade + dt / FADE_TIME);

    if (this.fade < 1) this.drawZone(ctx, this.previous, depth, time);
    ctx.globalAlpha = this.fade;
    this.drawZone(ctx, this.zone, depth, time);
    ctx.globalAlpha = 1;

    this.drawMotes(ctx, dt, scroll, hot ? '#fde047' : ZONES[zone].accent);
  }

  private drawZone(ctx: CanvasRenderingContext2D, zone: number, depth: number, time: number): void {
    const far = this.farTile(zone);
    if (far) {
      const h = far.height;
      for (let y = -((depth * FAR_SPEED) % h); y < H + BLEED * 2; y += h) ctx.drawImage(far, -BLEED, y - BLEED);
    } else {
      ctx.fillStyle = ZONES[zone].bgBot;
      ctx.fillRect(-BLEED, -BLEED, FULL_W, H + BLEED * 2);
    }

    const steel = this.steelTile(zone);
    const sh = steel.height / BAKE;
    const off = (depth * MID_SPEED) % sh;
    const gear = this.gearSprite();
    const alpha = ctx.globalAlpha;
    for (let y = -off - sh; y < H + BLEED; y += sh) {
      ctx.globalAlpha = alpha * 0.8;
      for (let i = 0; i < 2; i++) {
        ctx.save();
        ctx.translate(i ? SHAFT_R - 128 : SHAFT_L + 128, y + 120 + i * 260);
        ctx.rotate(time * (i ? -0.4 : 0.4));
        ctx.drawImage(gear, -62, -62, 124, 124);
        ctx.restore();
      }
      ctx.globalAlpha = alpha;
      ctx.drawImage(steel, -BLEED, y, FULL_W, sh);
    }

    // Slow light and haze in the zone's own colour.
    const col = ZONES[zone].accent;
    drawGlow(ctx, col, W * 0.5 + Math.sin(time * 0.21) * 90, H * 0.98, 640, 0.16, 190);
    drawGlow(ctx, col, W * 0.3 + Math.cos(time * 0.13) * 160, H * 0.42, 360, 0.07, 260);
    drawGlow(ctx, col, W * 0.74 + Math.sin(time * 0.17) * 140, H * 0.62, 380, 0.07, 240);
  }

  private drawMotes(ctx: CanvasRenderingContext2D, dt: number, scroll: number, color: string): void {
    const m = this.motes;
    for (let i = 0; i < MOTES; i++) {
      const o = i * 6;
      m[o] += m[o + 3] * dt;
      m[o + 1] += (m[o + 4] - scroll * 0.4) * dt;
      if (m[o + 1] < -10) {
        m[o + 1] = H + 10;
        m[o] = Math.random() * W;
      } else if (m[o + 1] > H + 12) m[o + 1] = -8;
      drawGlow(ctx, color, m[o], m[o + 1], m[o + 2], m[o + 5]);
    }
  }

  /** Two copies of the painting, the second mirrored, blended into an endless strip. */
  private farTile(zone: number): HTMLCanvasElement | undefined {
    const known = this.far.get(zone);
    if (known) return known;
    const img = worldArt.image(zonePicture(zone));
    if (!img) return undefined;
    const ih = Math.round((img.height * FULL_W) / img.width);
    const step = ih - BLEND;
    const [tile, g] = makeCanvas(FULL_W, step * 2);

    const [soft, sg] = makeCanvas(FULL_W, ih);
    sg.drawImage(img, 0, 0, FULL_W, ih);
    sg.globalCompositeOperation = 'destination-in';
    const edge = sg.createLinearGradient(0, 0, 0, BLEND);
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      edge.addColorStop(t, `rgba(0,0,0,${(t * t * (3 - 2 * t)).toFixed(3)})`);
    }
    sg.fillStyle = edge;
    sg.fillRect(0, 0, FULL_W, ih);

    g.drawImage(img, 0, 0, FULL_W, ih);
    g.save();
    g.translate(FULL_W, 0);
    g.scale(-1, 1);
    g.drawImage(soft, 0, step);
    g.restore();
    // The end of the mirrored copy runs on under the start of the strip.
    g.save();
    g.beginPath();
    g.rect(0, 0, FULL_W, BLEND);
    g.clip();
    g.translate(FULL_W, 0);
    g.scale(-1, 1);
    g.drawImage(img, 0, -step, FULL_W, ih);
    g.restore();
    g.drawImage(soft, 0, 0);

    // Push the painting back: platforms, enemies and Vex have to win over it everywhere.
    g.fillStyle = rgba(ZONES[zone].bgTop, 0.5);
    g.fillRect(0, 0, tile.width, tile.height);
    const side = g.createLinearGradient(0, 0, FULL_W, 0);
    side.addColorStop(0, 'rgba(0,0,0,0.72)');
    side.addColorStop(0.26, 'rgba(0,0,0,0)');
    side.addColorStop(0.74, 'rgba(0,0,0,0)');
    side.addColorStop(1, 'rgba(0,0,0,0.72)');
    g.fillStyle = side;
    g.fillRect(0, 0, tile.width, tile.height);

    // Only the zone in view and its neighbours are worth the memory.
    for (const k of this.far.keys()) if (Math.abs(k - zone) > 1) this.far.delete(k);
    this.far.set(zone, tile);
    return tile;
  }

  /** Beams, struts, pipes and cables in near black with a thin rim in the zone's colour. */
  private steelTile(zone: number): HTMLCanvasElement {
    const known = this.steel.get(zone);
    if (known) return known;
    const h = 520;
    const [c, g] = makeCanvas(FULL_W * BAKE, h * BAKE);
    g.scale(BAKE, BAKE);
    g.translate(BLEED, 0);
    const rim = rgba(ZONES[zone].accent, 0.2);

    const beam = (x: number, w: number) => {
      const lg = g.createLinearGradient(x, 0, x + w, 0);
      lg.addColorStop(0, '#0a1016');
      lg.addColorStop(0.35, '#1a242d');
      lg.addColorStop(1, '#05080b');
      g.fillStyle = lg;
      g.fillRect(x, 0, w, h);
      g.fillStyle = rim;
      g.fillRect(x < W / 2 ? x + w - 1.5 : x, 0, 1.5, h);
      g.fillStyle = 'rgba(0,0,0,0.6)';
      for (let y = 20; y < h; y += 65) {
        g.beginPath();
        g.arc(x + w / 2, y, 3.2, 0, 7);
        g.fill();
      }
    };
    const strut = (x1: number, y1: number, x2: number, y2: number, w: number) => {
      g.lineCap = 'butt';
      g.strokeStyle = '#0a1117';
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.stroke();
      g.strokeStyle = rim;
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(x1, y1 - w / 2);
      g.lineTo(x2, y2 - w / 2);
      g.stroke();
    };

    for (const s of [1, -1]) {
      const at = (d: number) => (s > 0 ? SHAFT_L + d : SHAFT_R - d);
      // Cross-bracing between the wall and the beam.
      for (let y = 0; y < h; y += 260) {
        strut(at(0), y + 20, at(80), y + 130, 9);
        strut(at(80), y + 130, at(0), y + 240, 9);
      }
      beam(s > 0 ? at(78) : at(78) - 26, 26);
      // Two pipes and a slack cable.
      for (const [d, w] of [[38, 11], [54, 6]] as const) {
        const x = s > 0 ? at(d) : at(d) - w;
        const pg = g.createLinearGradient(x, 0, x + w, 0);
        pg.addColorStop(0, '#06090c');
        pg.addColorStop(0.4, '#26333d');
        pg.addColorStop(1, '#05080a');
        g.fillStyle = pg;
        g.fillRect(x, 0, w, h);
        g.fillStyle = '#141d24';
        for (let y = 40 + d; y < h; y += 170) g.fillRect(x - 2, y, w + 4, 9);
      }
      g.strokeStyle = '#070b0f';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(at(104), 0);
      g.bezierCurveTo(at(190), 150, at(180), 370, at(104), h);
      g.stroke();
    }
    // One walkway crosses the shaft far behind the play field.
    g.fillStyle = '#080d12';
    g.fillRect(SHAFT_L, 392, SHAFT_R - SHAFT_L, 9);
    g.fillStyle = rim;
    g.fillRect(SHAFT_L, 391, SHAFT_R - SHAFT_L, 1.2);
    g.strokeStyle = '#080d12';
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(SHAFT_L, 358);
    g.lineTo(SHAFT_R, 358);
    for (let x = SHAFT_L + 24; x < SHAFT_R; x += 64) {
      g.moveTo(x, 358);
      g.lineTo(x, 392);
    }
    g.stroke();
    this.steel.set(zone, c);
    return c;
  }

  private gearSprite(): HTMLCanvasElement {
    if (this.gear) return this.gear;
    const n = 124 * BAKE;
    const [c, g] = makeCanvas(n, n);
    g.translate(n / 2, n / 2);
    g.scale(BAKE, BAKE);
    const metal = g.createLinearGradient(-50, -50, 50, 50);
    metal.addColorStop(0, '#33434f');
    metal.addColorStop(0.5, '#141d24');
    metal.addColorStop(1, '#0a1015');
    g.fillStyle = metal;
    g.beginPath();
    const teeth = 12;
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      const w = Math.PI / teeth;
      g.arc(0, 0, 58, a - w * 0.42, a + w * 0.42);
      g.arc(0, 0, 47, a + w * 0.62, a + w * 1.38);
    }
    g.closePath();
    g.arc(0, 0, 32, 0, Math.PI * 2, true);
    g.fill('evenodd');
    g.fillRect(-34, -5, 68, 10);
    g.fillRect(-5, -34, 10, 68);
    g.beginPath();
    g.arc(0, 0, 12, 0, 7);
    g.fill();
    g.strokeStyle = 'rgba(190,220,232,0.16)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(0, 0, 45, Math.PI, Math.PI * 1.7);
    g.stroke();
    this.gear = c;
    return c;
  }

  /** Depth marks sprayed on the back wall every 50 metres. */
  renderDepthMarks(ctx: CanvasRenderingContext2D, depth: number, playerY: number): void {
    const base = Math.floor(depth / 50) * 50;
    ctx.textAlign = 'center';
    ctx.font = `900 46px ${WORLD_FONT}`;
    ctx.fillStyle = 'rgba(205, 226, 235, 0.13)';
    for (let m = Math.max(50, base - 50); m <= base + 100; m += 50) {
      const y = playerY + (m - depth) * 26;
      if (y > 60 && y < H + 40) ctx.fillText(`${m} m`, W / 2, y);
    }
  }
}
