import { DEPTH_LINE } from '../../core/Constants';
import { tr } from '../../i18n';
import { storyGoal } from '../../rpg/Story';
import { BOSS_ROSTER } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';

/**
 * What there is to reach further down. There is always something, and it is never far to the next one:
 * the old lump, the record, an outpost, the door of the chapter or a boss.
 */
export type TargetKind = 'lump' | 'story' | 'record' | 'outpost' | 'boss';

export interface Target {
  kind: TargetKind;
  /** Metres. */
  at: number;
  name: string;
  /** Which boss of the roster it is. */
  tier: number;
}

/** Everything below `depth`, nearest first. */
export function targetsBelow(sim: GameSimulation, depth = sim.depth): Target[] {
  const out: Target[] = [];
  const add = (kind: TargetKind, at: number, name: string, tier = 0) => {
    if (at > depth && at < Infinity) out.push({ kind, at, name, tier });
  };
  const { lump } = sim;
  if (lump) {
    const at = lump.prop ? sim.depth + (lump.prop.y - DEPTH_LINE) / 26 : lump.at;
    // One that hangs just above the line can still be reached.
    out.push({ kind: 'lump', at: Math.max(depth, at), name: tr`Din klump, ${lump.gold} guld`, tier: 0 });
  }
  const step = sim.isDailyRun ? null : storyGoal();
  if (step?.door) add('story', Math.max(step.depth, Number.isFinite(sim.storyAt) ? sim.storyAt : 0), step.door.name);
  if (!sim.passedBestRecordThisRun && sim.prevBestDepthAtRunStart >= 25) add('record', sim.prevBestDepthAtRunStart, tr`Ditt rekord`);
  add('outpost', sim.nextCheckpointDepth, tr`Utpost`);
  const boss = BOSS_ROSTER[sim.nextBossRosterIdx];
  add('boss', boss?.depth ?? sim.nextEndlessBossDepth, boss?.name ?? tr`Nästa boss`, Math.min(sim.nextBossRosterIdx, BOSS_ROSTER.length - 1));
  return out.sort((a, b) => a.at - b.at);
}

/** What the HUD points at. The chapter has a line of its own there. */
export const nextTarget = (sim: GameSimulation): Target | null => targetsBelow(sim).find((t) => t.kind !== 'story') ?? null;
