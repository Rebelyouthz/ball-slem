import { restoreAlbum, type CardAlbum } from './CardAlbum';
import type { ControllerProfileOverride } from '../input/InputManager';
import { NAKED_STARTER_EQUIP, NAKED_STARTER_UNLOCKED, STARTER_KNOWN_BLUEPRINTS } from '../slimeware/Implants';
import { slimeware } from '../slimeware/SlimewareSystem';
import { GrowthSave, newGrowth } from './Growth';
import type { Fit } from './Mods';
import type { Lump } from './Remains';
import { newStory, StorySave } from './Story';
import { BUILDING_MAX_LEVEL, buildingDef, BuildingId } from './Settlement';
import { levelPrice } from './Economy';
import { CONTRACT_CHAIN, ContractDef } from './catalog/Contracts';
import { BranchId, META_UPGRADES, MetaUpgradeDef } from './catalog/MetaUpgrades';
import type { SlimeClassId } from './catalog/Species';
import type { ModId } from './catalog/WeaponMods';

export interface PersistentSaveData {
  version: number;
  runsPlayed: number;
  goals?: import('./Profile').Day;
  badges?: number;
  fullShifts?: number;
  displayRank?: number;
  profilePose?: number;
  looks?: import('./LastLooks').LookLog;
  /** Every way it has ended, and how often. */
  ends?: import('./Ends').EndLog;
  nights?: Partial<Record<import('./NightShift').Worker, boolean>>;
  shadow?: import('./NightShift').Worker;
  favoriteLook?: import('./LastLooks').LookId;
  profileFrame?: import('./Profile').Frame;
  outtakes?: number;
  eyePhotos?: import('../game/dive/LooseEye').Snapshot[];
  replayEye?: boolean;
  eyeTarget?: import('../game/dive/LooseEye').Snapshot;
  hideHelmet?: boolean;
  /** The film before the story has been on. */
  filmSeen?: boolean;
  /** The pieces of One that have been found, for games that began without any. */
  limbs?: import('./Mastery').PieceId[];
  /** The rope comes in three lengths in this game. */
  longArms?: boolean;
  /** What has been said and done once and for all. */
  heard?: string[];
  /** Times the press has got Vex. */
  squeezed?: number;
  /** The ten best free falls. */
  falls?: import('../game/FreeFall').FallRecord[];
  fallCount?: number;
  fallMedals?: string[];
  /** The best trip on the ore line. */
  cart?: { coins: number; crashes: number; trips: number };
  /** 1: on the way up from the jar. 2: home. */
  prologue?: number;
  /** One has said what the gym is for. */
  gymTold?: boolean;
  /** How far each move has been learnt. */
  school?: Partial<Record<import('./Mastery').MoveId, number>>;
  wildGoal?: import('./WildBuilds').WildId;
  buildGoal?: string[];
  cardAlbum?: CardAlbum;
  wild?: Partial<Record<import('./WildBuilds').WildId, number>>;
  pairs?: Partial<Record<import('./CardPairs').PairId,boolean>>;
  recentDive?: {level:number; depth:number; cards:string[]};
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
  /** A card that somebody who died has left to the next one. */
  heir?: string;
  /** What has been signed at Human Resources. */
  clauses?: import('./Contract').ClauseId[];
  selectedClass: SlimeClassId;
  unlockedClasses: SlimeClassId[];
  metaLevels: Record<string, number>;
  /** Which tip is on in each branch of the tree. */
  modes: Partial<Record<BranchId, string>>;
  /** The great branch that is on, out of all six. */
  great?: string;
  /** What has been torn off the bosses and not been used, and how far each of them has been built, by the number of the boss. */
  bossParts?: number[];
  /** Secret recipes that have been found. */
  recipes?: string[];
  /** The heart of a boss that he wears. */
  power?: string;
  grafts?: number[];
  foundBlueprints: string[];
  unlockedImplants: string[];
  fieldTunnels?: number;
  fieldSignal?: boolean;
  sidearm?: string;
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
  /** Long falls that were landed whole. The help on the way down gets less with every one. */
  landed: number;
  guidedFalls?: number;
  claimedQuests: string[];
  claimedMilestones: string[];
  claimedAchievementRewards: string[];
  lastLoginDateKey: string;
  unlockedLoginDays: number;
  claimedLoginDays: number[];
  weeklyChoices?: number;
  bestiary: Record<string, number>;
  /** How many times each move has been done, by trick id. */
  tricks: Record<string, number>;
  bestHeadRun?: number;
  stuntTarget?: import('../game/dive/Stunts').Stunt;
  stunts?: Partial<Record<import('../game/dive/Stunts').Stunt, number>>;
  /** Built level (0-3) per building at the shaft mouth. */
  settlement: Partial<Record<BuildingId, number>>;
  /** Gold already laid down on the next level of each house. */
  laid: Partial<Record<BuildingId, number>>;
  /** Who has been brought home, and what has been said. */
  story: StorySave;
  /** What the tank has added, dive by dive. */
  growth: GrowthSave;
  /** What lies in the shaft from the last time, with gold in it. */
  remains: Lump | null;
  reunions?: Partial<Record<import('./LastLooks').LookId,number>>;
  /** What Vex takes along from the crate by the shaft. */
  pack: BuildingId[];
  /** Parts that have been made at the forge, and what sits on each weapon. */
  mods: ModId[];
  fits: Record<string, Fit>;
  /** Pairs of weapons that have been melted together, as `body+heart`. */
  fusions?: string[];
  paints: string[];
  /** Colours for Vex that are owned, and the one that is worn. Empty is the gel's own. */
  skins: string[];
  skin: string;
  /** Weeks of seven days that have been finished. */
  weeks: number;
  /** What Gripen has let go of, by memory id, and how many of them have been read. */
  memories: string[];
  /** The painted emblems, see rpg/Emblems.ts. */
  emblems?: import('./Emblems').EmblemLog;
  memoriesRead: number;
  tutorialsSeen: string[];
  settings: {
    soundOn: boolean;
    /** Which of the lights in rendering/light/Looks.ts. */
    light?: number;
    /** How fine the picture is. Nothing means that the game finds out. */
    quality?: import('../platform/Quality').Quality;
    showFps?: boolean;
    /** 0 to 1. */
    musicVolume: number;
    effectsVolume: number;
    voiceVolume: number;
    shakeScale: number;
    flashEnabled: boolean;
    hapticsEnabled: boolean;
    tutorialEnabled: boolean;
    /** Unset until the first story start, including on an older save. */
    beginner?: boolean;
    narration?: boolean;
    showRivals?: boolean;
    /** The front page: a name from the list, 'off', or nothing to let them take turns. */
    cover?: string;
    padDeadzone: number;
    touchTravel: number;
    /** The sticks have had their small dead zone and long way: a save from before that gets them once. */
    fine?: boolean;
    touchLayouts?: import('../input/TouchLayout').Layouts;
    flickJump: boolean;
    controllerProfile: ControllerProfileOverride;
    lang: 'sv' | 'en';
  };
}

const SAVE_KEY = 'abyssal_slime_roguelite_v5';

const SAVE_BAK_KEY = 'abyssal_slime_roguelite_v5_bak';

const LEGACY_V3_KEY = 'abyssal_slime_roguelite_v3';

/** The save from before the story, for whoever started over. */
const OLD_KEY = 'abyssal_slime_roguelite_v5_before';

export const newSave = (): PersistentSaveData => ({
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
    modes: {},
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
    landed: 0,
    claimedQuests: [],
    claimedMilestones: [],
    claimedAchievementRewards: [],
    lastLoginDateKey: '',
    unlockedLoginDays: 1,
    claimedLoginDays: [],
    bestiary: {},
    tricks: {},
    settlement: {},
    laid: {},
    story: newStory(),
    growth: newGrowth(),
    remains: null,
    pack: [],
    mods: [],
    fits: {},
    paints: [],
    skins: [],
    skin: '',
    weeks: 0,
    memories: [],
    memoriesRead: 0,
    tutorialsSeen: [],
    settings: {
      soundOn: true,
      musicVolume: 1,
      effectsVolume: 1,
      voiceVolume: 0.8,
      shakeScale: 1.0,
      flashEnabled: true,
      hapticsEnabled: true,
      tutorialEnabled: true,
      padDeadzone: 7,
      touchTravel: 130,
      fine: true,
      flickJump: true,
      controllerProfile: 'auto',
      lang: 'sv',
    },
});

function readableSave(raw: string | null): PersistentSaveData | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw);
    return data && typeof data === 'object' && !Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

export class SaveManager {
  public data: PersistentSaveData = newSave();
  private campaign?: PersistentSaveData;

  borrow(): void {
    this.flush();
    this.campaign ??= this.data;
    const clean = newSave();
    clean.settings = { ...this.campaign.settings, tutorialEnabled:false };
    this.data = clean;
  }

  returnCampaign(): void {
    if (!this.campaign) return;
    this.flush();
    this.data = this.campaign;
    this.campaign = undefined;
    slimeware.loadPersistentState(this.data);
  }

  load(): void {
    try {
      const parsed = readableSave(localStorage.getItem(SAVE_KEY)) ?? readableSave(localStorage.getItem(SAVE_BAK_KEY));
      if (parsed) {
        this.data = {
          ...this.data,
          ...parsed,
          cardAlbum: restoreAlbum(parsed.cardAlbum, parsed.recentDive?.cards),
          story: { ...newStory(), ...(parsed.story || {}) },
          growth: { ...newGrowth(), ...(parsed.growth || {}) },
          settings: { ...this.data.settings, ...(parsed.settings || {}) },
        };
        this.fineSticks(parsed.settings);
        // Spinning the aim came with the somersault once. Whoever has done it still can.
        const has = this.data.limbs;
        if (has?.includes('flip') && !has.includes('whirl') && this.data.tutorialsSeen.includes('tut_whirl')) has.push('whirl');
        // Whoever found the arm when there was only one rope keeps all of it.
        if (has?.includes('rope') && !this.data.longArms) for (const id of ['rope2', 'rope3'] as const) if (!has.includes(id)) has.push(id);
        if (has) this.data.longArms = true;
        if (!parsed.story) this.keepRooms();
      } else {
        // Carry over controller/audio/shake preferences from v3 while starting fresh naked v5 progression.
        const legacyRaw = localStorage.getItem(LEGACY_V3_KEY);
        if (legacyRaw) {
          const legacy = JSON.parse(legacyRaw);
          if (legacy?.settings) {
            this.data.settings = { ...this.data.settings, ...legacy.settings };
            this.fineSticks(legacy.settings);
          }
        }
      }
    } catch {}
    slimeware.loadPersistentState(this.data);
  }

  /** The old sticks were all or nothing. Nobody chose that, so everybody gets the new ones, once. */
  private fineSticks(old?: { fine?: boolean }): void {
    if (old?.fine) return;
    Object.assign(this.data.settings, { padDeadzone: 7, touchTravel: 130, fine: true });
  }

  /** Everything from the beginning, with settings kept. The old save is put aside, see `bringBack`. `all` forgets the tips too. */
  startOver(all = false): void {
    this.save();
    try {
      localStorage.setItem(OLD_KEY, localStorage.getItem(SAVE_KEY) ?? '');
    } catch {
      return;
    }
    const { settings, tutorialsSeen } = this.data;
    this.data = { ...newSave(), settings, tutorialsSeen: all ? [] : tutorialsSeen };
    slimeware.loadPersistentState(this.data);
    this.save();
  }

  get hasOld(): boolean {
    try {
      return !!localStorage.getItem(OLD_KEY);
    } catch {
      return false;
    }
  }

  /** Changes places between the save that was put aside and this one, so nothing is ever lost. */
  bringBack(): void {
    this.save();
    try {
      const old = localStorage.getItem(OLD_KEY);
      if (!old) return;
      const now = localStorage.getItem(SAVE_KEY) ?? '';
      localStorage.setItem(OLD_KEY, now);
      try {
        localStorage.setItem(SAVE_KEY, old);
      } catch {
        // Half a change is worse than none: the disk is full, so everything goes back to where it was.
        localStorage.setItem(OLD_KEY, old);
        return;
      }
    } catch {
      return;
    }
    this.data = newSave();
    this.load();
  }

  /** From before the rooms were in the houses: whoever used a room still gets in. */
  private keepRooms(): void {
    const d = this.data;
    const weapons = d.unlockedImplants.filter((id) => id.startsWith('wpn_')).length;
    const more = d.unlockedImplants.length - NAKED_STARTER_UNLOCKED.length;
    const used: Partial<Record<BuildingId, boolean>> = {
      genelab: Object.keys(d.metaLevels).length > 0,
      forge: weapons > 1 || (d.implantLevels.wpn_pistol ?? 1) > 1,
      clinic: more > weapons - 1,
      pods: d.unlockedClasses.length > 1,
    };
    d.settlement = { ...d.settlement };
    for (const id of Object.keys(used) as BuildingId[]) if (used[id]) d.settlement[id] = Math.max(1, d.settlement[id] ?? 0);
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
    if(this.campaign)return;
    const swState = slimeware.exportPersistentState();
    this.data.foundBlueprints = swState.foundBlueprints;
    this.data.unlockedImplants = swState.unlockedImplants;
    this.data.equippedImplants = swState.equippedImplants;
    this.data.implantLevels = swState.implantLevels;
    try {
      const prev = localStorage.getItem(SAVE_KEY);
      if (prev && readableSave(prev)) localStorage.setItem(SAVE_BAK_KEY, prev);
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {}
  }

  getMetaLevel(id: string): number {
    return this.data.metaLevels[id] || 0;
  }

  getMetaCost(def: MetaUpgradeDef): number {
    return levelPrice(def.baseCostGold, def.costGrowth, this.getMetaLevel(def.id));
  }

  /** Everything this one grows from is there. */
  metaOpen(def: MetaUpgradeDef): boolean {
    return def.needs.every(([id, level]) => this.getMetaLevel(id) >= level);
  }

  /** Whether this great branch is the one that is on. */
  great(id: string): boolean {
    return this.data.great === id && this.getMetaLevel(id) > 0;
  }

  /** The tip that is on in a branch, or ''. */
  modeOf(branch: BranchId): string {
    const id = this.data.modes[branch];
    return id && this.getMetaLevel(id) > 0 ? id : '';
  }

  getBuildingLevel(id: BuildingId): number {
    return Math.min(BUILDING_MAX_LEVEL, this.data.settlement?.[id] || 0);
  }

  /** Total bonus from a building, in the unit its definition uses. */
  getBuildingBonus(id: BuildingId): number {
    return this.getBuildingLevel(id) * buildingDef(id).perLevel;
  }

  /** Gold left to pay for the next level, or null when there is none. */
  getBuildingCost(id: BuildingId): number | null {
    const full = buildingDef(id).costs[this.getBuildingLevel(id)];
    return full === undefined ? null : Math.max(1, full - (this.data.laid[id] ?? 0));
  }

  /** 0..1 how much of the next level is paid already. */
  getBuildingDone(id: BuildingId): number {
    const full = buildingDef(id).costs[this.getBuildingLevel(id)];
    return full === undefined ? 0 : Math.min(1, (this.data.laid[id] ?? 0) / full);
  }

  /** Everything in the purse goes into the walls. A level is finished with `upgradeBuilding`. */
  layGold(id: BuildingId): boolean {
    const cost = this.getBuildingCost(id);
    const gold = Math.floor(this.data.gold);
    if (cost === null || gold < 1 || gold >= cost) return false;
    this.data.gold -= gold;
    this.data.laid = { ...this.data.laid, [id]: (this.data.laid[id] ?? 0) + gold };
    this.save();
    return true;
  }

  upgradeBuilding(id: BuildingId): boolean {
    const cost = this.getBuildingCost(id);
    if (cost === null || this.data.gold < cost) return false;
    this.data.gold -= cost;
    this.data.settlement = { ...this.data.settlement, [id]: this.getBuildingLevel(id) + 1 };
    this.data.laid = { ...this.data.laid, [id]: 0 };
    this.save();
    return true;
  }

  /** Bio-tolerance every dive starts with. */
  baseSafeLoad(): number {
    return 100 + this.getMetaLevel('meta_chrome') * 10 + this.getBuildingBonus('clinic') + (this.great('gr_body') ? 60 : 0);
  }

  canAffordAnyLabUpgrade(): boolean {
    for (const m of META_UPGRADES) {
      if (this.getMetaLevel(m.id) < m.maxLevel && this.metaOpen(m) && this.data.gold >= this.getMetaCost(m)) return true;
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
