import { tr } from '../../i18n';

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
  /** Colours and paint that can only be won here. The first one that is missing is handed out. */
  looks?: readonly string[];
}

export const DAILY_LOGIN_REWARDS: readonly DailyLoginRewardDef[] = [
  { day: 1, title: tr`Startkista`, chestTier: 'wood',   gold: 11,  shards: 2 },
  { day: 2, title: tr`Skärvpaket`, chestTier: 'wood',   gold: 16,  shards: 3 },
  { day: 3, title: tr`Guldkista`, chestTier: 'gold',   gold: 25,  shards: 4, looks: ['paint_night'] },
  { day: 4, title: tr`Smedens förråd`, chestTier: 'gold',   gold: 30,  shards: 6 },
  { day: 5, title: tr`Cyberkista`, chestTier: 'cyber',  gold: 45, shards: 9, grantsBlueprint: true },
  { day: 6, title: tr`Kassavalv`, chestTier: 'cyber',  gold: 60, shards: 11 },
  { day: 7, title: tr`Mytisk kista`, chestTier: 'mythic', gold: 95, shards: 19, grantsBlueprint: true, looks: ['skin_galaxy', 'skin_aurora'] },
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
  looks?: readonly string[];
}

export const MILESTONE_CHEST_NODES: readonly MilestoneChestNodeDef[] = [
  { id: 'ms_60',   depthReq: 60,   title: '60 m', chestTier: 'wood',   gold: 7,  shards: 1 },
  { id: 'ms_150',  depthReq: 150,  title: '150 m', chestTier: 'wood',   gold: 13,  shards: 2 },
  { id: 'ms_260',  depthReq: 260,  title: '260 m', chestTier: 'gold',   gold: 19,  shards: 4 },
  { id: 'ms_350',  depthReq: 350,  title: '350 m',chestTier: 'cyber',  gold: 24,  shards: 6, grantsBlueprint: true },
  { id: 'ms_550',  depthReq: 550,  title: '550 m',chestTier: 'gold',  gold: 35, shards: 7, looks: ['paint_blood'] },
  { id: 'ms_800',  depthReq: 800,  title: '800 m',chestTier: 'cyber',  gold: 45, shards: 10, grantsBlueprint: true, looks: ['skin_gold'] },
  { id: 'ms_1100', depthReq: 1100, title: '1 100 m', chestTier: 'gold',   gold: 55, shards: 12 },
  { id: 'ms_1350', depthReq: 1350, title: '1 350 m',chestTier: 'cyber',gold: 70, shards: 16, grantsBlueprint: true, looks: ['paint_gold'] },
  { id: 'ms_1950', depthReq: 1950, title: '1 950 m',chestTier: 'mythic',gold: 110, shards: 25, grantsBlueprint: true, looks: ['skin_abyss'] },
  { id: 'ms_2550', depthReq: 2550, title: '2 550 m', chestTier: 'mythic', gold: 160, shards: 30, grantsBlueprint: true },
  { id: 'ms_3000', depthReq: 3000, title: '3 000 m', chestTier: 'mythic', gold: 220, shards: 50, grantsBlueprint: true },
  { id: 'ms_3350', depthReq: 3350, title: '3 350 m', chestTier: 'mythic', gold: 235, shards: 55 },
  { id: 'ms_3850', depthReq: 3850, title: '3 850 m', chestTier: 'mythic', gold: 260, shards: 63 },
  { id: 'ms_4350', depthReq: 4350, title: '4 350 m', chestTier: 'mythic', gold: 300, shards: 75, grantsBlueprint: true },
];

/** A choice on top of the existing seventh-day prizes. */
export const WEEKLY_BONUS = [
  { gold: 55, shards: 0 },
  { gold: 30, shards: 6 },
  { gold: 0, shards: 12 },
] as const;
