import { input } from '../input/InputManager';
import { sfx } from '../audio/AudioEngine';
import { saveStore } from '../rpg/Progression';

export type TutorialStepId =
  | 'tut_lab_move_jump'
  | 'tut_lab_fire_recoil'
  | 'tut_lab_dash'
  | 'tut_lab_ripper_drop'
  | 'tut_menu_ripper'
  | 'tut_menu_skills'
  | 'tut_menu_shop'
  | 'tut_shaft_grapple_slam'
  | 'tut_shaft_beetle'
  | 'tut_shaft_secret';

interface CoachStepDef {
  id: TutorialStepId;
  badge: string;
  accent: string;
  placement: 'hud-bottom-left' | 'modal-top';
  minDuration: number;
  maxDuration: number;
  svg: (c: string) => string;
  buildHtml: () => string;
}

const COACH_STEPS: Record<TutorialStepId, CoachStepDef> = {
  tut_lab_move_jump: {
    id: 'tut_lab_move_jump',
    badge: '🎓 GUIDAD START 1/4 • HOPP & HURRICANE FLIP',
    accent: '#2ef79f',
    placement: 'hud-bottom-left',
    minDuration: 0.5,
    maxDuration: 22,
    svg: (c) => `<svg viewBox="0 0 56 56" width="46" height="46"><rect x="3" y="3" width="50" height="50" rx="12" fill="#071222" stroke="${c}" stroke-width="2.2"/><path d="M16,36 C16,24 22,19 28,19 C34,19 40,24 40,36 C40,42 35,45 28,45 C21,45 16,42 16,36 Z" fill="${c}" stroke="#fff" stroke-width="1.6"/><path d="M28,7 L22,14 H34 Z" fill="#fde047"/></svg>`,
    buildHtml: () =>
      `Rulla med <kbd>${input.glyph('move')}</kbd> och hoppa upp på <b>Holo-Drönaren</b> med <kbd>${input.glyph('jump')}</kbd>!<br/><span style="color:#a7f3d0;">Tips: Tryck <kbd>${input.glyph('jump')}</kbd> precis när du träffar en fiende uppifrån för en kritisk <b>HURRICANE FLIP</b>!</span>`,
  },
  tut_lab_fire_recoil: {
    id: 'tut_lab_fire_recoil',
    badge: '🎓 GUIDAD START 2/4 • 360° VAPEN & REKYL-HOPP',
    accent: '#fb923c',
    placement: 'hud-bottom-left',
    minDuration: 0.5,
    maxDuration: 22,
    svg: (c) => `<svg viewBox="0 0 56 56" width="46" height="46"><rect x="3" y="3" width="50" height="50" rx="12" fill="#071222" stroke="${c}" stroke-width="2.2"/><rect x="12" y="21" width="22" height="6" rx="2" fill="${c}"/><rect x="12" y="29" width="22" height="6" rx="2" fill="${c}"/><polygon points="36,19 47,14 43,28 47,41 36,36" fill="#fde047"/></svg>`,
    buildHtml: () =>
      `Avfyra ditt inbäddade <b>Cyber-Vapen</b> med <kbd>${input.glyph('fire')}</kbd>!<br/><span style="color:#fed7aa;">Siktar du nedåt i luften fungerar rekylen som <b>raketstövlar</b> och lyfter dig över avgrunder!</span>`,
  },
  tut_lab_dash: {
    id: 'tut_lab_dash',
    badge: '🎓 GUIDAD START 3/4 • 360° VEKTOR-DASH',
    accent: '#38e8ff',
    placement: 'hud-bottom-left',
    minDuration: 0.5,
    maxDuration: 22,
    svg: (c) => `<svg viewBox="0 0 56 56" width="46" height="46"><rect x="3" y="3" width="50" height="50" rx="12" fill="#071222" stroke="${c}" stroke-width="2.2"/><path d="M13,34 L36,18 M11,42 L28,30" stroke="${c}" stroke-width="3.4" stroke-linecap="round"/><polygon points="43,13 41,26 31,17" fill="#fff"/></svg>`,
    buildHtml: () =>
      `Tryck <kbd>${input.glyph('dash')}</kbd> medan du riktar <kbd>${input.glyph('move')}</kbd> för en blixtsnabb <b>360° Vector-Dash</b>! Du är kortvarigt osårbar och krossar lådor direkt.`,
  },
  tut_lab_ripper_drop: {
    id: 'tut_lab_ripper_drop',
    badge: '🎓 GUIDAD START 4/4 • RIPPERDOC & STÖRTLUCKAN',
    accent: '#c074ff',
    placement: 'hud-bottom-left',
    minDuration: 0.5,
    maxDuration: 26,
    svg: (c) => `<svg viewBox="0 0 56 56" width="46" height="46"><rect x="3" y="3" width="50" height="50" rx="12" fill="#071222" stroke="${c}" stroke-width="2.2"/><circle cx="28" cy="24" r="10" fill="none" stroke="#2ef79f" stroke-width="2.4"/><circle cx="28" cy="24" r="4" fill="${c}"/><path d="M18,40 H38 L28,48 Z" fill="#fde047"/></svg>`,
    buildHtml: () =>
      `Snyggt! Öppna <b>Ripperdoc Kaelens Röntgen-Stol</b> med <kbd>${input.glyph('interact')}</kbd> för att operera in nytt krom — eller öppna <b>Störtluckan</b> med <kbd>${input.glyph('retractBridge')}</kbd> för att dyka in i Schakt 9!`,
  },
  tut_menu_ripper: {
    id: 'tut_menu_ripper',
    badge: '🦿 RIPPERDOC-GUIDE • IMPLANTAT & FÄRGKODADE STATS',
    accent: '#2ef79f',
    placement: 'modal-top',
    minDuration: 1.0,
    maxDuration: 18,
    svg: (c) => `<svg viewBox="0 0 56 56" width="46" height="46"><rect x="3" y="3" width="50" height="50" rx="12" fill="#071222" stroke="${c}" stroke-width="2.2"/><path d="M15,35 L25,22 L32,29 L42,16" fill="none" stroke="${c}" stroke-width="3.4" stroke-linecap="round"/><circle cx="42" cy="16" r="4" fill="#fff"/></svg>`,
    buildHtml: () =>
      `Välj kroppszon och operera in eller trimma <b>MK.I–V</b>! <b style="color:#34f9a7;">▲ Grön text</b> = gör dina stats bättre. <b style="color:#ff5c7a;">▼ Röd text</b> = trade-off / högre Chrome-last (över 100 MW ger <b>Edgerunner Overclock</b>!). Byt flik med <kbd>${input.glyph('tabPrev')}</kbd>/<kbd>${input.glyph('tabNext')}</kbd>.`,
  },
  tut_menu_skills: {
    id: 'tut_menu_skills',
    badge: '🧬 DNA-GUIDE • 20 KONSTELLATIONS-MUTATIONER',
    accent: '#38e8ff',
    placement: 'modal-top',
    minDuration: 1.0,
    maxDuration: 16,
    svg: (c) => `<svg viewBox="0 0 56 56" width="46" height="46"><rect x="3" y="3" width="50" height="50" rx="12" fill="#071222" stroke="${c}" stroke-width="2.2"/><path d="M18,12 C38,19 18,37 38,44 M38,12 C18,19 38,37 18,44" fill="none" stroke="${c}" stroke-width="2.8"/></svg>`,
    buildHtml: () =>
      `Varje <b>Level-Up</b> och <b>Utpost-Bro</b> ger <b>Skill Points (SP)</b>! Navigera stjärnkartan med spak/mus och håll inne musknappen eller tryck <kbd>${input.device === 'kb' ? 'ENTER' : input.glyph('jump')}</kbd> på en lysande nod för att mutera!`,
  },
  tut_menu_shop: {
    id: 'tut_menu_shop',
    badge: '🔮 SYNERGI-GUIDE • RELIK-SMEDJA & SETBONUSAR',
    accent: '#e879f9',
    placement: 'modal-top',
    minDuration: 1.0,
    maxDuration: 16,
    svg: (c) => `<svg viewBox="0 0 56 56" width="46" height="46"><rect x="3" y="3" width="50" height="50" rx="12" fill="#071222" stroke="${c}" stroke-width="2.2"/><polygon points="28,10 43,23 37,44 19,44 13,23" fill="${c}" stroke="#fff" stroke-width="1.6"/></svg>`,
    buildHtml: () =>
      `Alla 45 Reliker har <b>2 Element-taggar</b> (t.ex. Blixt, Magma, Krono). Samlar du <b>2x</b> eller <b>4x</b> av samma tagg aktiveras massiva <b>Setbonusar</b> (som <i>Storm-Avatar</i> eller <i>Supernova</i>) automatiskt!`,
  },
  tut_shaft_grapple_slam: {
    id: 'tut_shaft_grapple_slam',
    badge: '⚡ SCHAKTGUIDE • WHIP, METEOR SLAM & PARRY',
    accent: '#38e8ff',
    placement: 'hud-bottom-left',
    minDuration: 1.2,
    maxDuration: 13,
    svg: (c) => `<svg viewBox="0 0 56 56" width="46" height="46"><rect x="3" y="3" width="50" height="50" rx="12" fill="#071222" stroke="${c}" stroke-width="2.2"/><path d="M14,42 Q26,20 42,14" fill="none" stroke="#2ef79f" stroke-width="3.2"/><circle cx="42" cy="14" r="4.5" fill="#fde047"/></svg>`,
    buildHtml: () =>
      `Svinga i taklyktor med <b>Sticky Whip</b> <kbd>${input.glyph('grapple')}</kbd>, krossa plattformar under dig med <b>Meteor Slam</b> <kbd>${input.glyph('slam')}</kbd>, och reflektera skott med <b>Chrono-Parry</b> <kbd>${input.glyph('chrono')}</kbd>!`,
  },
  tut_shaft_beetle: {
    id: 'tut_shaft_beetle',
    badge: '🛡 TAKTISK GUIDE • PANSRAD KRISTALLSKALBAGGE!',
    accent: '#ffbe3b',
    placement: 'hud-bottom-left',
    minDuration: 1.2,
    maxDuration: 12,
    svg: (c) => `<svg viewBox="0 0 56 56" width="46" height="46"><rect x="3" y="3" width="50" height="50" rx="12" fill="#071222" stroke="${c}" stroke-width="2.2"/><path d="M14,34 C14,20 42,20 42,34 Z" fill="#38e8ff" stroke="#fff" stroke-width="1.6"/><polygon points="21,21 24,13 27,21" fill="${c}"/><polygon points="29,21 32,13 35,21" fill="${c}"/></svg>`,
    buildHtml: () =>
      `Skalbaggar har <b>taggigt ryggpansar</b>! Hoppa inte rakt på ryggen — <b>landa tungt bredvid den</b>, kör <b>Meteor Slam</b> <kbd>${input.glyph('slam')}</kbd> eller spräng TNT för att välta den på rygg!`,
  },
  tut_shaft_secret: {
    id: 'tut_shaft_secret',
    badge: '💥 HEMLIGHET UPPTÄCKT • LYSANDE VÄGGSPRICKA!',
    accent: '#2ef79f',
    placement: 'hud-bottom-left',
    minDuration: 1.2,
    maxDuration: 12,
    svg: (c) => `<svg viewBox="0 0 56 56" width="46" height="46"><rect x="3" y="3" width="50" height="50" rx="12" fill="#071222" stroke="${c}" stroke-width="2.2"/><path d="M28,10 L21,24 L33,31 L24,46" fill="none" stroke="${c}" stroke-width="3.4" stroke-linecap="round"/></svg>`,
    buildHtml: () =>
      `Ser du den <b>grönt lysande sprickan</b> i bergväggen? <b>Vector-Dasha</b> <kbd>${input.glyph('dash')}</kbd> eller skjut <b>Railgun / TNT</b> in i sprickan för att öppna en hemlig Svartabörs-klinik eller ett Altare!`,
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

  init(): void {
    this.bubbleEl = document.getElementById('coach-bubble');
    this.iconEl = document.getElementById('coach-icon');
    this.badgeEl = document.getElementById('coach-badge');
    this.textEl = document.getElementById('coach-text');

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

  /** Triggers a guided holo-bubble ONLY the first time the player encounters this mechanic! */
  tryTrigger(id: TutorialStepId): boolean {
    if (!saveStore.data.settings.tutorialEnabled) return false;
    if (this.hasSeen(id) || this.activeStep === id || this.queue.includes(id)) return false;

    if (this.activeStep) {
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
    this.bubbleEl.classList.toggle('modal-pos', def.placement === 'modal-top');
    this.refreshActiveContent();
    this.bubbleEl.classList.add('show');
    sfx.playUiHover();
  }

  refreshActiveContent(): void {
    if (!this.activeStep) return;
    const def = COACH_STEPS[this.activeStep];
    if (this.iconEl) this.iconEl.innerHTML = def.svg(def.accent);
    if (this.badgeEl) this.badgeEl.textContent = def.badge;
    if (this.textEl) this.textEl.innerHTML = def.buildHtml();
  }

  /** Completes the active step (when player performs the taught action or clicks Dismiss) and advances queue! */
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
    this.bubbleEl?.classList.remove('show');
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
    this.activeStep = null;
    this.bubbleEl?.classList.remove('show');
  }

  update(dt: number): void {
    if (!this.activeStep) return;
    const def = COACH_STEPS[this.activeStep];
    this.timer += dt;
    if (this.timer >= def.maxDuration) {
      this.completeCurrent(false);
    }
  }
}

export const coach = new TutorialCoachManager();
