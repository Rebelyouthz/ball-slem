import type { ControllerProfileOverride } from '../input/InputManager';
import { NAKED_STARTER_EQUIP, NAKED_STARTER_UNLOCKED, STARTER_KNOWN_BLUEPRINTS } from '../slimeware/Implants';
import { slimeware } from '../slimeware/SlimewareSystem';
import { BUILDING_MAX_LEVEL, buildingDef, BuildingId } from './Settlement';
import { levelPrice } from './Economy';
import { CONTRACT_CHAIN, ContractDef } from './catalog/Contracts';
import { META_UPGRADES, MetaUpgradeDef } from './catalog/MetaUpgrades';
import type { SlimeClassId } from './catalog/Species';

export interface PersistentSaveData {
  version: number;
  runsPlayed: number;
  bestDepth: number;
  bestHardDepth: number;
  bestScore: number;
  maxCombo: number;
  gold: number;
  coreShards: number;
  victories: number;
  maxHeatCleared: number;
  activeHeatLevel: number;
  difficulty: 'standard' | 'hard' | 'very_hard';
  selectedClass: SlimeClassId;
  unlockedClasses: SlimeClassId[];
  metaLevels: Record<string, number>;
  foundBlueprints: string[];
  unlockedImplants: string[];
  equippedImplants: Record<string, string>;
  implantLevels: Record<string, number>;
  completedContracts: string[];
  // Storyline Quests, 7-Day Login & Milestone Chest Nodes.
  totalFlips: number;
  totalChestsOpened: number;
  totalLockedChestsOpened: number;
  totalTntDetonated: number;
  totalSecretsCracked: number;
  highestBossCleared: number;
  claimedQuests: string[];
  claimedMilestones: string[];
  claimedAchievementRewards: string[];
  lastLoginDateKey: string;
  unlockedLoginDays: number;
  claimedLoginDays: number[];
  bestiary: Record<string, number>;
  /** How many times each move has been done, by trick id. */
  tricks: Record<string, number>;
  /** Built level (0-3) per building at the shaft mouth. */
  settlement: Partial<Record<BuildingId, number>>;
  tutorialsSeen: string[];
  settings: {
    soundOn: boolean;
    /** 0 to 1. */
    musicVolume: number;
    effectsVolume: number;
    shakeScale: number;
    flashEnabled: boolean;
    hapticsEnabled: boolean;
    tutorialEnabled: boolean;
    controllerProfile: ControllerProfileOverride;
    lang: 'sv' | 'en';
  };
}

const SAVE_KEY = 'abyssal_slime_roguelite_v5';

const SAVE_BAK_KEY = 'abyssal_slime_roguelite_v5_bak';

const LEGACY_V3_KEY = 'abyssal_slime_roguelite_v3';

export class SaveManager {
  public data: PersistentSaveData = {
    version: 5,
    runsPlayed: 0,
    bestDepth: 0,
    bestHardDepth: 0,
    bestScore: 0,
    maxCombo: 0,
    gold: 0,
    coreShards: 0,
    victories: 0,
    maxHeatCleared: 0,
    activeHeatLevel: 0,
    difficulty: 'standard',
    selectedClass: 'vex01',
    unlockedClasses: ['vex01'],
    metaLevels: {},
    foundBlueprints: [...STARTER_KNOWN_BLUEPRINTS],
    unlockedImplants: [...NAKED_STARTER_UNLOCKED],
    equippedImplants: { ...NAKED_STARTER_EQUIP },
    implantLevels: {},
    completedContracts: [],
    totalFlips: 0,
    totalChestsOpened: 0,
    totalLockedChestsOpened: 0,
    totalTntDetonated: 0,
    totalSecretsCracked: 0,
    highestBossCleared: 0,
    claimedQuests: [],
    claimedMilestones: [],
    claimedAchievementRewards: [],
    lastLoginDateKey: '',
    unlockedLoginDays: 1,
    claimedLoginDays: [],
    bestiary: {},
    tricks: {},
    settlement: {},
    tutorialsSeen: [],
    settings: {
      soundOn: true,
      musicVolume: 1,
      effectsVolume: 1,
      shakeScale: 1.0,
      flashEnabled: true,
      hapticsEnabled: true,
      tutorialEnabled: true,
      controllerProfile: 'auto',
      lang: 'sv',
    },
  };

  load(): void {
    try {
      const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem(SAVE_BAK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.data = {
          ...this.data,
          ...parsed,
          settings: { ...this.data.settings, ...(parsed.settings || {}) },
        };
      } else {
        // Carry over controller/audio/shake preferences from v3 while starting fresh naked v5 progression.
        const legacyRaw = localStorage.getItem(LEGACY_V3_KEY);
        if (legacyRaw) {
          const legacy = JSON.parse(legacyRaw);
          if (legacy?.settings) {
            this.data.settings = { ...this.data.settings, ...legacy.settings };
          }
        }
      }
    } catch {}
    slimeware.loadPersistentState(this.data);
  }

  private pending: ReturnType<typeof setTimeout> | null = null;

  /**
   * For things that happen many times a minute, like picking up a coin. Writing the whole save to
   * disk blocks the frame, so gather them up. Leaving the page writes whatever is waiting.
   */
  saveSoon(): void {
    this.pending ??= setTimeout(() => this.save(), 1500);
  }

  flush = (): void => {
    if (this.pending) this.save();
  };

  save(): void {
    if (this.pending) clearTimeout(this.pending);
    this.pending = null;
    const swState = slimeware.exportPersistentState();
    this.data.foundBlueprints = swState.foundBlueprints;
    this.data.unlockedImplants = swState.unlockedImplants;
    this.data.equippedImplants = swState.equippedImplants;
    this.data.implantLevels = swState.implantLevels;
    try {
      const prev = localStorage.getItem(SAVE_KEY);
      if (prev) localStorage.setItem(SAVE_BAK_KEY, prev);
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {}
  }

  getMetaLevel(id: string): number {
    return this.data.metaLevels[id] || 0;
  }

  getMetaCost(def: MetaUpgradeDef): number {
    return levelPrice(def.baseCostGold, def.costGrowth, this.getMetaLevel(def.id));
  }

  getBuildingLevel(id: BuildingId): number {
    return Math.min(BUILDING_MAX_LEVEL, this.data.settlement?.[id] || 0);
  }

  /** Total bonus from a building, in the unit its definition uses. */
  getBuildingBonus(id: BuildingId): number {
    return this.getBuildingLevel(id) * buildingDef(id).perLevel;
  }

  /** Gold for the next level, or null when the building is finished. */
  getBuildingCost(id: BuildingId): number | null {
    return buildingDef(id).costs[this.getBuildingLevel(id)] ?? null;
  }

  upgradeBuilding(id: BuildingId): boolean {
    const cost = this.getBuildingCost(id);
    if (cost === null || this.data.gold < cost) return false;
    this.data.gold -= cost;
    this.data.settlement = { ...this.data.settlement, [id]: this.getBuildingLevel(id) + 1 };
    this.save();
    return true;
  }

  /** Bio-tolerance every dive starts with. */
  baseSafeLoad(): number {
    return 100 + this.getMetaLevel('meta_chrome') * 10 + this.getBuildingBonus('clinic');
  }

  canAffordAnyLabUpgrade(): boolean {
    for (const m of META_UPGRADES) {
      if (this.getMetaLevel(m.id) < m.maxLevel && this.data.gold >= this.getMetaCost(m)) return true;
    }
    return false;
  }

  addGold(amt: number): void {
    this.data.gold += Math.max(0, Math.round(amt));
    this.saveSoon();
  }

  getActiveContracts(): ContractDef[] {
    return CONTRACT_CHAIN.filter((c) => !this.data.completedContracts.includes(c.id)).slice(0, 3);
  }

  tryCompleteContract(id: string): ContractDef | null {
    if (this.data.completedContracts.includes(id)) return null;
    const def = CONTRACT_CHAIN.find((c) => c.id === id);
    if (!def) return null;
    this.data.completedContracts.push(id);
    this.data.gold += def.rewardGold;
    this.data.coreShards += def.rewardShards;
    if (def.grantsBlueprint) {
      slimeware.discoverRandomBlueprint();
    }
    this.save();
    return def;
  }

  recordRunStats(depth: number, score: number, combo: number): void {
    let changed = false;
    const fd = Math.floor(depth);
    if (fd > this.data.bestDepth) {
      this.data.bestDepth = fd;
      changed = true;
    }
    if ((this.data.difficulty === 'hard' || this.data.difficulty === 'very_hard') && fd > (this.data.bestHardDepth || 0)) {
      this.data.bestHardDepth = fd;
      changed = true;
    }
    if (score > this.data.bestScore) {
      this.data.bestScore = score;
      changed = true;
    }
    if (combo > this.data.maxCombo) {
      this.data.maxCombo = combo;
      changed = true;
    }
    if (changed) this.saveSoon();
  }

  /** Returns true the first time a move is ever done. */
  recordTrick(id: string): boolean {
    const n = (this.data.tricks[id] = (this.data.tricks[id] || 0) + 1);
    this.saveSoon();
    return n === 1;
  }

  recordKill(enemyType: string): void {
    this.data.bestiary[enemyType] = (this.data.bestiary[enemyType] || 0) + 1;
  }

  addCoreShards(amt: number): void {
    this.data.coreShards += Math.max(0, Math.round(amt));
    this.saveSoon();
  }
}

export const saveStore = new SaveManager();
