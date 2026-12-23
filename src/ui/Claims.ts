import type { LootLine, RewardShowcasePayload } from '../core/EventBus';
import { ACHIEVEMENTS } from '../platform/Achievements';
import { saveStore } from '../rpg/SaveStore';
import { storyRewards } from '../rpg/StoryAndRewards';
import { DAILY_LOGIN_REWARDS, MILESTONE_CHEST_NODES, RewardChestTier } from '../rpg/catalog/Chests';
import { IMPLANT_CATALOG } from '../slimeware/Implants';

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
}

function describe(c: Claimed): RewardShowcasePayload {
  const bp = c.bpNames.length ? IMPLANT_CATALOG.find((i) => i.name === c.bpNames[0]) : undefined;
  const loot: LootLine[] = [
    { kind: 'gold', amount: c.gold },
    { kind: 'shards', amount: c.shards },
  ];
  if (bp) loot.push({ kind: 'blueprint', amount: c.bpNames.length });
  return {
    category: c.category,
    title: bp?.name ?? c.title,
    subtitle: bp ? (bp.slot === 'weapon' ? 'Ny ritning till vapensmedjan' : 'Ny ritning till ripperdoc') : c.subtitle,
    art: bp?.id ?? (c.shards * 4 > c.gold ? 'cur_shards' : 'cur_gold'),
    chest: c.chest,
    accentColor: bp?.color ?? CHEST_COLOR[c.chest],
    tier: c.chest === 'wood' ? 'standard' : c.chest === 'gold' ? 'epic' : 'iconic',
    loot,
    stats: [],
  };
}

export function claimQuest(id: string): RewardShowcasePayload | null {
  const res = storyRewards.claimQuest(id);
  if (!res) return null;
  const { quest, bpName } = res;
  return describe({
    category: quest.isMain ? 'Huvuduppdrag klart' : 'Sidouppdrag klart',
    title: quest.title,
    subtitle: quest.objectiveText,
    chest: quest.chestTier,
    gold: quest.rewardGold,
    shards: quest.rewardShards,
    bpNames: bpName ? [bpName] : [],
  });
}

export function claimLogin(day: number): RewardShowcasePayload | null {
  const res = storyRewards.claimLoginDay(day);
  if (!res) return null;
  return describe({
    category: `Dag ${day} av 7`,
    title: res.def.title,
    subtitle: day < 7 ? 'Kom tillbaka i morgon för nästa' : 'Hela veckan klar',
    chest: res.def.chestTier,
    gold: res.def.gold,
    shards: res.def.shards,
    bpNames: res.bpName ? [res.bpName] : [],
  });
}

export function claimMilestone(id: string): RewardShowcasePayload | null {
  const res = storyRewards.claimMilestone(id);
  if (!res) return null;
  return describe({
    category: 'Djupkista',
    title: `Du nådde ${res.node.title}`,
    subtitle: '',
    chest: res.node.chestTier,
    gold: res.node.gold,
    shards: res.node.shards,
    bpNames: res.bpName ? [res.bpName] : [],
  });
}

/** Every waiting login, depth and trophy reward opened as one chest. */
export function claimEverything(): RewardShowcasePayload | null {
  let gold = 0;
  let shards = 0;
  let count = 0;
  let chest = 0;
  const bpNames: string[] = [];
  const add = (g: number, s: number, tier: RewardChestTier, bp?: string) => {
    gold += g;
    shards += s;
    count++;
    chest = Math.max(chest, RANK.indexOf(tier));
    if (bp) bpNames.push(bp);
  };
  for (const { day } of DAILY_LOGIN_REWARDS) {
    const r = storyRewards.claimLoginDay(day);
    if (r) add(r.def.gold, r.def.shards, r.def.chestTier, r.bpName);
  }
  for (const { id } of MILESTONE_CHEST_NODES) {
    const r = storyRewards.claimMilestone(id);
    if (r) add(r.node.gold, r.node.shards, r.node.chestTier, r.bpName);
  }
  const trophies = claimTrophies();
  if (trophies.count) {
    gold += trophies.gold;
    shards += trophies.shards;
    count += trophies.count;
  }
  if (!count) return null;
  const payload = describe({
    category: count === 1 ? 'Belöning hämtad' : `${count} belöningar hämtade`,
    title: 'Allt är ditt',
    subtitle: '',
    chest: RANK[chest],
    gold,
    shards,
    bpNames,
  });
  for (const name of bpNames.slice(1)) payload.stats.push({ tone: 'up', text: `Ritning: ${name}` });
  return payload;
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
