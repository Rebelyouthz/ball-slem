import { BLOW, type Villager } from '../../game/home/Folk';
import type { Speaker } from '../../rpg/catalog/Story';
import { drawGlow } from '../GlowSprites';
import { BAKE, makeCanvas, worldArt, type WorldPicture } from './WorldArt';

type Ctx = CanvasRenderingContext2D;
const { PI, sin, cos, abs, max, min } = Math;

/** Where a painted figure bends, as shares of the picture. */
interface Joints {
  neck: readonly [x: number, y: number];
  /** Below this there are only legs, and between them `gap`. */
  hem: number;
  gap: number;
  waist: readonly [x: number, y: number];
}
const JOINTS: Partial<Record<Speaker, Joints>> = {
  kaelen: { neck: [0.42, 0.252], hem: 0.822, gap: 0.42, waist: [0.44, 0.55] },
  ripper: { neck: [0.4, 0.236], hem: 0.788, gap: 0.47, waist: [0.46, 0.56] },
  smith: { neck: [0.58, 0.222], hem: 0.765, gap: 0.58, waist: [0.56, 0.5] },
  radio: { neck: [0.46, 0.352], hem: 0.695, gap: 0.5, waist: [0.47, 0.62] },
  engineer: { neck: [0.4, 0.2], hem: 0.62, gap: 0.46, waist: [0.45, 0.6] },
};
/** The paintings all look to the left. */
const pieces = new Map<string, { at: number; parts: HTMLCanvasElement[] }>();

/** Head, body and two legs, cut out of one painting. Each overlaps the next, so nothing shows when it bends. */
function cut(who: Speaker, id: WorldPicture, tall: number, j: Joints): HTMLCanvasElement[] | null {
  const s = worldArt.stamp(id, tall);
  if (!s) return null;
  const known = pieces.get(who);
  if (known && known.at === worldArt.revision && known.parts[0].width === s.width) return known.parts;
  const w = s.width;
  const h = s.height;
  const take = (x0: number, y0: number, x1: number, y1: number, soft: number): HTMLCanvasElement => {
    const [c, g] = makeCanvas(w, h);
    g.drawImage(s, 0, 0);
    // Only what is inside, with a soft edge where it goes over into the next piece.
    g.globalCompositeOperation = 'destination-in';
    const m = g.createLinearGradient(0, y0 * h - soft, 0, y0 * h + 1);
    m.addColorStop(0, soft ? 'transparent' : '#000');
    m.addColorStop(1, '#000');
    g.fillStyle = m;
    g.fillRect(x0 * w, max(0, y0 * h - soft), (x1 - x0) * w, (y1 - y0) * h + soft);
    return c;
  };
  const over = 7 * BAKE;
  const parts = [take(0, j.hem - 0.07, j.gap, 1, 0), take(j.gap, j.hem - 0.07, 1, 1, 0), take(0, j.neck[1], 1, j.hem + 0.006, over), take(0, 0, 1, j.neck[1] + 0.022, 0)];
  pieces.set(who, { at: worldArt.revision, parts });
  return parts;
}

/** One figure, with whatever it is doing. False when the painting is not here yet. */
export function drawPuppet(ctx: Ctx, v: Villager, id: WorldPicture, tall: number, x: number, y: number, time: number, talks: boolean, studentHeight = 0): boolean {
  const j = JOINTS[v.who];
  const parts = j && cut(v.who, id, tall, j);
  if (!j || !parts) return false;
  const w = parts[0].width / BAKE;
  const h = parts[0].height / BAKE;
  const seed = v.who.length * 1.7;
  const walk = v.act === 'walk' ? min(1, v.t * 5, (v.dur - v.t) * 5) : 0;
  const stride = v.step * 0.2;
  const k = min(1, v.t * 4, max(0, (v.dur - v.t) * 4));
  let lean = sin(time * 0.8 + seed) * 0.012;
  let head = sin(time * 0.62 + seed) * 0.03;
  let lift = 0;
  let squash = sin(time * 1.9 + seed) * 0.009;
  if (walk) {
    lift = abs(sin(stride)) * 3.4 * walk;
    lean += (0.05 + sin(stride * 2) * 0.015) * walk;
    head -= sin(stride * 2 + 0.8) * 0.03 * walk;
  }
  // Track a nearby jump with the head first, then the shoulders. The
  // portraits face left before the local transform, so looking up is positive.
  const up = studentHeight * (v.act === 'work' ? .35 : 1);
  head -= up * .19;
  lean -= up * .045;
  if (talks) {
    head += sin(time * 7.3) * 0.045 + sin(time * 3.1) * 0.03;
    lean += sin(time * 2.4) * 0.022;
    squash += abs(sin(time * 9)) * 0.012;
  }
  switch (v.act) {
    case 'work':
      if (v.who === 'smith') {
        // Up slowly, down at once, and a small jump back from the iron.
        const p = (v.t / BLOW + 0.36) % 1;
        const up = p < 0.12 ? -sin((p / 0.12) * PI) * 0.3 : -0.16 * (1 - (p - 0.12) / 0.88) + sin(((p - 0.12) / 0.88) * PI * 0.5) * -0.2;
        lean += (p < 0.12 ? 0.3 * cos((p / 0.12) * PI * 0.5) : up) * k;
        head -= lean * 0.5;
        lift += p < 0.1 ? 0 : sin(((p - 0.1) / 0.9) * PI) * 2 * k;
      } else if (v.who === 'radio') {
        // There is music in there that nobody else can hear.
        lean += sin(time * 6.6) * 0.055 * k;
        head += sin(time * 6.6 + 0.9) * 0.13 * k;
        lift += abs(sin(time * 6.6)) * 4.5 * k;
      } else {
        lean += (0.09 + sin(time * 5.2) * 0.018) * k;
        head += (0.12 + sin(time * 5.2 + 1) * 0.03) * k;
      }
      break;
    case 'laugh':
      head -= (0.12 + sin(time * 17) * 0.05) * k;
      lift += abs(sin(time * 15)) * 3 * k;
      squash += sin(time * 30) * 0.012 * k;
      break;
    case 'look':
      head += sin(min(1, v.t / v.dur) * PI * 3) * 0.1 * k;
      break;
    case 'stretch':
      lean -= 0.1 * sin(min(1, v.t / v.dur) * PI);
      squash += 0.05 * sin(min(1, v.t / v.dur) * PI);
      head -= 0.16 * sin(min(1, v.t / v.dur) * PI);
      break;
    case 'greet': {
      const p = min(1, v.t / 0.9);
      head += sin(p * PI * 2) * 0.13;
      lift += sin(min(1, v.t / 0.4) * PI) * 7;
      break;
    }
  }
  drawGlow(ctx, '#000000', x, y - 1, 40 - lift, 0.8, 8);
  ctx.save();
  ctx.translate(x, y);
  if (v.dir > 0) ctx.scale(-1, 1);
  const bit = (n: number): void => ctx.drawImage(parts[n], 0, 0, w, h);
  // Legs from the hips. One foot is always on the ground.
  for (const [n, s] of [[1, -1], [0, 1]] as const) {
    const a = sin(stride + (s > 0 ? 0 : PI)) * 0.34 * walk;
    const raise = max(0, -cos(stride + (s > 0 ? 0 : PI))) * 5 * walk;
    ctx.save();
    ctx.translate(-w / 2 + (n ? j.gap + 0.13 : j.gap - 0.13) * w, -h + (j.hem - 0.03) * h - raise * 0.5);
    ctx.rotate(a);
    ctx.translate(-(n ? j.gap + 0.13 : j.gap - 0.13) * w, -(j.hem - 0.03) * h);
    bit(n);
    ctx.restore();
  }
  ctx.translate(-w / 2 + j.waist[0] * w, -h + (j.hem - 0.02) * h - lift);
  ctx.rotate(-lean);
  ctx.scale(1 - squash * 0.6, 1 + squash);
  ctx.translate(-j.waist[0] * w, -(j.hem - 0.02) * h);
  bit(2);
  ctx.translate(j.neck[0] * w, j.neck[1] * h);
  ctx.rotate(-head);
  ctx.translate(-j.neck[0] * w, -j.neck[1] * h);
  bit(3);
  ctx.restore();
  return true;
}
