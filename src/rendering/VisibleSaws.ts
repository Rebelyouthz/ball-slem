import type { GameSimulation } from '../game/GameSimulation';

// Both the blades and their warning lights must belong to the current room.
export function ceilingSaw(sim:Pick<GameSimulation,'checkpointPhase'|'side'|'home'|'school'|'cart'>) {
  return sim.checkpointPhase !== 'lab_intro' && !sim.side && !sim.home && !sim.school && !sim.cart;
}

export function tunnelSaw(side:NonNullable<GameSimulation['side']>) {
  return !side.slide || side.slide.chase;
}
