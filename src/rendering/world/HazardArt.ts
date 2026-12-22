import { SHAFT_L, SHAFT_R, SHAFT_W, W } from '../../core/Constants';
import { BEAM_LENGTH } from '../../game/boss/Fight';
import type { BossEntity, CryoWeb } from '../../world/Entities';
import { drawGlow, flicker } from '../GlowSprites';
import { drawStamp } from './WorldArt';

const TWO_PI = Math.PI * 2;
const RED = '#ff3358';

interface Icicle {
  x: number;
  y: number;
  state: string;
}

/** What hurts in the shaft besides enemies: ice from the ceiling and the weapons of the bosses. */
export class HazardArt {
  icicles(ctx: CanvasRenderingContext2D, list: readonly Icicle[], time: number): void {
    for (const ic of list) {
      const loose = ic.state !== 'hanging';
      const x = ic.x + (ic.state === 'shaking' ? Math.sin(time * 70) * 2.4 : 0);
      drawGlow(ctx, '#a5f3fc', x, ic.y, loose ? 36 : 26, loose ? 0.55 : 0.2);
      if (ic.state === 'falling') drawGlow(ctx, '#d9faff', x, ic.y - 40, 8, 0.5, 46);
      drawStamp(ctx, 'hz_icicle', 46, x, ic.y + 2);
    }
  }

  /** The line a saw drone is about to rush along. */
  chargeLine(ctx: CanvasRenderingContext2D, y: number, time: number): void {
    drawGlow(ctx, RED, W / 2, y, SHAFT_W / 2, 0.4, 16);
    ctx.fillStyle = 'rgba(255,140,156,0.9)';
    const run = (time * 420) % 34;
    for (let x = SHAFT_L - 34 + run; x < SHAFT_R; x += 34) {
      const from = Math.max(SHAFT_L, x);
      const to = Math.min(SHAFT_R, x + 20);
      if (to > from) ctx.fillRect(from, y - 1, to - from, 2);
    }
  }

  /** Ice threads across the shaft that Vex can bounce on. Threads snap as they wear out. */
  webs(ctx: CanvasRenderingContext2D, list: readonly CryoWeb[], time: number): void {
    ctx.lineCap = 'round';
    for (const web of list) {
      const w = web.x2 - web.x1;
      const strands = Math.max(1, web.hp);
      drawGlow(ctx, '#67e8f9', web.x1 + w / 2, web.y, w * 0.52, 0.42, 26);
      const sag = (u: number, i: number) => web.y + Math.sin(u * Math.PI) * (4 + i * 6) + Math.sin(time * 5 + u * 9 + i) * 1.6;
      ctx.strokeStyle = '#8fdcef';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      if (strands > 1) {
        for (let u = 0.04; u < 0.98; u += 0.045) {
          const x = web.x1 + u * w;
          ctx.moveTo(x - 5, sag(u, 0));
          ctx.lineTo(x + 5, sag(u, strands - 1));
        }
      }
      ctx.stroke();
      for (let i = 0; i < strands; i++) {
        ctx.beginPath();
        for (let k = 0; k <= 14; k++) {
          const u = k / 14;
          if (k) ctx.lineTo(web.x1 + u * w, sag(u, i));
          else ctx.moveTo(web.x1, sag(0, i));
        }
        ctx.strokeStyle = i ? '#9be6f7' : '#f0fdff';
        ctx.lineWidth = i ? 1.6 : 3;
        ctx.stroke();
      }
      for (const x of [web.x1, web.x2]) drawGlow(ctx, '#e6fbff', x, web.y + 2, 18, 0.9);
      // One glint wanders along the ice.
      const u = (time * 0.35 + web.y * 0.01) % 1;
      drawGlow(ctx, '#ffffff', web.x1 + u * w, sag(u, 0), 13, Math.sin(u * Math.PI) * 0.9);
    }
    ctx.lineCap = 'butt';
  }

  /** The turning beams of the smith and the overseer. */
  laserCross(ctx: CanvasRenderingContext2D, b: BossEntity, time: number): void {
    const beams = b.beams;
    const reach = BEAM_LENGTH;
    const throb = 0.8 + flicker(time * 3, 4) * 0.4;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.laserAngle);
    ctx.lineCap = 'round';
    for (let i = 0; i < beams; i++) {
      drawGlow(ctx, RED, reach * 0.52, 0, reach * 0.62, 0.75, 34 * throb);
      for (const [width, color] of [[11 * throb, 'rgba(255,51,88,0.88)'], [5.6 * throb, '#ffb27a'], [2.4, '#fffbe8']] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(b.r + 14, 0);
        ctx.lineTo(reach, 0);
        ctx.stroke();
      }
      drawGlow(ctx, '#ffd9a0', reach, 0, 26 * throb, 0.9);
      // Pulses running outwards show which way it burns.
      for (let k = 0; k < 3; k++) {
        const x = 60 + ((time * 640 + k * 330) % (reach - 60));
        drawGlow(ctx, '#fff3cf', x, 0, 24, 0.6, 9);
      }
      ctx.rotate(TWO_PI / beams);
    }
    ctx.restore();
  }

  /** Acid that stands `level` over the floor. */
  acidTide(ctx: CanvasRenderingContext2D, floor: number, level: number, t: number): void {
    const top = floor - level;
    const wave = (x: number, off: number) =>
      top + Math.sin(x * 0.022 + t * 2.6 + off) * 5 + Math.sin(x * 0.051 - t * 3.7 + off * 2) * 3;
    const line = (off: number, lift: number) => {
      ctx.moveTo(SHAFT_L, wave(SHAFT_L, off) - lift);
      for (let x = SHAFT_L + 22; x < SHAFT_R; x += 22) ctx.lineTo(x, wave(x, off) - lift);
      ctx.lineTo(SHAFT_R, wave(SHAFT_R, off) - lift);
    };
    const pool = (off: number, lift: number) => {
      ctx.beginPath();
      line(off, lift);
      ctx.lineTo(SHAFT_R, floor + 2);
      ctx.lineTo(SHAFT_L, floor + 2);
      ctx.fill();
    };

    // A second surface further in gives the pool depth.
    ctx.fillStyle = 'rgba(96,140,24,0.5)';
    pool(2.1, 9);
    const deep = ctx.createLinearGradient(0, top - 6, 0, floor + 4);
    deep.addColorStop(0, 'rgba(186,240,54,0.86)');
    deep.addColorStop(0.3, 'rgba(104,162,22,0.8)');
    deep.addColorStop(1, 'rgba(40,84,12,0.86)');
    ctx.fillStyle = deep;
    pool(0, 0);

    // Bubbles rise from the bottom, swell and pop at the surface.
    ctx.beginPath();
    const depth = level;
    for (let i = 0; i < 34; i++) {
      const k = (t * (0.22 + (i % 5) * 0.07) + i * 0.37) % 1;
      const x = SHAFT_L + 16 + ((i * 211.7) % (SHAFT_W - 32)) + Math.sin(t * 2.4 + i) * 5;
      const r = (1.6 + (i % 4) * 1.1) * (0.5 + k * 0.7);
      const y = floor - k * depth;
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, TWO_PI);
    }
    ctx.fillStyle = 'rgba(222,255,120,0.3)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(240,255,190,0.75)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    line(0, 0);
    ctx.strokeStyle = '#e8ff9a';
    ctx.lineWidth = 3.4;
    ctx.stroke();
    drawGlow(ctx, '#b8ff2e', W / 2, top, SHAFT_W * 0.6, 0.55, 64);
    for (let i = 0; i < 7; i++) {
      const k = (t * 0.2 + i / 7) % 1;
      const x = SHAFT_L + 70 + ((i * 337) % (SHAFT_W - 140)) + Math.sin(t * 0.8 + i * 2) * 20;
      drawGlow(ctx, '#a8e03a', x, top - k * 92, 46 + k * 40, Math.sin(k * Math.PI) * 0.2, 30 + k * 26);
    }
  }
}
