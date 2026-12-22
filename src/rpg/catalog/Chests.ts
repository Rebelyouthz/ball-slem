export type RewardChestTier = 'wood' | 'gold' | 'cyber' | 'mythic';

// Daily rewards, seven days in a row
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

// Chests along the way down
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
