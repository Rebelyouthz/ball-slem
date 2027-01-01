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

/** In the arena of a boss who has never been beaten. */
const facing = (sim: GameSimulation, tier = 0): boolean => sim.arena?.tier === tier && !sim.arena.endless && (saveStore.data.highestBossCleared || 0) <= tier;
/** So many seconds into the fight, and the boss has at most this share left. */
const fought = (sim: GameSimulation, seconds: number, share = 1): boolean =>
  sim.arena?.stage === 'fight' && sim.arena.timer > seconds && !!sim.activeBoss && sim.activeBoss.hp <= sim.activeBoss.maxHp * share;
const between = (sim: GameSimulation, from: number, to: number): boolean => !sim.arena && sim.depth >= from && sim.depth < to;

/** The first that fits is said. All of act one, in the order it is meant to happen. */
export const MOMENTS: readonly Moment[] = [
  // One says something wise by accident, once the rope is his again.
  { id: 'let-go', lines: ['k2-03', 'k2-04', 'k2-05'], when: (s) => !!saveStore.data.limbs && knows('rope') && stepsDone() < 3 && between(s, 90, 300) },
  { id: 'permit', lines: ['k5-01', 'k5-02', 'k5-03'], when: (s) => (saveStore.data.highestBossCleared || 0) < 1 && stepsDone() >= 1 && between(s, 200, 300) },
  { id: 'oiled', lines: ['k5-04', 'k5-05', 'k5-06'], when: (s) => (saveStore.data.highestBossCleared || 0) < 1 && stepsDone() >= 2 && between(s, 312, 340) },
  { id: 'nine-years', lines: ['k5-07'], when: (s) => facing(s) && fought(s, 1.4) },
  // Act two. The Matriarch thinks somebody is asleep in there.
  { id: 'asleep', lines: ['k8-01', 'k8-02', 'k8-03'], when: (s) => facing(s, 1) && fought(s, 1.4) },
  { id: 'grief', lines: ['k8-04'], when: (s) => facing(s, 1) && stepsDone() >= 3 && fought(s, 12, 0.6) },
  { id: 'taste', lines: ['k11-01', 'k11-02', 'k11-03'], when: (s) => facing(s, 2) && fought(s, 1.4) },
  { id: 'stir', lines: ['k11-04', 'k11-05', 'k11-06'], when: (s) => facing(s, 2) && stepsDone() >= 4 && fought(s, 12, 0.62) },
  // Act three. Rust's apprentice was never told to stop, and the archivist never forgets who signed.
  { id: 'apprentice', lines: ['k14-01', 'k14-02', 'k14-03'], when: (s) => (saveStore.data.highestBossCleared || 0) === 3 && between(s, 1870, 1942) },
  { id: 'count', lines: ['k14-04'], when: (s) => facing(s, 3) && fought(s, 1.4) },
  { id: 'signed', lines: ['k16-01', 'k16-02'], when: (s) => facing(s, 4) && fought(s, 1.4) },
  // The heart of the machine. He reads from the file, and the whole village is on the air at once.
  { id: 'record', lines: ['k19-01', 'k19-02', 'k19-03'], when: (s) => facing(s, 5) && fought(s, 1.4) },
  { id: 'stitches', lines: ['k19-04', 'k19-05'], when: (s) => facing(s, 5) && fought(s, 6, 0.66) },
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
