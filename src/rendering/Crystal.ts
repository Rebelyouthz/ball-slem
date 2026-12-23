import { rgbOf } from './GlowSprites';

/** A cut crystal turning around, painted facet by facet once for every step and colour. */
const STEPS = 10;
const SIZE = 80;
const SIDES = 6;
/** Six sides look the same again after a sixth of a turn. */
const SPAN = (Math.PI * 2) / SIDES;
const cache = new Map<string, HTMLCanvasElement[]>();

type P = readonly [number, number, number];

function bake(hex: string, step: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d')!;
  const [r, gr, b] = rgbOf(hex);
  const turn = (step / STEPS) * SPAN;
  const ring = (radius: number, y: number): P[] =>
    Array.from({ length: SIDES }, (_, i) => {
      const a = turn + (i / SIDES) * Math.PI * 2;
      return [Math.cos(a) * radius, y, Math.sin(a) * radius] as const;
    });
  const top = ring(0.44, -0.42);
  const low = ring(0.36, 0.42);
  const facets: { pts: P[]; z: number; l: number }[] = [];
  const add = (...pts: P[]): void => {
    const [p, q, s] = pts;
    const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2];
    const vx = s[0] - p[0], vy = s[1] - p[1], vz = s[2] - p[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const mid = pts.reduce((m, o) => [m[0] + o[0], m[1] + o[1], m[2] + o[2]], [0, 0, 0]);
    if (nx * mid[0] + ny * mid[1] + nz * mid[2] < 0) (nx = -nx), (ny = -ny), (nz = -nz);
    const len = Math.hypot(nx, ny, nz) || 1;
    facets.push({ pts, z: nz / len, l: Math.max(0, (nx * -0.55 + ny * -0.6 + nz * 0.58) / len) });
  };
  for (let i = 0; i < SIDES; i++) {
    const j = (i + 1) % SIDES;
    add([0, -0.96, 0], top[i], top[j]);
    add(top[i], top[j], low[j], low[i]);
    add([0, 0.96, 0], low[i], low[j]);
  }
  facets.sort((a, z) => a.z - z.z);
  g.translate(SIZE / 2, SIZE / 2);
  g.scale(SIZE * 0.47, SIZE * 0.47);
  g.lineJoin = 'round';
  for (const f of facets) {
    const front = f.z > 0;
    const k = front ? 0.28 + f.l * 1.05 : 0.3;
    const white = Math.max(0, k - 0.8) * 1.6;
    const mix = (v: number): number => Math.min(255, v * Math.min(1, k) + 255 * white);
    g.beginPath();
    f.pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    g.closePath();
    g.fillStyle = `rgba(${mix(r)},${mix(gr)},${mix(b)},${front ? 0.86 : 1})`;
    g.fill();
    if (!front) continue;
    g.strokeStyle = `rgba(255,255,255,${0.16 + f.l * 0.5})`;
    g.lineWidth = 0.028;
    g.stroke();
  }
  // Light held inside.
  g.globalCompositeOperation = 'lighter';
  const glow = g.createRadialGradient(0, 0.12, 0, 0, 0.12, 0.6);
  glow.addColorStop(0, `rgba(${r},${gr},${b},0.55)`);
  glow.addColorStop(1, `rgba(${r},${gr},${b},0)`);
  g.fillStyle = glow;
  g.globalCompositeOperation = 'source-atop';
  g.fillRect(-1, -1, 2, 2);
  return c;
}

export function drawCrystal(ctx: CanvasRenderingContext2D, hex: string, x: number, y: number, size: number, turn: number, lean = 0): void {
  let set = cache.get(hex);
  if (!set) cache.set(hex, (set = []));
  const i = ((Math.round((turn / SPAN) * STEPS) % STEPS) + STEPS) % STEPS;
  const pic = (set[i] ??= bake(hex, i));
  ctx.save();
  ctx.translate(x, y);
  if (lean) ctx.rotate(lean);
  ctx.drawImage(pic, -size / 2, -size / 2, size, size);
  ctx.restore();
}
