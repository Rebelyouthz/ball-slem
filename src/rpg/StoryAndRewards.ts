import { terms } from './Contract';
import { ACHIEVEMENTS, achievements } from '../platform/Achievements';
import { NAKED_STARTER_UNLOCKED } from '../slimeware/Implants';
import { slimeware } from '../slimeware/SlimewareSystem';
import { giveLook, lookIn, ownsLook } from './Looks';
import { saveStore } from './SaveStore';
import { WEEKLY_BONUS, DAILY_LOGIN_REWARDS, DailyLoginRewardDef, MILESTONE_CHEST_NODES, MilestoneChestNodeDef } from './catalog/Chests';
import { DifficultyConfig, DifficultyId } from './catalog/Difficulty';
import { TALES, MAIN_STORY_QUESTS, QuestDef, QuestMetric, SIDEQUEST_CATALOG } from './catalog/Quests';

/** Local calendar date key YYYY-MM-DD with zero UTC timezone drift */
export function getLocalCalendarDateKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** What a chest had in it besides money. */
export interface Find {
  bpName?: string;
  /** Id of a colour or a paint. */
  look?: string;
}

export class StoryAndRewardsManager {
  getDifficulty(): DifficultyConfig {
    const id = saveStore.data.difficulty || 'standard';
    return terms(id);
  }

  setDifficulty(id: DifficultyId): void {
    saveStore.data.difficulty = id;
    saveStore.save();
  }

  getMetricValue(metric: QuestMetric): number {
    const d = saveStore.data;
    switch (metric) {
      case 'clean_falls': return d.landed;
      case 'moves': return Object.keys(d.tricks).length;
      case 'memory_count': return d.memories.length;
      case 'field_tunnels':
        return d.fieldTunnels ?? 0;
      case 'field_signal':
        return d.fieldSignal ? 1 : 0;
      case 'best_depth':
        return d.bestDepth;
      case 'total_kills':
        return Object.values(d.bestiary).reduce((a, b) => a + (b || 0), 0);
      case 'total_flips':
        return d.totalFlips || 0;
      case 'total_chests':
        return d.totalChestsOpened || 0;
      case 'total_locked_chests':
        return d.totalLockedChestsOpened || 0;
      case 'total_tnt':
        return d.totalTntDetonated || 0;
      case 'meta_upgrades_bought':
        return Object.values(d.metaLevels).reduce((a, b) => a + (b || 0), 0);
      case 'implants_installed': {
        const extraOwned = Math.max(0, (d.unlockedImplants?.length || 6) - 6);
        const upgrades = Object.values(d.implantLevels || {}).reduce((a, lv) => a + Math.max(0, (lv || 1) - 1), 0);
        return extraOwned + upgrades;
      }
      case 'boss_tier_cleared':
        return d.highestBossCleared || 0;
      case 'best_combo':
        return d.maxCombo || 0;
      case 'secrets_cracked':
        return d.totalSecretsCracked || 0;
      case 'hard_depth':
        return d.bestHardDepth || 0;
    }
  }

  getActiveMainQuest(): QuestDef | null {
    const claimed = saveStore.data.claimedQuests || [];
    return MAIN_STORY_QUESTS.find((q) => !claimed.includes(q.id)) || null;
  }

  getActiveSideQuests(): QuestDef[] {
    const claimed = saveStore.data.claimedQuests || [];
    const story = TALES.find(q => saveStore.data.story.step >= (q.chapter ?? 0) && !claimed.includes(q.id));
    const active = SIDEQUEST_CATALOG.filter(q => !claimed.includes(q.id) && saveStore.data.story.step >= (q.chapter ?? 0));
    // Field jobs run in parallel. Do not displace a contract already visible before the chapter.
    const jobs = active.filter(q => q.chapter);
    const regular = active.filter(q => !q.chapter);
    return story ? [story, ...regular.slice(0, 2), ...jobs] : [...regular.slice(0, 3), ...jobs];
  }

  isQuestReadyToClaim(q: QuestDef): boolean {
    const claimed = saveStore.data.claimedQuests || [];
    if (claimed.includes(q.id)) return false;
    if (q.chapter && !this.getActiveSideQuests().includes(q)) return false;
    return this.getMetricValue(q.metric) >= q.target;
  }

  claimQuest(id: string): { quest: QuestDef; bpName?: string } | null {
    const all = [...MAIN_STORY_QUESTS, ...SIDEQUEST_CATALOG, ...TALES];
    const q = all.find((x) => x.id === id);
    if (!q || !this.isQuestReadyToClaim(q)) return null;
    if (!saveStore.data.claimedQuests) saveStore.data.claimedQuests = [];
    saveStore.data.claimedQuests.push(q.id);
    saveStore.data.gold += q.rewardGold;
    saveStore.data.coreShards += q.rewardShards;
    let bpName: string | undefined;
    if (q.grantsBlueprint) {
      const bp = slimeware.discoverRandomBlueprint();
      if (bp) bpName = bp.name;
    }
    saveStore.save();
    return { quest: q, bpName };
  }

  private open(chest: { gold: number; shards: number; grantsBlueprint?: boolean; looks?: readonly string[] }): Find {
    saveStore.data.gold += chest.gold;
    saveStore.data.coreShards += chest.shards;
    const bpName = chest.grantsBlueprint ? slimeware.discoverRandomBlueprint()?.name : undefined;
    const look = lookIn(chest.looks);
    if (look) giveLook(look);
    saveStore.save();
    return { bpName, look };
  }

  /** Colours and paint from chests that were opened before there were any in them. */
  collectOwedLooks(): string[] {
    const d = saveStore.data;
    const opened = [
      ...DAILY_LOGIN_REWARDS.filter((c) => d.claimedLoginDays.includes(c.day)),
      ...MILESTONE_CHEST_NODES.filter((c) => d.claimedMilestones.includes(c.id)),
    ];
    const owed = opened.map((c) => c.looks?.[0]).filter((id): id is string => !!id && !ownsLook(id));
    owed.forEach(giveLook);
    if (owed.length) saveStore.save();
    return owed;
  }

  // Daily rewards
  /** Another day gives another chest. Asked at the start and every time Vex comes home, for whoever plays past midnight. */
  syncLoginDay(): void {
    const d = saveStore.data;
    if (!d.claimedLoginDays) d.claimedLoginDays = [];
    const today = getLocalCalendarDateKey();
    if (!d.lastLoginDateKey) {
      d.lastLoginDateKey = today;
      d.unlockedLoginDays = Math.max(1, d.unlockedLoginDays || 1);
      saveStore.save();
      return;
    }
    if (d.lastLoginDateKey < today) {
      d.lastLoginDateKey = today;
      const currentUnlocked = d.unlockedLoginDays || 1;
      if (currentUnlocked >= 7 && d.claimedLoginDays.length >= 7) {
        // Completed full 7-day cycle -> start fresh 7-day cycle.
        d.claimedLoginDays = [];
        d.weeks++;
        d.unlockedLoginDays = 1;
      } else {
        d.unlockedLoginDays = Math.min(7, currentUnlocked + 1);
      }
      saveStore.save();
    }
  }

  canClaimLoginDay(day: number): boolean {
    const d = saveStore.data;
    if (d.runsPlayed < 1) return false; // Run #1 always starts clean from 0
    const unlocked = d.unlockedLoginDays || 1;
    const claimed = d.claimedLoginDays || [];
    return day <= unlocked && !claimed.includes(day);
  }

  /** The first chest of the week that can be opened. */
  nextLoginDay(): DailyLoginRewardDef | undefined {
    return DAILY_LOGIN_REWARDS.find((c) => this.canClaimLoginDay(c.day));
  }

  claimLoginDay(day: number): ({ def: DailyLoginRewardDef } & Find) | null {
    if (!this.canClaimLoginDay(day)) return null;
    const def = DAILY_LOGIN_REWARDS.find((x) => x.day === day);
    if (!def) return null;
    if (!saveStore.data.claimedLoginDays) saveStore.data.claimedLoginDays = [];
    saveStore.data.claimedLoginDays.push(day);
    if (day === 7) saveStore.data.weeklyChoices = (saveStore.data.weeklyChoices ?? 0) + 1;
    return { def, ...this.open(def) };
  }

  takeWeeklyChoice(index: number) {
    const d = saveStore.data;
    const bonus = WEEKLY_BONUS[index];
    if (!d.weeklyChoices || !Number.isInteger(index) || !bonus) return null;
    d.weeklyChoices--;
    this.open(bonus);
    return bonus;
  }

  // Chests along the way down
  canClaimMilestone(id: string): boolean {
    const node = MILESTONE_CHEST_NODES.find((m) => m.id === id);
    if (!node) return false;
    const claimed = saveStore.data.claimedMilestones || [];
    return !claimed.includes(id) && saveStore.data.bestDepth >= node.depthReq;
  }

  claimMilestone(id: string): ({ node: MilestoneChestNodeDef } & Find) | null {
    if (!this.canClaimMilestone(id)) return null;
    const node = MILESTONE_CHEST_NODES.find((m) => m.id === id)!;
    if (!saveStore.data.claimedMilestones) saveStore.data.claimedMilestones = [];
    saveStore.data.claimedMilestones.push(id);
    return { node, ...this.open(node) };
  }

  // Trophy rewards
  getAchievementRewardAmounts(achId: string): { gold: number; shards: number } {
    const isBoss = achId.startsWith('ach_boss') || achId === 'ach_omega';
    return { gold: isBoss ? 30 : 7, shards: isBoss ? 6 : 1 };
  }

  canClaimAchievementReward(achId: string): boolean {
    if (saveStore.data.runsPlayed < 1) return false;
    const claimed = saveStore.data.claimedAchievementRewards || [];
    return achievements.unlocked.has(achId) && !claimed.includes(achId);
  }

  claimAchievementReward(achId: string): { title: string; gold: number; shards: number } | null {
    if (!this.canClaimAchievementReward(achId)) return null;
    const def = ACHIEVEMENTS.find((a) => a.id === achId);
    if (!def) return null;
    if (!saveStore.data.claimedAchievementRewards) saveStore.data.claimedAchievementRewards = [];
    saveStore.data.claimedAchievementRewards.push(achId);
    const { gold, shards } = this.getAchievementRewardAmounts(achId);
    saveStore.data.gold += gold;
    saveStore.data.coreShards += shards;
    saveStore.save();
    return { title: def.title, gold, shards };
  }

  /** Total unclaimed rewards waiting for the player in Labb 9 (drives red UI badges!) */
  countTotalUnclaimedRewards(): number {
    if (saveStore.data.runsPlayed < 1) return 0;
    let count = saveStore.data.weeklyChoices ?? 0;
    const mq = this.getActiveMainQuest();
    if (mq && this.isQuestReadyToClaim(mq)) count++;
    for (const sq of this.getActiveSideQuests()) {
      if (this.isQuestReadyToClaim(sq)) count++;
    }
    for (const ld of DAILY_LOGIN_REWARDS) {
      if (this.canClaimLoginDay(ld.day)) count++;
    }
    for (const ms of MILESTONE_CHEST_NODES) {
      if (this.canClaimMilestone(ms.id)) count++;
    }
    for (const ach of ACHIEVEMENTS) {
      if (this.canClaimAchievementReward(ach.id)) count++;
    }
    return count;
  }

  /** Visual & physical evolution tier (0..4) reflecting total permanent + in-run power growth. */
  computeVisualEvolutionTier(): number {
    const metaTotal = Object.values(saveStore.data.metaLevels || {}).reduce((a, b) => a + (b || 0), 0);
    const nonStarterEquipped = Object.values(slimeware.equipped).filter(
      (id) => !NAKED_STARTER_UNLOCKED.includes(id)
    ).length;
    const mkBonus = Object.values(slimeware.levels).reduce((a, lv) => a + Math.max(0, (lv || 1) - 1), 0);
    const score = metaTotal + nonStarterEquipped * 3 + mkBonus * 2;
    if (score >= 22) return 4;
    if (score >= 13) return 3;
    if (score >= 6) return 2;
    if (score >= 2) return 1;
    return 0;
  }
}

export const storyRewards = new StoryAndRewardsManager();
