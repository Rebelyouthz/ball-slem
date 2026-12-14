/**
 * Coherent 1D Gradient / Value Noise for butter-smooth 120Hz camera trauma shake
 * (Eliminates frame-dependent Math.random() static buzz on 120Hz VRR displays like ROG Ally X).
 */
const PERM = new Uint8Array(512);
const GRAD = new Float32Array(256);

(function initNoiseTable() {
  let s = 0x51f15eed;
  for (let i = 0; i < 256; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    PERM[i] = i;
    GRAD[i] = (s / 4294967296) * 2 - 1;
  }
  for (let i = 255; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = PERM[i];
    PERM[i] = PERM[j];
    PERM[j] = tmp;
  }
  for (let i = 0; i < 256; i++) PERM[i + 256] = PERM[i];
})();

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function noise1D(x: number, seedOffset = 0): number {
  const xi = Math.floor(x);
  const xf = x - xi;
  const i0 = (xi + seedOffset) & 255;
  const i1 = (i0 + 1) & 255;
  const g0 = GRAD[PERM[i0]] * xf;
  const g1 = GRAD[PERM[i1]] * (xf - 1);
  const u = fade(xf);
  return (g0 + u * (g1 - g0)) * 2.1;
}

export function fbm1D(x: number, seedOffset = 0): number {
  return noise1D(x, seedOffset) * 0.68 + noise1D(x * 2.13, seedOffset + 57) * 0.32;
}
