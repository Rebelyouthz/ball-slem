import type { GpuPointLight } from '../WebGLPostFX';

const { atan2, asin, sqrt, cos, sin, min, max, floor, ceil, hypot, PI } = Math;
const TAU = PI * 2;
/** Directions around every lamp. */
export const RAYS = 1024;
const MOST = 160;

const COS = new Float32Array(RAYS);
const SIN = new Float32Array(RAYS);
for (let i = 0; i < RAYS; i++) {
  COS[i] = cos((i / RAYS - 0.5) * TAU);
  SIN[i] = sin((i / RAYS - 0.5) * TAU);
}

/**
 * For every lamp, how far the light gets in each direction before something is in the way. One row per
 * lamp, one byte per direction. Worked out here and not on the graphics card, because there are only a
 * few boxes and circles in a picture, and each of them only covers a small part of the way around.
 */
export class ShadowMap {
  readonly data: Uint8Array;
  private boxes = new Float32Array(MOST * 4);
  private discs = new Float32Array(MOST * 4);
  private nBox = 0;
  private nDisc = 0;

  constructor(readonly rows: number) {
    this.data = new Uint8Array(RAYS * rows).fill(255);
  }

  clear(): void {
    this.nBox = this.nDisc = 0;
  }

  box(x: number, y: number, w: number, h: number): void {
    if (this.nBox >= MOST) return;
    const i = this.nBox++ * 4;
    this.boxes[i] = x;
    this.boxes[i + 1] = y;
    this.boxes[i + 2] = x + w;
    this.boxes[i + 3] = y + h;
  }

  /** `own`: lamps that Vex carries are not in his own way. */
  disc(x: number, y: number, r: number, own = false): void {
    if (this.nDisc >= MOST) return;
    const i = this.nDisc++ * 4;
    this.discs[i] = x;
    this.discs[i + 1] = y;
    this.discs[i + 2] = r;
    this.discs[i + 3] = own ? 1 : 0;
  }

  build(lights: readonly GpuPointLight[], count: number): void {
    for (let l = 0; l < count; l++) {
      const o = l * RAYS;
      this.data.fill(255, o, o + RAYS);
      const light = lights[l];
      for (let i = 0; i < this.nBox; i++) this.castBox(o, light, i * 4);
      for (let i = 0; i < this.nDisc; i++) this.castDisc(o, light, i * 4);
    }
  }

  private castBox(o: number, l: GpuPointLight, i: number): void {
    const x1 = this.boxes[i] - l.x, y1 = this.boxes[i + 1] - l.y, x2 = this.boxes[i + 2] - l.x, y2 = this.boxes[i + 3] - l.y;
    // A lamp that sits on or in something shines past it.
    if (x1 < 3 && x2 > -3 && y1 < 3 && y2 > -3) return;
    const nx = max(x1, min(0, x2)), ny = max(y1, min(0, y2));
    if (nx * nx + ny * ny > l.radius * l.radius) return;
    const mid = atan2((y1 + y2) / 2, (x1 + x2) / 2);
    let lo = 0, hi = 0;
    for (let c = 0; c < 4; c++) {
      let d = atan2(c & 1 ? y2 : y1, c & 2 ? x2 : x1) - mid;
      if (d > PI) d -= TAU;
      else if (d < -PI) d += TAU;
      lo = min(lo, d);
      hi = max(hi, d);
    }
    const from = ceil(((mid + lo) / TAU + 0.5) * RAYS), to = floor(((mid + hi) / TAU + 0.5) * RAYS);
    const scale = 255 / l.radius;
    for (let r = from; r <= to; r++) {
      const k = (r + RAYS * 2) % RAYS;
      const cx = COS[k] || 1e-6, cy = SIN[k] || 1e-6;
      const ax = x1 / cx, bx = x2 / cx, ay = y1 / cy, by = y2 / cy;
      const near = max(min(ax, bx), min(ay, by));
      if (near <= 0) continue;
      const v = near * scale;
      if (v < this.data[o + k]) this.data[o + k] = v;
    }
  }

  private castDisc(o: number, l: GpuPointLight, i: number): void {
    if (this.discs[i + 3] && l.isPlayerLight) return;
    const x = this.discs[i] - l.x, y = this.discs[i + 1] - l.y, r = this.discs[i + 2];
    const d = hypot(x, y);
    if (d < r + 4 || d - r > l.radius) return;
    const mid = atan2(y, x), half = asin(r / d);
    const from = ceil(((mid - half) / TAU + 0.5) * RAYS), to = floor(((mid + half) / TAU + 0.5) * RAYS);
    const scale = 255 / l.radius;
    for (let q = from; q <= to; q++) {
      const k = (q + RAYS * 2) % RAYS;
      const along = x * COS[k] + y * SIN[k];
      const off = d * d - along * along;
      // Seen from the middle outwards: a round thing stops the light at its waist, so its front is lit.
      const v = (along - sqrt(max(0, r * r - off)) * 0.4) * scale;
      if (v < this.data[o + k]) this.data[o + k] = max(0, v);
    }
  }
}
