import { input } from '../input/InputManager';
import { sfx } from '../audio/AudioEngine';
import { saveStore } from '../rpg/Progression';
import { getPointingHandSvg } from '../rendering/MenuArtwork';

export type TutorialStepId =
  | 'tut_title_welcome'
  | 'tut_lab_move_jump'
  | 'tut_lab_fire_recoil'
  | 'tut_lab_dash'
  | 'tut_chest_wood'
  | 'tut_key_pickup'
  | 'tut_chest_locked'
  | 'tut_levelup_draft'
  | 'tut_outpost_station'
  | 'tut_gameover_to_lab'
  | 'tut_lab_meta_gold'
  | 'tut_lab_ripper_tab'
  | 'tut_shaft_grapple_slam'
  | 'tut_shaft_beetle'
  | 'tut_shaft_secret';

interface CoachStepDef {
  id: TutorialStepId;
  badge: string;
  accent: string;
  /** Optional CSS selector to point the animated Cyber-Hand & Spotlight Ring directly at! */
  targetSelector?: string;
  minDuration: number;
  maxDuration: number;
  svg: (c: string) => string;
  buildHtml: () => string;
}

const COACH_STEPS: Record<TutorialStepId, CoachStepDef> = {
  tut_title_welcome: {
    id: 'tut_title_welcome',
    badge: '👋 VÄLKOMMEN TILL ABYSSAL SLIME!',
    accent: '#2ef79f',
    targetSelector: '#btn-title-start',
    minDuration: 0.4,
    maxDuration: 30,
    svg: (c) => getPointingHandSvg(c),
    buildHtml: () =>
      `<b>Så funkar spelet:</b> Dyk nedåt i gruvschaktet innan Takkrossen hinner ikapp, samla <b>Guld 🪙, Nycklar 🗝 & Kistor 🧰</b> — och lås upp <b>Labb 9</b> efter ditt första dyk! Klicka här eller tryck <kbd>${input.glyph('jump')}</kbd> för att starta!`,
  },
  tut_lab_move_jump: {
    id: 'tut_lab_move_jump',
    badge: '🎓 STEG 1/3 • SUPER MARIO-FLIPSNURR PÅ FIENDER',
    accent: '#2ef79f',
    minDuration: 0.4,
    maxDuration: 20,
    svg: (c) => getPointingHandSvg(c),
    buildHtml: () =>
      `Styr med <kbd>${input.glyph('move')}</kbd> och hoppa i luckorna med <kbd>${input.glyph('jump')}</kbd>!<br/><span style="color:#a7f3d0;">Hoppa rakt på <b>fiendernas huvuden</b> (håll/tryck <kbd>${input.glyph('jump')}</kbd> vid träff för en 720° <b>Super Flipsnurr</b>)!</span>`,
  },
  tut_lab_fire_recoil: {
    id: 'tut_lab_fire_recoil',
    badge: '🎓 STEG 2/3 • ENKEL GRUVPISTOL → CYBER-VAPEN',
    accent: '#fb923c',
    minDuration: 0.4,
    maxDuration: 18,
    svg: (c) => getPointingHandSvg(c),
    buildHtml: () =>
      `Du startar helt naken med en <b>Enkel Gruvpistol Mk.1</b> på <kbd>${input.glyph('fire')}</kbd>! I Labb 9 trimmar du pistolen eller låser upp <b>Hagelgevär, Smart-Gun & Railgun</b>!`,
  },
  tut_lab_dash: {
    id: 'tut_lab_dash',
    badge: '🎓 STEG 3/3 • 360° VEKTOR-DASH',
    accent: '#38e8ff',
    minDuration: 0.4,
    maxDuration: 18,
    svg: (c) => getPointingHandSvg(c),
    buildHtml: () =>
      `Tryck <kbd>${input.glyph('dash')}</kbd> för att <b>Vector-Dasha</b> genom faror, lådor och kistor!`,
  },
  tut_chest_wood: {
    id: 'tut_chest_wood',
    badge: '🧰 TRÄKISTA UPPTÄCKT!',
    accent: '#fde047',
    minDuration: 0.5,
    maxDuration: 11,
    svg: (c) => getPointingHandSvg(c),
    buildHtml: () =>
      `Rulla in i, hoppa på eller skjut <b>Träkistan</b> (se pilen i schaktet!) så sprutar det ut <b>Guldmynt 🪙</b> som du behåller permanent även efter Game Over!`,
  },
  tut_key_pickup: {
    id: 'tut_key_pickup',
    badge: '🗝 GRUVNYCKEL HITTAD!',
    accent: '#fde047',
    minDuration: 0.5,
    maxDuration: 11,
    svg: (c) => getPointingHandSvg(c),
    buildHtml: () =>
      `Plocka upp <b>Gruvnyckeln 🗝</b>! Den behövs för att dyrka upp <b>Låsta Guldkistor</b> och <b>Cyber-Valvkistor</b> längre ner!`,
  },
  tut_chest_locked: {
    id: 'tut_chest_locked',
    badge: '🔒 LÅST SKATTKISTA!',
    accent: '#38e8ff',
    minDuration: 0.5,
    maxDuration: 12,
    svg: (c) => getPointingHandSvg(c),
    buildHtml: () =>
      `Den här kistan kräver <b>1 🗝 Nyckel</b>! <b>Guldkistor</b> ger Reliker + mycket Guld, och <b>Cyber-Kistor</b> låser upp <b>Permanenta Vapen-Ritningar 📜</b> till Ripperdoc i Labb 9!`,
  },
  tut_levelup_draft: {
    id: 'tut_levelup_draft',
    badge: '⚡ LEVEL-UP • VÄLJ 1 MUTATION!',
    accent: '#2ef79f',
    targetSelector: '#levelup-grid',
    minDuration: 0.5,
    maxDuration: 25,
    svg: (c) => getPointingHandSvg(c),
    buildHtml: () =>
      `När din XP fylls får du välja <b>1 av 3 mutationer</b> som gör dig starkare under detta dyk (<b style="color:#34f9a7;">▲ Grön text = Bättre stats</b>). Klicka på ett kort eller tryck <kbd>${input.glyph('jump')}</kbd>!`,
  },
  tut_outpost_station: {
    id: 'tut_outpost_station',
    badge: '🏕 SÄKER UTPOST-BRO!',
    accent: '#2ef79f',
    targetSelector: '#outpost-shop-grid',
    minDuration: 0.5,
    maxDuration: 25,
    svg: (c) => getPointingHandSvg(c),
    buildHtml: () =>
      `Takkrossen stannar vid Utposter! Här kan du använda dina <b>Run-Kristaller 💎</b> för att köpa <b>Läkning, Gruvnycklar 🗝 eller Reliker</b> innan du öppnar luckan och dyker vidare!`,
  },
  tut_gameover_to_lab: {
    id: 'tut_gameover_to_lab',
    badge: '🏥 LABB 9 UPPLÅST! (PERMANENT BAS)',
    accent: '#2ef79f',
    targetSelector: '#btn-go-lab',
    minDuration: 0.5,
    maxDuration: 30,
    svg: (c) => getPointingHandSvg(c),
    buildHtml: () =>
      `Du behåller allt ditt <b>Guld 🪙, Kärnskärvor Ω och Ritningar 📜</b>! Klicka på <b>TILL LABB 9</b> här för att bygga om Vex permanent så du kommer mycket djupare nästa runda!`,
  },
  tut_lab_meta_gold: {
    id: 'tut_lab_meta_gold',
    badge: '🧬 PERMANENT BIO-GENETIK & STOMP-DASH (GULD 🪙)',
    accent: '#facc15',
    targetSelector: '#lab-meta-grid',
    minDuration: 0.5,
    maxDuration: 25,
    svg: (c) => getPointingHandSvg(c),
    buildHtml: () =>
      `Lås upp <b>Stomp-Dash Krossare</b> (så du kan mosa spruckna golv!), <b>Elastiska Fjädersenor</b> för högre hopp, <b>Pistolsmedja</b> och mer HP! Kolla även <b>🦿 Ripperdoc</b> ovanför!`,
  },
  tut_lab_ripper_tab: {
    id: 'tut_lab_ripper_tab',
    badge: '🦿 RIPPERDOC KIRURGI & RITNINGAR 📜',
    accent: '#38e8ff',
    targetSelector: '#implant-list',
    minDuration: 0.5,
    maxDuration: 25,
    svg: (c) => getPointingHandSvg(c),
    buildHtml: () =>
      `Här opererar du in <b>permanenta Cyber-Vapen & Thrusters</b> som syns inuti Vex! Nya ritningar 📜 hittar du i <b>Cyber-Kistor</b> och hos <b>Bossar</b> (eller skannar fram för Guld).`,
  },
  tut_shaft_grapple_slam: {
    id: 'tut_shaft_grapple_slam',
    badge: '⚡ WHIP, STOMP-DASH & PARRY',
    accent: '#38e8ff',
    minDuration: 0.8,
    maxDuration: 12,
    svg: (c) => getPointingHandSvg(c),
    buildHtml: () =>
      `Svinga i taklyktor med <b>Whip</b> <kbd>${input.glyph('grapple')}</kbd>, lås upp <b>Stomp-Dash</b> <kbd>${input.glyph('slam')}</kbd> i Labb 9 för att mosa spröda golv, och reflektera skott med <b>Parry</b> <kbd>${input.glyph('chrono')}</kbd>!`,
  },
  tut_shaft_beetle: {
    id: 'tut_shaft_beetle',
    badge: '🛡 PANSRAD SKALBAGGE!',
    accent: '#ffbe3b',
    minDuration: 0.8,
    maxDuration: 12,
    svg: (c) => getPointingHandSvg(c),
    buildHtml: () =>
      `Hoppa inte rakt på ryggtaggarna! Landa tungt bredvid den eller använd <b>Meteor Slam</b> <kbd>${input.glyph('slam')}</kbd> för att välta den på rygg först!`,
  },
  tut_shaft_secret: {
    id: 'tut_shaft_secret',
    badge: '💥 HEMLIG VÄGGSPRICKA!',
    accent: '#2ef79f',
    minDuration: 0.8,
    maxDuration: 12,
    svg: (c) => getPointingHandSvg(c),
    buildHtml: () =>
      `Dasha <kbd>${input.glyph('dash')}</kbd> eller spräng TNT in i den <b>gröna sprickan i väggen</b> för att öppna hemliga skattrum!`,
  },
};

export class TutorialCoachManager {
  public activeStep: TutorialStepId | null = null;
  private timer = 0;
  private queue: TutorialStepId[] = [];
  private bubbleEl: HTMLElement | null = null;
  private iconEl: HTMLElement | null = null;
  private badgeEl: HTMLElement | null = null;
  private textEl: HTMLElement | null = null;
  private handFloatEl: HTMLElement | null = null;
  private highlightedTarget: HTMLElement | null = null;

  init(): void {
    this.bubbleEl = document.getElementById('coach-bubble');
    this.iconEl = document.getElementById('coach-icon');
    this.badgeEl = document.getElementById('coach-badge');
    this.textEl = document.getElementById('coach-text');
    this.handFloatEl = document.getElementById('coach-floating-hand');

    document.getElementById('btn-coach-ok')?.addEventListener('click', () => {
      this.completeCurrent(true);
    });

    input.onDeviceChange(() => {
      if (this.activeStep) this.refreshActiveContent();
    });
  }

  hasSeen(id: TutorialStepId): boolean {
    return saveStore.data.tutorialsSeen.includes(id);
  }

  tryTrigger(id: TutorialStepId): boolean {
    if (saveStore.data.settings.tutorialEnabled === false) return false;
    if (this.hasSeen(id) || this.activeStep === id || this.queue.includes(id)) return false;

    if (this.activeStep) {
      // UI modal tutorials take immediate priority over lingering background tips
      if (COACH_STEPS[id].targetSelector) {
        this.clearTargetHighlight();
        this.showStep(id);
        return true;
      }
      this.queue.push(id);
      return true;
    }
    this.showStep(id);
    return true;
  }

  private showStep(id: TutorialStepId): void {
    const def = COACH_STEPS[id];
    if (!def || !this.bubbleEl) return;
    this.activeStep = id;
    this.timer = 0;

    if (!saveStore.data.tutorialsSeen.includes(id)) {
      saveStore.data.tutorialsSeen.push(id);
      saveStore.save();
    }

    this.bubbleEl.style.setProperty('--coach-accent', def.accent);
    this.refreshActiveContent();
    this.bubbleEl.classList.add('show');
    sfx.playUiHover();
  }

  private clearTargetHighlight(): void {
    if (this.highlightedTarget) {
      this.highlightedTarget.classList.remove('coach-spotlight-target');
      this.highlightedTarget = null;
    }
    if (this.handFloatEl) {
      this.handFloatEl.style.display = 'none';
    }
  }

  refreshActiveContent(): void {
    if (!this.activeStep || !this.bubbleEl) return;
    const def = COACH_STEPS[this.activeStep];
    if (this.iconEl) this.iconEl.innerHTML = def.svg(def.accent);
    if (this.badgeEl) this.badgeEl.textContent = def.badge;
    if (this.textEl) this.textEl.innerHTML = def.buildHtml();

    this.clearTargetHighlight();
    if (def.targetSelector) {
      this.bubbleEl.classList.add('ui-anchored');
      const target = document.querySelector(def.targetSelector) as HTMLElement | null;
      const shell = document.getElementById('game-shell');
      if (target && shell && this.handFloatEl) {
        target.classList.add('coach-spotlight-target');
        this.highlightedTarget = target;
        const tr = target.getBoundingClientRect();
        const sr = shell.getBoundingClientRect();
        if (tr.width > 0 && tr.height > 0) {
          const hx = Math.max(24, Math.min(sr.width - 64, tr.left - sr.left + tr.width * 0.5 - 22));
          const hy = Math.max(18, Math.min(sr.height - 64, tr.bottom - sr.top + 4));
          this.handFloatEl.innerHTML = getPointingHandSvg(def.accent);
          this.handFloatEl.style.left = `${hx}px`;
          this.handFloatEl.style.top = `${hy}px`;
          this.handFloatEl.style.display = 'block';
        }
      }
    } else {
      this.bubbleEl.classList.remove('ui-anchored');
    }
  }

  completeIfActive(id: TutorialStepId, nextId?: TutorialStepId): void {
    if (this.activeStep === id && this.timer >= COACH_STEPS[id].minDuration) {
      this.completeCurrent(false);
      if (nextId) this.tryTrigger(nextId);
    } else if (nextId && this.hasSeen(id) && !this.hasSeen(nextId)) {
      this.tryTrigger(nextId);
    }
  }

  completeCurrent(playSound = false): void {
    if (!this.activeStep) return;
    this.activeStep = null;
    this.clearTargetHighlight();
    this.bubbleEl?.classList.remove('show', 'ui-anchored');
    if (playSound) sfx.playUiMove();
    if (this.queue.length > 0) {
      const next = this.queue.shift()!;
      this.showStep(next);
    }
  }

  resetAllTutorials(): void {
    saveStore.data.tutorialsSeen = [];
    saveStore.data.settings.tutorialEnabled = true;
    saveStore.save();
    this.queue = [];
    this.completeCurrent(false);
  }

  update(dt: number): void {
    if (!this.activeStep) return;
    const def = COACH_STEPS[this.activeStep];
    this.timer += dt;
    if (def.targetSelector && this.highlightedTarget) {
      // Keep floating hand tracked smoothly if modal animates in!
      const shell = document.getElementById('game-shell');
      if (shell && this.handFloatEl) {
        const tr = this.highlightedTarget.getBoundingClientRect();
        const sr = shell.getBoundingClientRect();
        if (tr.width > 0) {
          this.handFloatEl.style.left = `${Math.max(24, Math.min(sr.width - 64, tr.left - sr.left + tr.width * 0.5 - 22))}px`;
          this.handFloatEl.style.top = `${Math.max(18, Math.min(sr.height - 64, tr.bottom - sr.top + 4))}px`;
        }
      }
    }
    if (this.timer >= def.maxDuration) {
      this.completeCurrent(false);
    }
  }
}

export const coach = new TutorialCoachManager();
