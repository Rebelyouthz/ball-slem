/** A trail stays attached at the top. Its lower edge feeds a hanging bead. */
export interface WallSpot {
  side: 'L' | 'R';
  y: number;
  h: number;
  run: number;
  grain: number;
  color: string;
  /** Fraction of a drop collected at the tip, independent of the trail length. */
  bead: number;
}

export const tipOut = (w: WallSpot) => 1.5 + w.bead * w.bead * 5;
export const tipDown = (w: WallSpot) => w.y + w.h / 2 + w.bead * w.bead * 7;
export const tipRadius = (w: WallSpot) => 2.2 + w.grain * .8 + 1.55 * w.bead;
export type WallDrip = (side: WallSpot['side'], out: number, y: number, vx: number, vy: number, r: number) => void;

/** Integrate the draining film, splitting the travel exactly at each pinch-off. */
export function drainWall(w: WallSpot, dt: number, drip: WallDrip): void {
  if (w.run <= 0 || dt <= 0) return;
  const length = 15 + w.grain * 8;
  const rate = .95 + w.grain * .35;
  let travel = Math.min(w.run, (w.run + 5) * -Math.expm1(-rate * dt));
  while (travel > 0) {
    const need = (1 - w.bead) * length;
    const step = Math.min(travel, need);
    w.run -= step;
    w.y += step / 2;
    w.h += step;
    travel -= step;
    if (step + 1e-8 < need) {
      w.bead += step / length;
      break;
    }
    w.bead = 1;
    const speed = rate * (w.run + 5);
    drip(w.side, tipOut(w), tipDown(w), 17 + 27 * w.grain, speed * (1 + 14 / length), tipRadius(w));
    w.bead = 0;
  }
}
