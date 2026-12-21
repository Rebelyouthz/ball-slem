/**
 * Soft round glows, drawn once per colour and then stamped with drawImage. Creating a radial
 * gradient or using shadowBlur every frame costs far more than copying a small bitmap.
 */
const SIZE = 128;
const cache = new Map<string, HTMLCanvasElement>();

const parsed = new Map<string, readonly [number, number, number]>();

/** Hex or rgb() text to numbers. */
function parseHex(hex: string): readonly [number, number, number] {
  const known = parsed.get(hex);
  if (known) return known;
  let rgb: readonly [number, number, number];
  if (hex.startsWith('rgb')) {
    const [r = 255, g = 255, b = 255] = (hex.match(/[\d.]+/g) ?? []).map(Number);
    rgb = [r, g, b];
  } else {
    const h = hex.length === 4 ? hex.replace(/#(.)(.)(.)/, '#$1$1$2$2$3$3') : hex;
    const n = parseInt(h.slice(1, 7), 16);
    rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  parsed.set(hex, rgb);
  return rgb;
}

export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function glowSprite(hex: string): HTMLCanvasElement {
  let c = cache.get(hex);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d')!;
  const [r, gr, b] = parseHex(hex);
  const grad = g.createRadialGradient(SIZE / 2, SIZE / 2, 0, SIZE / 2, SIZE / 2, SIZE / 2);
  // Eased stops: a plain two-stop gradient shows a visible edge and a hard centre.
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const a = Math.pow(1 - t, 2.2);
    grad.addColorStop(t, `rgba(${r},${gr},${b},${a.toFixed(4)})`);
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, SIZE, SIZE);
  cache.set(hex, c);
  return c;
}

export function drawGlow(
  ctx: CanvasRenderingContext2D,
  hex: string,
  x: number,
  y: number,
  rx: number,
  alpha: number,
  ry = rx
): void {
  if (alpha <= 0.004) return;
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * Math.min(1, alpha);
  ctx.drawImage(glowSprite(hex), x - rx, y - ry, rx * 2, ry * 2);
  ctx.globalAlpha = before;
}

/** Smooth repeatable noise in 0..1, for flicker that never looks like a sine wave. */
export function flicker(t: number, seed: number): number {
  return (
    0.5 +
    0.22 * Math.sin(t * 2.1 + seed * 1.7) +
    0.16 * Math.sin(t * 5.3 + seed * 4.1) +
    0.12 * Math.sin(t * 11.9 + seed * 9.3)
  );
}
