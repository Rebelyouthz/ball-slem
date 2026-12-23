/**
 * A real coin: a thick disc of gold with a raised rim, a ring of beads, a drop on one side and a cog
 * on the other. Every pixel is worked out once, as light falling on metal, for each step of a full
 * turn. After that a spinning coin costs one drawImage.
 */
const STEPS = 28;
const SIZE = 96;
const FINE = 2;
const R = SIZE * 0.44;
const THICK = 0.15;
const TAU = Math.PI * 2;

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function drop(u: number, v: number): number {
  const s = (v - 0.05) / 0.5;
  if (s <= -1 || s >= 1) return 0;
  const half = 0.42 * Math.sqrt(1 - s * s) * Math.pow((1 + s) / 2, 0.95);
  const k = Math.abs(u) / Math.max(0.001, half);
  return k >= 1 ? 0 : 0.13 * Math.sqrt(1 - k * k) * smooth(-1, -0.7, s);
}

function cog(u: number, v: number): number {
  const r = Math.hypot(u, v);
  const edge = 0.35 + 0.075 * smooth(-0.35, 0.35, Math.cos(Math.atan2(v, u) * 8));
  return 0.075 * (1 - smooth(edge - 0.035, edge + 0.035, r)) * smooth(0.1, 0.16, r);
}

/** How far the face stands out at a point, for either side. */
function relief(u: number, v: number, back: boolean): number {
  const r = Math.hypot(u, v);
  let h = 0.075 * smooth(0.79, 0.85, r) * (1 - smooth(0.95, 1.01, r));
  if (r > 0.64 && r < 0.79) {
    const around = Math.atan2(v, u) * (36 / TAU);
    const off = (around - Math.round(around)) * (TAU / 36) * 0.715;
    const d = Math.hypot(off, r - 0.715) / 0.045;
    if (d < 1) h += 0.05 * Math.sqrt(1 - d * d);
  } else if (r < 0.62) h += back ? cog(u, v) : drop(u, v);
  return h;
}

/** Dark bronze to white gold, by how much light there is. */
const RAMP: readonly (readonly [number, number, number, number])[] = [
  [0, 58, 24, 4], [0.16, 138, 70, 8], [0.32, 212, 134, 18], [0.5, 250, 190, 44], [0.7, 255, 222, 92], [0.9, 255, 244, 176], [1.15, 255, 255, 255],
];
function gold(l: number, out: Float32Array): void {
  let i = 1;
  while (i < RAMP.length - 1 && RAMP[i][0] < l) i++;
  const a = RAMP[i - 1];
  const b = RAMP[i];
  const t = Math.max(0, Math.min(1, (l - a[0]) / (b[0] - a[0])));
  out[0] = a[1] + (b[1] - a[1]) * t;
  out[1] = a[2] + (b[2] - a[2]) * t;
  out[2] = a[3] + (b[3] - a[3]) * t;
}

/** What the metal mirrors: a warm lamp up to the left, a cool one behind to the right, a dark horizon. */
function light(nx: number, ny: number, nz: number, shade: number, out: Float32Array): void {
  const rx = 2 * nz * nx;
  const ry = 2 * nz * ny;
  const rz = 2 * nz * nz - 1;
  const key = Math.max(0, rx * -0.5 + ry * -0.62 + rz * 0.6);
  const sky = smooth(0.35, -0.9, ry);
  const ground = smooth(0.2, 1, ry);
  const diffuse = Math.max(0, nx * -0.5 + ny * -0.62 + nz * 0.6);
  const l = (0.2 + diffuse * 0.34 + sky * 0.22 + ground * 0.12 + Math.pow(key, 4) * 0.36 + Math.pow(key, 22) * 0.7) * shade;
  gold(l, out);
  const cool = Math.pow(Math.max(0, rx * 0.86 + ry * 0.2 + rz * -0.2), 4) * 0.3 * shade;
  out[0] += cool * 90;
  out[1] += cool * 170;
  out[2] += cool * 255;
}

function bake(step: number): HTMLCanvasElement {
  const turn = (step / STEPS) * TAU;
  const sin = Math.sin(turn);
  const cos = Math.cos(turn);
  const n = SIZE * FINE;
  const acc = new Float32Array(SIZE * SIZE * 4);
  const c = new Float32Array(3);
  const side = cos >= 0 ? 1 : -1;
  const E = 0.02;
  for (let py = 0; py < n; py++) {
    const y = ((py + 0.5) / FINE - SIZE / 2) / R;
    if (Math.abs(y) > 1) continue;
    for (let px = 0; px < n; px++) {
      const x = ((px + 0.5) / FINE - SIZE / 2) / R;
      let nx = 0;
      let ny = 0;
      let nz = 0;
      let shade = 1;
      let hit = false;
      if (Math.abs(cos) > 0.004) {
        const z = (side * THICK - x * sin) / cos;
        const u = x * cos - z * sin;
        const r = Math.hypot(u, y);
        if (r <= 1) {
          hit = true;
          const back = side < 0;
          // The back is read the right way round when it is turned towards us.
          const fu = back ? -u : u;
          const h = relief(fu, y, back);
          const hr = relief(fu + E, y, back);
          const hl = relief(fu - E, y, back);
          const hd = relief(fu, y + E, back);
          const hu = relief(fu, y - E, back);
          let gu = ((hr - hl) / (2 * E)) * (back ? -1 : 1);
          let gv = (hd - hu) / (2 * E);
          // Rounded where the face meets the edge.
          const round = smooth(0.93, 1, r) * 0.9;
          gu -= (u / Math.max(0.01, r)) * round;
          gv -= (y / Math.max(0.01, r)) * round;
          // Hollows are darker than what stands out, and used coins are never quite even.
          shade = 1 - Math.max(0, Math.min(0.55, ((hr + hl + hd + hu) / 4 - h) * 20)) - 0.03 * Math.sin(u * 7 + y * 4) * Math.sin(u * 3 - y * 6);
          nx = side * sin - gu * cos;
          ny = -gv;
          nz = side * cos + gu * sin;
        }
      }
      if (!hit && Math.abs(sin) > 0.004) {
        const u = -Math.sign(sin) * Math.sqrt(1 - y * y);
        const z = (x * cos - u) / sin;
        const w = x * sin + z * cos;
        if (Math.abs(w) <= THICK) {
          hit = true;
          // Milled all the way around.
          const reed = Math.sin(Math.atan2(y, u) * 64) * 0.5 * (1 - smooth(0.7, 0.95, Math.abs(w) / THICK));
          const bend = smooth(0.6, 1, Math.abs(w) / THICK) * Math.sign(w) * 0.8;
          const a = Math.atan2(y, u) + reed;
          nx = Math.cos(a) * cos + bend * sin;
          ny = Math.sin(a);
          nz = -Math.cos(a) * sin + bend * cos;
          shade = 0.82 + reed * 0.3;
        }
      }
      if (!hit) continue;
      const len = Math.hypot(nx, ny, nz) || 1;
      light(nx / len, ny / len, nz / len, shade, c);
      const o = ((py / FINE) | 0) * SIZE * 4 + ((px / FINE) | 0) * 4;
      acc[o] += c[0];
      acc[o + 1] += c[1];
      acc[o + 2] += c[2];
      acc[o + 3] += 1;
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext('2d')!;
  const img = g.createImageData(SIZE, SIZE);
  for (let i = 0; i < acc.length; i += 4) {
    const hits = acc[i + 3];
    if (!hits) continue;
    img.data[i] = acc[i] / hits;
    img.data[i + 1] = acc[i + 1] / hits;
    img.data[i + 2] = acc[i + 2] / hits;
    img.data[i + 3] = (hits / (FINE * FINE)) * 255;
  }
  g.putImageData(img, 0, 0);
  return canvas;
}

const frames: (HTMLCanvasElement | undefined)[] = new Array(STEPS);
const soft: (HTMLCanvasElement | undefined)[] = new Array(STEPS);

const stepOf = (turn: number): number => ((Math.round((turn / TAU) * STEPS) % STEPS) + STEPS) % STEPS;

export function coinFrame(turn: number): HTMLCanvasElement {
  const i = stepOf(turn);
  return (frames[i] ??= bake(i));
}

/** The same coin out of focus, for one that flies past close to the eye. */
function softFrame(turn: number): HTMLCanvasElement {
  const i = stepOf(turn);
  let s = soft[i];
  if (!s) {
    s = document.createElement('canvas');
    s.width = s.height = SIZE;
    const g = s.getContext('2d')!;
    const pic = coinFrame(turn);
    // Many faint copies around the middle. Not every phone has a blur filter for canvas.
    for (let k = 1; k <= 22; k++) {
      const a = k * 2.4;
      const d = Math.sqrt(k / 22) * SIZE * 0.085;
      g.globalAlpha = 1 / k ** 0.8;
      g.drawImage(pic, SIZE * 0.08 + Math.cos(a) * d, SIZE * 0.08 + Math.sin(a) * d, SIZE * 0.84, SIZE * 0.84);
    }
    soft[i] = s;
  }
  return s;
}

/** `turn` spins it around its own upright axis, `lean` tips the whole coin over. `size` is how wide it is face on. */
export function drawCoin(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, turn: number, lean = 0, blurred = false): void {
  const s = size * (SIZE / (R * 2));
  const pic = blurred ? softFrame(turn) : coinFrame(turn);
  if (!lean) {
    ctx.drawImage(pic, x - s / 2, y - s / 2, s, s);
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  ctx.drawImage(pic, -s / 2, -s / 2, s, s);
  ctx.restore();
}

/** How much the face looks straight into the lamp right now, 0..1. That is when a coin winks. */
export const coinGlint = (turn: number): number => Math.max(0, Math.cos(turn + 0.42)) ** 40 + Math.max(0, -Math.cos(turn + 0.42)) ** 40;

/** Makes the whole turn ahead of time, one step at a time so no frame of the game waits for it. */
export function warmCoins(): void {
  let i = 0;
  const next = (): void => {
    while (i < STEPS && frames[i]) i++;
    if (i >= STEPS) return;
    frames[i] = bake(i);
    window.setTimeout(next, 40);
  };
  window.setTimeout(next, 400);
}
