import { lastLooks, lookEntry, type LookId } from './LastLooks';
import { saveStore } from './SaveStore';

/**
 * What is left of Vex where the last dive ended: a sad lump with some of the gold in it. It lies there
 * until somebody comes for it.
 */
export interface Lump {
  /** Metres down. */
  depth: number;
  gold: number;
  /** Only a final hit leaves an impression. Older lumps and abandons have no face. */
  face?: LookId;
}

/** How much of what a dive has gathered stays with the lump, and with a safe in the pocket. */
export const SHARE = 0.3;
const SHARE_SAFE = 0.1;
/** Less than this is not worth leaving behind, nor going back for. */
const LEAST = 4;
/** Right at the top there is no time to stop for it. */
const TOP = 25;

export const lump = (): Lump | null => saveStore.data.remains;

/**
 * Vex went to pieces at `depth` with `gathered` gold. Returns what stayed there. A smaller lump never
 * takes the place of a bigger one: then everything comes home, and the old one waits.
 */
export function leaveLump(depth: number, gathered: number, face?: LookId): number {
  const d = saveStore.data;
  const gold = Math.min(Math.floor(d.gold), Math.round(gathered * (saveStore.great('gr_pocket') ? 1 : saveStore.modeOf('pocket') === 'pm_safe' ? SHARE_SAFE : SHARE)));
  if (gold < LEAST || (d.remains && d.remains.gold > gold)) return 0;
  d.gold -= gold;
  d.remains = { depth: Math.max(TOP, Math.floor(depth)), gold, face };
  saveStore.save();
  return gold;
}

/** Back where it belongs. Returns the gold. */
export function fetchLump(): number {
  const d = saveStore.data;
  if (!d.remains) return 0;
  const { gold, face } = d.remains;
  const found=lookEntry(face);
  if(found) (d.reunions??={})[found.def.id]=recovered(found.def.id)+1;
  d.gold += gold;
  d.remains = null;
  saveStore.save();
  return gold;
}

export function recovered(id:LookId):number {
  const count=saveStore.data.reunions?.[id];
  return count && Number.isSafeInteger(count) && count>0 && lookEntry(id) ? count : 0;
}

export const reunionMerits=()=>lastLooks.filter(l=>recovered(l.id)>0).length;
