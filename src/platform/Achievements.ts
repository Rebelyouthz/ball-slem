import { tr } from '../i18n';

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
}

/** Every trophy, with the reward it pays once. */
export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'ach_chrome', title: tr`Första kromet`, desc: tr`Operera in ditt första implantat` },
  { id: 'ach_mk5', title: tr`Mästerkirurgi`, desc: tr`Trimma ett implantat till MK 5` },
  { id: 'ach_overclock', title: tr`Överklockad`, desc: tr`Gå över 100 MW belastning` },
  { id: 'ach_maxchrome', title: tr`Gränslandet`, desc: tr`Gå över 135 MW belastning` },
  { id: 'ach_combo5', title: tr`Första gnistan`, desc: tr`Nå combo x5` },
  { id: 'ach_combo10', title: tr`Orkanens öga`, desc: tr`Nå combo x10` },
  { id: 'ach_combo18', title: tr`Luftakrobat`, desc: tr`Nå combo x18` },
  { id: 'ach_combo25', title: tr`Tyngdlös`, desc: tr`Nå combo x25` },
  { id: 'ach_fever', title: 'Overdrive', desc: tr`Fyll Overdrive för första gången` },
  { id: 'ach_mitosis', title: tr`Dubbel trubbel`, desc: tr`Dela Vex i två skjutande kloner` },
  { id: 'ach_parasite', title: tr`Kroppskapare`, desc: tr`Kapa en fiende inifrån` },
  { id: 'ach_katamari', title: tr`Skrotstorm`, desc: tr`Spräng en full skrotsköld` },
  { id: 'ach_wavedash', title: tr`Vågryttaren`, desc: tr`Gör en wave-dash med katapulten` },
  { id: 'ach_blink', title: tr`Kvantsprång`, desc: tr`Teleportera med blinkkondensatorn` },
  { id: 'ach_railgun', title: tr`Hyperstråle`, desc: tr`Avfyra railgunen` },
  { id: 'ach_graviton', title: tr`Händelsehorisont`, desc: tr`Dra ihop fiender med gravitonmörsaren` },
  { id: 'ach_parry', title: tr`Rätt i tiden`, desc: tr`Parera ett fiendeskott` },
  { id: 'ach_whirl', title: tr`Karusellen`, desc: tr`Skjut åt alla håll i ett enda varv` },
  { id: 'ach_air3', title: tr`Tre i luften`, desc: tr`Landa tre trick på samma hopp` },
  { id: 'ach_top_trick', title: tr`Zonen`, desc: tr`Landa ett trick på högsta nivån` },
  { id: 'ach_meteor', title: tr`Fallande sten`, desc: tr`Krossa en plattform med ett markslag` },
  { id: 'ach_icebounce', title: tr`Kryosurfare`, desc: tr`Studsa i luften på ett isklot` },
  { id: 'ach_beetleflip', title: tr`Skalknäckaren`, desc: tr`Vält och krossa en kristallskalbagge` },
  { id: 'ach_secret', title: tr`Svartabörskund`, desc: tr`Spräng upp ett lönnrum i väggen` },
  { id: 'ach_tntchain', title: tr`Demoleringsexpert`, desc: tr`Få dynamit att explodera` },
  { id: 'ach_set4', title: tr`Synergiarkitekt`, desc: tr`Aktivera en setbonus med fyra av samma element` },
  { id: 'ach_relics6', title: tr`Reliksamlaren`, desc: tr`Bär sex reliker under samma dyk` },
  { id: 'ach_elite', title: tr`Elitjägare`, desc: tr`Besegra en elitfiende` },
  { id: 'ach_class2', title: tr`Ny genetik`, desc: tr`Väck en ny art` },
  { id: 'ach_daily', title: tr`Dagens dykare`, desc: tr`Starta dagens dyk` },
  { id: 'ach_depth1000', title: tr`Kilometerklubben`, desc: tr`Nå 1 000 meter i ett enda dyk` },
  { id: 'ach_arena', title: tr`Fälla för fällan`, desc: tr`Besegra en boss med dess egna maskiner` },
  { id: 'ach_boss1', title: tr`Borrkrossaren`, desc: tr`Besegra Borrväktaren på 350 m` },
  { id: 'ach_boss2', title: tr`Nollpunkt`, desc: tr`Besegra Kryomatriarken på 800 m` },
  { id: 'ach_boss3', title: tr`Syrakokaren`, desc: tr`Besegra Alkemistkolossen på 1 350 m` },
  { id: 'ach_boss4', title: tr`Smältpunkt`, desc: tr`Besegra Vulkansmeden på 1 950 m` },
  { id: 'ach_boss5', title: tr`Spegelbrytaren`, desc: tr`Besegra Prismaserafen på 2 550 m` },
  { id: 'ach_omega', title: tr`Avgrundens kung`, desc: tr`Besegra Overseer-9 på 3 000 m` },
  { id: 'ach_heat1', title: tr`Veteranen`, desc: tr`Besegra Overseer-9 med extra hetta` },
];

const ACH_KEY = 'abyssal_slime_achievements_v2';
const SUSPEND_KEY = 'abyssal_slime_suspended_run_v2';

export interface SuspendedRunSnapshot {
  seed: string;
  depth: number;
  score: number;
  kills: number;
  zoneIdx: number;
  nextCheckpointDepth: number;
  nextBossRosterIdx: number;
  level: number;
  xp: number;
  xpNext: number;
  sp: number;
  gems: number;
  keys?: number;
  /** IDs, not translated definitions. A paid choice survives closing the shop. */
  relicOffer?: string[];
  lives: number;
  hp: number;
  maxHp: number;
  unlockedSkills: string[];
  cards?: import('../rpg/Variants').CardState;
  meritGains?: Partial<import('../rpg/Profile').Merits>;
  train?: {waiting:number; stops:number};
  stuntLog?: import('../game/dive/Stunts').StuntLog;
  hardware?: {heads:number; landed:boolean; released:boolean; shots:number; urn:boolean; urnLeft?:number};
  mutations?: {reserve:boolean; huskZone:number; echo:boolean; jamZone?:number; rindUsed?:boolean; pressure?:string[];
    bait?: boolean;
    stitched?: boolean;
    parryLeft?: number;
    toll?:number;
    snapLeft?:number;
    pairHits?: import('../rpg/CardPairs').PairHits;
    tally?: {reeled:number; hits:number; volleys:number}};
  heart?: { grade: number; used: number; zone: number; shield: number };
  relics: string[];
  relicsBought?: number;
  lastDraftDepth?: number;
  toothPaid?: boolean;
  beacon?: 'idle' | 'ready' | 'spent';
  equippedSlimeware: Record<string, string>;
  slimewareLevels: Record<string, number>;
}

class AchievementAndSuspendManager {
  public unlocked = new Set<string>();
  /** The interface listens here to announce a new trophy. */
  onUnlock: (def: AchievementDef) => void = () => {};

  constructor() {
    try {
      const raw = JSON.parse(localStorage.getItem(ACH_KEY) || '[]');
      if (Array.isArray(raw)) raw.forEach((id) => this.unlocked.add(id));
    } catch {}
  }

  /** Nothing counts in the gym, least of all what One shows with his own hands. */
  hold = false;

  unlock(id: string): void {
    if (this.hold) return;
    if (this.unlocked.has(id)) return;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return;
    this.unlocked.add(id);
    try {
      localStorage.setItem(ACH_KEY, JSON.stringify([...this.unlocked]));
    } catch {}
    if ((window as any).__STEAM_BRIDGE__?.unlockAchievement) {
      (window as any).__STEAM_BRIDGE__.unlockAchievement(id);
    }
    this.onUnlock(def);
  }

  saveSuspendedRun(snap: SuspendedRunSnapshot): void {
    try {
      localStorage.setItem(SUSPEND_KEY, JSON.stringify(snap));
    } catch {}
  }

  loadSuspendedRun(): SuspendedRunSnapshot | null {
    try {
      const raw = localStorage.getItem(SUSPEND_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  clearSuspendedRun(): void {
    try {
      localStorage.removeItem(SUSPEND_KEY);
    } catch {}
  }
}

export const achievements = new AchievementAndSuspendManager();
