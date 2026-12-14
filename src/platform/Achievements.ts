import { sfx } from '../audio/AudioEngine';

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  icon: string;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'ach_chrome',    title: ' FÖRSTA KROMET',          desc: 'Operera in ett nytt Slimeware-implantat hos Ripperdoc Kaelen.', icon: '🦿' },
  { id: 'ach_overclock', title: 'EDGERUNNER OVERCLOCK',    desc: 'Överskrid 100 MW Bio-Tolerans med tungt krom!', icon: '⚡' },
  { id: 'ach_combo10',   title: 'ORKANENS ÖGA',            desc: 'Nå minst x10 i obruten Combo-kedja!', icon: '🌪' },
  { id: 'ach_combo25',   title: 'CYBER-LEGEND',            desc: 'Nå en gudomlig x25 Combo-kedja!', icon: '👑' },
  { id: 'ach_mitosis',   title: 'DUBBEL TRUBBEL',          desc: 'Klyv Vex i två skjutande kloner med Mitosis-Splitter.', icon: '🧬' },
  { id: 'ach_parasite',  title: 'KROPPSKAPARE',            desc: 'Kapa en fiende-mech inifrån med Parasite Hijack-Jack!', icon: '🔌' },
  { id: 'ach_secret',    title: 'SVARTABÖRS-KUND',         desc: 'Spräng upp en hemlig bergsvägg i schaktet.', icon: '💥' },
  { id: 'ach_parry',     title: 'SANDEVISTAN-REFLEX',      desc: 'Reflektera ett fiendeskott med Chrono-Parry [RB].', icon: '⏱' },
  { id: 'ach_boss1',     title: 'BORR-KROSSAREN',          desc: 'Besegra Borr-Väktaren MK-IV på 350 m.', icon: '⚙' },
  { id: 'ach_boss2',     title: 'NOLLPUNKT',               desc: 'Besegra Kryo-Matriarken i Frostvalven (800 m).', icon: '❄' },
  { id: 'ach_boss3',     title: 'SYRAKOKAREN',             desc: 'Besegra Alkemist-Kolossen i Syrasumpen (1 350 m).', icon: '🧪' },
  { id: 'ach_boss4',     title: 'SMÄLTPUNKT',              desc: 'Besegra Vulkan-Smeden i Magmasmedjan (1 950 m).', icon: '🔥' },
  { id: 'ach_boss5',     title: 'SPEGELBRYTAREN',          desc: 'Besegra Prisma-Serafen i Kristallkatedralen (2 550 m).', icon: '💎' },
  { id: 'ach_omega',     title: 'AVGRUNDENS KUNG',         desc: 'Förinta Slutbossen OVERSEER-9 OMEGA på 3 000 m!', icon: '🏆' },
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
    // Forward to Steamworks bridge if running inside Tauri/Steam wrapper!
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
      if (ti) ti.textContent = `ACHIEVEMENT UPPLÅST // ${next.title}`;
      if (de) de.textContent = next.desc;
      box.classList.add('show');
      sfx.playFeverFanfare();
      this.toastTimer = 4.2;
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
