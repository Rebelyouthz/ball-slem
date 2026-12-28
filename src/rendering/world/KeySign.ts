import { artUrl } from '../../assets/artFiles';
import type { Key } from '../../game/school/Lessons';
import { input } from '../../input/InputManager';
import { caps } from '../../ui/GelKey';
import { rrect, WORLD_FONT } from './WorldArt';

type Ctx = CanvasRenderingContext2D;

/** What a sign says about the hands: which key, and what to do with it. */
export interface Act {
  key: Key;
  /** Press it, keep it down, let go of it, or turn it all the way round. Nothing: hands off. */
  how: 'tap' | 'hold' | 'free' | 'spin';
  /** The way the stick goes, in radians. Null for a key. */
  way: number | null;
}

/** The pictures on the glass, so that what is shown is what is pressed. */
const PICTURES: Partial<Record<Key, string>> = {
  jump: caps.jump.image, dash: caps.dash.image, grapple: caps.grapple.image, chrono: caps.chrono.image,
  move: artUrl('stick_move'), land: artUrl('stick_move'), catch: artUrl('stick_move'), aim: artUrl('stick_aim'), fire: artUrl('stick_aim'), slam: artUrl('btn_stomp'),
};
const loaded = new Map<string, HTMLImageElement>();
function picture(key: Key): HTMLImageElement | null {
  const src = PICTURES[key];
  if (!src || typeof Image === 'undefined') return null;
  let img = loaded.get(src);
  if (!img) {
    img = new Image();
    img.src = src;
    loaded.set(src, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}

const STICKS = new Set<Key>(['move', 'land', 'catch', 'aim', 'slam']);
const isStick = (a: Act): boolean => input.device !== 'kb' && (STICKS.has(a.key) || (a.key === 'fire' && input.device === 'touch'));
const isMouse = (a: Act): boolean => input.device === 'kb' && (a.key === 'aim' || a.key === 'fire') && a.how !== 'spin';

/** What is written on the key, where it is a key. */
function word(a: Act): string {
  if (a.how === 'spin' && input.device === 'kb') return input.glyph('whirl');
  if (input.device === 'kb' && a.key === 'move') return a.way === null ? 'A D' : Math.cos(a.way) < 0 ? 'A' : 'D';
  return input.glyph(a.key);
}

/** How wide it gets, so that the text can go beside it. */
export function actWidth(ctx: Ctx, a: Act, size: number): number {
  if (isStick(a)) return a.key === 'slam' ? size * 2.1 : size * 1.32;
  if (isMouse(a)) return size * 0.72;
  if (input.device === 'touch') return size;
  ctx.font = `800 ${size * 0.46}px ${WORLD_FONT}`;
  return Math.max(size * 0.86, ctx.measureText(word(a)).width + size * 0.46);
}

/** Draws one, with its left edge at `x` and its middle at `y`. `now`: this is the moment. */
export function drawAct(ctx: Ctx, a: Act, x: number, y: number, size: number, t: number, now: boolean, color: string): void {
  // The hand comes down, stays a little, and lets go. What is held stays down, and what is let go stays up.
  const beat = (t * (now ? 2.4 : 1.15)) % 1;
  const push = a.how === 'hold' ? 1 : a.how === 'free' ? Math.max(0, 1 - beat * 2.4) : beat < 0.3 ? beat / 0.3 : beat < 0.62 ? 1 : Math.max(0, 1 - (beat - 0.62) / 0.2);
  const w = actWidth(ctx, a, size);
  ctx.save();
  ctx.translate(x + w / 2, y);
  if (now) {
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
  }
  if (isStick(a)) {
    const way = a.how === 'spin' ? t * 7 : (a.way ?? 0);
    if (a.key === 'slam') {
      ctx.translate(-size * 0.54, 0);
      stick(ctx, 'move', Math.PI / 2, push, size);
      ctx.translate(size * 1.08, 0);
      stick(ctx, 'aim', Math.PI / 2, push, size);
    } else stick(ctx, a.key === 'fire' ? 'aim' : a.key, way, a.how === 'spin' ? 1 : push, size);
  } else if (isMouse(a)) mouse(ctx, a.key === 'fire' ? push : 0, size, color);
  else if (input.device === 'touch') {
    const img = picture(a.key);
    const s = size * (1 - push * 0.13);
    if (img) ctx.drawImage(img, -s / 2, -s / 2 + push * size * 0.05, s, s);
    ctx.shadowBlur = 0;
    ring(ctx, push, size, color);
  } else cap(ctx, word(a), push, w, size, color);
  if (a.how === 'free') lift(ctx, beat, size, color);
  ctx.restore();
}

/** A ring that a finger leaves behind when it lands. */
function ring(ctx: Ctx, push: number, size: number, color: string): void {
  if (push < 0.05) return;
  ctx.globalAlpha = push;
  ctx.strokeStyle = color;
  ctx.lineWidth = size * 0.07;
  ctx.beginPath();
  ctx.arc(0, 0, size * (0.6 - push * 0.08), 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function stick(ctx: Ctx, key: Key, way: number, push: number, size: number): void {
  const pad = input.device !== 'touch';
  const dx = Math.cos(way) * push * size * 0.24;
  const dy = Math.sin(way) * push * size * 0.24;
  const tone = key === 'aim' ? '#ffb14a' : '#4fe0a4';
  // The hollow it sits in, and the arrow that says which way.
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.48, 0, Math.PI * 2);
  ctx.fillStyle = '#0a1319';
  ctx.fill();
  ctx.lineWidth = size * 0.05;
  ctx.strokeStyle = '#4b606c';
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.save();
  ctx.translate(Math.cos(way) * size * 0.5, Math.sin(way) * size * 0.5);
  ctx.rotate(way);
  const a = size * 0.2;
  ctx.beginPath();
  ctx.moveTo(a, 0);
  ctx.lineTo(-a * 0.5, -a * 0.95);
  ctx.lineTo(-a * 0.5, a * 0.95);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.1;
  ctx.strokeStyle = '#04080b';
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();
  const img = pad ? null : picture(key);
  if (img) {
    const s = size * 0.78;
    ctx.drawImage(img, dx - s / 2, dy - s / 2, s, s);
    return;
  }
  const g = ctx.createRadialGradient(dx - size * 0.08, dy - size * 0.1, size * 0.03, dx, dy, size * 0.3);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.3, tone);
  g.addColorStop(1, '#16303a');
  ctx.beginPath();
  ctx.arc(dx, dy, size * 0.29, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = size * 0.04;
  ctx.strokeStyle = '#04080b';
  ctx.stroke();
  // Left or right, for whoever holds a controller.
  ctx.font = `900 ${size * 0.3}px ${WORLD_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#04120d';
  ctx.fillText(key === 'aim' ? 'R' : 'L', dx, dy + size * 0.02);
  ctx.textBaseline = 'alphabetic';
}

/** A key off a keyboard, or a button off a controller: it goes down into its own shadow. */
function cap(ctx: Ctx, text: string, push: number, w: number, size: number, color: string): void {
  const h = size * 0.8;
  const deep = size * 0.13;
  const down = push * deep;
  ctx.fillStyle = '#5d707b';
  rrect(ctx, -w / 2, -h / 2 + deep, w, h, size * 0.16);
  ctx.fill();
  ctx.shadowBlur = 0;
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, push > 0.6 ? color : '#ffffff');
  g.addColorStop(1, push > 0.6 ? '#ffffff' : '#c6d3da');
  ctx.fillStyle = g;
  rrect(ctx, -w / 2, -h / 2 + down, w, h, size * 0.16);
  ctx.fill();
  ctx.lineWidth = size * 0.045;
  ctx.strokeStyle = '#04080b';
  ctx.stroke();
  ctx.font = `800 ${size * 0.46}px ${WORLD_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0a1216';
  ctx.fillText(text, 0, down + size * 0.03);
  ctx.textBaseline = 'alphabetic';
}

function mouse(ctx: Ctx, push: number, size: number, color: string): void {
  const w = size * 0.6;
  const h = size * 0.9;
  ctx.fillStyle = '#e9f1f4';
  rrect(ctx, -w / 2, -h / 2, w, h, w * 0.48);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.save();
  ctx.clip();
  ctx.fillStyle = push > 0.4 ? color : '#b7c7cf';
  ctx.fillRect(-w / 2, -h / 2, w / 2, h * 0.42);
  ctx.restore();
  ctx.lineWidth = size * 0.05;
  ctx.strokeStyle = '#04080b';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -h / 2);
  ctx.lineTo(0, -h * 0.08);
  ctx.moveTo(-w / 2, -h * 0.08);
  ctx.lineTo(w / 2, -h * 0.08);
  ctx.stroke();
}

/** Up and away: let go. */
function lift(ctx: Ctx, beat: number, size: number, color: string): void {
  const y = -size * (0.46 + beat * 0.3);
  ctx.globalAlpha = 1 - beat * 0.7;
  ctx.beginPath();
  ctx.moveTo(-size * 0.2, y);
  ctx.lineTo(0, y - size * 0.2);
  ctx.lineTo(size * 0.2, y);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.17;
  ctx.strokeStyle = '#04080b';
  ctx.stroke();
  ctx.lineWidth = size * 0.09;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.globalAlpha = 1;
}
