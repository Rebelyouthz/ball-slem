/** x, y | the middle of its piece, and two numbers of its own | 0 in the middle, 1 along the edge */
export const SHARD = 7;

/** A window hit at one point: cracks straight out from it, and rings across them. Lengths count half the height as 1. */
export function shatter(hitX: number, hitY: number, shape: number, random: () => number = Math.random): Float32Array {
  const rays = 17;
  const rings = [0];
  const reach = Math.hypot((1 + Math.abs(hitX)) * shape, 1 + Math.abs(hitY));
  for (let r = 0.09; rings[rings.length - 1] < reach; r *= 1.55) rings.push(r);
  const lean = Array.from({ length: rays }, (_, i) => ((i + (random() - 0.5) * 0.62) / rays) * Math.PI * 2);
  // Every crossing sits a little beside where it should, the same for all pieces that share it.
  const at = rings.map((r, k) =>
    lean.map((a) => {
      const far = k ? r * (1 + (random() - 0.5) * 0.34) : 0;
      const b = a + (k ? ((random() - 0.5) * 0.34) / rays : 0) * Math.PI;
      return [hitX + (Math.cos(b) * far) / shape, hitY + Math.sin(b) * far] as const;
    }),
  );
  const out: number[] = [];
  for (let k = 0; k + 1 < rings.length; k++) {
    for (let i = 0; i < rays; i++) {
      const j = (i + 1) % rays;
      const corners = k ? [at[k][i], at[k + 1][i], at[k + 1][j], at[k][j]] : [at[0][i], at[1][i], at[1][j]];
      if (corners.every(([x]) => x < -1.02) || corners.every(([x]) => x > 1.02) || corners.every(([, y]) => y < -1.02) || corners.every(([, y]) => y > 1.02)) continue;
      const mx = corners.reduce((s, p) => s + p[0], 0) / corners.length;
      const my = corners.reduce((s, p) => s + p[1], 0) / corners.length;
      const a = random();
      const b = random();
      corners.forEach((p, n) => {
        const next = corners[(n + 1) % corners.length];
        out.push(mx, my, mx, my, a, b, 0, p[0], p[1], mx, my, a, b, 1, next[0], next[1], mx, my, a, b, 1);
      });
    }
  }
  return new Float32Array(out);
}

/** The window before anybody hit it. */
export const WHOLE = new Float32Array([
  [-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1],
].flatMap(([x, y]) => [x, y, 0, 0, 0, 0, 0]));
