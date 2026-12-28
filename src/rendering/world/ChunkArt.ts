import { chunks, PIECES, type Chunk, type Cut } from '../../game/dive/Chunks';
import type { EnemyType } from '../../world/Entities';
import { MATTER } from '../../world/Foes';
import { INKS, inkOf } from '../../world/Inks';
import { SlimeActor } from '../SlimeActor';
import { REST } from './CreatureArt';
import type { Ctx } from './Parts';
import { BAKE, makeCanvas, worldArt, type WorldPicture } from './WorldArt';

const TAU = Math.PI * 2;
const { cos, sin, min, max, random } = Math;

interface Piece {
  picture: HTMLCanvasElement;
  /** The middle of what is left, from the middle of the whole. Turning happens around it. */
  x: number;
  y: number;
}
const baked = new Map<string, Piece[]>();
let bakedAt = 0;

/** Meat, oil or crystal along the cut: dark at the skin, bright inside, and a wet line. */
function flesh(c: Ctx, path: Path2D, ink: string, metal: boolean, k: number): void {
  c.globalCompositeOperation = 'source-atop';
  c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = 'rgba(8,8,14,0.92)';
  c.lineWidth = 8.4 * k;
  c.stroke(path);
  c.strokeStyle = metal ? '#5b6673' : ink;
  c.lineWidth = 6 * k;
  c.stroke(path);
  c.strokeStyle = metal ? '#ffb45a' : 'rgba(255,255,255,0.34)';
  c.lineWidth = (metal ? 1.4 : 2.2) * k;
  c.stroke(path);
  c.strokeStyle = 'rgba(255,255,255,0.75)';
  c.lineWidth = 0.7 * k;
  c.stroke(path);
  c.globalCompositeOperation = 'source-over';
}

/** Cuts a drawing into pieces. `paint` draws all of it around the origin, `half` is its half size. */
function carve(cut: Cut, half: number, ink: string, metal: boolean, paint: (c: Ctx) => void, sharp = 1): Piece[] {
  const n = PIECES[cut];
  const size = half * 2.3;
  const out: Piece[] = [];
  // The same uneven cuts for all pieces, so that they would fit together again.
  const jag = Array.from({ length: 16 }, () => (random() - 0.5) * half * 0.2);
  for (let i = 0; i < n; i++) {
    const shape = new Path2D();
    const edge = new Path2D();
    if (cut === 'whole') shape.rect(-size, -size, size * 2, size * 2);
    else if (cut === 'belt') {
      // Across the middle: the one on top, and the one below.
      const y = i ? size : -size;
      shape.lineTo(-size, y), shape.lineTo(size, y);
      for (let k = 6; k >= 0; k--) shape.lineTo((k / 6 - 0.5) * size * 1.1, jag[k] * 0.5);
      for (let k = 0; k <= 6; k++) edge.lineTo((k / 6 - 0.5) * size * 1.1, jag[k] * 0.5);
    } else if (cut === 'burst') {
      const at = (k: number) => ((k % n) / n) * TAU + 0.3 + (jag[k % n] / half) * 1.4;
      for (const p of [shape, edge]) {
        const a = at(i);
        const b = at(i + 1) + (i === n - 1 ? TAU : 0);
        p.moveTo(cos(a) * size, sin(a) * size);
        p.lineTo(cos(a) * half * 0.5 + jag[8 + (i % n)], sin(a) * half * 0.5);
        p.lineTo(jag[5] * 0.6, jag[6] * 0.6);
        p.lineTo(cos(b) * half * 0.5 + jag[8 + ((i + 1) % n)], sin(b) * half * 0.5);
        p.lineTo(cos(b) * size, sin(b) * size);
        if (p === shape) for (let k = 1; k < 5; k++) p.lineTo(cos(b + (a - b) * (k / 5)) * size * 1.4, sin(b + (a - b) * (k / 5)) * size * 1.4);
      }
    } else {
      const lines = cut === 'halves' ? [0] : [-half * 0.34, half * 0.34];
      const wall = (p: Path2D, x: number, down: boolean, first: boolean) => {
        for (let k = 0; k <= 6; k++) {
          const f = down ? k : 6 - k;
          const px = x + jag[f] * 0.7 + (f - 3) * half * 0.07;
          const py = (f / 6 - 0.5) * size * 1.1;
          if (first && !k) p.moveTo(px, py);
          else p.lineTo(px, py);
        }
      };
      const l = lines[i - 1];
      const r = lines[i];
      if (l === undefined) shape.lineTo(-size, -size), shape.lineTo(-size, size);
      else wall(shape, l, true, true), wall(edge, l, true, true);
      if (r === undefined) shape.lineTo(size, size), shape.lineTo(size, -size);
      else wall(shape, r, false, false), wall(edge, r, true, true);
    }
    shape.closePath();
    const [c, g] = makeCanvas(size * BAKE * sharp, size * BAKE * sharp);
    g.scale(BAKE * sharp, BAKE * sharp);
    g.translate(size / 2, size / 2);
    g.save();
    g.clip(shape);
    paint(g);
    g.restore();
    flesh(g, edge, ink, metal, Math.min(1.25, half / 30));
    if (cut === 'whole') {
      out.push({ picture: c, x: 0, y: 0 });
      continue;
    }
    // Where its weight is, so it turns the way it should.
    const data = g.getImageData(0, 0, c.width, c.height).data;
    let sx = 0;
    let sy = 0;
    let m = 0;
    for (let y = 0; y < c.height; y += 3) for (let x = 0; x < c.width; x += 3) {
      const a = data[(y * c.width + x) * 4 + 3];
      sx += x * a;
      sy += y * a;
      m += a;
    }
    if (m > 0) out.push({ picture: c, x: sx / m / BAKE - size / 2, y: sy / m / BAKE - size / 2 });
    else out.push({ picture: c, x: 0, y: 0 });
  }
  return out;
}

/** Everything is cut again when the picture changes size. */
function fresh(): void {
  if (bakedAt === BAKE) return;
  baked.clear();
  bakedAt = BAKE;
}

function pieces(of: EnemyType | 'vex', cut: Cut): Piece[] | undefined {
  fresh();
  const key = of + cut;
  const known = baked.get(key);
  if (known) return known;
  if (of === 'vex') return undefined;
  const rest = REST[of];
  const img = worldArt.image(`en_${of}` as WorldPicture);
  if (!rest || !img) return undefined;
  const k = rest.size / max(img.width, img.height);
  const w = img.width * k;
  const h = img.height * k;
  const y = rest.feet ? 21 - h : -h / 2;
  const matter = MATTER[of];
  const list = carve(cut, max(w, h) / 2, matter.spill ? INKS[inkOf(matter.spill) ?? 1] : matter.spray, !!matter.sparks && matter.spill === INKS[2], (c) => c.drawImage(img, -w / 2, y, w, h));
  baked.set(key, list);
  return list;
}

/** Makes the pieces before anybody dies, so the first death does not stutter. */
export const prepareChunks = (of: EnemyType): void => void pieces(of, 'burst');

/** Vex is cut as he looks right now, with the face he makes when he understands. */
export function carveVex(cut: Cut, gel: string, tint?: string, whole = false, frozen = false, sharp = 2): void {
  if (typeof document === 'undefined') return;
  fresh();
  const actor = new SlimeActor();
  actor.sync();
  actor.state.portrait = true;
  actor.feel('shock');
  for (let i = 0; i < 12; i++) actor.update(1 / 60);
  const paint = (c: Ctx) => actor.draw(c, 0, 21, 1);
  /** The same, soaked in the colour of what got him. */
  const soaked = (c: Ctx) => {
    paint(c);
    c.globalCompositeOperation = 'source-atop';
    c.globalAlpha = 0.68;
    c.fillStyle = tint!;
    c.fillRect(-80, -80, 160, 160);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  };
  baked.set('vex' + cut, carve(cut, 27, frozen ? '#dff8ff' : gel, false, frozen ? soaked : paint));
  if (!whole) return;
  baked.set('vexwhole', [...carve('whole', 27, gel, false, paint, sharp), ...(tint ? carve('whole', 27, gel, false, soaked, sharp) : [])]);
}

/** How large the picture of him is, in the units of the world. */
export const VEX_BOX = 27 * 2.3;
/** A piece of Vex as he was cut the last time. For `whole`, 1 is the soaked one. */
export const vexPiece = (cut: Cut, i: number): HTMLCanvasElement | undefined => baked.get('vex' + cut)?.[i]?.picture;

/** One of the small things, drawn by itself. */
const BIT = { r: 5, squash: 0, ink: 0 } as Chunk;
export function looseBit(c: Ctx, what: NonNullable<Chunk['small']>, x: number, y: number, r: number, turn: number): void {
  BIT.small = what;
  BIT.r = r;
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  small(c, BIT, 0, 0);
  c.restore();
}

function eyeball(c: Ctx, r: number, chunk: Chunk, vexX: number, vexY: number): void {
  c.fillStyle = '#10131c';
  c.beginPath();
  c.arc(0, 0, r + 1.3, 0, TAU);
  c.fill();
  c.fillStyle = '#fbf6ea';
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.fill();
  c.strokeStyle = 'rgba(214,40,60,0.75)';
  c.lineWidth = 0.8;
  c.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + 0.6;
    c.moveTo(cos(a) * r * 0.95, sin(a) * r * 0.95);
    c.lineTo(cos(a + 0.2) * r * 0.55, sin(a + 0.2) * r * 0.55);
  }
  c.stroke();
  // Lying there, it looks at the one who did it.
  const a = chunk.rest ? Math.atan2(vexY - chunk.y, vexX - chunk.x) - chunk.turn : 0;
  const px = cos(a) * r * 0.4;
  const py = sin(a) * r * 0.4;
  c.fillStyle = chunk.ink === 1 ? '#e0a21a' : INKS[chunk.ink] === '#ffffff' ? '#3aa7ff' : INKS[chunk.ink];
  c.beginPath();
  c.arc(px, py, r * 0.52, 0, TAU);
  c.fill();
  c.fillStyle = '#0b0d14';
  c.beginPath();
  c.arc(px, py, r * 0.28, 0, TAU);
  c.fill();
  c.fillStyle = '#fff';
  c.beginPath();
  c.arc(px - r * 0.2, py - r * 0.22, r * 0.15, 0, TAU);
  c.fill();
}

function small(c: Ctx, k: Chunk, vexX: number, vexY: number): void {
  const { r } = k;
  if (k.small === 'eyeball') return eyeball(c, r, k, vexX, vexY);
  c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = '#10131c';
  c.lineWidth = 2;
  c.beginPath();
  switch (k.small) {
    case 'bolt':
      for (let i = 0; i < 6; i++) c.lineTo(cos((i * TAU) / 6) * r, sin((i * TAU) / 6) * r);
      c.closePath();
      c.stroke();
      c.fillStyle = '#c9a24b';
      c.fill();
      c.fillStyle = '#10131c';
      c.beginPath();
      c.arc(0, 0, r * 0.42, 0, TAU);
      c.fill();
      return;
    case 'gear':
      for (let i = 0; i < 16; i++) {
        const q = r * (i % 4 < 2 ? 1.25 : 0.85);
        c.lineTo(cos((i * TAU) / 16) * q, sin((i * TAU) / 16) * q);
      }
      c.closePath();
      c.stroke();
      c.fillStyle = '#8d98a5';
      c.fill();
      c.beginPath();
      c.arc(0, 0, r * 0.35, 0, TAU);
      c.fillStyle = '#10131c';
      c.fill();
      return;
    case 'spring': {
      const long = r * (1.5 + k.squash);
      for (let i = 0; i <= 14; i++) c.lineTo(((i / 14) * 2 - 1) * long, (i % 2 ? 1 : -1) * r * 0.55);
      c.lineWidth = 3;
      c.stroke();
      c.strokeStyle = '#d5dde6';
      c.lineWidth = 1.4;
      c.stroke();
      return;
    }
    case 'shard':
      c.moveTo(-r, r * 0.4);
      c.lineTo(0, -r * 1.4);
      c.lineTo(r * 0.8, r * 0.7);
      c.closePath();
      c.stroke();
      c.fillStyle = '#d9c8ff';
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.8)';
      c.beginPath();
      c.moveTo(-r * 0.5, r * 0.2);
      c.lineTo(0, -r);
      c.lineTo(r * 0.1, r * 0.3);
      c.fill();
      return;
    case 'tooth':
      c.moveTo(-r * 0.8, -r);
      c.lineTo(r * 0.8, -r);
      c.lineTo(0, r * 1.4);
      c.closePath();
      c.stroke();
      c.fillStyle = '#fff6dc';
      c.fill();
      return;
    default:
      c.lineWidth = r * 1.1;
      c.moveTo(-r, 0);
      c.lineTo(r, 0);
      c.stroke();
      c.strokeStyle = '#efe3c4';
      c.lineWidth = r * 0.6;
      c.stroke();
      c.fillStyle = '#efe3c4';
      for (const [x, y] of [[-1, -0.35], [-1, 0.35], [1, -0.35], [1, 0.35]]) {
        c.beginPath();
        c.arc(x * r, y * r, r * 0.42, 0, TAU);
        c.fill();
      }
  }
}

/** `vexX` and `vexY`: where those that are left look. */
/** Where a piece of Vex lies on top of the liquid instead of under it. */
export function clearChunks(c: Ctx, back: number): void {
  if (!chunks.alive) return;
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.beginPath();
  for (const k of chunks.all) {
    if (!k.live || !(k.of === 'vex' || k.part || k.small === 'eyeball') || (k.of === 'vex' && k.rest)) continue;
    const x = k.x - k.vx * back;
    const y = k.y - (k.rest ? 0 : k.vy * back);
    c.moveTo(x + k.r, y);
    c.arc(x, y, k.r * (k.of ? 0.86 : 1.02), 0, TAU);
  }
  c.fill();
  c.restore();
}

export function drawChunks(ctx: Ctx, back: number, vexX: number, vexY: number): void {
  if (!chunks.alive) return;
  for (const k of chunks.all) {
    if (!k.live) continue;
    const out = min(1, (k.life - k.age) * 3.2);
    const x = k.x - k.vx * back;
    const y = k.y - (k.rest ? 0 : k.vy * back);
    ctx.save();
    ctx.translate(x, y);
    // What is made of slime melts. The rest sinks away.
    const melts = k.of === 'vex' && k.rest ? max(0.12, 1 - max(0, k.age - 0.7) * 0.9) : 1;
    const flat = 1 - k.squash * 0.42;
    ctx.scale(1 + k.squash * 0.3 + (1 - melts) * 0.5, flat * melts);
    ctx.rotate(k.rest && k.of ? k.turn * melts : k.turn);
    ctx.globalAlpha = max(0, out);
    if (k.small) small(ctx, k, vexX, vexY);
    else if (k.part) {
      const open = k.part === 'teeth' && sin(k.age * 26) > 0;
      const s = worldArt.stamp(`sl_${open ? 'teeth_open' : k.part}` as WorldPicture, k.r * 2.5);
      if (s) {
        const beat = k.act === 'beat' ? 1 + max(0, sin(k.age * 9)) ** 6 * 0.3 : 1;
        // The thumb goes down last of all, and it is up.
        const sink = k.act === 'sink' && k.rest ? min(1, max(0, k.age - 1.5) / 1.5) : 0;
        const w = (s.width / BAKE) * beat;
        const h = (s.height / BAKE) * beat;
        if (sink) {
          ctx.beginPath();
          ctx.rect(-w, -h, w * 2, h + k.r * 0.72);
          ctx.clip();
        }
        if (k.dir < 0 && k.act) ctx.scale(-1, 1);
        ctx.drawImage(s, -w / 2, -h / 2 + sink * h * 1.05, w, h);
      }
    } else if (k.of) {
      const list = pieces(k.of, k.cut);
      const p = list?.[k.piece];
      if (p) {
        const w = p.picture.width / BAKE;
        if (k.mirror) ctx.scale(-1, 1);
        ctx.drawImage(p.picture, -w / 2 - p.x, -w / 2 - p.y, w, w);
      }
    }
    ctx.restore();
  }
}
