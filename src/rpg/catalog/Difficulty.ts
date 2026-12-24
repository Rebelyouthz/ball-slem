import { tr } from '../../i18n';

export type DifficultyId = 'standard' | 'hard' | 'very_hard';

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
    reward: tr`Normal belöning`,
    color: '#2ef79f',
    desc: tr`Sågtaket och plattformarna blir snabbare ju djupare du kommer.`,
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
    name: tr`Svår`,
    reward: tr`+35 % guld, +40 % skärvor`,
    color: '#ffbe3b',
    desc: tr`Snabbare sågtak, golv som rasar fortare och fler elitfiender.`,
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
    reward: tr`+80 % guld, +75 % skärvor`,
    color: '#ff3358',
    desc: tr`Nästan dubbelt så snabbt, täta lasrar och elitpatruller. Större chans på ritningar.`,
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
