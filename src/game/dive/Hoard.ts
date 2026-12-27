import { ceiling } from '../../rpg/Ceiling';
import type { WorldProp } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';

/** Chests finer than anything that can be found yet are a finer kind of plain instead. A race and the shaft of the day are the same for all. */
export function capChests(sim: GameSimulation, props: readonly WorldProp[], from = 0): void {
  const top = ceiling();
  if (top >= 4 || sim.race || sim.isDailyRun) return;
  for (let i = from; i < props.length; i++) {
    const o = props[i];
    if (o.type === 'chest_mythic') o.type = top >= 3 ? 'chest_cyber' : 'chest_gold';
    else if (o.type === 'chest_cyber' && top < 3) o.type = 'chest_gold';
  }
}
