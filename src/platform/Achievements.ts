import { sfx } from '../audio/AudioEngine';

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  icon: string;
}

/** ★ FULL 35 STEAM-READY ACHIEVEMENTS ROSTER ★ */
export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'ach_chrome',     title: 'FÖRSTA KROMET',          desc: 'Operera in ett Slimeware-implantat hos Ripperdoc Kaelen.', icon: '🦿' },
  { id: 'ach_mk5',        title: 'MIL-SPEC KIRURGI',       desc: 'Uppgradera valfritt Cyber-Implantat till maxnivån MK.V!', icon: '🔧' },
  { id: 'ach_overclock',  title: 'EDGERUNNER OVERCLOCK',   desc: 'Överskrid 100 MW Bio-Tolerans med tungt krom!', icon: '⚡' },
  { id: 'ach_maxchrome',  title: 'CYBERPSYKOS-GRÄNSEN',    desc: 'Nå över 135 MW aktiv Chrome Load i en run!', icon: '☣' },
  { id: 'ach_combo5',     title: 'DOPAMIN-GNISTA',         desc: 'Nå en x5 Combo-kedja i schaktet.', icon: '✨' },
  { id: 'ach_combo10',    title: 'ORKANENS ÖGA',           desc: 'Nå minst x10 i obruten Combo-kedja!', icon: '🌪' },
  { id: 'ach_combo18',    title: 'GUDOMLIG AKROBAT',       desc: 'Nå en x18 Combo-kedja!', icon: '🌟' },
  { id: 'ach_combo25',    title: 'CYBER-LEGEND',           desc: 'Nå en gudomlig x25 Combo-kedja!', icon: '👑' },
  { id: 'ach_fever',      title: 'ABYSSAL OVERDRIVE',      desc: 'Aktivera 2X Overdrive Fever för första gången!', icon: '🔥' },
  { id: 'ach_mitosis',    title: 'DUBBEL TRUBBEL',         desc: 'Klyv Vex i två skjutande kloner med Mitosis-Splitter.', icon: '🧬' },
  { id: 'ach_parasite',   title: 'KROPPSKAPARE',           desc: 'Kapa en fiende-mech inifrån med Parasite Hijack-Jack!', icon: '🔌' },
  { id: 'ach_katamari',   title: 'SKROT-STORM',            desc: 'Avfyra en full Skrot-Katamari splitterbomb [RB]!', icon: '⚙' },
  { id: 'ach_wavedash',   title: 'CELESTE- ARVET',         desc: 'Utför en 190% Hydraulisk Wave-Dash katapult!', icon: '🚀' },
  { id: 'ach_blink',      title: 'KVANT-SPRÅNG',           desc: 'Fas-teleportera med Blink-Warp Kondensatorn!', icon: '🔮' },
  { id: 'ach_railgun',    title: 'HYPERSTRÅLE',            desc: 'Avfyra Abyssal Railgun-Spolen i schaktet!', icon: '⚡' },
  { id: 'ach_graviton',   title: 'HÄNDELSEHORISONT',       desc: 'Sug ihop fiender med Bio-Graviton Mörsaren!', icon: '🕳' },
  { id: 'ach_parry',      title: 'SANDEVISTAN-REFLEX',     desc: 'Reflektera ett fiendeskott med Chrono-Parry [RB].', icon: '⏱' },
  { id: 'ach_meteor',     title: 'OBSIDIAN-METEOR',        desc: 'Krossa en plattform med Heavy Meteor Slam [B].', icon: '☄' },
  { id: 'ach_icebounce',  title: 'KRYO-SURFARE',           desc: 'Studsa i luften på ett avfyrat isklot från en Kryo-Turret!', icon: '❄' },
  { id: 'ach_beetleflip', title: 'SKALKNÄCKAREN',          desc: 'Vält och krossa en pansrad Kristallskalbagge!', icon: '🛡' },
  { id: 'ach_secret',     title: 'SVARTABÖRS-KUND',        desc: 'Spräng upp en hemlig bergsvägg i schaktet.', icon: '💥' },
  { id: 'ach_tntchain',   title: 'DEMOLERINGSEXPERT',      desc: 'Utlös en TNT-explosion i gruvschaktet.', icon: '🧨' },
  { id: 'ach_set4',       title: 'SYNERGI-ARKITEKT',       desc: 'Aktivera en 4x Tagg-Setbonus (t.ex. Storm-Avatar eller Supernova)!', icon: '🔗' },
  { id: 'ach_relics6',    title: 'RELIK-SAMLAREN',         desc: 'Bär minst 6 Synergi-Reliker under samma run!', icon: '🏺' },
  { id: 'ach_elite',      title: 'ELIT-JÄGARE',            desc: 'Besegra en muterad Elit-fiende i schaktet!', icon: '💀' },
  { id: 'ach_class2',     title: 'NY GENETIK',             desc: 'Lås upp en ny spelbar Slem-Art för Kärnskärvor!', icon: '🧪' },
  { id: 'ach_daily',      title: 'DAGENS DYKARE',          desc: 'Starta en globalt delad Daily Seeded Dive!', icon: '🌐' },
  { id: 'ach_depth1000',  title: 'KILOMETER-KLUBBEN',      desc: 'Nå 1 000 meters djup i en enda run!', icon: '⬇' },
  { id: 'ach_boss1',      title: 'BORR-KROSSAREN',         desc: 'Besegra Borr-Väktaren MK-IV på 350 m.', icon: '⚙' },
  { id: 'ach_boss2',      title: 'NOLLPUNKT',              desc: 'Besegra Kryo-Matriarken i Frostvalven (800 m).', icon: '❄' },
  { id: 'ach_boss3',      title: 'SYRAKOKAREN',            desc: 'Besegra Alkemist-Kolossen i Syrasumpen (1 350 m).', icon: '🧪' },
  { id: 'ach_boss4',      title: 'SMÄLTPUNKT',             desc: 'Besegra Vulkan-Smeden i Magmasmedjan (1 950 m).', icon: '🔥' },
  { id: 'ach_boss5',      title: 'SPEGELBRYTAREN',         desc: 'Besegra Prisma-Serafen i Kristallkatedralen (2 550 m).', icon: '💎' },
  { id: 'ach_omega',      title: 'AVGRUNDENS KUNG',        desc: 'Förinta Slutbossen OVERSEER-9 OMEGA på 3 000 m!', icon: '🏆' },
  { id: 'ach_heat1',      title: 'OVERDRIVE-VETERAN',      desc: 'Besegra Overseer-9 Omega med Overdrive Heat Protokoll aktivt!', icon: '👑' },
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
  private toastQueue: AchievementDef[] = [];
  private toastTimer = 0;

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
    this.toastQueue.push(def);
  }

  updateToast(dt: number): void {
    const box = document.getElementById('ach-toast');
    if (!box) return;
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) box.classList.remove('show');
      return;
    }
    if (this.toastQueue.length > 0) {
      const next = this.toastQueue.shift()!;
      const ic = document.getElementById('ach-icon');
      const ti = document.getElementById('ach-title');
      const de = document.getElementById('ach-desc');
      if (ic) ic.textContent = next.icon;
      if (ti) ti.textContent = `TROFÉ UPPLÅST (${this.unlocked.size}/35) // ${next.title}`;
      if (de) de.textContent = next.desc;
      box.classList.add('show');
      sfx.playFeverFanfare();
      this.toastTimer = 4.0;
    }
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
