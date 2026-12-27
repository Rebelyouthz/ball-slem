import { bus, LootLine } from '../core/EventBus';
import { tr } from '../i18n';
import { CHEST_KINDS, type ChestKind } from '../rpg/catalog/ChestKinds';
import type { RelicDef } from '../rpg/catalog/Relics';
import { compareImplantStats, getRelicStatLines, StatLine } from '../rpg/StatLines';
import type { ImplantDef } from '../slimeware/Implants';

/**
 * How finds during a dive are presented. The simulation decides what the player gets, this file
 * decides what the player is told about it.
 */
const COLORS = { wood: '#ffb04a', gold: '#ffcb52', cyber: '#5fd9f5', mythic: '#d78bff', clinic: '#3df2a0' } as const;

const setName = (rel: RelicDef) => (rel.tags[0] === rel.tags[1] ? rel.tags[0] : tr`${rel.tags[0]} och ${rel.tags[1]}`);

const loot = (...lines: (LootLine | false | null)[]): LootLine[] => lines.filter((l): l is LootLine => !!l && l.amount > 0);

/** A relic on its own: capsules and secret altars. */
export function announceRelic(rel: RelicDef, category: string): void {
  bus.emit('reward:claim', {
    category,
    title: rel.name,
    subtitle: setName(rel),
    art: rel.id,
    accentColor: rel.color,
    tier: 'epic',
    stats: getRelicStatLines(rel),
  });
}

export function announceSecretClinic(got: { shards: number; gold: number; gems: number; hp: number }): void {
  bus.emit('reward:claim', {
    category: tr`Hemlig klinik`,
    title: tr`Kaelens gömda förråd`,
    subtitle: tr`Du hittade ett lönnrum i väggen`,
    art: 'cur_shards',
    chest: 'cyber',
    accentColor: COLORS.clinic,
    tier: 'iconic',
    loot: loot(
      { kind: 'shards', amount: got.shards },
      { kind: 'gold', amount: got.gold },
      { kind: 'gems', amount: got.gems },
      { kind: 'hp', amount: got.hp }
    ),
    stats: [],
  });
}

export function announceWoodChest(got: { gold: number; gems: number; hp: number; key: boolean; kind: ChestKind }): void {
  bus.emit('reward:claim', {
    category: CHEST_KINDS[got.kind].name,
    title: got.key ? tr`En gruvnyckel` : tr`Gruvarbetarnas gömma`,
    subtitle: got.key ? tr`Öppnar guldkistor och cyberkistor` : '',
    art: got.key ? 'cur_key' : 'cur_gold',
    chest: 'wood',
    kind: got.kind,
    accentColor: COLORS.wood,
    tier: got.key ? 'epic' : 'standard',
    loot: loot(
      got.key && { kind: 'keys', amount: 1 },
      { kind: 'gold', amount: got.gold },
      { kind: 'gems', amount: got.gems },
      { kind: 'hp', amount: got.hp }
    ),
    stats: [],
  });
}

export function announceGoldChest(got: { gold: number; hp: number; relic: RelicDef | null; kind: ChestKind }): void {
  bus.emit('reward:claim', {
    category: CHEST_KINDS[got.kind].name,
    title: got.relic ? got.relic.name : tr`En hög med guld`,
    subtitle: got.relic ? setName(got.relic) : tr`Du har redan alla reliker`,
    art: got.relic ? got.relic.id : 'cur_gold',
    chest: 'gold',
    kind: got.kind,
    accentColor: got.relic?.color ?? COLORS.gold,
    tier: 'epic',
    loot: loot({ kind: 'gold', amount: got.gold }, { kind: 'hp', amount: got.hp }),
    stats: got.relic ? getRelicStatLines(got.relic) : [],
  });
}

export function announceCyberChest(got: { gold: number; shards: number; blueprint: ImplantDef | null; relic: RelicDef | null; kind: ChestKind }): void {
  const { blueprint, relic } = got;
  bus.emit('reward:claim', {
    category: blueprint ? tr`Ny ritning` : CHEST_KINDS[got.kind].name,
    title: blueprint?.name ?? relic?.name ?? tr`Fullt med skärvor`,
    subtitle: blueprint
      ? blueprint.slot === 'weapon'
        ? tr`Kan nu byggas i vapensmedjan`
        : tr`Kan nu opereras in hos ripperdoc`
      : relic
        ? setName(relic)
        : '',
    art: blueprint?.id ?? relic?.id ?? 'cur_shards',
    chest: 'cyber',
    kind: got.kind,
    accentColor: blueprint?.color ?? relic?.color ?? COLORS.cyber,
    tier: 'iconic',
    loot: loot(!!blueprint && { kind: 'blueprint', amount: 1 }, { kind: 'shards', amount: got.shards }, { kind: 'gold', amount: got.gold }),
    stats: blueprint ? compareImplantStats(blueprint) : relic ? getRelicStatLines(relic) : [],
  });
}

export function announceMythicChest(got: { gold: number; shards: number; blueprint: ImplantDef | null; relic: RelicDef | null; kind: ChestKind }): void {
  const { blueprint, relic } = got;
  const stats: StatLine[] = [];
  if (blueprint && relic) stats.push({ tone: 'up', text: tr`Relik: ${relic.name}` });
  if (relic) stats.push(...getRelicStatLines(relic));
  stats.push({ tone: 'up', text: tr`Full hälsa` });
  bus.emit('reward:claim', {
    category: CHEST_KINDS[got.kind].name,
    title: blueprint?.name ?? relic?.name ?? tr`Avgrundens skatt`,
    subtitle: blueprint ? tr`Ny ritning` : relic ? setName(relic) : '',
    art: blueprint?.id ?? relic?.id ?? 'cur_shards',
    chest: 'mythic',
    kind: got.kind,
    accentColor: COLORS.mythic,
    tier: 'iconic',
    loot: loot(
      !!blueprint && { kind: 'blueprint', amount: 1 },
      { kind: 'shards', amount: got.shards },
      { kind: 'gold', amount: got.gold }
    ),
    stats,
  });
}

export function announceBossLoot(bossName: string, rel: RelicDef, shards: number, blueprint: ImplantDef | null, life: boolean): void {
  bus.emit('reward:claim', {
    category: tr`${bossName} besegrad`,
    title: rel.name,
    subtitle: setName(rel),
    art: rel.id,
    accentColor: COLORS.gold,
    tier: 'iconic',
    loot: loot(
      life && { kind: 'lives', amount: 1 },
      !!blueprint && { kind: 'blueprint', amount: 1 },
      { kind: 'shards', amount: shards },
      { kind: 'gems', amount: 55 }
    ),
    stats: [
      ...getRelicStatLines(rel),
      { tone: 'up' as const, text: tr`Full hälsa` },
      ...(blueprint ? [{ tone: 'up' as const, text: tr`Ny ritning: ${blueprint.name}` }] : []),
    ],
  });
}
