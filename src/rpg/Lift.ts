import { saveStore } from './SaveStore';
import { STORY } from './catalog/Story';
import { stepsDone } from './Story';

/**
 * The lift in the tower over the shaft. It goes to the deepest place the story has been to, so whoever
 * looks for the next one does not have to win the same fights every time. It burns gold, and stops at an
 * outpost, where Vex gets about what a dive from the top would have given by then.
 */
export interface Stop {
  depth: number;
  fare: number;
  /** Mutations to choose before the floor opens. */
  levels: number;
  /** Crystals for the store at the outpost where it stops. */
  gems: number;
}

/** The lift works again when somebody who can talk to it is home. */
const FROM = STORY.findIndex((s) => s.id === 'radio');

export const stopAt = (depth: number): Stop => ({
  depth,
  fare: 5 * Math.round(depth * 0.011),
  levels: Math.round(1.4 + depth / 300),
  gems: Math.round(depth / 24),
});

/** Where the lift goes now, or nothing while it still stands still. */
export function liftStop(): Stop | null {
  for (let i = Math.min(stepsDone(), STORY.length) - 1; i >= FROM; i--) if (STORY[i].door) return stopAt(STORY[i].depth);
  return null;
}

export function payLift(stop: Stop): boolean {
  if (saveStore.data.gold < stop.fare) return false;
  saveStore.data.gold -= stop.fare;
  saveStore.save();
  return true;
}
