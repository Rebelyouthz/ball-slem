import { saveStore } from './Progression';
import { slimeware, NAKED_STARTER_UNLOCKED } from '../slimeware/SlimewareSystem';
import { achievements, ACHIEVEMENTS } from '../platform/Achievements';

export type DifficultyId = 'standard' | 'hard' | 'very_hard';
export type RewardChestTier = 'wood' | 'gold' | 'cyber' | 'mythic';

export interface DifficultyConfig {
  id: DifficultyId;
  name: string;
  reward: string;
  color: string;
  desc: string;
  scrollSpeedMult: number;
  platSpeedMult: number;
  crumbleTimeMult: number;
  enemyHpMult: number;
  enemySpdMult: number;
  enemyDmgMult: number;
  ceilingDmgMult: number;
  eliteBonus: number;
  laserChanceMult: number;
  goldMult: number;
  shardMult: number;
  xpMult: number;
  bpBonusChance: number;
}

export const DIFFICULTY_MODES: Record<DifficultyId, DifficultyConfig> = {
  standard: {
    id: 'standard',
    name: 'Standard',
    reward: 'Normal belöning',
    color: '#2ef79f',
    desc: 'Sågtaket och plattformarna blir snabbare ju djupare du kommer.',
    scrollSpeedMult: 1.0,
    platSpeedMult: 1.0,
    crumbleTimeMult: 1.0,
    enemyHpMult: 1.0,
    enemySpdMult: 1.0,
    enemyDmgMult: 1.0,
    ceilingDmgMult: 1.0,
    eliteBonus: 0.0,
    laserChanceMult: 1.0,
    goldMult: 1.0,
    shardMult: 1.0,
    xpMult: 1.0,
    bpBonusChance: 0.0,
  },
  hard: {
    id: 'hard',
    name: 'Svår',
    reward: '+35 % guld, +40 % skärvor',
    color: '#ffbe3b',
    desc: 'Snabbare sågtak, golv som rasar fortare och fler elitfiender.',
    scrollSpeedMult: 1.22,
    platSpeedMult: 1.35,
    crumbleTimeMult: 0.76,
    enemyHpMult: 1.28,
    enemySpdMult: 1.18,
    enemyDmgMult: 1.28,
    ceilingDmgMult: 1.25,
    eliteBonus: 0.14,
    laserChanceMult: 1.45,
    goldMult: 1.35,
    shardMult: 1.4,
    xpMult: 1.3,
    bpBonusChance: 0.08,
  },
  very_hard: {
    id: 'very_hard',
    name: 'Brutal',
    reward: '+80 % guld, +75 % skärvor',
    color: '#ff3358',
    desc: 'Nästan dubbelt så snabbt, täta lasrar och elitpatruller. Större chans på ritningar.',
    scrollSpeedMult: 1.44,
    platSpeedMult: 1.72,
    crumbleTimeMult: 0.56,
    enemyHpMult: 1.62,
    enemySpdMult: 1.34,
    enemyDmgMult: 1.55,
    ceilingDmgMult: 1.5,
    eliteBonus: 0.28,
    laserChanceMult: 1.95,
    goldMult: 1.8,
    shardMult: 1.75,
    xpMult: 1.6,
    bpBonusChance: 0.18,
  },
};

export interface StoryActDef {
  act: number;
  title: string;
  minDepth: number;
  maxDepth: number;
  speaker: string;
  avatar: 'DK' | 'AI' | 'VX';
  color: string;
  synopsis: string;
}

export const STORY_ACTS: readonly StoryActDef[] = [
  {
    act: 1,
    title: 'Flykten från kryotanken',
    minDepth: 0,
    maxDepth: 350,
    speaker: 'Dr Kaelen',
    avatar: 'DK',
    color: '#2ef79f',
    synopsis: 'Aethelgard byggde dig som ett vapen. Kaelen sprängde tanken och släppte ut dig. Nu vill gruvans AI, Overseer-9, krossa er båda med taket. Enda vägen är ner.',
  },
  {
    act: 2,
    title: 'Det stulna arkivet',
    minDepth: 350,
    maxDepth: 800,
    speaker: 'Dr Kaelen',
    avatar: 'DK',
    color: '#67e8f9',
    synopsis: 'Under 350 meter ligger Aethelgards frysta valv. Här gömde de ritningarna till ditt krom, och dina syskon.',
  },
  {
    act: 3,
    title: 'Syrasumpen',
    minDepth: 800,
    maxDepth: 1350,
    speaker: 'Overseer-9',
    avatar: 'AI',
    color: '#84cc16',
    synopsis: 'Allt som misslyckades spolades ner hit. En del av det lever fortfarande, och det är hungrigt.',
  },
  {
    act: 4,
    title: 'Magmasmedjan',
    minDepth: 1350,
    maxDepth: 1950,
    speaker: 'Dr Kaelen',
    avatar: 'DK',
    color: '#f97316',
    synopsis: 'Här smids krigsmaskinerna i jordens egen värme. Strålarna snurrar, golven smälter.',
  },
  {
    act: 5,
    title: 'Kristallernas sång',
    minDepth: 1950,
    maxDepth: 2550,
    speaker: 'Vex',
    avatar: 'VX',
    color: '#e879f9',
    synopsis: 'Kristallerna sjunger, och jag kan orden. De skapade mig inte. De bröt loss mig härifrån.',
  },
  {
    act: 6,
    title: 'Projekt Omega',
    minDepth: 2550,
    maxDepth: 3000,
    speaker: 'Overseer-9',
    avatar: 'AI',
    color: '#c074ff',
    synopsis: 'På 3 000 meter väntar maskinens hjärta. Stäng av det, så stannar taket för gott.',
  },
];

export type QuestMetric =
  | 'best_depth'
  | 'total_kills'
  | 'total_flips'
  | 'total_chests'
  | 'total_locked_chests'
  | 'total_tnt'
  | 'meta_upgrades_bought'
  | 'implants_installed'
  | 'boss_tier_cleared'
  | 'best_combo'
  | 'secrets_cracked'
  | 'hard_depth';

export interface QuestDef {
  id: string;
  isMain: boolean;
  act: number;
  title: string;
  storyQuote: string;
  objectiveText: string;
  metric: QuestMetric;
  target: number;
  chestTier: RewardChestTier;
  rewardGold: number;
  rewardShards: number;
  grantsBlueprint?: boolean;
}

export const MAIN_STORY_QUESTS: readonly QuestDef[] = [
  {
    id: 'mq_01_escape',
    isMain: true,
    act: 1,
    title: 'Första fallet',
    storyQuote: 'Du har slem, en rostig pistol och mig i örat. Det räcker. Hoppa.',
    objectiveText: 'Nå 75 meters djup',
    metric: 'best_depth',
    target: 75,
    chestTier: 'wood',
    rewardGold: 26,
    rewardShards: 5,
  },
  {
    id: 'mq_02_dna',
    isMain: true,
    act: 1,
    title: 'Starkare ben',
    storyQuote: 'Guldet du hittar kan jag göra till muskler. Kom till genlabbet.',
    objectiveText: 'Köp en uppgradering i genlabbet',
    metric: 'meta_upgrades_bought',
    target: 1,
    chestTier: 'wood',
    rewardGold: 34,
    rewardShards: 7,
  },
  {
    id: 'mq_03_flips',
    isMain: true,
    act: 1,
    title: 'Landa på huvudet',
    storyQuote: 'På deras huvud, alltså. Tryck hopp när du träffar så snurrar du vidare.',
    objectiveText: 'Studsa på 8 fiender',
    metric: 'total_flips',
    target: 8,
    chestTier: 'gold',
    rewardGold: 48,
    rewardShards: 10,
  },
  {
    id: 'mq_04_outpost',
    isMain: true,
    act: 1,
    title: 'Första utposten',
    storyQuote: 'Jag har en bro kring 240 meter. Där är det lugnt en stund.',
    objectiveText: 'Nå 240 meters djup',
    metric: 'best_depth',
    target: 240,
    chestTier: 'gold',
    rewardGold: 65,
    rewardShards: 14,
  },
  {
    id: 'mq_05_boss1',
    isMain: true,
    act: 1,
    title: 'Sigillet på 350 meter',
    storyQuote: 'Borrväktaren har aldrig släppt förbi någon. Du blir inte den första.',
    objectiveText: 'Besegra Borrväktaren',
    metric: 'boss_tier_cleared',
    target: 1,
    chestTier: 'cyber',
    rewardGold: 105,
    rewardShards: 22,
    grantsBlueprint: true,
  },
  {
    id: 'mq_06_chrome',
    isMain: true,
    act: 2,
    title: 'Första operationen',
    storyQuote: 'Du har skärvor och jag har en vass kniv. Vi gör det här fint.',
    objectiveText: 'Operera in eller trimma ett implantat',
    metric: 'implants_installed',
    target: 1,
    chestTier: 'gold',
    rewardGold: 150,
    rewardShards: 28,
  },
  {
    id: 'mq_07_boss2',
    isMain: true,
    act: 2,
    title: 'Drottningen i isen',
    storyQuote: 'Hon spinner nät över hela valvet. Studsa på dem, det hatar hon.',
    objectiveText: 'Besegra Kryomatriarken på 800 m',
    metric: 'boss_tier_cleared',
    target: 2,
    chestTier: 'cyber',
    rewardGold: 240,
    rewardShards: 45,
    grantsBlueprint: true,
  },
  {
    id: 'mq_08_boss3',
    isMain: true,
    act: 3,
    title: 'Syrakokaren',
    storyQuote: 'När syran stiger ska du redan vara ovanför den.',
    objectiveText: 'Besegra Alkemistkolossen på 1 350 m',
    metric: 'boss_tier_cleared',
    target: 3,
    chestTier: 'cyber',
    rewardGold: 320,
    rewardShards: 60,
    grantsBlueprint: true,
  },
  {
    id: 'mq_09_boss4',
    isMain: true,
    act: 4,
    title: 'Smedjans herre',
    storyQuote: 'Fyra strålar som snurrar. Dasha genom glipan, inte bredvid den.',
    objectiveText: 'Besegra Vulkansmeden på 1 950 m',
    metric: 'boss_tier_cleared',
    target: 4,
    chestTier: 'cyber',
    rewardGold: 420,
    rewardShards: 75,
    grantsBlueprint: true,
  },
  {
    id: 'mq_10_boss5',
    isMain: true,
    act: 5,
    title: 'Kristallens eko',
    storyQuote: 'Tre spegelbilder och en äkta. Jag känner vilken det är.',
    objectiveText: 'Besegra Prismaserafen på 2 550 m',
    metric: 'boss_tier_cleared',
    target: 5,
    chestTier: 'mythic',
    rewardGold: 550,
    rewardShards: 95,
    grantsBlueprint: true,
  },
  {
    id: 'mq_11_omega',
    isMain: true,
    act: 6,
    title: 'Projekt Omega',
    storyQuote: 'Jag är hela gruvan, Vex-01. Kom ner och träffa mig.',
    objectiveText: 'Besegra Overseer-9 på 3 000 m',
    metric: 'boss_tier_cleared',
    target: 6,
    chestTier: 'mythic',
    rewardGold: 1000,
    rewardShards: 180,
    grantsBlueprint: true,
  },
];

export const SIDEQUEST_CATALOG: readonly QuestDef[] = [
  {
    id: 'sq_chests_3',
    isMain: false,
    act: 1,
    title: 'Kistplundraren',
    storyQuote: 'Arbetarna lämnade allt när larmet gick. Deras kistor står kvar.',
    objectiveText: 'Öppna 3 kistor',
    metric: 'total_chests',
    target: 3,
    chestTier: 'wood',
    rewardGold: 32,
    rewardShards: 6,
  },
  {
    id: 'sq_kills_15',
    isMain: false,
    act: 1,
    title: 'Städdag',
    storyQuote: 'Rensa undan patrullerna så kan jag rita en karta.',
    objectiveText: 'Besegra 15 fiender',
    metric: 'total_kills',
    target: 15,
    chestTier: 'wood',
    rewardGold: 35,
    rewardShards: 7,
  },
  {
    id: 'sq_locked_1',
    isMain: false,
    act: 1,
    title: 'Guldlåset',
    storyQuote: 'Nycklarna lyser. Hitta en, så hittar du låset.',
    objectiveText: 'Öppna en låst kista',
    metric: 'total_locked_chests',
    target: 1,
    chestTier: 'gold',
    rewardGold: 52,
    rewardShards: 10,
    grantsBlueprint: true,
  },
  {
    id: 'sq_combo_6',
    isMain: false,
    act: 1,
    title: 'Utan att landa',
    storyQuote: 'Flip, skott, flip. Rör inte marken.',
    objectiveText: 'Nå combo x6',
    metric: 'best_combo',
    target: 6,
    chestTier: 'gold',
    rewardGold: 45,
    rewardShards: 9,
  },
  {
    id: 'sq_tnt_4',
    isMain: false,
    act: 1,
    title: 'Pyroteknikern',
    storyQuote: 'Dynamit är också ett verktyg. Stå bara inte bredvid.',
    objectiveText: 'Spräng 4 dynamittunnor',
    metric: 'total_tnt',
    target: 4,
    chestTier: 'wood',
    rewardGold: 42,
    rewardShards: 8,
  },
  {
    id: 'sq_flips_25',
    isMain: false,
    act: 2,
    title: 'Snurrig',
    storyQuote: 'Varje volt laddar plasmat. Och det ser bra ut.',
    objectiveText: 'Studsa på 25 fiender',
    metric: 'total_flips',
    target: 25,
    chestTier: 'gold',
    rewardGold: 130,
    rewardShards: 24,
  },
  {
    id: 'sq_secret_1',
    isMain: false,
    act: 2,
    title: 'Lönnrummet',
    storyQuote: 'Ser du en grön spricka i väggen? Dasha rakt in i den.',
    objectiveText: 'Spräng upp ett lönnrum',
    metric: 'secrets_cracked',
    target: 1,
    chestTier: 'cyber',
    rewardGold: 140,
    rewardShards: 26,
    grantsBlueprint: true,
  },
  {
    id: 'sq_meta_5',
    isMain: false,
    act: 2,
    title: 'Ny kropp',
    storyQuote: 'För varje nivå minns cellerna lite mer.',
    objectiveText: 'Köp 5 nivåer i genlabbet',
    metric: 'meta_upgrades_bought',
    target: 5,
    chestTier: 'gold',
    rewardGold: 145,
    rewardShards: 28,
  },
  {
    id: 'sq_locked_5',
    isMain: false,
    act: 2,
    title: 'Mästerdyrkaren',
    storyQuote: 'I cyberkistorna ligger det de helst ville glömma.',
    objectiveText: 'Öppna 5 låsta kistor',
    metric: 'total_locked_chests',
    target: 5,
    chestTier: 'cyber',
    rewardGold: 190,
    rewardShards: 36,
    grantsBlueprint: true,
  },
  {
    id: 'sq_hard_250',
    isMain: false,
    act: 2,
    title: 'Elddopet',
    storyQuote: 'Vill du ha mer guld får du ta mer stryk. Så är det.',
    objectiveText: 'Nå 250 m på Svår eller Brutal',
    metric: 'hard_depth',
    target: 250,
    chestTier: 'cyber',
    rewardGold: 220,
    rewardShards: 42,
    grantsBlueprint: true,
  },
  {
    id: 'sq_combo_12',
    isMain: false,
    act: 3,
    title: 'Orkanen',
    storyQuote: 'Vid tolv i rad slutar jag räkna och börjar titta.',
    objectiveText: 'Nå combo x12',
    metric: 'best_combo',
    target: 12,
    chestTier: 'cyber',
    rewardGold: 210,
    rewardShards: 40,
  },
  {
    id: 'sq_kills_100',
    isMain: false,
    act: 3,
    title: 'Schaktets skräck',
    storyQuote: 'Hundra enheter förlorade till objekt Vex-01. Det noteras.',
    objectiveText: 'Besegra 100 fiender',
    metric: 'total_kills',
    target: 100,
    chestTier: 'mythic',
    rewardGold: 300,
    rewardShards: 55,
    grantsBlueprint: true,
  },
];

// ================= 7-DAY DAILY LOGIN CALENDAR =================
export interface DailyLoginRewardDef {
  day: number;
  title: string;
  chestTier: RewardChestTier;
  gold: number;
  shards: number;
  startKeysBonus?: number;
  grantsBlueprint?: boolean;
}

export const DAILY_LOGIN_REWARDS: readonly DailyLoginRewardDef[] = [
  { day: 1, title: 'Startkista', chestTier: 'wood',   gold: 25,  shards: 5 },
  { day: 2, title: 'Skärvpaket', chestTier: 'wood',   gold: 38,  shards: 10 },
  { day: 3, title: 'Guldkista',chestTier: 'gold',   gold: 60,  shards: 15 },
  { day: 4, title: 'Smedens förråd', chestTier: 'gold',   gold: 80,  shards: 20 },
  { day: 5, title: 'Cyberkista', chestTier: 'cyber',  gold: 110, shards: 28, grantsBlueprint: true },
  { day: 6, title: 'Kassavalv', chestTier: 'cyber',  gold: 150, shards: 36 },
  { day: 7, title: 'Mytisk kista',chestTier: 'mythic', gold: 240, shards: 55, grantsBlueprint: true },
];

// ================= MILESTONE CHEST NODE ROAD =================
export interface MilestoneChestNodeDef {
  id: string;
  depthReq: number;
  title: string;
  chestTier: RewardChestTier;
  gold: number;
  shards: number;
  grantsBlueprint?: boolean;
}

export const MILESTONE_CHEST_NODES: readonly MilestoneChestNodeDef[] = [
  { id: 'ms_60',   depthReq: 60,   title: '60 m', chestTier: 'wood',   gold: 22,  shards: 4 },
  { id: 'ms_150',  depthReq: 150,  title: '150 m', chestTier: 'wood',   gold: 36,  shards: 8 },
  { id: 'ms_260',  depthReq: 260,  title: '260 m', chestTier: 'gold',   gold: 55,  shards: 12 },
  { id: 'ms_350',  depthReq: 350,  title: '350 m',chestTier: 'cyber',  gold: 85,  shards: 18, grantsBlueprint: true },
  { id: 'ms_550',  depthReq: 550,  title: '550 m',chestTier: 'gold',  gold: 105, shards: 22 },
  { id: 'ms_800',  depthReq: 800,  title: '800 m',chestTier: 'cyber',  gold: 145, shards: 30, grantsBlueprint: true },
  { id: 'ms_1100', depthReq: 1100, title: '1 100 m', chestTier: 'gold',   gold: 175, shards: 36 },
  { id: 'ms_1350', depthReq: 1350, title: '1 350 m',chestTier: 'cyber',gold: 220, shards: 45, grantsBlueprint: true },
  { id: 'ms_1950', depthReq: 1950, title: '1 950 m',chestTier: 'mythic',gold: 310, shards: 65, grantsBlueprint: true },
  { id: 'ms_3000', depthReq: 3000, title: '3 000 m', chestTier: 'mythic', gold: 600, shards: 120, grantsBlueprint: true },
];

/** Local calendar date key YYYY-MM-DD with zero UTC timezone drift */
export function getLocalCalendarDateKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export class StoryAndRewardsManager {
  getDifficulty(): DifficultyConfig {
    const id = saveStore.data.difficulty || 'standard';
    return DIFFICULTY_MODES[id] || DIFFICULTY_MODES.standard;
  }

  setDifficulty(id: DifficultyId): void {
    saveStore.data.difficulty = id;
    saveStore.save();
  }

  getCurrentStoryAct(): StoryActDef {
    const best = saveStore.data.bestDepth;
    for (let i = STORY_ACTS.length - 1; i >= 0; i--) {
      if (best >= STORY_ACTS[i].minDepth) return STORY_ACTS[i];
    }
    return STORY_ACTS[0];
  }

  getMetricValue(metric: QuestMetric): number {
    const d = saveStore.data;
    switch (metric) {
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
    return SIDEQUEST_CATALOG.filter((q) => !claimed.includes(q.id)).slice(0, 3);
  }

  isQuestReadyToClaim(q: QuestDef): boolean {
    const claimed = saveStore.data.claimedQuests || [];
    if (claimed.includes(q.id)) return false;
    return this.getMetricValue(q.metric) >= q.target;
  }

  claimQuest(id: string): { quest: QuestDef; bpName?: string } | null {
    const all = [...MAIN_STORY_QUESTS, ...SIDEQUEST_CATALOG];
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

  // ================= 7-DAY DAILY LOGIN LOGIC =================
  syncDailyLoginOnBoot(): void {
    const d = saveStore.data;
    if (!d.claimedLoginDays) d.claimedLoginDays = [];
    const today = getLocalCalendarDateKey();
    if (!d.lastLoginDateKey) {
      d.lastLoginDateKey = today;
      d.unlockedLoginDays = Math.max(1, d.unlockedLoginDays || 1);
      saveStore.save();
      return;
    }
    if (d.lastLoginDateKey !== today) {
      d.lastLoginDateKey = today;
      const currentUnlocked = d.unlockedLoginDays || 1;
      if (currentUnlocked >= 7 && d.claimedLoginDays.length >= 7) {
        // Completed full 7-day cycle -> start fresh 7-day cycle!
        d.claimedLoginDays = [];
        d.unlockedLoginDays = 1;
      } else {
        d.unlockedLoginDays = Math.min(7, currentUnlocked + 1);
      }
      saveStore.save();
    }
  }

  canClaimLoginDay(day: number): boolean {
    const d = saveStore.data;
    if (d.runsPlayed < 1) return false; // Run #1 always starts clean from 0!
    const unlocked = d.unlockedLoginDays || 1;
    const claimed = d.claimedLoginDays || [];
    return day <= unlocked && !claimed.includes(day);
  }

  claimLoginDay(day: number): { def: DailyLoginRewardDef; bpName?: string } | null {
    if (!this.canClaimLoginDay(day)) return null;
    const def = DAILY_LOGIN_REWARDS.find((x) => x.day === day);
    if (!def) return null;
    if (!saveStore.data.claimedLoginDays) saveStore.data.claimedLoginDays = [];
    saveStore.data.claimedLoginDays.push(day);
    saveStore.data.gold += def.gold;
    saveStore.data.coreShards += def.shards;
    let bpName: string | undefined;
    if (def.grantsBlueprint) {
      const bp = slimeware.discoverRandomBlueprint();
      if (bp) bpName = bp.name;
    }
    saveStore.save();
    return { def, bpName };
  }

  // ================= MILESTONE CHEST NODES =================
  canClaimMilestone(id: string): boolean {
    const node = MILESTONE_CHEST_NODES.find((m) => m.id === id);
    if (!node) return false;
    const claimed = saveStore.data.claimedMilestones || [];
    return !claimed.includes(id) && saveStore.data.bestDepth >= node.depthReq;
  }

  claimMilestone(id: string): { node: MilestoneChestNodeDef; bpName?: string } | null {
    if (!this.canClaimMilestone(id)) return null;
    const node = MILESTONE_CHEST_NODES.find((m) => m.id === id)!;
    if (!saveStore.data.claimedMilestones) saveStore.data.claimedMilestones = [];
    saveStore.data.claimedMilestones.push(id);
    saveStore.data.gold += node.gold;
    saveStore.data.coreShards += node.shards;
    let bpName: string | undefined;
    if (node.grantsBlueprint) {
      const bp = slimeware.discoverRandomBlueprint();
      if (bp) bpName = bp.name;
    }
    saveStore.save();
    return { node, bpName };
  }

  // ================= CLAIMABLE ACHIEVEMENT REWARDS =================
  getAchievementRewardAmounts(achId: string): { gold: number; shards: number } {
    const isBoss = achId.startsWith('ach_boss') || achId === 'ach_omega';
    return { gold: isBoss ? 65 : 22, shards: isBoss ? 14 : 5 };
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
    let count = 0;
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

  /** Visual & physical evolution tier (0..4) reflecting total permanent + in-run power growth! */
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
