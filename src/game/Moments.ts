import { bus } from '../core/EventBus';
import { knows } from '../rpg/Mastery';
import { saveStore } from '../rpg/SaveStore';
import { stepsDone } from '../rpg/Story';
import type { ActLine } from '../story/Act';
import { PLUG, plugged } from './cart/Plug';
import type { GameSimulation } from './GameSimulation';

/** Something that is said once, over the radio, when the time is right. */
interface Moment {
  id: string;
  lines: readonly ActLine[];
  when(sim: GameSimulation): boolean;
}

/** Whether something has already happened in this save. */
export const heard = (id: string): boolean => !!saveStore.data.heard?.includes(id);

export function hear(id: string): void {
  if (heard(id)) return;
  (saveStore.data.heard ??= []).push(id);
  saveStore.saveSoon();
}

/** In the arena of the first boss, who has never been beaten. */
const facing = (sim: GameSimulation): boolean => sim.arena?.tier === 0 && !sim.arena.endless && (saveStore.data.highestBossCleared || 0) < 1;
const between = (sim: GameSimulation, from: number, to: number): boolean => !sim.arena && sim.depth >= from && sim.depth < to;

/** The first that fits is said. All of act one, in the order it is meant to happen. */
export const MOMENTS: readonly Moment[] = [
  // One says something wise by accident, once the rope is his again.
  { id: 'let-go', lines: ['k2-03', 'k2-04', 'k2-05'], when: (s) => !!saveStore.data.limbs && knows('rope') && stepsDone() < 3 && between(s, 90, 300) },
  { id: 'permit', lines: ['k5-01', 'k5-02', 'k5-03'], when: (s) => (saveStore.data.highestBossCleared || 0) < 1 && stepsDone() >= 1 && between(s, 200, 300) },
  { id: 'oiled', lines: ['k5-04', 'k5-05', 'k5-06'], when: (s) => (saveStore.data.highestBossCleared || 0) < 1 && stepsDone() >= 2 && between(s, 312, 340) },
  { id: 'nine-years', lines: ['k5-07'], when: (s) => facing(s) && s.arena!.stage === 'fight' && s.arena!.timer > 1.4 },
  { id: 'stuck', lines: ['k5-11', 'k5-12'], when: (s) => heard('bored') && plugged(s) && s.depth > PLUG.depth - 24 },
];

/** Seconds somebody else is on the air. */
let air = 0;
bus.on('comms:show', (p) => {
  if (!p.take) air = p.dur ?? 5;
});

export function updateMoments(sim: GameSimulation, dt: number): void {
  if (air > 0) air -= dt;
  if (air > 0 || sim.script.busy || sim.isDailyRun || sim.race || sim.side || sim.passage || sim.checkpointPhase !== 'none' || sim.player.judge > 0) return;
  for (const m of MOMENTS) {
    if (heard(m.id) || !m.when(sim)) continue;
    hear(m.id);
    sim.script.say(...m.lines);
    return;
  }
}
