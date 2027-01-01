import { DEPTH_LINE, H, SHAFT_L, SHAFT_R, W, ZONES } from '../../core/Constants';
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
/** A painting is never drawn narrower than this, or the caves in it would shrink. Upright crops its middle. */
const PAINTING_W = 1180;
/** How far two copies of a painting blend into each other. */
const BLEND = 190;

const FAR_SPEED = 4.2;
const MID_SPEED = 10.5;
const MOTES = 90;
const FADE_TIME = 1.8;

export const zonePicture = (idx: number): WorldPicture => `zone-${ZONE_FILE[idx] ?? 'mine'}`;
const ZONE_FILE = ['mine', 'glow', 'frost', 'acid', 'city', 'magma', 'crystal', 'core', 'root', 'heart', 'vault', 'well', 'nothing',
  // Halfway down every depth the first eight get another painting.
  'mine2', 'glow2', 'frost2', 'acid2', 'city2', 'magma2', 'crystal2', 'core2', 'root2', 'heart2', 'vault2', 'well2'] as const;
/** The number of the first of them, and how many there are. */
export const SECOND = { first: 13, count: 8 } as const;
/** From the roots down there is more to see, and it changes more often: from this depth, this painting. */
const DEEP: readonly (readonly [from: number, picture: number])[] = [[3000, 8], [3180, 21], [3350, 10], [3640, 23], [3900, 11], [4030, 24], [4150, 9], [4330, 22], [4500, 12]];
const has = (picture: number): boolean => !!worldArt.image(zonePicture(picture));
const paintingAt = (zone: number, depth: number): number => {
  if (zone < SECOND.count) return depth >= (ZONES[zone].min + ZONES[zone + 1].min) / 2 && has(SECOND.first + zone) ? SECOND.first + zone : zone;
  let is = zone;
  for (const [from, picture] of DEEP) if (depth >= from && has(picture)) is = picture;
  return is;
};
/** These have everything worth seeing along the edges, and ladders and beams of their own. */
const edged = (picture: number): boolean => picture < SECOND.count || picture >= SECOND.first;
/** Whose colours it borrows. */
const toneOf = (picture: number): number => (picture >= 21 ? (picture === 21 || picture === 23 ? 8 : 9) : picture >= SECOND.first ? picture - SECOND.first : picture === 10 ? 8 : picture === 11 || picture === 12 ? 9 : picture);
export const ZONE_PICTURES = ZONE_FILE.map((z) => `zone-${z}`);

/**
 * Everything worth seeing in the second paintings is along their edges, and the middle is calm. So each
 * half stands against its own wall, however wide the shaft is, and the two melt together in the middle.
 */
export function between(img: CanvasImageSource & { width: number; height: number }, full: number, left: number, right: number, wide: number): HTMLCanvasElement {
  const k = wide / img.width, melt = 60;
  const [out, g] = makeCanvas(full, Math.round(img.height * k));
  const mid = full / 2;
  g.drawImage(img, left, 0, wide, out.height);
  const [half, h] = makeCanvas(full, out.height);
  h.drawImage(img, right - wide, 0, wide, out.height);
  h.globalCompositeOperation = 'destination-in';
  const fade = h.createLinearGradient(mid - melt, 0, mid + melt, 0);
  fade.addColorStop(0, 'rgba(0,0,0,0)');
  fade.addColorStop(1, '#000');
  h.fillStyle = fade;
  h.fillRect(0, 0, full, out.height);
  g.clearRect(right, 0, full, out.height);
  g.drawImage(half, 0, 0);
  return out;
}

/** How far the steelwork along a wall reaches into the shaft. */
const STEEL_REACH = 180;
const STEEL_H = 520;
const WALK_TOP = 354;
const WALK_H = 52;

interface Steel {
  left: HTMLCanvasElement;
  right: HTMLCanvasElement;
  walkway: HTMLCanvasElement;
}

/**
 * Everything behind the play field: a painted cave per zone, a layer of mining steel in front of
 * it and drifting dust. The heavy work happens once per zone; a frame is a handful of copies.
 */
export class Backdrop {
  private far = new Map<number, HTMLCanvasElement>();
  private steel = new Map<number, Steel>();
  private scale = BAKE;
  private stage = '';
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

  render(ctx: CanvasRenderingContext2D, place: number, depth: number, time: number, scroll: number, hot: boolean): void {
    const zone = paintingAt(place, depth);
    const dt = Math.min(0.05, Math.max(0, time - this.lastTime));
    this.lastTime = time;
    if (zone !== this.zone) {
      this.previous = this.zone;
      this.zone = zone;
      this.fade = 0;
    }
    this.fade = Math.min(1, this.fade + dt / FADE_TIME);

    if (this.fade < 1) this.drawZone(ctx, this.previous, depth, time);
    // Each of them is eight megabytes. The two in the picture are enough.
    else if (this.far.size > 2) for (const k of this.far.keys()) if (k !== this.zone && k !== this.previous) this.far.delete(k);
    ctx.globalAlpha = this.fade;
    this.drawZone(ctx, this.zone, depth, time);
    ctx.globalAlpha = 1;

    this.drawMotes(ctx, dt, scroll, hot ? '#fde047' : ZONES[place].accent);
  }

  /** The service shafts beside the main one share its paintings and fade.
   * Their inner walls stay dark, with cables closer to us than the rock. */
  outside(ctx: CanvasRenderingContext2D, depth: number, time: number, side: number, width: number): void {
    ctx.translate(side ? W : 0, 0);
    if (!side) ctx.scale(-1, 1);
    for (let layer = this.fade < 1 ? 0 : 1; layer <= 1; layer++) {
      const tile = this.far.get(layer ? this.zone : this.previous);
      if (!tile) continue;
      ctx.globalAlpha = layer ? this.fade : 1;
      const h = tile.height;
      for (let x = -BLEED - 100; x < width; x += tile.width) {
        for (let y = -((depth * FAR_SPEED + side * h * .37) % h) - BLEED; y < H; y += h)
          ctx.drawImage(tile, x, y);
      }
    }
    ctx.globalAlpha = 1;
    const accent = ZONES[toneOf(this.zone)].accent;
    const cable = Math.min(93, width * .74);
    ctx.fillStyle = '#090f15';
    ctx.fillRect(6, 0, 8, H);
    ctx.fillRect(cable, 0, 4, H);
    ctx.fillRect(cable + 7, 0, 2, H);
    ctx.fillStyle = '#526069';
    ctx.fillRect(13, 0, 1, H);
    const step = 478;
    for (let y = -(depth * MID_SPEED + side * 197) % step; y < H + 100; y += step) {
      ctx.fillStyle = '#090f15';
      ctx.fillRect(0, y, cable + 19, 10);
      ctx.fillStyle = '#627179';
      ctx.fillRect(0, y, cable + 19, 1.5);
      const x = cable * .55;
      const pulse = .65 + Math.sin(time * 2.4 + side) * .08;
      drawGlow(ctx, accent, x, y + 13, 85, pulse);
      ctx.fillStyle = accent;
      ctx.fillRect(x - 11, y + 10, 22, 4);
      ctx.fillStyle = '#faffff';
      ctx.fillRect(x - 9, y + 10, 18, 1.8);
    }
  }

  private drawZone(ctx: CanvasRenderingContext2D, zone: number, depth: number, time: number): void {
    const FULL_W = W + BLEED * 2;
    const SIDE_W = BLEED + SHAFT_L + STEEL_REACH;
    // Both layers are baked to the width of the shaft.
    const stage = `${W} ${SHAFT_L}`;
    if (this.stage !== stage) {
      this.stage = stage;
      this.far.clear();
      this.steel.clear();
    }
    const far = this.farTile(zone);
    if (far) {
      const h = far.height;
      for (let y = -((depth * FAR_SPEED) % h); y < H + BLEED * 2; y += h) ctx.drawImage(far, -BLEED, y - BLEED);
    } else {
      ctx.fillStyle = ZONES[toneOf(zone)].bgBot;
      ctx.fillRect(-BLEED, -BLEED, FULL_W, H + BLEED * 2);
    }

    if (this.scale !== BAKE) {
      this.scale = BAKE;
      this.steel.clear();
      this.gear = null;
    }
    const steel = this.steelTile(toneOf(zone));
    const off = (depth * MID_SPEED) % STEEL_H;
    const gear = this.gearSprite();
    const alpha = ctx.globalAlpha;
    for (let y = -off - STEEL_H; y < H + BLEED; y += STEEL_H) {
      if (y + STEEL_H < -BLEED) continue;
      ctx.globalAlpha = alpha * 0.8;
      for (let i = 0; i < 2; i++) {
        ctx.save();
        ctx.translate(i ? SHAFT_R - 128 : SHAFT_L + 128, y + 120 + i * 260);
        ctx.rotate(time * (i ? -0.4 : 0.4));
        ctx.drawImage(gear, -62, -62, 124, 124);
        ctx.restore();
      }
      ctx.globalAlpha = alpha;
      // The second paintings have ladders and beams of their own.
      if (edged(zone)) ctx.globalAlpha = alpha * 0.22;
      ctx.drawImage(steel.left, -BLEED, y, SIDE_W, STEEL_H);
      ctx.drawImage(steel.right, W + BLEED - SIDE_W, y, SIDE_W, STEEL_H);
      ctx.globalAlpha = alpha;
      ctx.drawImage(steel.walkway, SHAFT_L, y + WALK_TOP, SHAFT_R - SHAFT_L, WALK_H);
    }

    // Slow light from below in the zone's own colour.
    const col = ZONES[toneOf(zone)].accent;
    drawGlow(ctx, col, W * 0.5 + Math.sin(time * 0.21) * 90, H * 0.98, W * 0.53, 0.16, 190);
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
    const painted = worldArt.image(zonePicture(zone));
    if (!painted) return undefined;
    const FULL_W = W + BLEED * 2;
    // The newer ones have everything worth seeing along the edges, so more of them has to fit.
    const second = edged(zone);
    const img = second ? between(painted, FULL_W, BLEED + SHAFT_L - 6, BLEED + SHAFT_R + 6, Math.max(SHAFT_R - SHAFT_L, PAINTING_W * 0.68)) : painted;
    const iw = second ? FULL_W : Math.max(FULL_W, zone > 9 ? PAINTING_W * 0.74 : PAINTING_W);
    const ix = (FULL_W - iw) / 2;
    const ih = Math.round((img.height * iw) / img.width);
    const step = ih - BLEND;
    const [tile, g] = makeCanvas(FULL_W, step * 2);

    const [soft, sg] = makeCanvas(FULL_W, ih);
    sg.drawImage(img, ix, 0, iw, ih);
    sg.globalCompositeOperation = 'destination-in';
    const edge = sg.createLinearGradient(0, 0, 0, BLEND);
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      edge.addColorStop(t, `rgba(0,0,0,${(t * t * (3 - 2 * t)).toFixed(3)})`);
    }
    sg.fillStyle = edge;
    sg.fillRect(0, 0, FULL_W, ih);

    g.drawImage(img, ix, 0, iw, ih);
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
    g.drawImage(img, ix, -step, iw, ih);
    g.restore();
    g.drawImage(soft, 0, 0, FULL_W, BLEND, 0, 0, FULL_W, BLEND);

    // Push the painting back: platforms, enemies and Vex have to win over it everywhere.
    g.fillStyle = rgba(ZONES[toneOf(zone)].bgTop, second ? 0.3 : 0.5);
    g.fillRect(0, 0, tile.width, tile.height);
    const side = g.createLinearGradient(0, 0, FULL_W, 0);
    const dark = `rgba(0,0,0,${second ? 0.28 : 0.72})`;
    side.addColorStop(0, dark);
    side.addColorStop(0.26, 'rgba(0,0,0,0)');
    side.addColorStop(0.74, 'rgba(0,0,0,0)');
    side.addColorStop(1, dark);
    g.fillStyle = side;
    g.fillRect(0, 0, tile.width, tile.height);

    // Only the zone in view and its neighbours are worth the memory.
    for (const k of this.far.keys()) if (Math.abs(k - zone) > 1) this.far.delete(k);
    this.far.set(zone, tile);
    return tile;
  }

  /** Beams, struts, pipes and cables in near black with a thin rim in the zone's colour. */
  private steelTile(zone: number): Steel {
    const known = this.steel.get(zone);
    if (known) return known;
    const h = STEEL_H;
    const [left, g] = makeCanvas((BLEED + SHAFT_L + STEEL_REACH) * BAKE, h * BAKE);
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
      g.fillRect(x + w - 1.5, 0, 1.5, h);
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

    // Drawn for the left wall. The right one is its mirror image.
    const at = (d: number) => SHAFT_L + d;
    for (let y = 0; y < h; y += 260) {
      strut(at(0), y + 20, at(80), y + 130, 9);
      strut(at(80), y + 130, at(0), y + 240, 9);
    }
    beam(at(78), 26);
    for (const [d, w] of [[38, 11], [54, 6]] as const) {
      const pg = g.createLinearGradient(at(d), 0, at(d) + w, 0);
      pg.addColorStop(0, '#06090c');
      pg.addColorStop(0.4, '#26333d');
      pg.addColorStop(1, '#05080a');
      g.fillStyle = pg;
      g.fillRect(at(d), 0, w, h);
      g.fillStyle = '#141d24';
      for (let y = 40 + d; y < h; y += 170) g.fillRect(at(d) - 2, y, w + 4, 9);
    }
    g.strokeStyle = '#070b0f';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(at(104), 0);
    g.bezierCurveTo(at(190), 150, at(180), 370, at(104), h);
    g.stroke();

    const [right, m] = makeCanvas(left.width, left.height);
    m.translate(left.width, 0);
    m.scale(-1, 1);
    m.drawImage(left, 0, 0);

    // One walkway crosses the shaft far behind the play field.
    const span = SHAFT_R - SHAFT_L;
    const [walkway, k] = makeCanvas(span * BAKE, WALK_H * BAKE);
    k.scale(BAKE, BAKE);
    k.fillStyle = '#080d12';
    k.fillRect(0, 38, span, 9);
    k.fillStyle = rim;
    k.fillRect(0, 37, span, 1.2);
    k.strokeStyle = '#080d12';
    k.lineWidth = 2.4;
    k.beginPath();
    k.moveTo(0, 4);
    k.lineTo(span, 4);
    for (let x = 24; x < span; x += 64) {
      k.moveTo(x, 4);
      k.lineTo(x, 38);
    }
    k.stroke();

    const made: Steel = { left, right, walkway };
    this.steel.set(zone, made);
    return made;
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
  renderDepthMarks(ctx: CanvasRenderingContext2D, depth: number): void {
    const base = Math.floor(depth / 50) * 50;
    ctx.textAlign = 'center';
    ctx.font = `900 46px ${WORLD_FONT}`;
    ctx.fillStyle = 'rgba(205, 226, 235, 0.13)';
    for (let m = Math.max(50, base - 50); m <= base + 100; m += 50) {
      const y = DEPTH_LINE + (m - depth) * 26;
      if (y > 60 && y < H + 40) ctx.fillText(`${m} m`, W / 2, y);
    }
  }
}
