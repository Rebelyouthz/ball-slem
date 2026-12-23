import type { RewardShowcasePayload } from '../core/EventBus';
import { achievements } from '../platform/Achievements';
import { levelPrice } from '../rpg/Economy';
import { pack, packedNow, packRoom } from '../rpg/Pack';
import { saveStore } from '../rpg/SaveStore';
import { META_UPGRADES, MetaUpgradeDef, upgradeById } from '../rpg/catalog/MetaUpgrades';
import { SLIME_CLASSES, SlimeClassDef } from '../rpg/catalog/Species';
import { compareImplantStats, getClassStatLines } from '../rpg/StatLines';
import { BuildingRoom, BUILDINGS, BuildingId } from '../rpg/Settlement';
import { houseOpen, stepOf } from '../rpg/Story';
import { IMPLANT_CATALOG, ImplantDef, RARITY_LABELS, SLOT_LABELS } from '../slimeware/Implants';
import { slimeware } from '../slimeware/SlimewareSystem';

/**
 * Everything the player can buy between dives: prices, rules and the purchase itself. The
 * screens only show what these functions report, so no price is written in two places.
 */
export interface Price {
  gold?: number;
  shards?: number;
}

export interface Offer {
  /** What pressing the button does. `none` means there is nothing left to do. */
  action: 'upgrade' | 'unlock' | 'equip' | 'none' | 'blocked';
  label: string;
  price?: Price;
  affordable: boolean;
}

export type Outcome =
  | { ok: false; reason: string }
  | { ok: true; ceremony?: RewardShowcasePayload };

export const IMPLANT_MAX_MK = 5;
export const SCAN_COST = { weapon: 200, body: 240 } as const;
export type ScanScope = keyof typeof SCAN_COST;

const fail = (reason: string): Outcome => ({ ok: false, reason });

function canPay(p: Price): boolean {
  return saveStore.data.gold >= (p.gold ?? 0) && saveStore.data.coreShards >= (p.shards ?? 0);
}

function pay(p: Price): void {
  saveStore.data.gold -= p.gold ?? 0;
  saveStore.data.coreShards -= p.shards ?? 0;
}

/** "Saknar 12 guld", or nothing when it can be paid. */
export function shortfall(p: Price): string {
  const gold = (p.gold ?? 0) - saveStore.data.gold;
  const shards = (p.shards ?? 0) - saveStore.data.coreShards;
  if (gold > 0) return `Saknar ${gold} guld`;
  if (shards > 0) return `Saknar ${shards} skärvor`;
  return '';
}

// ---------------------------------------------------------------- Genetics
export function metaOffer(def: MetaUpgradeDef): Offer {
  if (saveStore.getMetaLevel(def.id) >= def.maxLevel) {
    if (!def.mode) return { action: 'none', label: 'Fullvuxen', affordable: true };
    return { action: 'equip', label: saveStore.modeOf(def.branch) === def.id ? 'Stäng av' : 'Slå på', affordable: true };
  }
  if (!saveStore.metaOpen(def)) return { action: 'blocked', label: 'Låst', affordable: false };
  const price = { gold: saveStore.getMetaCost(def) };
  return { action: 'upgrade', label: def.mode ? 'Lär dig' : saveStore.getMetaLevel(def.id) ? 'Höj' : 'Odla', price, affordable: canPay(price) };
}

/** "Kräver Tjockare sula 1 och Marknära känsla 1", or nothing when it can grow. */
export function metaMissing(def: MetaUpgradeDef): string {
  const left = def.needs.filter(([id, level]) => saveStore.getMetaLevel(id) < level).map(([id, level]) => `${upgradeById(id)!.name}${upgradeById(id)!.maxLevel > 1 ? ` nivå ${level}` : ''}`);
  return left.length ? `Kräver ${left.join(' och ')}` : '';
}

export function buyMeta(id: string): Outcome {
  const def = upgradeById(id);
  if (!def) return fail('');
  const offer = metaOffer(def);
  if (offer.action === 'blocked') return fail(metaMissing(def));
  if (offer.action === 'equip') {
    const { modes } = saveStore.data;
    if (saveStore.modeOf(def.branch) === def.id) delete modes[def.branch];
    else modes[def.branch] = def.id;
    saveStore.save();
    return { ok: true };
  }
  if (offer.action === 'none') return fail('Redan på högsta nivån');
  if (!offer.affordable) return fail(shortfall(offer.price!));
  pay(offer.price!);
  saveStore.data.metaLevels[def.id] = saveStore.getMetaLevel(def.id) + 1;
  // What was just learned is what somebody wants to try.
  if (def.mode) saveStore.data.modes[def.branch] = def.id;
  slimeware.maxSafeLoad = saveStore.baseSafeLoad();
  saveStore.save();
  return { ok: true };
}

// ---------------------------------------------------------------- Implants and weapons
function unlockPrice(def: ImplantDef): Price {
  return { shards: Math.max(30, Math.round(def.costGems * 2.8)) };
}

function upgradePrice(def: ImplantDef): Price {
  const lvl = slimeware.getLevel(def.id);
  if (def.id !== 'wpn_pistol') return { shards: 16 + lvl * 15 };
  // The starter pistol can be trimmed with either currency, shards first.
  const shards = { shards: 8 + lvl * 9 };
  const gold = { gold: levelPrice(70, 1.8, lvl - 1) };
  return !canPay(shards) && canPay(gold) ? gold : shards;
}

export function implantOffer(def: ImplantDef): Offer {
  if (!slimeware.hasBlueprint(def.id)) return { action: 'blocked', label: 'Ritning saknas', affordable: false };
  const equipped = slimeware.equipped[def.slot] === def.id;
  if (equipped) {
    if (def.chromeLoad === 0 && def.id !== 'wpn_pistol') return { action: 'none', label: 'Används', affordable: true };
    if (slimeware.getLevel(def.id) >= IMPLANT_MAX_MK) return { action: 'none', label: 'Fulltrimmad', affordable: true };
    const price = upgradePrice(def);
    return { action: 'upgrade', label: `Trimma till MK ${slimeware.getLevel(def.id) + 1}`, price, affordable: canPay(price) };
  }
  if (!slimeware.canEquip(def)) return { action: 'blocked', label: 'För tung belastning', affordable: false };
  if (slimeware.unlocked.has(def.id)) return { action: 'equip', label: 'Utrusta', affordable: true };
  const price = unlockPrice(def);
  return { action: 'unlock', label: def.slot === 'weapon' ? 'Bygg vapnet' : 'Operera in', price, affordable: canPay(price) };
}

export function useImplant(id: string): Outcome {
  const def = IMPLANT_CATALOG.find((i) => i.id === id);
  if (!def) return fail('');
  const offer = implantOffer(def);
  if (offer.action === 'blocked') {
    return fail(offer.label === 'Ritning saknas' ? 'Hitta ritningen i en cyberkista eller hos en boss' : 'Över gränsen på 150 MW');
  }
  if (offer.action === 'none') return fail(offer.label);
  if (offer.price && !offer.affordable) return fail(shortfall(offer.price));

  const stats = compareImplantStats(def, offer.action === 'upgrade');
  if (offer.price) pay(offer.price);

  if (offer.action === 'upgrade') {
    const mk = slimeware.getLevel(def.id) + 1;
    slimeware.levels[def.id] = mk;
    if (mk >= IMPLANT_MAX_MK) achievements.unlock('ach_mk5');
    saveStore.save();
    // Only the steps that change how it works get the full ceremony.
    if (def.id === 'wpn_pistol' && (mk === 3 || mk === 5)) {
      return {
        ok: true,
        ceremony: {
          category: 'Ny eldform',
          title: mk === 5 ? 'Guldmagnum' : 'Dubbelpistol',
          subtitle: mk === 5 ? 'Tre skott i varje salva' : 'Två skott i varje salva',
          art: def.id,
          accentColor: mk === 5 ? '#ffcb52' : '#5fd9f5',
          tier: 'iconic',
          stats,
        },
      };
    }
    return { ok: true };
  }

  slimeware.unlocked.add(def.id);
  slimeware.levels[def.id] = slimeware.getLevel(def.id);
  slimeware.equipped[def.slot] = def.id;
  saveStore.save();
  if (def.chromeLoad > 0) achievements.unlock('ach_chrome');
  const sw = slimeware.computeStats();
  if (sw.overclockPct > 0) achievements.unlock('ach_overclock');
  if (sw.chromeLoad >= 135) achievements.unlock('ach_maxchrome');
  if (offer.action === 'equip') return { ok: true };
  return {
    ok: true,
    ceremony: {
      category: def.slot === 'weapon' ? 'Nytt vapen' : 'Nytt implantat',
      title: def.name,
      subtitle: `${RARITY_LABELS[def.rarity]}, ${SLOT_LABELS[def.slot].title.toLowerCase()}`,
      art: def.id,
      accentColor: def.color,
      tier: def.rarity === 'iconic' ? 'iconic' : 'epic',
      stats,
    },
  };
}

function unknownBlueprints(scope: ScanScope): ImplantDef[] {
  return IMPLANT_CATALOG.filter((i) => !slimeware.hasBlueprint(i.id) && (i.slot === 'weapon') === (scope === 'weapon'));
}

export function scanOffer(scope: ScanScope): Offer & { left: number } {
  const left = unknownBlueprints(scope).length;
  const price = { gold: SCAN_COST[scope] };
  if (left === 0) return { action: 'none', label: 'Alla ritningar hittade', affordable: true, left };
  return { action: 'unlock', label: 'Skanna fram en ritning', price, affordable: canPay(price), left };
}

export function scanBlueprint(scope: ScanScope): Outcome {
  const offer = scanOffer(scope);
  if (offer.left === 0) return fail(offer.label);
  if (!offer.affordable) return fail(shortfall(offer.price!));
  pay(offer.price!);
  const pool = unknownBlueprints(scope);
  const bp = pool[Math.floor(Math.random() * pool.length)];
  slimeware.blueprints.add(bp.id);
  saveStore.save();
  return {
    ok: true,
    ceremony: {
      category: 'Ny ritning',
      title: bp.name,
      subtitle: scope === 'weapon' ? 'Kan nu byggas i vapensmedjan' : 'Kan nu opereras in hos ripperdoc',
      art: bp.id,
      accentColor: bp.color,
      tier: bp.rarity === 'iconic' ? 'iconic' : 'epic',
      stats: compareImplantStats(bp),
    },
  };
}

// ---------------------------------------------------------------- Species
export function speciesOffer(def: SlimeClassDef): Offer {
  const d = saveStore.data;
  if (d.selectedClass === def.id) return { action: 'none', label: 'Vald', affordable: true };
  if (d.unlockedClasses.includes(def.id)) return { action: 'equip', label: 'Välj', affordable: true };
  if (d.runsPlayed < def.minRuns || d.bestDepth < def.minDepth) {
    const left = def.minRuns - d.runsPlayed;
    return {
      action: 'blocked',
      label: d.bestDepth < def.minDepth ? `Nå ${def.minDepth} m först` : `${left} dyk kvar`,
      affordable: false,
    };
  }
  const price = { shards: def.unlockShards };
  return { action: 'unlock', label: 'Väck klonen', price, affordable: canPay(price) };
}

export function useSpecies(id: string): Outcome {
  const def = SLIME_CLASSES.find((c) => c.id === id);
  if (!def) return fail('');
  const offer = speciesOffer(def);
  if (offer.action === 'none') return fail('');
  if (offer.action === 'blocked') return fail(offer.label);
  if (offer.price && !offer.affordable) return fail(shortfall(offer.price));
  const d = saveStore.data;
  if (offer.price) pay(offer.price);
  if (!d.unlockedClasses.includes(def.id)) d.unlockedClasses.push(def.id);
  d.selectedClass = def.id;
  saveStore.save();
  if (offer.action === 'equip') return { ok: true };
  achievements.unlock('ach_class2');
  return {
    ok: true,
    ceremony: {
      category: 'Ny art väckt',
      title: def.name,
      subtitle: def.title,
      art: 'bld_pods',
      accentColor: def.color,
      tier: 'iconic',
      stats: getClassStatLines(def),
    },
  };
}

// ---------------------------------------------------------------- The base
export function buildingOffer(id: BuildingId): Offer {
  if (!houseOpen(id)) return { action: 'blocked', label: 'Låst', affordable: false };
  const level = saveStore.getBuildingLevel(id);
  const cost = saveStore.getBuildingCost(id);
  if (cost === null) return { action: 'none', label: 'Färdigbyggd', affordable: true };
  const price = { gold: cost };
  const label = saveStore.getBuildingDone(id) > 0 ? 'Bygg klart' : level === 0 ? 'Bygg' : `Bygg ut till nivå ${level + 1}`;
  return { action: 'upgrade', label, price, affordable: canPay(price) };
}

/** Not enough for the whole of it: what there is goes into the walls, so every dive leaves a mark. */
export function layGold(id: BuildingId): Outcome {
  if (!houseOpen(id)) return fail(stepOf(id)?.goal ?? 'Låst');
  return saveStore.layGold(id) ? { ok: true } : fail('Inget guld kvar');
}

export function build(id: BuildingId): Outcome {
  const offer = buildingOffer(id);
  if (offer.action === 'blocked') return fail(stepOf(id)?.goal ?? offer.label);
  if (offer.action === 'none') return fail(offer.label);
  if (!offer.affordable) return fail(shortfall(offer.price!));
  if (!saveStore.upgradeBuilding(id)) return fail('');
  if (saveStore.getBuildingLevel(id) === 1 && packedNow().length < packRoom()) pack(id);
  slimeware.maxSafeLoad = saveStore.baseSafeLoad();
  return { ok: true };
}

/** The rooms are in the houses, so a house has to stand before its room can be used. */
export function roomOpen(room: BuildingRoom | 'story' | 'rewards'): boolean {
  if (room === 'story' || room === 'rewards') return true;
  return BUILDINGS.some((b) => b.room === room && saveStore.getBuildingLevel(b.id) > 0);
}

/** How many things in each room could be bought right now. Drives the dots on the tabs. */
export function affordableCount(room: 'base' | 'meta' | 'armory' | 'ripper' | 'classes'): number {
  const can = (o: Offer) => (o.action === 'upgrade' || o.action === 'unlock') && o.affordable;
  switch (room) {
    case 'base':
      return BUILDINGS.filter((b) => can(buildingOffer(b.id))).length;
    case 'meta':
      return META_UPGRADES.filter((m) => can(metaOffer(m))).length;
    case 'armory':
      return IMPLANT_CATALOG.filter((i) => i.slot === 'weapon' && can(implantOffer(i))).length;
    case 'ripper':
      return IMPLANT_CATALOG.filter((i) => i.slot !== 'weapon' && can(implantOffer(i))).length;
    case 'classes':
      return SLIME_CLASSES.filter((c) => can(speciesOffer(c))).length;
  }
}
