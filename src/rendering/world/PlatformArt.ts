import { ZONES } from '../../core/Constants';
import type { Platform, PlatformType } from '../../world/Entities';
import { drawGlow, flicker } from '../GlowSprites';
import type { GelPalette } from '../vex/gel';
import { drawSheet, drawSpots } from '../goo/Stains';
import { PatchArt } from './PatchArt';
import { BAKE, makeCanvas, worldArt, WorldPicture, rrect } from './WorldArt';

interface Look {
  /** Painted sprite. Plain platforms take the deck of the zone instead. */
  art: WorldPicture | null;
  /** Height of the picture. Taller than the solid part: the rest hangs below. */
  tall: number;
  /** How much of the picture sticks up above the surface one stands on. */
  over: number;
  /** Colour of the lit top edge, so the walkable line reads at a glance. */
  edge: string;
  /** Flat colours used until the picture has loaded. */
  plain: readonly [string, string];
}

const LOOKS: Record<PlatformType, Look> = {
  normal: { art: null, tall: 38, over: 1, edge: '#e6f1f4', plain: ['#57534e', '#1c1917'] },
  moving: { art: 'pl_moving', tall: 34, over: 1, edge: '#7deaff', plain: ['#2563eb', '#1e1b4b'] },
  crumble: { art: 'pl_crumble', tall: 34, over: 1, edge: '#f0dcb8', plain: ['#a8a29e', '#292524'] },
  ice: { art: 'pl_ice', tall: 34, over: 1, edge: '#f2feff', plain: ['#67e8f9', '#155e75'] },
  tipping: { art: 'pl_tipping', tall: 30, over: 1, edge: '#ffc56b', plain: ['#d97706', '#451a03'] },
  bounce: { art: 'pl_bounce', tall: 32, over: 3, edge: '#ff9dfa', plain: ['#c026d3', '#4a044e'] },
  moss: { art: 'pl_moss', tall: 38, over: 5, edge: '#a7fff0', plain: ['#2dd4bf', '#134e4a'] },
  rail: { art: 'pl_rail', tall: 28, over: 1, edge: '#7deaff', plain: ['#0284c7', '#0f172a'] },
  lava: { art: 'pl_lava', tall: 34, over: 3, edge: '#ffe08a', plain: ['#f97316', '#290707'] },
  poison: { art: 'pl_poison', tall: 34, over: 3, edge: '#e6ff8a', plain: ['#84cc16', '#1a2e05'] },
  arena: { art: null, tall: 72, over: 4, edge: '#ffe9c2', plain: ['#57534e', '#1c1917'] },
  bridge: { art: 'pl_bridge', tall: 34, over: 1, edge: '#8dffd8', plain: ['#0f766e', '#042f2e'] },
};

const DECKS: readonly WorldPicture[] = ['pl_mine', 'pl_glow', 'pl_frost', 'pl_acid', 'pl_city', 'pl_magma', 'pl_crystal', 'pl_crystal', 'pl_root', 'pl_heart'];

const FLOORS: readonly WorldPicture[] = ['pl_arena0', 'pl_arena1', 'pl_arena2', 'pl_arena3', 'pl_arena4', 'pl_arena5'];

/** Room around the sprite for its shadow. */
const PAD = 22;
const CACHE_MAX = 72;

/**
 * Cuts a painted strip into left end, middle and right end and lays it out at any length. The
 * middle repeats mirrored, so there is no visible seam and nothing gets stretched.
 */
export function layStrip(g: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, tall: number): void {
  const k = tall / img.height;
  // Never more than a third of the length, so there is always a middle to blend the end into.
  const cap = Math.min(img.width * 0.22, img.height * 1.4, (w * 0.32) / k);
  const capW = cap * k;
  g.drawImage(img, 0, 0, cap, img.height, x, y, capW, tall);
  const midSrc = img.width - cap * 2;
  const midW = midSrc * k;
  const end = x + w - capW;
  let at = x + capW;
  for (let i = 0; at < end - 0.01; i++, at += midW) {
    const dw = Math.min(midW, end - at);
    const sw = dw / k;
    if (i % 2 === 0) {
      g.drawImage(img, cap, 0, sw, img.height, at - 0.3, y, dw + 0.6, tall);
    } else {
      g.save();
      g.translate(at + dw, y);
      g.scale(-1, 1);
      g.drawImage(img, cap + midSrc - sw, 0, sw, img.height, -0.3, 0, dw + 0.6, tall);
      g.restore();
    }
  }
  // The middle stops wherever the length says, so its stones rarely meet those of the right end.
  // Let the end begin a little earlier and fade in over the middle.
  const blend = Math.min(tall * 0.9, (w - capW * 2) * 0.8);
  const endW = capW + blend;
  const from = x + w - endW;
  const ramp = (c: CanvasRenderingContext2D, at: number) => {
    const fade = c.createLinearGradient(at, 0, at + blend, 0);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(1, '#000');
    return fade;
  };
  const [tip, t] = makeCanvas(endW * BAKE, tall * BAKE);
  t.scale(BAKE, BAKE);
  t.drawImage(img, img.width - endW / k, 0, endW / k, img.height, 0, 0, endW, tall);
  t.globalCompositeOperation = 'destination-in';
  t.fillStyle = ramp(t, 0);
  t.fillRect(0, 0, endW, tall);
  // A true cross-fade: one goes out exactly as much as the other comes in.
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = ramp(g, from);
  // A little further, so no sliver of the middle is left past the joint.
  g.fillRect(from, y - 1, blend + 2, tall + 2);
  g.globalCompositeOperation = 'lighter';
  g.drawImage(tip, from, y, endW, tall);
  g.restore();
}

/** A raised mark pressed into the rubber. It squashes with the spring. */
function springMark(b: CanvasRenderingContext2D, w: number): void {
  if (w < 44) return;
  const x = w / 2;
  // Two recessed ribs flank the launch mark.
  const length = x - 33;
  if (length > 6) {
    for (const start of [18, x + 15]) {
      b.fillStyle = '#51093899';
      b.fillRect(start, 13, length, 2);
      b.fillStyle = '#ffcbff7a';
      b.fillRect(start, 15, length, 1);
    }
  }
  b.lineJoin = 'round';
  b.beginPath();
  for (const y of [6, 12]) {
    b.moveTo(x - 9, y + 4);
    b.lineTo(x, y);
    b.lineTo(x + 9, y + 4);
  }
  b.lineWidth = 5;
  b.strokeStyle = '#620957';
  b.stroke();
  b.lineWidth = 2.6;
  b.strokeStyle = '#fff2ff';
  b.stroke();
}

/** Hot material spilling over the near lip, lit from within. */
function spill(b: CanvasRenderingContext2D, w: number, lava: boolean): void {
  const film = b.createLinearGradient(0, 7, 0, 25);
  film.addColorStop(0, lava ? '#ffeb78' : '#f5ff89');
  film.addColorStop(0.35, lava ? '#ff9c18' : '#b6e926');
  film.addColorStop(1, lava ? '#ff4908' : '#5cba16');
  const light = new Path2D();
  b.fillStyle = film;
  b.beginPath();
  const n = Math.max(1, Math.floor(w / 75));
  for (let i = 0; i < n; i++) {
    const x = w * (i + (i % 2 ? 0.62 : 0.42)) / n;
    const h = 14 + (i * 17 + Math.round(w / 8)) % 11;
    const r = i % 3 === 1 ? 3 : 5;
    light.moveTo(x - 1, h - 4.5);
    light.lineTo(x - 1, h - 2);
    b.moveTo(x - 10, 8);
    b.bezierCurveTo(x + 1, 8, x - r, h, x, h);
    b.bezierCurveTo(x + r, h, x - 1, 9, x + 8, 8);
    b.quadraticCurveTo(x, 6, x - 10, 8);
  }
  b.shadowColor = lava ? '#ff6300' : '#ccff00';
  b.shadowBlur = 6 * BAKE;
  b.fill();
  b.shadowColor = 'transparent';
  b.lineCap = 'round';
  b.strokeStyle = '#ffffb9d9';
  b.stroke(light);
}

/** Platforms are assembled once, shadow included, and copied from then on. */
export class PlatformArt {
  private cache = new Map<string, { sprite: HTMLCanvasElement; img?: HTMLImageElement }>();
  private scale = BAKE;
  private patches = new PatchArt();

  /** The ground of a tunnel is drawn as one piece of rock. Here comes only what lies on it. */
  private onRock(ctx: CanvasRenderingContext2D, pl: Platform, time: number, gel: GelPalette | null): void {
    if (pl.rock === 'roof') return;
    ctx.save();
    ctx.translate(pl.x + pl.w / 2, pl.y + pl.h / 2);
    if (pl.patch) this.patches.draw(ctx, pl, pl.w / 2, pl.h / 2, time);
    drawSpots(ctx, pl.spots, -pl.w / 2, -pl.h / 2);
    if (pl.sheet && gel) {
      ctx.translate(-pl.w / 2, -pl.h / 2);
      drawSheet(ctx, pl.sheet, gel);
    }
    ctx.restore();
  }

  /** What is in front of Vex. */
  front(ctx: CanvasRenderingContext2D, pl: Platform, time: number): void {
    this.patches.front(ctx, pl, time);
  }

  draw(ctx: CanvasRenderingContext2D, pl: Platform, zone: number, time: number, gel: GelPalette | null): void {
    const look = LOOKS[pl.type];
    const hw = pl.w / 2;
    const hh = pl.h / 2;
    if (pl.rock) return this.onRock(ctx, pl, time, gel);

    ctx.save();
    if (pl.type === 'moving') this.drawTrack(ctx, pl);
    ctx.translate(pl.x + hw, pl.y + hh);
    if (pl.angle !== 0) ctx.rotate(pl.angle);
    if (pl.crumbling) ctx.translate((Math.random() - 0.5) * 5, 0);
    if (pl.bounceSquish > 0) ctx.scale(1 + pl.bounceSquish * 0.16, 1 - pl.bounceSquish * 0.28);
    if (pl.slack) {
      // Hangs loose and see-through, and fills up again at the end.
      const loose = Math.min(1, pl.slack * 3.2);
      ctx.translate(0, loose * (5 + Math.sin(time * 9 + pl.w) * 2));
      ctx.scale(1 - loose * 0.05, 1 + loose * 0.12);
      ctx.globalAlpha = 1 - loose * 0.62;
    }

    if (pl.type === 'moving') {
      // Thrusters keep it up.
      const f = 0.55 + 0.35 * flicker(time * 1.4, pl.w);
      drawGlow(ctx, '#38e8ff', -hw * 0.5, hh + 12, 26, f, 15);
      drawGlow(ctx, '#38e8ff', hw * 0.5, hh + 12, 26, f, 15);
    }

    const sprite = this.sprite(pl.type, pl.w, pl.skin ?? zone);
    ctx.drawImage(sprite, -hw - PAD, -hh - PAD, sprite.width / BAKE, sprite.height / BAKE);
    this.drawLive(ctx, pl, look, hw, hh, time);
    if (pl.patch) this.patches.draw(ctx, pl, hw, hh, time);
    drawSpots(ctx, pl.spots, -hw, -hh);
    if (pl.sheet && gel) {
      ctx.translate(-hw, -hh);
      drawSheet(ctx, pl.sheet, gel);
    }
    ctx.restore();
  }

  private sprite(type: PlatformType, width: number, zone: number): HTMLCanvasElement {
    // Width is already in the key. Unrelated pictures loading should never rebake every ledge.
    if (this.scale !== BAKE) {
      this.scale = BAKE;
      this.cache.clear();
    }
    const w = Math.round(width);
    const key = `${type}${type === 'normal' || type === 'arena' ? zone : ''}|${w}`;
    const known = this.cache.get(key);
    const img = known?.img ?? worldArt.image(type === 'arena' ? FLOORS[zone] : LOOKS[type].art ?? DECKS[zone] ?? 'pl_mine');
    if (known && known.img === img) {
      // Keep the most recently used last, so the first key is the one to drop.
      this.cache.delete(key);
      this.cache.set(key, known);
      return known.sprite;
    }
    if (!known && this.cache.size >= CACHE_MAX) this.cache.delete(this.cache.keys().next().value!);
    const made = this.bake(type, w, zone, img);
    this.cache.set(key, { sprite: made, img });
    return made;
  }

  private bake(type: PlatformType, w: number, zone: number, img?: HTMLImageElement): HTMLCanvasElement {
    const look = LOOKS[type];
    const [body, b] = makeCanvas((w + PAD * 2) * BAKE, (look.tall + PAD * 2) * BAKE);
    b.scale(BAKE, BAKE);
    b.translate(PAD, PAD);
    const top = -look.over;
    if (img) {
      layStrip(b, img, 0, top, w, look.tall);
    } else {
      const lg = b.createLinearGradient(0, 0, 0, 24);
      lg.addColorStop(0, look.plain[0]);
      lg.addColorStop(1, look.plain[1]);
      b.fillStyle = lg;
      rrect(b, 0, 0, w, 24, 6);
      b.fill();
    }

    const accent = type === 'normal' ? ZONES[zone].accent : look.edge;
    // Key light on the lip, shadow below it, faint reflected shaft light underneath.
    b.globalCompositeOperation = 'source-atop';
    const shade = b.createLinearGradient(0, top, 0, top + look.tall);
    shade.addColorStop(0, look.edge + '70');
    shade.addColorStop(0.24, look.edge + '00');
    shade.addColorStop(0.39, '#09091a3d');
    shade.addColorStop(0.56, '#09091a0b');
    shade.addColorStop(0.79, '#04051490');
    shade.addColorStop(1, accent + '33');
    b.fillStyle = shade;
    b.fillRect(0, top, w, look.tall);

    if (type === 'crumble' && img) {
      b.fillStyle = '#52270d57';
      b.fillRect(0, top, w, look.tall);
    } else if (type === 'lava' || type === 'poison') {
      spill(b, w, type === 'lava');
    } else if (type === 'bounce') {
      springMark(b, w);
    } else if (type === 'ice' || type === 'moving' || type === 'bridge' || type === 'rail') {
      // Split reflection on polished surfaces. Band width doesn't stretch on long spans.
      const x = w * 0.31;
      const glint = b.createLinearGradient(x - 20, 0, x + 16, 22);
      glint.addColorStop(0, '#ffffff00');
      glint.addColorStop(0.35, '#ffffff42');
      glint.addColorStop(0.36, '#ffffff00');
      glint.addColorStop(0.46, '#ffffff00');
      glint.addColorStop(0.47, '#ffffff54');
      glint.addColorStop(0.54, '#ffffff00');
      b.fillStyle = glint;
      b.fillRect(0, top, w, look.tall);
    }

    const [out, g] = makeCanvas(body.width, body.height);
    g.shadowColor = 'rgba(0,0,0,0.72)';
    g.shadowBlur = 9 * BAKE;
    g.shadowOffsetY = 6 * BAKE;
    g.drawImage(body, 0, 0);
    g.shadowColor = 'transparent';

    // The edge one lands on: whatever is left of the shape once it is moved down a little. That
    // follows snow, moss and rounded ends exactly.
    // Reuse the now-disposable body as the mask instead of allocating a third full canvas.
    b.globalCompositeOperation = 'destination-out';
    b.drawImage(body, -PAD, -PAD + 1.9, body.width / BAKE, body.height / BAKE);
    b.globalCompositeOperation = 'source-in';
    const rim = b.createLinearGradient(0, 0, w, 0);
    rim.addColorStop(0, accent + '99');
    rim.addColorStop(0.18, look.edge);
    rim.addColorStop(0.27, '#ffffff');
    rim.addColorStop(0.42, look.edge + 'db');
    rim.addColorStop(0.72, accent + '99');
    rim.addColorStop(0.89, look.edge);
    rim.addColorStop(1, accent + '99');
    b.fillStyle = rim;
    b.fillRect(-PAD, -PAD, w + PAD * 2, look.tall + PAD * 2);
    g.shadowColor = accent;
    g.shadowBlur = 5 * BAKE;
    g.shadowOffsetY = 0;
    g.drawImage(body, 0, 0);
    return out;
  }

  /** The parts that move. */
  private drawLive(ctx: CanvasRenderingContext2D, pl: Platform, look: Look, hw: number, hh: number, time: number): void {
    switch (pl.type) {
      case 'lava':
      case 'poison': {
        const col = pl.type === 'lava' ? '#ff7a1c' : '#b8ff2e';
        drawGlow(ctx, col, 0, -hh, hw + 26, 0.3 + 0.14 * flicker(time * 0.7, pl.x), 30);
        // Bubbles that rise and burst along the surface.
        for (let i = 0; i < 4; i++) {
          const t = (time * 0.55 + i * 0.27 + pl.w * 0.013) % 1;
          const x = Math.sin(i * 2.4 + Math.floor(time * 0.55 + i * 0.27 + pl.w * 0.013) * 1.9 + pl.w) * (hw - 22);
          const r = t < 0.8 ? 1.5 + t * 4.4 : 5 + (t - 0.8) * 34;
          ctx.globalAlpha = t < 0.8 ? 0.95 : (1 - t) * 4;
          ctx.fillStyle = t < 0.8 ? look.edge : col;
          ctx.beginPath();
          ctx.ellipse(x, -hh + 4, r, t < 0.8 ? r * 0.8 : r * 0.28, 0, 0, 7);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        break;
      }
      case 'bounce': {
        const beat = 0.5 + 0.5 * Math.sin(time * 5 + pl.w);
        drawGlow(ctx, '#e25cff', 0, -hh, hw + 16, 0.2 + beat * 0.18 + pl.bounceSquish * 0.5, 20);
        break;
      }
      case 'rail': {
        ctx.fillStyle = '#fff2a8';
        const step = 34;
        ctx.beginPath();
        for (let x = -hw + 14 + ((time * 110) % step); x < hw - 14; x += step) {
          ctx.moveTo(x, -5);
          ctx.lineTo(x + 6, -1);
          ctx.lineTo(x, 3);
          ctx.lineTo(x + 3, -1);
        }
        ctx.fill();
        break;
      }
      case 'crumble':
        if (pl.crumbling) drawGlow(ctx, '#ff8a3c', 0, 0, hw + 12, 0.42, 24);
        break;
      case 'ice':
        ctx.fillStyle = 'rgba(190,245,255,0.8)';
        ctx.beginPath();
        for (const ic of pl.icicles) {
          ctx.moveTo(-hw + ic.rx - 4, hh + 2);
          ctx.lineTo(-hw + ic.rx, hh + 4 + ic.h);
          ctx.lineTo(-hw + ic.rx + 4, hh + 2);
        }
        ctx.fill();
        break;
    }

    if (pl.hasLaserGate) {
      const hot = Math.sin(pl.laserPhase || 0) > 0.35;
      for (const s of [-1, 1]) {
        const x = s < 0 ? -hw + 4 : hw - 12;
        ctx.fillStyle = '#18232b';
        ctx.fillRect(x, -hh - 38, 8, 38);
        ctx.fillStyle = '#5c7482';
        ctx.fillRect(x, -hh - 38, 1.6, 38);
        ctx.fillStyle = hot ? '#ff5a6a' : '#6b2230';
        ctx.fillRect(x + 1, -hh - 30, 6, 7);
      }
      if (hot) drawGlow(ctx, '#ff3358', 0, -hh - 26, hw, 0.6, 16);
      ctx.fillStyle = hot ? '#ffd5da' : 'rgba(255,90,106,0.3)';
      ctx.fillRect(-hw + 12, -hh - (hot ? 28 : 26.6), pl.w - 24, hot ? 4 : 1.2);
    }
  }

  private drawTrack(ctx: CanvasRenderingContext2D, pl: Platform): void {
    const y = pl.y + pl.h / 2;
    ctx.fillStyle = '#0a1117';
    ctx.fillRect(pl.railMin, y - 3, pl.railMax - pl.railMin, 6);
    ctx.fillStyle = 'rgba(150,200,218,0.38)';
    ctx.fillRect(pl.railMin, y - 3, pl.railMax - pl.railMin, 1.2);
    ctx.fillStyle = '#38505e';
    ctx.fillRect(pl.railMin - 4, y - 8, 7, 16);
    ctx.fillRect(pl.railMax - 3, y - 8, 7, 16);
  }
}
