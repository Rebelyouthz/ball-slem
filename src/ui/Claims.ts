import type { LootLine, RewardShowcasePayload } from '../core/EventBus';
import { tr } from '../i18n';
import { ACHIEVEMENTS } from '../platform/Achievements';
import { lookById } from '../rpg/Looks';
import { saveStore } from '../rpg/SaveStore';
import { type Find, storyRewards } from '../rpg/StoryAndRewards';
import { DAILY_LOGIN_REWARDS, MILESTONE_CHEST_NODES, RewardChestTier } from '../rpg/catalog/Chests';
import { skinById } from '../rpg/catalog/Looks';
import { IMPLANT_CATALOG } from '../slimeware/Implants';
import { lookPortrait } from './Portraits';

/** Quests whose chest can be opened. */
export function readyQuests(): number {
  if (saveStore.data.runsPlayed < 1) return 0;
  return [storyRewards.getActiveMainQuest(), ...storyRewards.getActiveSideQuests()].filter((q) => q && storyRewards.isQuestReadyToClaim(q)).length;
}

/** Hands out quest, login, depth and trophy rewards and describes them for the reward screen. */
export const CHEST_COLOR: Record<RewardChestTier, string> = {
  wood: '#ffb04a',
  gold: '#ffcb52',
  cyber: '#5fd9f5',
  mythic: '#d78bff',
};

const RANK: readonly RewardChestTier[] = ['wood', 'gold', 'cyber', 'mythic'];

interface Claimed {
  category: string;
  title: string;
  subtitle: string;
  chest: RewardChestTier;
  gold: number;
  shards: number;
  bpNames: string[];
  looks: string[];
}

const lookLine = (id: string): string => (skinById(id) ? tr`Ny färg. Vex har den på sig.` : tr`Ny lack. Den sitter på vapnet.`);

function describe(c: Claimed): RewardShowcasePayload {
  const bp = c.bpNames.length ? IMPLANT_CATALOG.find((i) => i.name === c.bpNames[0]) : undefined;
  const loot: LootLine[] = [
    { kind: 'gold', amount: c.gold },
    { kind: 'shards', amount: c.shards },
  ];
  if (bp) loot.push({ kind: 'blueprint', amount: c.bpNames.length });
  const look = lookById(c.looks[0]);
  // One thing gets the light. The rest is told below it.
  if (look)
    return {
      category: c.category,
      title: look.name,
      subtitle: lookLine(look.id),
      art: lookPortrait(look.id, true),
      chest: c.chest,
      accentColor: 'color' in look ? look.color : look.body[2],
      tier: 'iconic',
      loot,
      stats: [...c.looks.slice(1).map((id) => `${skinById(id) ? tr`Färg` : tr`Lack`}: ${lookById(id)!.name}`), ...c.bpNames.map((n) => tr`Ritning: ${n}`)].map((text) => ({ tone: 'up' as const, text })),
    };
  return {
    category: c.category,
    title: bp?.name ?? c.title,
    subtitle: bp ? (bp.slot === 'weapon' ? tr`Ny ritning till vapensmedjan` : tr`Ny ritning till ripperdoc`) : c.subtitle,
    art: bp?.id ?? (c.shards * 4 > c.gold ? 'cur_shards' : 'cur_gold'),
    chest: c.chest,
    accentColor: bp?.color ?? CHEST_COLOR[c.chest],
    tier: c.chest === 'wood' ? 'standard' : c.chest === 'gold' ? 'epic' : 'iconic',
    loot,
    stats: c.bpNames.slice(1).map((n) => ({ tone: 'up' as const, text: tr`Ritning: ${n}` })),
  };
}

export function claimQuest(id: string): RewardShowcasePayload | null {
  const res = storyRewards.claimQuest(id);
  if (!res) return null;
  const { quest, bpName } = res;
  return describe({
    category: quest.isMain ? tr`Huvuduppdrag klart` : tr`Sidouppdrag klart`,
    title: quest.title,
    subtitle: quest.objectiveText,
    chest: quest.chestTier,
    gold: quest.rewardGold,
    shards: quest.rewardShards,
    bpNames: bpName ? [bpName] : [],
    looks: [],
  });
}

export function claimLogin(day: number): RewardShowcasePayload | null {
  const res = storyRewards.claimLoginDay(day);
  if (!res) return null;
  return describe({
    category: tr`Dag ${day} av 7`,
    title: res.def.title,
    subtitle: day < 7 ? tr`Kom tillbaka i morgon för nästa` : tr`Välj din bonus vid anslagstavlan`,
    chest: res.def.chestTier,
    gold: res.def.gold,
    shards: res.def.shards,
    bpNames: res.bpName ? [res.bpName] : [],
    looks: res.look ? [res.look] : [],
  });
}

export function claimMilestone(id: string): RewardShowcasePayload | null {
  const res = storyRewards.claimMilestone(id);
  if (!res) return null;
  return describe({
    category: tr`Djupkista`,
    title: tr`Du nådde ${res.node.title}`,
    subtitle: '',
    chest: res.node.chestTier,
    gold: res.node.gold,
    shards: res.node.shards,
    bpNames: res.bpName ? [res.bpName] : [],
    looks: res.look ? [res.look] : [],
  });
}

/** Every waiting login, depth and trophy reward opened as one chest. */
export function claimEverything(): RewardShowcasePayload | null {
  let gold = 0;
  let shards = 0;
  let count = 0;
  let chest = 0;
  const bpNames: string[] = [];
  const looks: string[] = [];
  const add = (c: { gold: number; shards: number; chestTier: RewardChestTier }, { bpName, look }: Find) => {
    gold += c.gold;
    shards += c.shards;
    count++;
    chest = Math.max(chest, RANK.indexOf(c.chestTier));
    if (bpName) bpNames.push(bpName);
    if (look) looks.push(look);
  };
  for (const { day } of DAILY_LOGIN_REWARDS) {
    const r = storyRewards.claimLoginDay(day);
    if (r) add(r.def, r);
  }
  for (const { id } of MILESTONE_CHEST_NODES) {
    const r = storyRewards.claimMilestone(id);
    if (r) add(r.node, r);
  }
  const trophies = claimTrophies();
  if (trophies.count) {
    gold += trophies.gold;
    shards += trophies.shards;
    count += trophies.count;
  }
  if (!count) return null;
  return describe({
    category: count === 1 ? tr`Belöning hämtad` : tr`${count} belöningar hämtade`,
    title: tr`Allt är ditt`,
    subtitle: '',
    chest: RANK[chest],
    gold,
    shards,
    bpNames,
    looks,
  });
}

/** Looks that belong in chests this save opened before they were put there. */
export function claimOwedLooks(): RewardShowcasePayload[] {
  return storyRewards.collectOwedLooks().map((id) => {
    const look = lookById(id)!;
    return { category: tr`Låg kvar i kistan`, title: look.name, subtitle: lookLine(id), art: lookPortrait(id, true), accentColor: 'color' in look ? look.color : look.body[2], tier: 'epic', stats: [] };
  });
}

export function claimTrophies(only?: string): { count: number; gold: number; shards: number } {
  const sum = { count: 0, gold: 0, shards: 0 };
  for (const a of ACHIEVEMENTS) {
    if (only && a.id !== only) continue;
    const r = storyRewards.claimAchievementReward(a.id);
    if (!r) continue;
    sum.count++;
    sum.gold += r.gold;
    sum.shards += r.shards;
  }
  return sum;
}
