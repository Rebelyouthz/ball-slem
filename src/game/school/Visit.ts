import { fx } from '../../core/ParticlePool';
import { knows, type MoveId, stageOf } from '../../rpg/Mastery';
import type { ActLine } from '../../story/Act';
import { resetSlime } from '../dive/Slime';
import { REST } from '../dive/Limbs';
import type { GameSimulation } from '../GameSimulation';
import { suspend } from '../Suspend';
import { enterSchool } from './School';

/** What One and Vex say to each other the first time a piece is touched. */
const HELLO: Partial<Record<MoveId, readonly ActLine[]>> = { hop: ['p2-13', 'p2-14', 'p2-15', 'p2-16'], land: ['p3-02'], dash: ['k1-04'], rope: ['k2-01'], flip: ['k3-12'], pound: ['k4-01'], parry: ['k7-06'], puddle: ['k9-01'] };

const LATE = new Set<MoveId>(['puddle', 'quiet', 'whirl', 'rope3']);

/** Vex has touched a piece of One: into his memory, and afterwards back to the very same spot. */
export function visitSchool(sim: GameSimulation, id: MoveId): void {
  const restore = suspend(sim);
  enterSchool(sim, id);
  resetSlime();
  fx.clearAll();
  const s = sim.school!;
  if (stageOf(id) < 1 && HELLO[id]) {
    s.talk = [...HELLO[id]!];
    s.phase = 'talk';
  }
  s.back = () => {
    restore();
    // Back on the same spot, with a moment to find his feet before the saws remember him.
    sim.crusherGraceTimer = Math.max(sim.crusherGraceTimer, 1.6);
    sim.player.invulnTimer = Math.max(sim.player.invulnTimer, 1);
    if (knows(id)) {
      sim.limb = null;
      // The first ones lie close together. Later on each of them gets a stretch of the shaft to itself.
      if (LATE.has(id)) sim.limbFrom = sim.depth + REST;
    }
    else if (sim.limb) {
      // Not today, then. A step to the side, so it does not begin again at once.
      const p = sim.player;
      sim.limb.t = -1.2;
      p.x += sim.home ? 80 : -80;
      p.prevX = p.x;
    }
  };
}
