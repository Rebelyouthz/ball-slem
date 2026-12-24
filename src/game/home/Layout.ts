import type { BuildingId } from '../../rpg/Settlement';
import type { Speaker } from '../../rpg/catalog/Story';

/**
 * Randen, the village around the mouth of the shaft. Everything is measured in px from its left end,
 * and in px up from the ground.
 */
export const LENGTH = 2960;
/** The hole everybody lives around. A jump with some speed carries over it. */
export const PIT = { x: 1229, w: 232 } as const;
/** The lift hangs in the hole, by the edge towards the tank. Vex can step right on to it. */
export const LIFT_W = 104;
export const LIFT_X = PIT.x + PIT.w - LIFT_W / 2;
/** Vex wakes up here, in front of the tank. */
export const TANK_X = 1700;

export interface House {
  id: BuildingId;
  x: number;
  /** Largest side of the picture. */
  size: number;
  /** Where Vex can stand on it: from the middle, up from the ground, and how wide. */
  roofs: readonly (readonly [number, number, number])[];
}

export const HOUSES: readonly House[] = [
  { id: 'vault', x: 230, size: 340, roofs: [[0, 244, 320]] },
  { id: 'refinery', x: 600, size: 370, roofs: [[84, 136, 82], [0, 262, 78]] },
  { id: 'forge', x: 965, size: 360, roofs: [[-18, 226, 96], [96, 276, 54]] },
  // The dome is climbed in steps.
  { id: 'genelab', x: 1720, size: 370, roofs: [[0, 336, 112], [-84, 312, 58], [84, 312, 58], [-117, 262, 42], [117, 262, 42]] },
  { id: 'clinic', x: 2125, size: 360, roofs: [[0, 296, 330]] },
  { id: 'mast', x: 2470, size: 430, roofs: [[0, 196, 220]] },
  { id: 'pods', x: 2770, size: 350, roofs: [[0, 146, 330]] },
];

/** How tall they stand. Vex is about 45. */
export const TALL: Partial<Record<Speaker, number>> = { kaelen: 142, ripper: 140, smith: 156, radio: 130, engineer: 132, nova: 40 };
/** How tall the cage of the lift is. */
export const CAGE = 178;

/** Where people stand when they are home. */
export const PEOPLE_AT: readonly { who: Speaker; x: number }[] = [
  { who: 'engineer', x: 775 },
  { who: 'smith', x: 1120 },
  { who: 'kaelen', x: 1588 },
  { who: 'ripper', x: 1985 },
  { who: 'radio', x: 2315 },
  { who: 'nova', x: 2620 },
];

/** The notice board: contracts and chests to pick up. */
export const BOARD_X = 1890;
/** The chest of the day stands in the light from the tank until it has been opened. */
export const DAILY_X = 1806;
/** The crate by the lift: one thing from every house goes down with the next dive. */
export const CRATE_X = 1514;

/** Planks to hop between the houses on: x of the middle, up from the ground, width. */
export const LEDGES: readonly (readonly [number, number, number])[] = [
  [415, 64, 120],
  [415, 176, 120],
  [782, 128, 110],
  [1905, 172, 120],
  [2300, 104, 120],
  [2306, 210, 100],
  [2618, 92, 110],
];

/** Lamps on the wires between the roofs. The rope holds on to them. */
export const LAMPS: readonly { x: number; up: number; len: number }[] = [
  { x: 415, up: 372, len: 58 },
  { x: 782, up: 384, len: 66 },
  { x: 1128, up: 392, len: 60 },
  { x: 1345, up: 400, len: 84 },
  { x: 1552, up: 392, len: 60 },
  { x: 1912, up: 388, len: 66 },
  { x: 2300, up: 392, len: 60 },
  { x: 2625, up: 384, len: 62 },
];
