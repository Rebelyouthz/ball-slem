import { CEIL_SPIKE_H, H, SHAFT_L, SHAFT_R, SHAFT_W, UPRIGHT, W, ZONES } from '../../core/Constants';
import { tr } from '../../i18n';
import type { SecretWallRoom } from '../../world/Entities';
import { drawGlow, flicker, rgba } from '../GlowSprites';
import { drawSmears, WallSpot } from '../goo/Stains';
import { layStrip } from './PlatformArt';
import { BAKE, drawStanding, makeCanvas, WORLD_FONT, worldArt, WorldPicture, rrect } from './WorldArt';

export const WALL_ART: readonly WorldPicture[] = ['wl_mine', 'wl_glow', 'wl_frost', 'wl_acid', 'wl_city', 'wl_magma', 'wl_crystal', 'wl_crystal', 'wl_root', 'wl_heart'];

/** How far the wall reaches outside the canvas, for shake and zoom. */
const OUT = 34;
/** Soft shadow the wall throws into the shaft. */
const CAST = 46;
const JOIN = 60;

const SAW_STEP = 96;
/** Pixels of the painting per unit of wall. */
const WALL_SCALE = 2.36;

/** The two shaft walls, the rooms hidden in them, and the crusher that hunts Vex from above. */
export class ShaftArt {
  private walls = new Map<number, [HTMLCanvasElement, HTMLCanvasElement]>();
  private beam: HTMLCanvasElement | null = null;
  private fangs: HTMLCanvasElement | null = null;
  private saw: HTMLCanvasElement | null = null;
  private redGlow: HTMLCanvasElement | null = null;
  private roofShade: HTMLCanvasElement | null = null;
  private revision = -1;

  private sync(): void {
    if (this.revision === worldArt.revision) return;
    this.revision = worldArt.revision;
    this.walls.clear();
    this.beam = this.fangs = this.saw = null;
  }

  // ---------------------------------------------------------------- Walls

  renderWalls(ctx: CanvasRenderingContext2D, zone: number, depth: number): void {
    this.sync();
    const [left, right] = this.wall(zone);
    const h = left.height / BAKE;
    const w = left.width / BAKE;
    for (let y = -((depth * 26) % h) - h; y < H + 60; y += h) {
      if (y + h < -60) continue;
      ctx.drawImage(left, -OUT, y, w, h);
      ctx.drawImage(right, W + OUT - w, y, w, h);
    }
  }

  private wall(zone: number): [HTMLCanvasElement, HTMLCanvasElement] {
    const known = this.walls.get(zone);
    if (known) return known;
    const img = worldArt.image(WALL_ART[zone]);
    const WALL_W = SHAFT_L + OUT;
    const w = WALL_W + CAST;
    // Crop a column of the painting that keeps its proportions.
    const srcW = img ? Math.min(img.width, WALL_W * WALL_SCALE) : 0;
    const k = img ? WALL_W / srcW : 1;
    const full = img ? img.height * k : 320;
    const h = Math.round(img ? full - JOIN : full);
    const [c, g] = makeCanvas(w * BAKE, h * BAKE);
    g.scale(BAKE, BAKE);

    if (img) {
      const sx = (img.width - srcW) / 2;
      g.drawImage(img, sx, 0, srcW, img.height, 0, 0, WALL_W, full);
      // Fade the end of the painting in over its start, so the strip repeats without a seam.
      const [tail, t] = makeCanvas(WALL_W * BAKE, JOIN * BAKE);
      t.scale(BAKE, BAKE);
      t.drawImage(img, sx, h / k, srcW, JOIN / k, 0, 0, WALL_W, JOIN);
      t.globalCompositeOperation = 'destination-in';
      const fade = t.createLinearGradient(0, 0, 0, JOIN);
      fade.addColorStop(0, '#000');
      fade.addColorStop(1, 'transparent');
      t.fillStyle = fade;
      t.fillRect(0, 0, WALL_W, JOIN);
      g.drawImage(tail, 0, 0, WALL_W, JOIN);
    } else {
      g.fillStyle = '#1b2730';
      g.fillRect(0, 0, WALL_W, h);
    }

    // Outer part sinks into the dark, inner edge is a steel rail catching the zone's light.
    const deep = g.createLinearGradient(0, 0, WALL_W, 0);
    deep.addColorStop(0, 'rgba(2,4,7,0.92)');
    deep.addColorStop(0.42, 'rgba(2,4,7,0.45)');
    deep.addColorStop(1, 'rgba(2,4,7,0.1)');
    g.fillStyle = deep;
    g.fillRect(0, 0, WALL_W, h);

    const x = WALL_W - 12;
    const rail = g.createLinearGradient(x, 0, WALL_W, 0);
    rail.addColorStop(0, '#0a1117');
    rail.addColorStop(0.3, '#4d6472');
    rail.addColorStop(0.6, '#22303a');
    rail.addColorStop(1, '#0c141a');
    g.fillStyle = rail;
    g.fillRect(x, 0, 12, h);
    g.fillStyle = rgba(ZONES[zone].accent, 0.75);
    g.fillRect(WALL_W - 1.6, 0, 1.6, h);
    const bolts = Math.round(h / 58);
    for (let i = 0; i < bolts; i++) {
      const y = ((i + 0.5) * h) / bolts;
      g.fillStyle = '#070c10';
      g.beginPath();
      g.arc(x + 5.5, y + 1, 3.4, 0, 7);
      g.fill();
      g.fillStyle = '#8ea6b3';
      g.beginPath();
      g.arc(x + 5.5, y, 2.7, 0, 7);
      g.fill();
    }
    const cast = g.createLinearGradient(WALL_W, 0, WALL_W + CAST, 0);
    cast.addColorStop(0, 'rgba(0,0,0,0.62)');
    cast.addColorStop(0.4, 'rgba(0,0,0,0.22)');
    cast.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = cast;
    g.fillRect(WALL_W, 0, CAST, h);

    const [m, mg] = makeCanvas(c.width, c.height);
    mg.translate(c.width, 0);
    mg.scale(-1, 1);
    mg.drawImage(c, 0, 0);
    const pair: [HTMLCanvasElement, HTMLCanvasElement] = [c, m];
    if (this.walls.size > 2) this.walls.delete(this.walls.keys().next().value!);
    this.walls.set(zone, pair);
    return pair;
  }

  renderDecals(ctx: CanvasRenderingContext2D, spots: readonly WallSpot[], except = ''): void {
    drawSmears(ctx, spots, SHAFT_L - 3, SHAFT_R + 3, except);
  }

  renderSecrets(ctx: CanvasRenderingContext2D, secrets: readonly SecretWallRoom[], time: number): void {
    for (const sc of secrets) {
      if (sc.y > H + 60 || sc.y + sc.h < -60) continue;
      const left = sc.side === 'L';
      if (!sc.crackedOpen) {
        const x = left ? SHAFT_L - 3 : SHAFT_R + 3;
        const s = left ? -1 : 1;
        drawGlow(ctx, '#2ef79f', x, sc.y + 48, 34, 0.45 + 0.35 * Math.sin(time * 3.4), 62);
        for (const [w, col] of [[5, '#04130c'], [2, '#9dffd2']] as const) {
          ctx.strokeStyle = col;
          ctx.lineWidth = w;
          ctx.lineJoin = 'bevel';
          ctx.beginPath();
          ctx.moveTo(x, sc.y + 6);
          ctx.lineTo(x + s * 15, sc.y + 34);
          ctx.lineTo(x + s * 2, sc.y + 58);
          ctx.lineTo(x + s * 12, sc.y + 88);
          ctx.moveTo(x + s * 15, sc.y + 34);
          ctx.lineTo(x + s * 27, sc.y + 28);
          ctx.moveTo(x + s * 2, sc.y + 58);
          ctx.lineTo(x + s * 22, sc.y + 68);
          ctx.stroke();
        }
        continue;
      }
      const wx = left ? 2 : SHAFT_R;
      const col = sc.rewardType === 'autodoc' ? '#2ef79f' : '#c074ff';
      ctx.fillStyle = '#05090c';
      rrect(ctx, wx, sc.y, SHAFT_L - 2, sc.h, 6);
      ctx.fill();
      const mid = wx + SHAFT_L / 2 - 1;
      drawGlow(ctx, col, mid, sc.y + sc.h * 0.6, 44, sc.used ? 0.15 : 0.6, sc.h * 0.6);
      ctx.strokeStyle = rgba(col, 0.8);
      ctx.lineWidth = 2;
      ctx.stroke();
      if (!sc.used) drawStanding(ctx, sc.rewardType === 'autodoc' ? 'pr_autodoc' : 'pr_altar', Math.min(64, SHAFT_L + 8), mid, sc.y + sc.h - 6);
    }
  }

  // ---------------------------------------------------------------- Crusher

  renderCrusher(ctx: CanvasRenderingContext2D, playerX: number, playerY: number, time: number, bossBar: boolean): void {
    this.sync();
    const danger = Math.max(0, 1 - (playerY - CEIL_SPIKE_H) / 165);
    ctx.drawImage(this.shade(), SHAFT_L, 0, SHAFT_W, 150);
    if (danger > 0) {
      const pulse = 0.72 + Math.sin(time * 17) * 0.28;
      ctx.globalAlpha = Math.min(1, danger * pulse);
      ctx.drawImage(this.red(), SHAFT_L, -40, SHAFT_W, 250);
      ctx.globalAlpha = 1;
      if (danger > 0.38) {
        // On a lying screen the depth counter sits in the middle of the top edge, upright a boss's bar does.
        ctx.font = `800 22px ${WORLD_FONT}`;
        ctx.textAlign = 'center';
        ctx.fillStyle = `rgba(255,222,226,${(0.65 + 0.35 * pulse).toFixed(2)})`;
        // Vex is right here by now, so the words go in the other half of the shaft, on two short lines.
        const x = W / 2 + (playerX < W / 2 ? 1 : -1) * SHAFT_W * 0.25;
        const y = UPRIGHT ? (bossBar ? 205 : 118) : 184;
        const [what, act] = tr`Sågtaket är nära, dyk nedåt`.split(', ');
        ctx.fillText(what, x, y);
        ctx.fillText(act, x, y + 25);
      }
    }

    const pump = Math.sin(time * 8.5) * 3.5;
    const fangs = this.fangStrip();
    ctx.drawImage(fangs, SHAFT_L, 14 + pump, SHAFT_W, fangs.height / BAKE);

    const saw = this.sawSprite();
    for (let i = 0, x = SHAFT_L + 46; x < SHAFT_R - 20; x += SAW_STEP, i++) {
      ctx.save();
      ctx.translate(x, 24 + pump);
      ctx.rotate(time * (i % 2 ? -13 : 13) + i);
      ctx.drawImage(saw, -29, -29, 58, 58);
      ctx.restore();
      drawGlow(ctx, '#ff3a4c', x, 24 + pump, 20, 0.35 + 0.4 * flicker(time * 1.6, i));
    }

    const beam = this.beamSprite();
    ctx.drawImage(beam, -70, -46, W + 140, beam.height / BAKE);
    // Warning lamps take turns.
    for (let i = 0; i < 6; i++) {
      const x = SHAFT_L + 90 + i * ((SHAFT_W - 180) / 5);
      const on = Math.max(0, Math.sin(time * 5 + i * 1.05));
      ctx.fillStyle = '#2a0a10';
      ctx.fillRect(x - 8, 2, 16, 6);
      ctx.fillStyle = rgba('#ff4a5c', 0.25 + on * 0.75);
      ctx.fillRect(x - 7, 3, 14, 4);
      drawGlow(ctx, '#ff3a4c', x, 6, 34, on * 0.8, 22);
    }
  }

  private beamSprite(): HTMLCanvasElement {
    if (this.beam) return this.beam;
    const w = W + 140;
    const h = 84;
    const [c, g] = makeCanvas(w * BAKE, h * BAKE);
    g.scale(BAKE, BAKE);
    const img = worldArt.image('pl_crusher');
    g.shadowColor = 'rgba(0,0,0,0.85)';
    g.shadowBlur = 12 * BAKE;
    g.shadowOffsetY = 7 * BAKE;
    if (img) {
      const [strip, s] = makeCanvas(w * BAKE, 72 * BAKE);
      s.scale(BAKE, BAKE);
      // The painted ends would sit outside the picture, so start and stop beyond it.
      layStrip(s, img, -90, 0, w + 180, 72);
      s.globalCompositeOperation = 'source-atop';
      const lg = s.createLinearGradient(0, 0, 0, 72);
      lg.addColorStop(0.3, 'rgba(0,0,0,0.45)');
      lg.addColorStop(0.75, 'rgba(0,0,0,0)');
      lg.addColorStop(1, 'rgba(0,0,0,0.6)');
      s.fillStyle = lg;
      s.fillRect(0, 0, w, 72);
      g.drawImage(strip, 0, 0, w, 72);
    } else {
      g.fillStyle = '#26333d';
      g.fillRect(0, 0, w, 72);
    }
    this.beam = c;
    return c;
  }

  private fangStrip(): HTMLCanvasElement {
    if (this.fangs) return this.fangs;
    const h = CEIL_SPIKE_H - 14;
    const [c, g] = makeCanvas(SHAFT_W * BAKE, (h + 4) * BAKE);
    g.scale(BAKE, BAKE);
    const img = worldArt.image('spike');
    for (let x = SAW_STEP / 2 + 46; x < SHAFT_W + 20; x += SAW_STEP) {
      for (const [dx, k] of [[0, 1], [-19, 0.7], [19, 0.7]] as const) {
        const fh = h * k;
        if (img) {
          const fw = (img.width / img.height) * fh * 1.05;
          g.drawImage(img, x + dx - fw / 2, 0, fw, fh);
        } else {
          g.fillStyle = '#9fb0ba';
          g.beginPath();
          g.moveTo(x + dx - 11 * k, 0);
          g.lineTo(x + dx, fh);
          g.lineTo(x + dx + 11 * k, 0);
          g.fill();
        }
      }
    }
    this.fangs = c;
    return c;
  }

  private sawSprite(): HTMLCanvasElement {
    if (this.saw) return this.saw;
    const [c, g] = makeCanvas(58 * BAKE, 58 * BAKE);
    const img = worldArt.image('saw_blade');
    if (img) g.drawImage(img, 0, 0, c.width, c.height);
    else {
      g.fillStyle = '#9fb0ba';
      g.beginPath();
      g.arc(c.width / 2, c.width / 2, c.width / 2, 0, 7);
      g.fill();
    }
    this.saw = c;
    return c;
  }

  private red(): HTMLCanvasElement {
    if (this.redGlow) return this.redGlow;
    const [c, g] = makeCanvas(4, 250);
    const lg = g.createLinearGradient(0, 40, 0, 250);
    lg.addColorStop(0, 'rgba(255,25,65,0.55)');
    lg.addColorStop(0.5, 'rgba(255,25,65,0.16)');
    lg.addColorStop(1, 'rgba(255,25,65,0)');
    g.fillStyle = lg;
    g.fillRect(0, 0, 4, 250);
    this.redGlow = c;
    return c;
  }

  private shade(): HTMLCanvasElement {
    if (this.roofShade) return this.roofShade;
    const [c, g] = makeCanvas(4, 150);
    const lg = g.createLinearGradient(0, 0, 0, 150);
    lg.addColorStop(0, 'rgba(0,0,0,0.8)');
    lg.addColorStop(0.45, 'rgba(0,0,0,0.34)');
    lg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = lg;
    g.fillRect(0, 0, 4, 150);
    this.roofShade = c;
    return c;
  }
}
