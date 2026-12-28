import { ACTS } from '../../game/dive/Demise';
import type { Burst } from '../../game/dive/Burst';
import { drawGlow } from '../GlowSprites';
import { CLEAR_H, W } from '../../core/Constants';
import { looseBit, VEX_BOX, vexPiece } from './ChunkArt';
import type { Ctx } from './Parts';
import { BAKE, makeCanvas, worldArt, type WorldPicture } from './WorldArt';

const { sin, cos, min, max, abs, PI, floor } = Math;
const TAU = PI * 2;
/** From his middle down to his feet. */
const FEET = 21;
const ease = (k: number): number => k * k * (3 - 2 * k);
const part = (k: number, from: number, to: number): number => max(0, min(1, (k - from) / (to - from)));

/** With a hole right through, made once for each time it happens. */
let holed: { of: HTMLCanvasElement; made: HTMLCanvasElement } | null = null;
function hole(pic: HTMLCanvasElement): HTMLCanvasElement {
  if (holed?.of === pic) return holed.made;
  const [c, g] = makeCanvas(pic.width, pic.height);
  g.drawImage(pic, 0, 0);
  g.translate(pic.width / 2, pic.height / 2);
  g.scale(pic.width / VEX_BOX / BAKE, pic.width / VEX_BOX / BAKE);
  g.translate(0, 3 * BAKE);
  g.globalCompositeOperation = 'source-atop';
  g.strokeStyle = '#7d1022';
  g.lineWidth = 7 * BAKE;
  g.beginPath();
  g.ellipse(0, 0, 9 * BAKE, 10 * BAKE, 0.1, 0, TAU);
  g.stroke();
  g.strokeStyle = '#ff5a6c';
  g.lineWidth = 3.4 * BAKE;
  g.stroke();
  g.globalCompositeOperation = 'destination-out';
  g.fill();
  holed = { of: pic, made: c };
  return c;
}

/** Vex as he was a moment ago, while the thing that got him does what it does. `b.t` is below zero. */
export function drawAct(ctx: Ctx, b: Burst): void {
  const act = b.fate && ACTS[b.fate], whole = vexPiece('whole', 0);
  if (!act || !whole) return;
  const k = max(0, min(1, 1 + b.t / act.hold)), t = b.t + act.hold, w = VEX_BOX;
  const tinted = vexPiece('whole', 1);
  const put = (pic: HTMLCanvasElement | undefined, alpha = 1): void => {
    if (!pic || alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.drawImage(pic, -w / 2, -w / 2, w, w);
    ctx.globalAlpha = 1;
  };
  /** Around his feet, so that he stands where he stood. */
  const stand = (sx: number, sy: number, turn = 0): void => {
    ctx.translate(0, FEET);
    ctx.rotate(turn);
    ctx.scale(sx, sy);
    ctx.translate(0, -FEET);
  };
  ctx.save();
  ctx.translate(b.x, b.y);
  switch (b.fate) {
    case 'melt': {
      const down = part(k, 0.1, 1) ** 1.4;
      drawGlow(ctx, b.hot ? '#ff7a2c' : '#b8ff3a', 0, FEET, 62, 0.35 + 0.2 * sin(t * 21));
      stand(1 + down * 0.95 + sin(t * 17) * 0.03, 1 - down * 0.93);
      put(whole);
      put(tinted, min(0.85, k * 1.1));
      ctx.fillStyle = b.hot ? '#ffd27a' : '#eaff9a';
      for (let i = 0; i < 7; i++) {
        const c = (t * 1.5 + i * 0.31) % 1;
        ctx.globalAlpha = (1 - c) * 0.8;
        ctx.beginPath();
        ctx.arc(sin(i * 2.4) * 17, 12 - c * 24, 1.4 + c * 4.2, 0, TAU);
        ctx.fill();
      }
      break;
    }
    case 'cut':
    case 'snip':
    case 'headless': {
      const kind = b.fate === 'snip' ? 'halves' : 'belt', slip = b.fate === 'headless' ? 1 : part(k, 0.62, 1) ** 2;
      if (b.fate !== 'headless' && slip <= 0) {
        // Nothing happens. He even laughs a little.
        stand(1, 1 + abs(sin(t * 15)) * 0.05 * part(k, 0.25, 0.3));
        put(whole);
      } else {
        const a = vexPiece(kind, 0), z = vexPiece(kind, 1);
        const run = b.fate === 'headless' ? part(k, 0.18, 1) : 0, hop = run ? abs(sin(t * 15)) * 7 : 0;
        ctx.save();
        // The lower one, or the one to the right. Without its head it runs on for a while.
        ctx.translate(kind === 'halves' ? slip * 13 : run * 78 * b.way, kind === 'halves' ? slip * slip * 6 : -hop);
        ctx.rotate(kind === 'halves' ? slip * 0.42 : run ? sin(t * 15) * 0.13 : 0);
        put(z);
        ctx.restore();
        ctx.save();
        if (b.fate === 'headless') {
          const up = part(k, 0, 0.9);
          ctx.translate(-b.way * up * 34, -58 * sin(up * PI) + up * up * 26);
          ctx.rotate(-b.way * up * 5.4);
        } else ctx.translate(kind === 'halves' ? -slip * 13 : slip * 24 * b.way, kind === 'halves' ? slip * slip * 6 : slip * 12), ctx.rotate(kind === 'halves' ? -slip * 0.42 : slip * 0.5 * b.way);
        put(a);
        ctx.restore();
      }
      // The line itself, thin and very bright.
      const line = 1 - part(k, 0, 0.22);
      if (line > 0 && b.fate !== 'headless') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = b.end === 'form' ? '#fffbe6' : b.fate === 'snip' ? '#ffffff' : '#ff5a6c';
        ctx.lineWidth = 5 * line;
        ctx.beginPath();
        if (kind === 'halves') ctx.moveTo(-5, -46), ctx.lineTo(5, 46);
        else ctx.moveTo(-64, -4), ctx.lineTo(64, 4);
        ctx.stroke();
      }
      break;
    }
    case 'strip': {
      // In as a ball, out as a ribbon.
      const out = ease(part(k, 0.12, 0.85));
      ctx.translate(sin(t * 70) * 2 * (1 - out), FEET * out * 0.7);
      ctx.scale(1 + out * 2.1, 1 - out * 0.76);
      ctx.rotate(sin(t * 9) * 0.05 * out);
      put(whole);
      break;
    }
    case 'stamp': {
      const flat = min(1, k / 0.07), wave = sin(t * 34) * 0.035 * part(k, 0.45, 0.6);
      stand(1 + flat * 1.15 + wave, 1 - flat * 0.8 - wave * 0.4);
      put(whole);
      break;
    }
    case 'hang': {
      const sag = ease(part(k, 0.12, 0.95));
      ctx.translate(0, -FEET);
      ctx.rotate(sin(t * 5) * 0.1 * sag);
      ctx.scale(1 - sag * 0.42, 1 + sag * 0.75);
      ctx.translate(0, FEET);
      put(whole);
      break;
    }
    case 'hole': {
      // He looks at the one who did it, through the hole. Then the air goes out.
      const out = part(k, 0.74, 1), hit = Math.exp(-t * 9);
      ctx.translate(hit * 12, 0);
      if (out > 0) ctx.translate(sin(t * 60) * 9 * out, -34 * sin(out * PI)), ctx.rotate(out * 7);
      stand(1 - out * 0.55, 1 - out * 0.5, sin(t * 5.5) * 0.09 * (1 - out));
      put(hole(whole));
      break;
    }
    case 'eaten': {
      const bites = (k > 0.24 ? 1 : 0) + (k > 0.5 ? 1 : 0) + (k > 0.76 ? 1 : 0);
      // How far apart the jaws are: shut on every beat.
      const jaw = min(1, min(abs(k - 0.24), abs(k - 0.5), abs(k - 0.76)) / 0.11);
      drawGlow(ctx, '#05060a', 0, 0, 78, 0.85);
      if (bites < 3) {
        ctx.save();
        ctx.beginPath();
        // Whatever has not been bitten off yet.
        ctx.rect(-60, -60, 120 - bites * 40, 120);
        ctx.clip();
        ctx.rotate(sin(t * 32) * 0.05);
        put(whole);
        ctx.restore();
      }
      const teeth = worldArt.stamp('sl_teeth' as WorldPicture, 78);
      if (teeth) {
        const tw = teeth.width / BAKE, th = teeth.height / BAKE;
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.translate(18 - bites * 14, side * jaw * 30);
          ctx.beginPath();
          ctx.rect(-tw / 2 - 4, side < 0 ? -th / 2 - 4 : 0, tw + 8, th / 2 + 4);
          ctx.clip();
          ctx.drawImage(teeth, -tw / 2, -th / 2, tw, th);
          ctx.restore();
        }
      }
      break;
    }
    case 'glass': {
      // Straight at whoever is looking, and there is a pane of glass in the way.
      const fly = part(k, 0, 0.3) ** 2, slide = part(k, 0.42, 1);
      ctx.translate((W / 2 - b.x) * fly, (CLEAR_H / 2 - 40 - b.y) * fly + slide * slide * 120);
      const s = 1 + fly * 5.4, hit = k > 0.3 ? Math.exp(-(k - 0.3) * 16) : 0;
      ctx.scale(s * (1 + hit * 0.35), s * (1 - hit * 0.25 + slide * 0.16));
      ctx.rotate((1 - fly) * -3 + 0.12);
      if (k > 0.3) {
        const spl = worldArt.stamp('sl_spl_1' as WorldPicture, 74);
        if (spl) ctx.globalAlpha = 0.9, ctx.drawImage(spl, -spl.width / BAKE / 2, -spl.height / BAKE / 2, spl.width / BAKE, spl.height / BAKE);
      }
      put(whole);
      break;
    }
    case 'fry': {
      // You can see right through him. There is no skeleton, only things he has swallowed.
      const lit = floor(t * 15) % 2 === 0;
      ctx.translate(sin(t * 91) * 2.6, cos(t * 77) * 2.2);
      drawGlow(ctx, '#7fd0ff', 0, 0, lit ? 92 : 50, lit ? 0.8 : 0.35);
      ctx.scale(1 + (lit ? 0.12 : 0), 1 + (lit ? 0.12 : 0));
      put(whole, lit ? 0.35 : 1);
      // Sparks that jump out of him, new ones each time.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineJoin = 'round';
      const roll = floor(t * 22);
      for (const [wide, col] of [[4.5, 'rgba(90,190,255,0.5)'], [1.5, '#f2fbff']] as const) {
        ctx.strokeStyle = col;
        ctx.lineWidth = wide;
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const a = i * 1.7 + roll * 2.4;
          ctx.moveTo(cos(a) * 14, sin(a) * 12);
          for (let j = 1; j < 5; j++) ctx.lineTo(cos(a + sin(roll * 3 + j * 5 + i) * 0.3) * (14 + j * 12), sin(a + sin(roll * 3 + j * 5 + i) * 0.3) * (12 + j * 11));
        }
        ctx.stroke();
      }
      ctx.restore();
      if (lit) {
        put(tinted, 0.92);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.9;
        looseBit(ctx, 'gear', -9, 3, 6, 0.4);
        looseBit(ctx, 'spring', 8, 8, 6, 0.9);
        looseBit(ctx, 'bolt', 4, -8, 4.4, 0);
        looseBit(ctx, 'tooth', -3, 12, 4, 0.5);
      }
      break;
    }
    case 'ice': {
      const cold = part(k, 0, 0.4), tip = part(k, 0.55, 1) ** 2.2;
      drawGlow(ctx, '#9be8ff', 0, 0, 58, 0.3 * cold);
      ctx.translate(b.way * tip * 14, 0);
      stand(1, 1, b.way * tip * 1.5 + (tip ? 0 : sin(t * 46) * 0.03 * (1 - cold)));
      put(whole);
      put(tinted, cold * 0.86);
      if (cold > 0.5) {
        // Rime, and a glint that wanders across it.
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        for (let i = 0; i < 6; i++) {
          const a = -PI * 0.92 + i * 0.36;
          ctx.beginPath();
          ctx.moveTo(cos(a) * 21, sin(a) * 19);
          ctx.lineTo(cos(a + 0.12) * 21, sin(a + 0.12) * 19);
          ctx.lineTo(cos(a + 0.06) * 29, sin(a + 0.06) * 27);
          ctx.fill();
        }
        drawGlow(ctx, '#ffffff', -20 + ((t * 60) % 44), -9, 10, 0.8);
      }
      break;
    }
    case 'drain': {
      const go = k * k;
      drawGlow(ctx, '#05030c', 0, 0, 44 + 26 * sin(k * PI), 0.9);
      ctx.rotate(go * 19 * b.way);
      ctx.scale((1 - go * 0.97) * (1 + sin(k * PI) * 0.9), (1 - go * 0.97) * (1 - sin(k * PI) * 0.5));
      put(whole);
      break;
    }
    case 'shrink': {
      const step = (k > 0.14 ? 1 : 0) + (k > 0.38 ? 1 : 0) + (k > 0.62 ? 1 : 0) + (k > 0.84 ? 1 : 0);
      const at = [0, 0.14, 0.38, 0.62, 0.84][step], pop = step ? Math.exp(-(k - at) * 22) * cos((k - at) * 60) * 0.3 : 0;
      const s = [1, 0.72, 0.48, 0.29, 0.14][step];
      stand(s * (1 + pop), s * (1 - pop));
      put(whole);
      break;
    }
  }
  ctx.restore();
}
