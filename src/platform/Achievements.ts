export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  icon: string;
}

/** ★ FULL 35 STEAM-READY ACHIEVEMENTS ROSTER ★ */
export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'ach_chrome',     title: 'Första kromet',          desc: 'Operera in ditt första implantat', icon: '🦿' },
  { id: 'ach_mk5',        title: 'Mästerkirurgi',       desc: 'Trimma ett implantat till MK 5', icon: '🔧' },
  { id: 'ach_overclock',  title: 'Överklockad',   desc: 'Gå över 100 MW belastning', icon: '⚡' },
  { id: 'ach_maxchrome',  title: 'Gränslandet',    desc: 'Gå över 135 MW belastning', icon: '☣' },
  { id: 'ach_combo5',     title: 'Första gnistan',         desc: 'Nå combo x5', icon: '✨' },
  { id: 'ach_combo10',    title: 'Orkanens öga',           desc: 'Nå combo x10', icon: '🌪' },
  { id: 'ach_combo18',    title: 'Luftakrobat',       desc: 'Nå combo x18', icon: '🌟' },
  { id: 'ach_combo25',    title: 'Tyngdlös',           desc: 'Nå combo x25', icon: '👑' },
  { id: 'ach_fever',      title: 'Overdrive',      desc: 'Fyll Overdrive för första gången', icon: '🔥' },
  { id: 'ach_mitosis',    title: 'Dubbel trubbel',         desc: 'Dela Vex i två skjutande kloner', icon: '🧬' },
  { id: 'ach_parasite',   title: 'Kroppskapare',           desc: 'Kapa en fiende inifrån', icon: '🔌' },
  { id: 'ach_katamari',   title: 'Skrotstorm',            desc: 'Spräng en full skrotsköld', icon: '⚙' },
  { id: 'ach_wavedash',   title: 'Vågryttaren',         desc: 'Gör en wave-dash med katapulten', icon: '🚀' },
  { id: 'ach_blink',      title: 'Kvantsprång',           desc: 'Teleportera med blinkkondensatorn', icon: '🔮' },
  { id: 'ach_railgun',    title: 'Hyperstråle',            desc: 'Avfyra railgunen', icon: '⚡' },
  { id: 'ach_graviton',   title: 'Händelsehorisont',       desc: 'Dra ihop fiender med gravitonmörsaren', icon: '🕳' },
  { id: 'ach_parry',      title: 'Rätt i tiden',     desc: 'Parera ett fiendeskott', icon: '⏱' },
  { id: 'ach_meteor',     title: 'Fallande sten',        desc: 'Krossa en plattform med stomp-dash', icon: '☄' },
  { id: 'ach_icebounce',  title: 'Kryosurfare',           desc: 'Studsa i luften på ett isklot', icon: '❄' },
  { id: 'ach_beetleflip', title: 'Skalknäckaren',          desc: 'Vält och krossa en kristallskalbagge', icon: '🛡' },
  { id: 'ach_secret',     title: 'Svartabörskund',        desc: 'Spräng upp ett lönnrum i väggen', icon: '💥' },
  { id: 'ach_tntchain',   title: 'Demoleringsexpert',      desc: 'Få dynamit att explodera', icon: '🧨' },
  { id: 'ach_set4',       title: 'Synergiarkitekt',       desc: 'Aktivera en setbonus med fyra av samma element', icon: '🔗' },
  { id: 'ach_relics6',    title: 'Reliksamlaren',         desc: 'Bär sex reliker under samma dyk', icon: '🏺' },
  { id: 'ach_elite',      title: 'Elitjägare',            desc: 'Besegra en elitfiende', icon: '💀' },
  { id: 'ach_class2',     title: 'Ny genetik',             desc: 'Väck en ny art', icon: '🧪' },
  { id: 'ach_daily',      title: 'Dagens dykare',          desc: 'Starta dagens dyk', icon: '🌐' },
  { id: 'ach_depth1000',  title: 'Kilometerklubben',      desc: 'Nå 1 000 meter i ett enda dyk', icon: '⬇' },
  { id: 'ach_boss1',      title: 'Borrkrossaren',         desc: 'Besegra Borrväktaren på 350 m', icon: '⚙' },
  { id: 'ach_boss2',      title: 'Nollpunkt',              desc: 'Besegra Kryomatriarken på 800 m', icon: '❄' },
  { id: 'ach_boss3',      title: 'Syrakokaren',            desc: 'Besegra Alkemistkolossen på 1 350 m', icon: '🧪' },
  { id: 'ach_boss4',      title: 'Smältpunkt',             desc: 'Besegra Vulkansmeden på 1 950 m', icon: '🔥' },
  { id: 'ach_boss5',      title: 'Spegelbrytaren',         desc: 'Besegra Prismaserafen på 2 550 m', icon: '💎' },
  { id: 'ach_omega',      title: 'Avgrundens kung',        desc: 'Besegra Overseer-9 på 3 000 m', icon: '🏆' },
  { id: 'ach_heat1',      title: 'Veteranen',      desc: 'Besegra Overseer-9 med extra hetta', icon: '👑' },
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
