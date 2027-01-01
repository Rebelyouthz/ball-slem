import type { GameSimulation } from '../../game/GameSimulation';
import { drawGlow } from '../GlowSprites';
import { worldArt, type WorldPicture } from './WorldArt';

const FACE = ['medal_bronze', 'medal_silver', 'medal_gold'] as unknown as readonly WorldPicture[];
const GLOW = ['#ffb27a', '#d8ecff', '#ffd76a'] as const;
/** Seconds: it is stamped down, stays, and is gone. */
export const MEDAL = { down: 0.13, stay: 1.15, gone: 1.45 } as const;

/** Whoever lands a good one gets it in metal, stamped into the air above him. */
export function drawMedal(ctx: CanvasRenderingContext2D, sim: GameSimulation, x: number, y: number): void {
  const m = sim.medal;
  if (!m) return;
  const age = sim.time - m.at;
  if (age < 0 || age > MEDAL.gone) return;
  const img = worldArt.image(FACE[m.grade]);
  if (!img) return;
  const fall = Math.min(1, age / MEDAL.down), out = Math.max(0, (age - MEDAL.stay) / (MEDAL.gone - MEDAL.stay));
  const ring = age > MEDAL.down ? Math.exp(-(age - MEDAL.down) * 9) * Math.sin((age - MEDAL.down) * 46) : 0;
  const size = (62 + m.grade * 12) * (2.4 - 1.4 * fall * fall) * (1 + ring * 0.09);
  ctx.save();
  ctx.translate(x, y - 118 - out * 26);
  ctx.rotate((1 - fall) * -0.7 + ring * 0.16);
  ctx.globalAlpha = Math.min(1, fall * 1.6) * (1 - out);
  drawGlow(ctx, GLOW[m.grade], 0, 0, size * 1.15, 0.8 + Math.max(0, 1 - age * 3) * 0.5);
  // Metal shines by itself: once as it is, and once as light.
  for (const more of [false, true]) {
    if (more) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha *= 0.45;
    }
    ctx.drawImage(img, -size / 2, (-size / 2) * (img.height / img.width), size, size * (img.height / img.width));
  }
  ctx.globalCompositeOperation = 'source-over';
  if (age > MEDAL.down && age < 0.55) {
    // Sparks of the metal it was struck in.
    const k = (age - MEDAL.down) / 0.42;
    ctx.fillStyle = GLOW[m.grade];
    ctx.globalAlpha = 1 - k;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, r = size * (0.5 + k * 0.75);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 3.4 * (1 - k), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
