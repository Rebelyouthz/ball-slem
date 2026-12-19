import { saveStore } from './Progression';
import { slimeware } from '../slimeware/SlimewareSystem';
import { achievements, ACHIEVEMENTS } from '../platform/Achievements';

export type DifficultyId = 'standard' | 'hard' | 'very_hard';
export type RewardChestTier = 'wood' | 'gold' | 'cyber' | 'mythic';

export interface DifficultyConfig {
  id: DifficultyId;
  name: string;
  shortBadge: string;
  color: string;
  desc: string;
  scrollSpeedMult: number;
  platSpeedMult: number;
  crumbleTimeMult: number;
  enemyHpMult: number;
  enemySpdMult: number;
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
    name: 'STANDARD',
    shortBadge: 'STANDARD (1.0x)',
    color: '#2ef79f',
    desc: 'Balanserad arkadutmaning. Plattformar och takkross accelererar stegvis ju djupare du når.',
    scrollSpeedMult: 1.0,
    platSpeedMult: 1.0,
    crumbleTimeMult: 1.0,
    enemyHpMult: 1.0,
    enemySpdMult: 1.0,
    eliteBonus: 0.0,
    laserChanceMult: 1.0,
    goldMult: 1.0,
    shardMult: 1.0,
    xpMult: 1.0,
    bpBonusChance: 0.0,
  },
  hard: {
    id: 'hard',
    name: 'HARD',
    shortBadge: 'HARD (+35% 🪙 / +40% Ω)',
    color: '#ffbe3b',
    desc: '+22% snabbare Takkross, +35% snabbare plattformar, kortare ras-tid & fler Elit-fiender. Ger +35% Guld & +40% Skärvor!',
    scrollSpeedMult: 1.22,
    platSpeedMult: 1.35,
    crumbleTimeMult: 0.76,
    enemyHpMult: 1.28,
    enemySpdMult: 1.18,
    eliteBonus: 0.14,
    laserChanceMult: 1.45,
    goldMult: 1.35,
    shardMult: 1.4,
    xpMult: 1.3,
    bpBonusChance: 0.08,
  },
  very_hard: {
    id: 'very_hard',
    name: 'VERY HARD',
    shortBadge: 'VERY HARD (+80% 🪙 / +75% Ω)',
    color: '#ff3358',
    desc: 'Brutal mardrömsfysik: +44% Takkross, hyper-snabba plattformar, täta lasrar & dödliga Elit-patruller. Ger +80% Guld, +75% Ω & +18% Ritnings-chans!',
    scrollSpeedMult: 1.44,
    platSpeedMult: 1.72,
    crumbleTimeMult: 0.56,
    enemyHpMult: 1.62,
    enemySpdMult: 1.34,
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
    title: 'AKT I // FLYKTEN FRÅN KRYOTANK 09',
    minDepth: 0,
    maxDepth: 350,
    speaker: 'DR. KAELEN (EX-FORSKARE, LABB 9)',
    avatar: 'DK',
    color: '#2ef79f',
    synopsis:
      'Aethelgard Corp skapade dig som ett levande bio-vapen i Schakt 9. Jag sprängde din tank, men gruv-AI:n OVERSEER-9 har startat Takkrossen för att utplåna oss båda. Dyk nedåt, samla guld till Labb 9 och krossa Borr-Väktaren på 350 m!',
  },
  {
    act: 2,
    title: 'AKT II // FROSTVALVENS STULNA ARKIV',
    minDepth: 350,
    maxDepth: 800,
    speaker: 'DR. KAELEN // KRYPTERAD LÄNK',
    avatar: 'DK',
    color: '#67e8f9',
    synopsis:
      'Under 350 m ligger Aethelgards nedfrysta cybernetik-valv. Här gömde de våra bästa Slimeware-ritningar och dina syskon-kloner. Hitta nycklar till Cyber-kistorna och förinta Kryo-Matriarken på 800 m!',
  },
  {
    act: 3,
    title: 'AKT III // SYRASUMPENS BIO-GRAV',
    minDepth: 800,
    maxDepth: 1350,
    speaker: 'OVERSEER-9 // SÄKERHETS-AI',
    avatar: 'AI',
    color: '#84cc16',
    synopsis:
      'Alla misslyckade experiment spolas ner i Syrasumpen på 800 m. Alkemist-Kolossen kokar hela schaktet i gift — bara ett fullt uppgraderat bio-membran överlever ner till 1 350 m.',
  },
  {
    act: 4,
    title: 'AKT IV // JORDKÄRNANS MAGMASMEDJA',
    minDepth: 1350,
    maxDepth: 1950,
    speaker: 'DR. KAELEN // LABB 9',
    avatar: 'DK',
    color: '#f97316',
    synopsis:
      'På 1 350 m utnyttjar Aethelgard jordmantelns magma för att smida sina krigs-mechs. Akta dig för roterande magmalasrar och krossa Vulkan-Smeden på 1 950 m!',
  },
  {
    act: 5,
    title: 'AKT V // KRISTALLKATEDRALENS URSPRUNG',
    minDepth: 1950,
    maxDepth: 2550,
    speaker: 'VEX-01 // BIO-SYNKRONISERING',
    avatar: 'VX',
    color: '#e879f9',
    synopsis:
      'Kristallerna här nere sjunger… Aethelgard skapade inte mitt medvetande — de bröt loss mig ur den här uråldriga kristallådern! Krossa Prisma-Serafens spegelillusioner på 2 550 m.',
  },
  {
    act: 6,
    title: 'AKT VI // PROJEKT OMEGA & OVERSEER-9',
    minDepth: 2550,
    maxDepth: 3000,
    speaker: 'OVERSEER-9 // OMEGA-KÄRNAN',
    avatar: 'AI',
    color: '#c074ff',
    synopsis:
      'Avgrundens botten på 3 000 m. Själva huvudkärnan för OVERSEER-9 väntar. Förinta super-AI:n för att stänga av Takkrossen och befria hela underjorden!',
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
    title: 'Kapitel 1: Första Fallet',
    storyQuote: 'Kaelen: "Hoppa över avgrunderna och studsa på spindlarnas huvuden för att hålla farten nedåt!"',
    objectiveText: 'Nå 75 meters djup i Gruvschakt 9',
    metric: 'best_depth',
    target: 75,
    chestTier: 'wood',
    rewardGold: 55,
    rewardShards: 10,
  },
  {
    id: 'mq_02_dna',
    isMain: true,
    act: 1,
    title: 'Kapitel 2: Bygg Upp Cellkärnan',
    storyQuote: 'Kaelen: "Du är för svag i grundformen Vex! Köp en permanent Bio-Genetik i Labb 9 med ditt Guld."',
    objectiveText: 'Köp minst 1 permanent Bio-Genetik uppgradering i Labb 9',
    metric: 'meta_upgrades_bought',
    target: 1,
    chestTier: 'wood',
    rewardGold: 70,
    rewardShards: 14,
  },
  {
    id: 'mq_03_flips',
    isMain: true,
    act: 1,
    title: 'Kapitel 3: Akrobatisk Jakt',
    storyQuote: 'Kaelen: "Hoppa rakt på fiendernas huvuden som en riktig plattformsmästare för att flipsnurra!"',
    objectiveText: 'Utför 8 Super-Stomps / Flipsnurrar på fiender (totalt)',
    metric: 'total_flips',
    target: 8,
    chestTier: 'gold',
    rewardGold: 95,
    rewardShards: 18,
  },
  {
    id: 'mq_04_outpost',
    isMain: true,
    act: 1,
    title: 'Kapitel 4: Mot Djupare Schakt',
    storyQuote: 'Kaelen: "Min första säkra Utpost-bro ligger kring 240 meter. Ta dig förbi den!"',
    objectiveText: 'Nå 240 meters djup i ett dyk',
    metric: 'best_depth',
    target: 240,
    chestTier: 'gold',
    rewardGold: 120,
    rewardShards: 22,
  },
  {
    id: 'mq_05_boss1',
    isMain: true,
    act: 1,
    title: 'Kapitel 5: Sigillet vid 350 m',
    storyQuote: 'Overseer-9: "BORR-VÄKTAREN MK-IV AKTIVERAD. INGEN PASSERAR TILL FROSTVALVEN."',
    objectiveText: 'Besegra Borr-Väktaren MK-IV på 350 m',
    metric: 'boss_tier_cleared',
    target: 1,
    chestTier: 'cyber',
    rewardGold: 180,
    rewardShards: 35,
    grantsBlueprint: true,
  },
  {
    id: 'mq_06_chrome',
    isMain: true,
    act: 2,
    title: 'Kapitel 6: Första Kirurgin',
    storyQuote: 'Kaelen: "Nu har du både ritningar och Kärnskärvor! Låt mig operera in nytt Slimeware i dig."',
    objectiveText: 'Operera in eller trimma ett Cyber-Implantat hos Ripperdoc',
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
    title: 'Kapitel 7: Drottningen i Isen',
    storyQuote: 'Kaelen: "Kryo-Matriarken spinner studsande isnät över hela Frostvalven på 800 m. Använd dem mot henne!"',
    objectiveText: 'Besegra Kryo-Matriarken på 800 m',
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
    title: 'Kapitel 8: Syrakokaren',
    storyQuote: 'Kaelen: "Håll dig ovanför syravågen när Alkemist-Kolossen pumpar upp giftet på 1 350 m!"',
    objectiveText: 'Besegra Alkemist-Kolossen på 1 350 m',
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
    title: 'Kapitel 9: Magmasmedjans Herre',
    storyQuote: 'Kaelen: "Dasha genom laserkorset i Magmasmedjan och krossa Vulkan-Smeden på 1 950 m!"',
    objectiveText: 'Besegra Vulkan-Smeden på 1 950 m',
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
    title: 'Kapitel 10: Kristallens Eko',
    storyQuote: 'Vex: "Prisma-Serafen gömmer sig bland spegelkloner på 2 550 m. Jag ser den äkta kärnan!"',
    objectiveText: 'Besegra Prisma-Serafen på 2 550 m',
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
    title: 'Final: Projekt Omega (3 000 m)',
    storyQuote: 'Overseer-9: "JAG ÄR HELA GRUVAN, VEX-01. KOM TILL KÄRNAN PÅ 3 000 METER OM DU VÅGAR!"',
    objectiveText: 'Förinta Slutbossen OVERSEER-9 OMEGA på 3 000 m',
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
    title: 'Sidouppdrag: Kistplundraren I',
    storyQuote: 'Kaelen: "Aethelgards arbetare lämnade fullt med träkistor på avsatserna."',
    objectiveText: 'Öppna 3 Skattkistor i gruvschaktet (totalt)',
    metric: 'total_chests',
    target: 3,
    chestTier: 'wood',
    rewardGold: 60,
    rewardShards: 10,
  },
  {
    id: 'sq_kills_15',
    isMain: false,
    act: 1,
    title: 'Sidouppdrag: Skadedjursrensning',
    storyQuote: 'Kaelen: "Rensa undan patrullerna så jag kan kartlägga schaktet!"',
    objectiveText: 'Besegra 15 fiender totalt',
    metric: 'total_kills',
    target: 15,
    chestTier: 'wood',
    rewardGold: 65,
    rewardShards: 12,
  },
  {
    id: 'sq_locked_1',
    isMain: false,
    act: 1,
    title: 'Sidouppdrag: Guldlåset',
    storyQuote: 'Kaelen: "Plocka upp en glödande Gruvnyckel 🗝 och lås upp en Guld- eller Cyber-kista!"',
    objectiveText: 'Lås upp 1 Låst Skattkista med en Gruvnyckel',
    metric: 'total_locked_chests',
    target: 1,
    chestTier: 'gold',
    rewardGold: 95,
    rewardShards: 18,
    grantsBlueprint: true,
  },
  {
    id: 'sq_combo_6',
    isMain: false,
    act: 1,
    title: 'Sidouppdrag: Luft-Virtuos',
    storyQuote: 'Kaelen: "Kedja flera huvudhopp och skott i rad utan att tappa tempot!"',
    objectiveText: 'Nå en x6 Combo-kedja',
    metric: 'best_combo',
    target: 6,
    chestTier: 'gold',
    rewardGold: 85,
    rewardShards: 15,
  },
  {
    id: 'sq_tnt_4',
    isMain: false,
    act: 1,
    title: 'Sidouppdrag: Pyroteknikern',
    storyQuote: 'Kaelen: "Tänd TNT-tunnorna för att rensa hela plattformar (och spränga sprickor i väggen)!"',
    objectiveText: 'Detonera 4 TNT-tunnor totalt',
    metric: 'total_tnt',
    target: 4,
    chestTier: 'wood',
    rewardGold: 80,
    rewardShards: 15,
  },
  {
    id: 'sq_flips_25',
    isMain: false,
    act: 2,
    title: 'Sidouppdrag: Super-Flipsnurr',
    storyQuote: 'Kaelen: "Dina volter genererar enorm Bio-Plasma när du studsar på fiendehuvuden!"',
    objectiveText: 'Utför 25 Flipsnurr-stomps på fiender totalt',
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
    title: 'Sidouppdrag: Svartabörs-Gömman',
    storyQuote: 'Kaelen: "Ser du en grön spricka i bergväggen? Dasha eller spräng TNT rakt in i den!"',
    objectiveText: 'Spräng upp 1 Hemlig Bergsvägg',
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
    title: 'Sidouppdrag: Genetisk Evolution',
    storyQuote: 'Kaelen: "Ju fler gen-nivåer du låser upp, desto starkare och mer bepansrad växer din kropp!"',
    objectiveText: 'Uppnå 5 totala Bio-Genetik nivåer i Labb 9',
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
    title: 'Sidouppdrag: Mästerdyrkaren',
    storyQuote: 'Kaelen: "Cyber-valvkistorna bär Aethelgards tyngsta hemligheter."',
    objectiveText: 'Lås upp 5 Låsta Skattkistor med Gruvnycklar',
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
    title: 'Sidouppdrag: Elddopet (HARD)',
    storyQuote: 'Kaelen: "Vågar du testa HARD eller VERY HARD? Plattformarna går fortare men guldet flödar!"',
    objectiveText: 'Nå 250 m på svårighetsgraden HARD eller VERY HARD',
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
    title: 'Sidouppdrag: SS Orkan-Kedja',
    storyQuote: 'Kaelen: "En x12-kedja gör dig till ett levande blixtnedslag i schaktet!"',
    objectiveText: 'Nå minst x12 i obruten Combo-kedja',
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
    title: 'Sidouppdrag: Avgrundens Skräck',
    storyQuote: 'Overseer-9: "VARNING: 100 SÄKERHETSENHETER FÖRLORADE TILL OBJEKT VEX-01."',
    objectiveText: 'Besegra 100 fiender totalt',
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
  { day: 1, title: 'Dag 1 // Startkista',       chestTier: 'wood',   gold: 65,  shards: 10 },
  { day: 2, title: 'Dag 2 // Skärv-Paket',      chestTier: 'wood',   gold: 90,  shards: 20 },
  { day: 3, title: 'Dag 3 // Kunglig Guldkista',chestTier: 'gold',   gold: 140, shards: 28 },
  { day: 4, title: 'Dag 4 // Smed-Förråd',      chestTier: 'gold',   gold: 175, shards: 36 },
  { day: 5, title: 'Dag 5 // Cyber-Valvkista',  chestTier: 'cyber',  gold: 210, shards: 45, grantsBlueprint: true },
  { day: 6, title: 'Dag 6 // Elit-Kassavalv',   chestTier: 'cyber',  gold: 280, shards: 60 },
  { day: 7, title: 'Dag 7 // MYTISK OMEGA-KISTA',chestTier: 'mythic', gold: 450, shards: 95, grantsBlueprint: true },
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
  { id: 'ms_60',   depthReq: 60,   title: '60 m Kista',    chestTier: 'wood',   gold: 50,  shards: 8 },
  { id: 'ms_150',  depthReq: 150,  title: '150 m Kista',   chestTier: 'wood',   gold: 80,  shards: 14 },
  { id: 'ms_260',  depthReq: 260,  title: '260 m Kista',   chestTier: 'gold',   gold: 115, shards: 22 },
  { id: 'ms_350',  depthReq: 350,  title: '350 m Bossvalv',chestTier: 'cyber',  gold: 165, shards: 32, grantsBlueprint: true },
  { id: 'ms_550',  depthReq: 550,  title: '550 m Frostvalv',chestTier: 'gold',  gold: 190, shards: 38 },
  { id: 'ms_800',  depthReq: 800,  title: '800 m Kryovalv',chestTier: 'cyber',  gold: 250, shards: 48, grantsBlueprint: true },
  { id: 'ms_1100', depthReq: 1100, title: '1 100 m Kista', chestTier: 'gold',   gold: 290, shards: 55 },
  { id: 'ms_1350', depthReq: 1350, title: '1 350 m Syravalv',chestTier: 'cyber',gold: 350, shards: 68, grantsBlueprint: true },
  { id: 'ms_1950', depthReq: 1950, title: '1 950 m Magmavalv',chestTier: 'mythic',gold: 480, shards: 90, grantsBlueprint: true },
  { id: 'ms_3000', depthReq: 3000, title: '3 000 m OMEGA', chestTier: 'mythic', gold: 900, shards: 160, grantsBlueprint: true },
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
    const isBoss = achId.startsWith('ach_boss') || achId === 'ach_omega';
    const gold = isBoss ? 120 : 55;
    const shards = isBoss ? 24 : 10;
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
      (id) => !['core_biosync', 'thr_tendons', 'wpn_shotgun', 'mem_gel', 'opt_basic', 'wet_none'].includes(id)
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
