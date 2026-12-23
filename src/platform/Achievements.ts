export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
}

/** Every trophy, with the reward it pays once. */
export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'ach_chrome', title: 'Första kromet', desc: 'Operera in ditt första implantat' },
  { id: 'ach_mk5', title: 'Mästerkirurgi', desc: 'Trimma ett implantat till MK 5' },
  { id: 'ach_overclock', title: 'Överklockad', desc: 'Gå över 100 MW belastning' },
  { id: 'ach_maxchrome', title: 'Gränslandet', desc: 'Gå över 135 MW belastning' },
  { id: 'ach_combo5', title: 'Första gnistan', desc: 'Nå combo x5' },
  { id: 'ach_combo10', title: 'Orkanens öga', desc: 'Nå combo x10' },
  { id: 'ach_combo18', title: 'Luftakrobat', desc: 'Nå combo x18' },
  { id: 'ach_combo25', title: 'Tyngdlös', desc: 'Nå combo x25' },
  { id: 'ach_fever', title: 'Overdrive', desc: 'Fyll Overdrive för första gången' },
  { id: 'ach_mitosis', title: 'Dubbel trubbel', desc: 'Dela Vex i två skjutande kloner' },
  { id: 'ach_parasite', title: 'Kroppskapare', desc: 'Kapa en fiende inifrån' },
  { id: 'ach_katamari', title: 'Skrotstorm', desc: 'Spräng en full skrotsköld' },
  { id: 'ach_wavedash', title: 'Vågryttaren', desc: 'Gör en wave-dash med katapulten' },
  { id: 'ach_blink', title: 'Kvantsprång', desc: 'Teleportera med blinkkondensatorn' },
  { id: 'ach_railgun', title: 'Hyperstråle', desc: 'Avfyra railgunen' },
  { id: 'ach_graviton', title: 'Händelsehorisont', desc: 'Dra ihop fiender med gravitonmörsaren' },
  { id: 'ach_parry', title: 'Rätt i tiden', desc: 'Parera ett fiendeskott' },
  { id: 'ach_whirl', title: 'Karusellen', desc: 'Skjut åt alla håll i ett enda varv' },
  { id: 'ach_air3', title: 'Tre i luften', desc: 'Landa tre trick på samma hopp' },
  { id: 'ach_top_trick', title: 'Zonen', desc: 'Landa ett trick på högsta nivån' },
  { id: 'ach_meteor', title: 'Fallande sten', desc: 'Krossa en plattform med ett markslag' },
  { id: 'ach_icebounce', title: 'Kryosurfare', desc: 'Studsa i luften på ett isklot' },
  { id: 'ach_beetleflip', title: 'Skalknäckaren', desc: 'Vält och krossa en kristallskalbagge' },
  { id: 'ach_secret', title: 'Svartabörskund', desc: 'Spräng upp ett lönnrum i väggen' },
  { id: 'ach_tntchain', title: 'Demoleringsexpert', desc: 'Få dynamit att explodera' },
  { id: 'ach_set4', title: 'Synergiarkitekt', desc: 'Aktivera en setbonus med fyra av samma element' },
  { id: 'ach_relics6', title: 'Reliksamlaren', desc: 'Bär sex reliker under samma dyk' },
  { id: 'ach_elite', title: 'Elitjägare', desc: 'Besegra en elitfiende' },
  { id: 'ach_class2', title: 'Ny genetik', desc: 'Väck en ny art' },
  { id: 'ach_daily', title: 'Dagens dykare', desc: 'Starta dagens dyk' },
  { id: 'ach_depth1000', title: 'Kilometerklubben', desc: 'Nå 1 000 meter i ett enda dyk' },
  { id: 'ach_arena', title: 'Fälla för fällan', desc: 'Besegra en boss med dess egna maskiner' },
  { id: 'ach_boss1', title: 'Borrkrossaren', desc: 'Besegra Borrväktaren på 350 m' },
  { id: 'ach_boss2', title: 'Nollpunkt', desc: 'Besegra Kryomatriarken på 800 m' },
  { id: 'ach_boss3', title: 'Syrakokaren', desc: 'Besegra Alkemistkolossen på 1 350 m' },
  { id: 'ach_boss4', title: 'Smältpunkt', desc: 'Besegra Vulkansmeden på 1 950 m' },
  { id: 'ach_boss5', title: 'Spegelbrytaren', desc: 'Besegra Prismaserafen på 2 550 m' },
  { id: 'ach_omega', title: 'Avgrundens kung', desc: 'Besegra Overseer-9 på 3 000 m' },
  { id: 'ach_heat1', title: 'Veteranen', desc: 'Besegra Overseer-9 med extra hetta' },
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
  lives: number;
  hp: number;
  maxHp: number;
  unlockedSkills: string[];
  relics: string[];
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

  unlock(id: string): void {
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
