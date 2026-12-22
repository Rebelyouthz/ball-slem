import type { ImplantDef } from '../slimeware/Implants';
import { slimeware } from '../slimeware/SlimewareSystem';
import { FullPlayerStats, rpg } from './Progression';
import { saveStore } from './SaveStore';
import type { SlimeClassId } from './catalog/Species';

/** The numbers a player cares about between dives, worked out by the same code the game uses. */
export interface VexSheet {
  hp: number;
  lives: number;
  /** Jump height, run speed and dash length in percent of a Vex without any upgrades. */
  jump: number;
  speed: number;
  dash: number;
  damage: number;
  shotsPerSecond: number;
  crit: number;
  /** Damage per second against a target that stands still. */
  dps: number;
  lift: number;
  tolerance: number;
  load: number;
  stats: FullPlayerStats;
}

const BASE_JUMP = 505;
const BASE_SPEED = 288;
const BASE_DASH = 645 * 0.13;
/** Pellets, needles or blades that normally hit per shot. */
const HITS: Record<string, number> = { pistol: 1, shotgun: 5, smart: 3, railgun: 1, monowire: 1, graviton: 1, saw: 1 };

export function readSheet(): VexSheet {
  const stats = rpg.getStats();
  const { sw } = stats;
  const kind = sw.weaponKind;
  const hits = kind === 'pistol' ? (stats.pistolMk >= 5 ? 3 : stats.pistolMk >= 3 ? 2 : 1) : HITS[kind];
  const damage = stats.weaponDmg;
  const shotsPerSecond = 1 / stats.fireInterval;
  return {
    hp: (saveStore.data.selectedClass === 'obsidian' ? 135 : 100) + saveStore.getMetaLevel('meta_hp') * 15 + saveStore.getBuildingBonus('genelab'),
    lives: 1 + saveStore.getMetaLevel('meta_lives'),
    jump: (stats.jumpVel / BASE_JUMP) ** 2 * 100,
    speed: (stats.moveSpeed / BASE_SPEED) * 100,
    dash: ((stats.dashSpeed * stats.dashDuration) / BASE_DASH) * 100,
    damage: damage * hits,
    shotsPerSecond,
    crit: sw.critChance * 100,
    dps: damage * hits * shotsPerSecond,
    lift: sw.recoilLiftMult * stats.recoilBoost * 100,
    tolerance: sw.maxSafeLoad,
    load: sw.chromeLoad,
    stats,
  };
}

/** The sheet as it would be after buying one more level of a genetic upgrade. */
export function sheetWithMeta(id: string): VexSheet {
  const levels = saveStore.data.metaLevels;
  const before = levels[id];
  levels[id] = saveStore.getMetaLevel(id) + 1;
  try {
    return readSheet();
  } finally {
    if (before === undefined) delete levels[id];
    else levels[id] = before;
    slimeware.maxSafeLoad = saveStore.baseSafeLoad();
  }
}

/** The sheet with another implant in its slot, or one MK higher if it is already worn. */
export function sheetWithImplant(def: ImplantDef): VexSheet {
  const worn = slimeware.equipped[def.slot];
  const level = slimeware.levels[def.id];
  if (worn === def.id) slimeware.levels[def.id] = Math.min(5, slimeware.getLevel(def.id) + 1);
  else slimeware.equipped[def.slot] = def.id;
  try {
    return readSheet();
  } finally {
    slimeware.equipped[def.slot] = worn;
    if (level === undefined) delete slimeware.levels[def.id];
    else slimeware.levels[def.id] = level;
  }
}

export function sheetWithSpecies(id: SlimeClassId): VexSheet {
  const before = saveStore.data.selectedClass;
  saveStore.data.selectedClass = id;
  try {
    return readSheet();
  } finally {
    saveStore.data.selectedClass = before;
  }
}
