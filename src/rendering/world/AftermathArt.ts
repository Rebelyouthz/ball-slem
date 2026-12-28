import { type Aftermath, ease, part, thread, walk } from '../../game/dive/Aftermath';
import { type Burst, EYE_R } from '../../game/dive/Burst';
import { decimals } from '../../i18n';
import { drawGlow } from '../GlowSprites';
import type { Ctx } from './Parts';
import { BAKE, worldArt, type WorldPicture } from './WorldArt';

const { sin, abs, max, min, PI } = Math;

/** A painted thing in the middle of `x`, `y`, `size` units large. Whatever has not come from the net yet is not there. */
function pic(ctx: Ctx, id: string, size: number, x: number, y: number, turn = 0, sx = 1, sy = 1): void {
  const s = worldArt.stamp(id as WorldPicture, size);
  if (!s) return;
  const w = s.width / BAKE, h = s.height / BAKE;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(sx, sy);
  ctx.drawImage(s, -w / 2, -h / 2, w, h);
  ctx.restore();
}

/** Asked for as soon as he is hit, so that it is there when it is needed. */
export function fetchAftermath(): void {
  for (const id of ['nb_ripper', 'mb_empty']) worldArt.image(id as WorldPicture);
}

/** A thing that falls and bounces: how high over the floor it is. `k` 0 to 1, the first bump at a half. */
const fall = (k: number, from: number): number => (k < 0.5 ? from * (1 - (k * 2) ** 2) : k < 0.8 ? 26 * sin(((k - 0.5) / 0.3) * PI) : 6 * abs(sin(((k - 0.8) / 0.2) * PI)));

export function drawAftermath(ctx: Ctx, b: Burst, a: Aftermath): void {
  const { k, x, floor, side } = a;
  if (k <= 0 || k >= 1) return;
  const t = b.t;
  ctx.save();
  switch (a.id) {
    case 'snack': {
      // In for a sniff, a bite, and home with it.
      const at = walk(a), out = k > 0.6, bite = part(k, 0.5, 0.56) * (1 - part(k, 0.56, 0.64)), sniff = k > 0.38 && k < 0.52 ? sin(t * 40) * 2 : 0;
      pic(ctx, 'en_crawler', 54, at - side * bite * 16, floor - 17 + abs(sin(t * 17)) * -4 * (k < 0.38 || out ? 1 : 0) + sniff, sin(t * 17) * 0.06, out ? side : -side, 1 - bite * 0.2);
      break;
    }
    case 'spider': {
      const y = thread(a);
      ctx.strokeStyle = 'rgba(226,240,255,0.7)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, floor - 420);
      ctx.lineTo(x, y - 14);
      ctx.stroke();
      pic(ctx, 'en_spider', 48, x, y, PI + sin(t * 9) * 0.12);
      break;
    }
    case 'fetch': {
      // The hand feels its way along, finds an eye, and it is the wrong one.
      const go = ease(part(k, 0.02, 0.5)), slap = part(k, 0.5, 0.56), shrug = part(k, 0.7, 0.85);
      const at = x + side * (92 * (1 - go) + 14) - side * slap * 10 * (1 - part(k, 0.56, 0.7));
      if (k < 0.5) pic(ctx, 'sl_crawl', 30, at, floor - 11 - abs(sin(k * 40)) * 3, 0, -side, 1 - abs(sin(k * 40)) * 0.12);
      else if (shrug <= 0) pic(ctx, 'sl_hand', 32, at, floor - 15 - slap * 5, -side * (0.9 - slap * 1.3), -side);
      else pic(ctx, 'sl_wave', 32, at, floor - 14, sin(t * 14) * 0.25, -side);
      break;
    }
    case 'coin': {
      const roll = part(k, 0, 0.74), at = x + side * (120 - 172 * roll);
      if (k < 0.74) pic(ctx, 'cur_gold', 21, at, floor - 10 - abs(sin(roll * 9)) * 10 * (1 - roll), -side * roll * 13);
      const chase = ease(part(k, 0.16, 0.72));
      pic(ctx, k < 0.72 ? 'sl_crawl' : 'sl_fist', 29, x + side * (150 - 202 * chase), floor - 12 - (k < 0.72 ? abs(sin(k * 60)) * 4 : 0), 0, side, k > 0.72 ? 1 + 0.2 * Math.exp(-(k - 0.72) * 30) : 1);
      break;
    }
    case 'gun': {
      // Last of all comes the pistol, and it is not done yet.
      const drop = part(k, 0.02, 0.56), shot = part(k, 0.62, 1), kick = shot ? 1 - (1 - shot) ** 3 : 0;
      pic(ctx, 'wpn_pistol', 40, x + side * (12 - kick * 92), floor - 12 - fall(drop, 300) - sin(min(1, kick) * PI) * 46, -side * (drop < 1 ? (1 - drop) * 9 : kick * 12), side);
      if (shot > 0 && shot < 0.16) drawGlow(ctx, '#ffd9a0', x + side * 42, floor - 14, 60, 1);
      break;
    }
    case 'blade': {
      const drop = part(k, 0.02, 0.37), hum = k > 0.37 ? Math.exp(-(k - 0.37) * 7) * sin(t * 90) * 0.13 : 0;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - 200, floor - 460, 400, 460);
      ctx.clip();
      pic(ctx, 'saw_blade', 58, x + side * 20, floor - 12 - 380 * (1 - drop * drop), drop < 1 ? t * 22 : 0.4 + hum);
      ctx.restore();
      break;
    }
    case 'cart': {
      // Somebody up there has lost a mine cart.
      const drop = part(k, 0, 0.62), flat = drop > 0.47 && drop < 0.58 ? 0.2 : 0;
      pic(ctx, 'mb_empty', 74, x - side * 6, floor - 33 - fall(drop, 380) + flat * 12, (1 - drop) * side * 1.6 + (k > 0.62 ? sin(t * 11) * 0.05 * (1 - part(k, 0.62, 0.95)) : 0), 1 + flat * 0.4, 1 - flat);
      break;
    }
    case 'rise': {
      // The jelly pulls itself together, thinks about it, and lets it be.
      const up = ease(part(k, 0, 0.34)) * (1 - part(k, 0.62, 0.86) ** 2), w = sin(t * 13) * 0.07 * up;
      ctx.save();
      ctx.translate(x, floor + 1);
      ctx.scale(1.35 - up * 0.45 + w, max(0.02, up * 1.15 - w));
      pic(ctx, 'sl_blob', 52, 0, -22);
      if (up > 0.5 && k > 0.38) pic(ctx, 'sl_brows', 26, 0, -31 - (k > 0.5 ? 3 : 0), k > 0.5 ? 0.12 * side : 0);
      ctx.restore();
      break;
    }
    case 'words': {
      const hop = part(k, 0, 0.36), talk = k > 0.4 && k < 0.8;
      pic(ctx, talk && sin(t * 34) > 0 ? 'sl_teeth_open' : 'sl_teeth', 36, x + side * (70 * (1 - hop)), floor - 14 - abs(sin(hop * PI * 3)) * 16 * (1 - hop), k > 0.84 ? side * part(k, 0.84, 1) * 1.6 : sin(t * 12) * 0.05, -side);
      break;
    }
    case 'gripen': {
      const come = ease(part(k, 0, 0.4)), flee = part(k, 0.62, 1) ** 2, seen = k > 0.52;
      const at = x + side * (210 * (1 - come) + 30 + 330 * flee), y = floor - 78 - 40 * (1 - come) - flee * 120 + sin(t * 6) * 4;
      if (!seen) drawGlow(ctx, '#ff5a5a', at - side * 30, y + 34, 32, 0.3 * come);
      pic(ctx, seen ? 'gr_scared' : 'gr_calm', 60, at + (seen ? sin(t * 60) * 1.6 : 0), y, -side * (0.18 - flee * 0.5), side > 0 ? -1 : 1);
      break;
    }
    case 'jury': {
      // Three hands that nobody asked.
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      for (let i = 0; i < 3; i++) {
        const up = ease(part(k, 0.3 + i * 0.14, 0.38 + i * 0.14)) * (1 - part(k, 0.94, 1)), at = x + (i - 1) * 46, y = floor + 26 - up * 62;
        if (up <= 0) continue;
        ctx.save();
        ctx.beginPath();
        ctx.rect(x - 90, floor - 120, 180, 122);
        ctx.clip();
        pic(ctx, i < 2 ? 'sl_fist' : 'sl_thumb', 30, at, y + 14, i < 2 ? 0 : PI);
        if (i < 2) {
          ctx.fillStyle = '#f6efd9';
          ctx.strokeStyle = '#10131c';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.roundRect(at - 17, y - 25, 34, 25, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#b3202e';
          ctx.font = '900 18px "Big Shoulders Variable", "Arial Narrow", sans-serif';
          ctx.fillText(decimals(i ? 0.5 : 9.5, 1), at, y - 12);
        }
        ctx.restore();
      }
      break;
    }
    case 'lick': {
      const go = k < 0.45 ? part(k, 0.08, 0.45) : 1 - part(k, 0.48, 0.8), at = x + side * (go - 0.5) * 96;
      pic(ctx, 'sl_tongue', 40, at, floor - 13 + abs(sin(k * 26)) * 3, side * (k < 0.45 ? 0.5 : -0.5) + sin(t * 20) * 0.08, k > 0.82 ? 1 - part(k, 0.82, 1) : 1, k > 0.82 ? 1 - part(k, 0.82, 1) : 1);
      break;
    }
    case 'dud': {
      const roll = ease(part(k, 0, 0.3)), at = x + side * (190 - 160 * roll);
      if (k < 0.86) {
        const doubt = k > 0.6 ? sin(t * 50) * 0.05 * part(k, 0.7, 0.86) : 0;
        pic(ctx, 'pr_tnt', 34 * (1 + part(k, 0.78, 0.86) * 0.25), at, floor - 16, side * (1 - roll) * 6 + doubt);
        if (k > 0.3 && k < 0.6) drawGlow(ctx, '#ffd76a', at + 4, floor - 36, 16 + sin(t * 70) * 5, 0.9);
      }
      break;
    }
    case 'skarv': {
      // He was only passing. He always is, with an empty jar.
      const at = walk(a), dip = part(k, 0.4, 0.5) * (1 - part(k, 0.58, 0.68)), step = k < 0.38 || k > 0.68 ? abs(sin(t * 11)) * 4 : 0;
      pic(ctx, 'nb_ripper', 104, at + side * 22, floor - 50 - step + dip * 7, -side * dip * 0.24 + sin(t * 11) * 0.03, side);
      if (k > 0.5) pic(ctx, 'sl_heart', 22, at - side * 14, floor - 34 - (1 - dip) * 16, 0, 1 + max(0, sin(t * 11)) ** 6 * 0.3, 1 + max(0, sin(t * 11)) ** 6 * 0.3);
      break;
    }
    case 'brows':
      for (const [i, e] of b.eyes.entries()) {
        const drop = part(k, 0.04, 0.32 + i * 0.03), way = i ? -1 : 1;
        ctx.save();
        ctx.beginPath();
        // One each.
        ctx.rect(e.x - 18, e.y - 240, 36, 260);
        ctx.clip();
        pic(ctx, 'sl_brows', 46, e.x - way * 11, e.y - EYE_R - 1 - 190 * (1 - drop * drop) + (k > 0.45 ? 3.4 : 0), way * (k > 0.45 ? 0.3 : 0));
        ctx.restore();
      }
      break;
    case 'retake': {
      // The light goes on in the studio.
      const on = min(1, k * 14) * (0.85 + 0.15 * sin(t * 60) * (k < 0.2 ? 1 : 0));
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, floor - 460, 0, floor);
      g.addColorStop(0, `rgba(255,250,226,${0.5 * on})`);
      g.addColorStop(1, 'rgba(255,250,226,0.05)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - 24, floor - 460);
      ctx.lineTo(x + 24, floor - 460);
      ctx.lineTo(x + 128, floor);
      ctx.lineTo(x - 128, floor);
      ctx.fill();
      drawGlow(ctx, '#fff6dc', x, floor - 6, 150, 0.4 * on);
      ctx.globalCompositeOperation = 'source-over';
      const snap = k < 0.6 ? 1 - part(k, 0.5, 0.6) ** 3 : 0;
      ctx.translate(x + side * 74, floor - 34);
      ctx.rotate(-side * 0.1);
      ctx.fillStyle = '#12151c';
      ctx.strokeStyle = '#f4f7f5';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-20, -11, 40, 28, 2);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.translate(-20, -12);
      ctx.rotate(-snap * 0.5);
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? '#12151c' : '#f4f7f5';
        ctx.fillRect(i * 8, -7, 8, 7);
      }
      ctx.restore();
      break;
    }
  }
  ctx.restore();
}
