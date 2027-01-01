import { fitGraft, GRAFT_MAX, type GraftDef, graftLevel, partsNeeded, partsOf } from '../rpg/BossParts';
import { best, feat } from '../rpg/Emblems';
import { art } from './Art';
import type { Better } from './UpgradeShow';
import type { RewardShowcasePayload } from '../core/EventBus';
import { listed, midway, tr } from '../i18n';
import { achievements } from '../platform/Achievements';
import { levelPrice } from '../rpg/Economy';
import { type Fit, fitOf, modSlotOpen, ownsMod } from '../rpg/Mods';
import { canMix, FUSE, fusionJoke, fusionLacks, fusionName, heartOf, madeFusion, melt } from '../rpg/Fusion';
import { pack, packedNow, packRoom } from '../rpg/Pack';
import { saveStore } from '../rpg/SaveStore';
import { PaintDef, paintById, SkinDef, skinById } from '../rpg/catalog/Looks';
import { MOD_SLOTS, modById, WEAPON_MODS, WeaponModDef } from '../rpg/catalog/WeaponMods';
import { META_UPGRADES, MetaUpgradeDef, branchOf, upgradeById } from '../rpg/catalog/MetaUpgrades';
import { SLIME_CLASSES, SlimeClassDef } from '../rpg/catalog/Species';
import { compareImplantStats, getClassStatLines } from '../rpg/StatLines';
import { BuildingRoom, BUILDINGS, BuildingId } from '../rpg/Settlement';
import { houseOpen, stepOf } from '../rpg/Story';
import { grade } from '../rpg/Grade';
import { IMPLANT_CATALOG, ImplantDef, SLOT_LABELS } from '../slimeware/Implants';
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
  | { ok: true; ceremony?: RewardShowcasePayload; better?: Better };

/** Every single thing that becomes better counts, wherever it happens. */
function improved(b: Better): Outcome {
  feat('mv-forstastjarnan');
  feat('mv-stamkund');
  return { ok: true, better: b };
}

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
  if (gold > 0) return tr`Saknar ${gold} guld`;
  if (shards > 0) return tr`Saknar ${shards} skärvor`;
  return '';
}

// ---------------------------------------------------------------- Genetics
export function metaOffer(def: MetaUpgradeDef): Offer {
  if (saveStore.getMetaLevel(def.id) >= def.maxLevel) {
    if (def.great) return { action: 'equip', label: saveStore.great(def.id) ? tr`Stäng av` : tr`Slå på`, affordable: true };
    if (!def.mode) return { action: 'none', label: tr`Fullvuxen`, affordable: true };
    return { action: 'equip', label: saveStore.modeOf(def.branch) === def.id ? tr`Stäng av` : tr`Slå på`, affordable: true };
  }
  if (!saveStore.metaOpen(def)) return { action: 'blocked', label: tr`Låst`, affordable: false };
  const price = { gold: saveStore.getMetaCost(def) };
  return { action: 'upgrade', label: def.mode || def.great ? tr`Lär dig` : saveStore.getMetaLevel(def.id) ? tr`Höj` : tr`Odla`, price, affordable: canPay(price) };
}

/** "Kräver Tjockare sula 1 och Marknära känsla 1", or nothing when it can grow. */
export function metaMissing(def: MetaUpgradeDef): string {
  const left = def.needs.filter(([id, level]) => saveStore.getMetaLevel(id) < level).map(([id, level]) => `${upgradeById(id)!.name}${upgradeById(id)!.maxLevel > 1 ? tr` nivå ${level}` : ''}`);
  return left.length ? tr`Kräver ${listed(left)}` : '';
}

export function buyMeta(id: string): Outcome {
  const def = upgradeById(id);
  if (!def) return fail('');
  const offer = metaOffer(def);
  if (offer.action === 'blocked') return fail(metaMissing(def));
  if (offer.action === 'equip') {
    if (def.great) {
      saveStore.data.great = saveStore.great(def.id) ? undefined : def.id;
      saveStore.save();
      return { ok: true };
    }
    const { modes } = saveStore.data;
    if (saveStore.modeOf(def.branch) === def.id) delete modes[def.branch];
    else modes[def.branch] = def.id;
    saveStore.save();
    return { ok: true };
  }
  if (offer.action === 'none') return fail(tr`Redan på högsta nivån`);
  if (!offer.affordable) return fail(shortfall(offer.price!));
  pay(offer.price!);
  saveStore.data.metaLevels[def.id] = saveStore.getMetaLevel(def.id) + 1;
  // What was just learned is what somebody wants to try.
  if (def.mode) saveStore.data.modes[def.branch] = def.id;
  if (def.great) saveStore.data.great = def.id;
  slimeware.maxSafeLoad = saveStore.baseSafeLoad();
  saveStore.save();
  const level = saveStore.getMetaLevel(def.id);
  if (def.mode) return improved({ art: art(def.id), title: def.name, level: 1, of: 1, color: branchOf(def.branch).color, lines: [{ tone: 'up', text: def.shortEffect(1) }], move: def.id });
  return improved({
    art: art(def.id), title: def.name, level, of: def.maxLevel, color: branchOf(def.branch).color,
    lines: [{ tone: 'up', text: def.shortEffect(level) }], was: level > 1 ? def.shortEffect(level - 1) : undefined,
  });
}

// ---------------------------------------------------------------- Parts of bosses
export function graftOffer(g: GraftDef): Offer {
  if (graftLevel(g.tier) >= GRAFT_MAX) return { action: 'none', label: tr`Mer än så går inte in`, affordable: false };
  const left = partsNeeded(g.tier) - partsOf(g.tier);
  return { action: 'upgrade', label: left > 0 ? tr`${left} delar till` : graftLevel(g.tier) ? tr`Bygg ut` : tr`Operera in`, affordable: left <= 0 };
}

export function useGraft(g: GraftDef): Outcome {
  const before = graftLevel(g.tier);
  if (before >= GRAFT_MAX) return fail(tr`Mer än så går inte in`);
  if (!fitGraft(g.tier)) return fail(tr`Riv loss fler delar från bossen först`);
  const level = before + 1;
  return improved({ art: art(g.id), title: g.name, level, of: GRAFT_MAX, color: g.color, lines: [{ tone: 'up', text: g.says(level * g.per) }], was: before ? g.says(before * g.per) : undefined });
}

// ---------------------------------------------------------------- Implants and weapons
function unlockPrice(def: ImplantDef): Price {
  return { shards: Math.max(30, Math.round(def.costGems * 2.8)) };
}

const pistolGold=(level:number)=>({gold:levelPrice(70,1.8,level-1)});

function upgradePrice(def: ImplantDef): Price {
  const lvl = slimeware.getLevel(def.id);
  if (def.id !== 'wpn_pistol') return { shards: 16 + lvl * 15 };
  // The starter pistol can be trimmed with either currency, shards first.
  const shards = { shards: 8 + lvl * 9 };
  const gold = pistolGold(lvl);
  return !canPay(shards) && canPay(gold) ? gold : shards;
}

export function implantOffer(def: ImplantDef): Offer {
  if (!slimeware.hasBlueprint(def.id)) return { action: 'blocked', label: tr`Ritning saknas`, affordable: false };
  const equipped = slimeware.equipped[def.slot] === def.id;
  if (equipped) {
    if (def.chromeLoad === 0 && def.id !== 'wpn_pistol') return { action: 'none', label: tr`Används`, affordable: true };
    if (slimeware.getLevel(def.id) >= IMPLANT_MAX_MK) return { action: 'none', label: tr`Fulltrimmad`, affordable: true };
    const price = upgradePrice(def);
    return { action: 'upgrade', label: tr`Trimma till MK ${slimeware.getLevel(def.id) + 1}`, price, affordable: canPay(price) };
  }
  if (!slimeware.canEquip(def)) return { action: 'blocked', label: tr`För tung belastning`, affordable: false };
  if (slimeware.unlocked.has(def.id)) return { action: 'equip', label: tr`Utrusta`, affordable: true };
  const price = unlockPrice(def);
  return { action: 'unlock', label: def.slot === 'weapon' ? tr`Bygg vapnet` : tr`Operera in`, price, affordable: canPay(price) };
}

export function useImplant(id: string): Outcome {
  const def = IMPLANT_CATALOG.find((i) => i.id === id);
  if (!def) return fail('');
  const offer = implantOffer(def);
  if (offer.action === 'blocked') {
    if (def.id==='wet_eulogy' && !slimeware.hasBlueprint(def.id)) return fail(tr`Bara genom stunt i vanliga dyk.`);
    return fail(offer.label === tr`Ritning saknas` ? tr`Hitta ritningen i en cyberkista eller hos en boss` : tr`Över gränsen på 150 MW`);
  }
  if (offer.action === 'none') return fail(offer.label);
  if (offer.price && !offer.affordable) return fail(shortfall(offer.price));

  const stats = compareImplantStats(def, offer.action === 'upgrade');
  if (offer.price) pay(offer.price);

  if (offer.action === 'upgrade') {
    const mk = slimeware.getLevel(def.id) + 1;
    slimeware.levels[def.id] = mk;
    if (mk >= IMPLANT_MAX_MK) {
      achievements.unlock('ach_mk5');
      feat('mv-envishet');
    }
    saveStore.save();
    // Only the steps that change how it works get the full ceremony.
    if (def.id === 'wpn_pistol' && (mk === 3 || mk === 5)) {
      return {
        ok: true,
        ceremony: {
          category: tr`Ny eldform`,
          title: mk === 5 ? tr`Guldmagnum` : tr`Dubbelpistol`,
          subtitle: mk === 5 ? tr`Tre skott i varje salva` : tr`Två skott i varje salva`,
          art: def.id,
          accentColor: mk === 5 ? '#ffcb52' : '#5fd9f5',
          tier: 'iconic',
          stats,
        },
      };
    }
    return improved({ art: art(def.id), title: def.name, level: mk, of: IMPLANT_MAX_MK, lines: stats, color: def.color });
  }

  slimeware.unlocked.add(def.id);
  slimeware.levels[def.id] = slimeware.getLevel(def.id);
  if (def.slot === 'weapon' && def.id !== slimeware.equipped.weapon) saveStore.data.sidearm = slimeware.equipped.weapon;
  slimeware.equipped[def.slot] = def.id;
  best('mv-elvaavelva', slimeware.unlocked.size);
  saveStore.save();
  if (def.chromeLoad > 0) achievements.unlock('ach_chrome');
  const sw = slimeware.computeStats();
  if (sw.overclockPct > 0) achievements.unlock('ach_overclock');
  if (sw.chromeLoad >= 135) achievements.unlock('ach_maxchrome');
  if (offer.action === 'equip') return { ok: true };
  return {
    ok: true,
    ceremony: {
      category: def.slot === 'weapon' ? tr`Nytt vapen` : tr`Nytt implantat`,
      title: def.name,
      subtitle: `${grade(def.id).label}, ${midway(SLOT_LABELS[def.slot].title)}`,
      art: def.id,
      accentColor: def.color,
      tier: def.rarity === 'iconic' ? 'iconic' : 'epic',
      stats,
    },
  };
}

function unknownBlueprints(scope: ScanScope): ImplantDef[] {
  return IMPLANT_CATALOG.filter((i) => i.id !== 'wet_eulogy' && !slimeware.hasBlueprint(i.id) && (i.slot === 'weapon') === (scope === 'weapon'));
}

export function scanOffer(scope: ScanScope): Offer & { left: number } {
  const left = unknownBlueprints(scope).length;
  const price = { gold: SCAN_COST[scope] };
  if (left === 0) return { action: 'none', label: tr`Alla ritningar hittade`, affordable: true, left };
  return { action: 'unlock', label: tr`Skanna fram en ritning`, price, affordable: canPay(price), left };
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
      category: tr`Ny ritning`,
      title: bp.name,
      subtitle: scope === 'weapon' ? tr`Kan nu byggas i vapensmedjan` : tr`Kan nu opereras in hos ripperdoc`,
      art: bp.id,
      accentColor: bp.color,
      tier: bp.rarity === 'iconic' ? 'iconic' : 'epic',
      stats: compareImplantStats(bp),
    },
  };
}

// ---------------------------------------------------------------- Parts, paint and colours
export function modOffer(def: WeaponModDef): Offer {
  const worn = fitOf(slimeware.equipped.weapon)[def.slot] === def.id;
  if (ownsMod(def.id)) return { action: 'equip', label: worn ? tr`Ta av` : tr`Sätt på`, affordable: true };
  if (!modSlotOpen(def.slot)) return { action: 'blocked', label: tr`Låst`, affordable: false };
  const price = { shards: def.shards };
  return { action: 'unlock', label: def.slot === 'trait' ? tr`Lär in` : tr`Tillverka`, price, affordable: canPay(price) };
}

/** What sits on the weapon in the hand from now on. */
function refit(change: Partial<Fit>): void {
  const id = slimeware.equipped.weapon;
  saveStore.data.fits[id] = { ...saveStore.data.fits[id], ...change };
  best('mv-livsverk', Object.values(saveStore.data.fits).reduce((n, f) => n + Object.keys(f ?? {}).filter((k) => k !== 'paint' && k !== 'heart' && (f as Record<string, unknown>)[k]).length, 0));
  saveStore.save();
}

export function useMod(id: string): Outcome {
  const def = modById(id);
  if (!def) return fail('');
  const offer = modOffer(def);
  if (offer.action === 'blocked') return fail(tr`Bygg ut vapensmedjan till nivå ${MOD_SLOTS.find((s) => s.id === def.slot)!.level}`);
  if (offer.price) {
    if (!offer.affordable) return fail(shortfall(offer.price));
    pay(offer.price);
    saveStore.data.mods.push(def.id);
  }
  refit({ [def.slot]: offer.label === tr`Ta av` ? undefined : def.id });
  return { ok: true };
}

export function fusionOffer(heart: string): Offer {
  const body = slimeware.equipped.weapon;
  if (madeFusion(body, heart)) return { action: 'equip', label: fitOf(body).heart === heart ? tr`Ta av` : tr`Sätt på`, affordable: true };
  if (fusionLacks(body, heart)) return { action: 'blocked', label: tr`Låst`, affordable: false };
  const price = { shards: FUSE.shards };
  return { action: 'unlock', label: tr`Smält ihop`, price, affordable: canPay(price) };
}

/** Another weapon goes into the one that is held, or comes out of it again. */
export function useFusion(heart: string): Outcome {
  const body = slimeware.equipped.weapon;
  if (!canMix(body, heart)) return fail('');
  const offer = fusionOffer(heart), def = heartOf(heart)!;
  if (offer.action === 'blocked') return fail(fusionLacks(body, heart));
  if (offer.price && !offer.affordable) return fail(shortfall(offer.price));
  const fresh = !!offer.price;
  if (fresh) {
    if (!melt(body, heart)) return fail('');
    pay(offer.price!);
  }
  refit({ heart: offer.label === tr`Ta av` ? undefined : heart });
  if (!fresh) return { ok: true };
  return {
    ok: true,
    ceremony: {
      category: tr`Två vapen blev ett`,
      title: fusionName(body, heart),
      subtitle: fusionJoke(body, heart) || def.does,
      art: body,
      melt: heart,
      accentColor: def.color,
      tier: 'iconic',
      stats: [{ tone: 'up', text: def.does }, { tone: 'up', text: tr`+10 % skada i varje träff` }],
    },
  };
}

/** The look a weapon was made with, and the gel a species was born with: first on each shelf, and free. */
export const FACTORY: PaintDef = { id: 'paint_none', name: tr`Fabriksnytt`, body: ['#080d12', '#26343f', '#526874', '#b4c7cf'], parts: ['#080c11', '#1a242d', '#34454f', '#8299a5'] };
export const OWN_GEL: SkinDef = { id: 'skin_none', name: tr`Egen gel`, short: tr`Följer arten`, color: '#2ef79f', desc: tr`Färgen du föddes med.`, pattern: '' };

function lookOffer(owned: boolean, on: boolean, gold: number | undefined): Offer {
  if (on) return { action: 'none', label: tr`Används`, affordable: true };
  if (owned) return { action: 'equip', label: tr`Använd`, affordable: true };
  if (gold === undefined) return { action: 'blocked', label: tr`Går bara att vinna`, affordable: false };
  return { action: 'unlock', label: tr`Köp`, price: { gold }, affordable: canPay({ gold }) };
}

export function paintOffer(def: PaintDef): Offer {
  const on = (fitOf(slimeware.equipped.weapon).paint ?? FACTORY.id) === def.id;
  return lookOffer(def.id === FACTORY.id || saveStore.data.paints.includes(def.id), on, def.gold);
}

export function usePaint(id: string): Outcome {
  const def = id === FACTORY.id ? FACTORY : paintById(id);
  if (!def) return fail('');
  const offer = paintOffer(def);
  if (offer.action === 'blocked') return fail(tr`Vinns: ${midway(def.from!)}`);
  if (offer.action === 'none') return fail('');
  if (offer.price) {
    if (!offer.affordable) return fail(shortfall(offer.price));
    pay(offer.price);
    saveStore.data.paints.push(def.id);
  }
  refit({ paint: def.id === FACTORY.id ? undefined : def.id });
  return { ok: true };
}

export function skinOffer(def: SkinDef): Offer {
  const d = saveStore.data;
  return lookOffer(def.id === OWN_GEL.id || d.skins.includes(def.id), (d.skin || OWN_GEL.id) === def.id, def.gold);
}

export function useSkin(id: string): Outcome {
  const def = id === OWN_GEL.id ? OWN_GEL : skinById(id);
  if (!def) return fail('');
  const offer = skinOffer(def);
  if (offer.action === 'blocked') return fail(tr`Vinns: ${midway(def.from!)}`);
  if (offer.action === 'none') return fail('');
  const d = saveStore.data;
  if (offer.price) {
    if (!offer.affordable) return fail(shortfall(offer.price));
    pay(offer.price);
    d.skins.push(def.id);
  }
  d.skin = def.id === OWN_GEL.id ? '' : def.id;
  saveStore.save();
  return { ok: true };
}

// ---------------------------------------------------------------- Species
export function speciesOffer(def: SlimeClassDef): Offer {
  const d = saveStore.data;
  if (d.selectedClass === def.id) return { action: 'none', label: tr`Vald`, affordable: true };
  if (d.unlockedClasses.includes(def.id)) return { action: 'equip', label: tr`Välj`, affordable: true };
  if (d.runsPlayed < def.minRuns || d.bestDepth < def.minDepth) {
    const left = def.minRuns - d.runsPlayed;
    return {
      action: 'blocked',
      label: d.bestDepth < def.minDepth ? tr`Nå ${def.minDepth} m först` : tr`${left} dyk kvar`,
      affordable: false,
    };
  }
  const price = { shards: def.unlockShards };
  return { action: 'unlock', label: tr`Väck klonen`, price, affordable: canPay(price) };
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
      category: tr`Ny art väckt`,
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
  if (!houseOpen(id)) return { action: 'blocked', label: tr`Låst`, affordable: false };
  const level = saveStore.getBuildingLevel(id);
  const cost = saveStore.getBuildingCost(id);
  if (cost === null) return { action: 'none', label: tr`Färdigbyggd`, affordable: true };
  const price = { gold: cost };
  const label = saveStore.getBuildingDone(id) > 0 ? tr`Bygg klart` : level === 0 ? tr`Bygg` : tr`Bygg ut till nivå ${level + 1}`;
  return { action: 'upgrade', label, price, affordable: canPay(price) };
}

/** Not enough for the whole of it: what there is goes into the walls, so every dive leaves a mark. */
export function layGold(id: BuildingId): Outcome {
  if (!houseOpen(id)) return fail(stepOf(id)?.goal ?? tr`Låst`);
  return saveStore.layGold(id) ? { ok: true } : fail(tr`Inget guld kvar`);
}

export function build(id: BuildingId): Outcome {
  const offer = buildingOffer(id);
  if (offer.action === 'blocked') return fail(stepOf(id)?.goal ?? offer.label);
  if (offer.action === 'none') return fail(offer.label);
  if (!offer.affordable) return fail(shortfall(offer.price!));
  if (!saveStore.upgradeBuilding(id)) return fail('');
  feat('mv-forstastjarnan');
  feat('mv-stamkund');
  best('mb-valkommen', BUILDINGS.filter((b) => saveStore.getBuildingLevel(b.id) > 0).length);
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
      return IMPLANT_CATALOG.filter((i) => i.slot === 'weapon' && can(implantOffer(i))).length + WEAPON_MODS.filter((m) => can(modOffer(m))).length;
    case 'ripper':
      return IMPLANT_CATALOG.filter((i) => i.slot !== 'weapon' && can(implantOffer(i))).length;
    case 'classes':
      return SLIME_CLASSES.filter((c) => can(speciesOffer(c))).length;
  }
}

/** What the extra currency would make affordable today. No changes to the wallet or equipment. */
export function weeklyPurchases(bonus:Price) {
  const d=saveStore.data;
  const list:{name:string;label:string}[]=[];
  function suggest(name:string, offer:Offer, alternate?:Price) {
    if (offer.affordable || !offer.price || (offer.action!=='upgrade' && offer.action!=='unlock')) return;
    if ([offer.price,alternate].some(p=>p && d.gold+(bonus.gold??0)>=(p.gold??0) && d.coreShards+(bonus.shards??0)>=(p.shards??0))) {
      list.push({name,label:offer.label});
    }
  }
  if (roomOpen('meta')) for (const m of META_UPGRADES) suggest(m.name,metaOffer(m));
  for (const part of IMPLANT_CATALOG) {
    if (!roomOpen(part.slot==='weapon'?'armory':'ripper')) continue;
    const offer=implantOffer(part);
    const alt=part.id==='wpn_pistol' && offer.action==='upgrade' ? pistolGold(slimeware.getLevel(part.id)) : undefined;
    suggest(part.name,offer,alt);
  }
  if (roomOpen('armory')) for (const mod of WEAPON_MODS) suggest(mod.name,modOffer(mod));
  for (const b of BUILDINGS) suggest(b.name,buildingOffer(b.id));
  return list;
}
