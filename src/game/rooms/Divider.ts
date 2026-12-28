import { SHAFT_W } from '../../core/Constants';
import type { GameSimulation } from '../GameSimulation';

/** A wall that stands in the shaft. Vex slides along it, kicks off it and rolls off its rounded top. */
export interface Divider {
  x: number;
  /** The top. */
  y: number;
  h: number;
  /** Half its thickness. */
  half: number;
  /** What it is: the rock between two ways down, or the door of a vault. */
  kind: 'rock' | 'door';
  /** Ends a hand above the ground: a puddle gets under it. */
  low?: boolean;
  /** Iron bars from the roof to the ground: a dash goes through, for whoever has the bones for it. */
  bars?: boolean;
}

/** Room on one side of a wall in the middle. */
export const laneWidth = (): number => SHAFT_W / 2 - 16;

/** Pushes something round out of the walls. `hit` gets the direction it was pushed in. */
export function pushOut(list: readonly Divider[], o: { x: number; y: number; r: number }, hit: (nx: number, ny: number) => void): void {
  for (const d of list) {
    const reach = o.r + d.half;
    if (o.y < d.y - reach || o.y > d.y + d.h + o.r || Math.abs(o.x - d.x) > reach) continue;
    // A capsule: a line with the same thickness all around.
    const cy = Math.max(d.y + d.half, Math.min(d.y + d.h - d.half, o.y));
    let nx = o.x - d.x;
    const ny = o.y - cy;
    if (Math.abs(nx) < 0.5) nx = nx < 0 ? -0.5 : 0.5;
    const far = Math.hypot(nx, ny);
    if (far >= reach) continue;
    o.x = d.x + (nx / far) * reach;
    o.y = cy + (ny / far) * reach;
    hit(nx / far, ny / far);
  }
}

/** What flies about stays on its own side, and shots stop. */
export function keepSides(sim: GameSimulation, list: readonly Divider[]): void {
  if (!list.length) return;
  for (const e of sim.enemies) {
    if (!e.dead) pushOut(list, e, (nx) => void (Math.abs(nx) > 0.5 && (e.vx = Math.sign(nx) * Math.abs(e.vx))));
  }
  for (const pj of sim.projectiles) {
    pushOut(list, pj, (nx) => {
      if (pj.bounces > 0) {
        pj.bounces--;
        pj.vx = Math.sign(nx) * Math.abs(pj.vx);
      } else pj.life = 0;
    });
  }
}
