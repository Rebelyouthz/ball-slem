import { slimeware } from '../slimeware/SlimewareSystem';
import { skill } from './Mastery';
import { saveStore } from './SaveStore';

/** Fresh out of the jar Vex runs at this share of what the body can do, and jumps this share of the height. */
export const SLOWEST = 0.7;
export const LOWEST = 0.8;
/** So many levels in the trees of the lab, and they have done all they can for how he moves. */
const GROWN = 22;

/**
 * How much of his body Vex has the use of, 0..1. Moves that are learnt and practised give the most, then the trees, and
 * the legs from Splice the rest. It is only how fast and how high: he answers the stick at once from the first second.
 */
/** Where the way is measured out for a whole body: races, the dive of the day, the gym, and the side shafts, where the saws are after him. */
export const allOut = (sim: { race: unknown; isDailyRun: boolean; school: unknown; side: { slide?: unknown } | null }): boolean =>
  !!sim.race || sim.isDailyRun || !!sim.school || (!!sim.side && !sim.side.slide);

export function bodyShare(): number {
  const { limbs, metaLevels } = saveStore.data;
  // A game from before there was anything to learn.
  if (!limbs) return 1;
  let grown = 0;
  for (const id in metaLevels) grown += metaLevels[id];
  const legs = slimeware.equipped.thrusters;
  const steel = legs === 'thr_naked' ? 0 : legs === 'thr_piston' ? 1 : 0.6;
  return Math.min(1, skill() * 0.45 + Math.min(1, grown / GROWN) * 0.3 + steel * 0.25);
}
