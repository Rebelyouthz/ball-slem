import { ZONES } from '../core/Constants';
import { bus, RewardShowcasePayload } from '../core/EventBus';
import { input } from '../input/InputManager';
import { sfx } from '../audio/AudioEngine';
import { cam } from '../rendering/Camera2D';
import {
  slimeware,
  SlimewareSlot,
  SLOT_LABELS,
  IMPLANT_CATALOG,
  RARITY_COLORS,
  ImplantDef,
} from '../slimeware/SlimewareSystem';
import {
  rpg,
  saveStore,
  SLIME_CLASSES,
  SKILL_NODES,
  SHOP_ITEMS,
  RELIC_CATALOG,
  TAG_SET_BONUSES,
  SkillNodeDef,
} from '../rpg/Progression';
import { GameSimulation } from '../game/GameSimulation';
import { achievements, ACHIEVEMENTS } from '../platform/Achievements';
import { ENEMY_INFO, EnemyType } from '../world/ChunkGenerator';
import { tr } from '../core/Localization';
import { coach } from './TutorialCoach';
import { ControllerProfileOverride } from '../input/InputManager';
import {
  renderStatLinesHtml,
  compareImplantStats,
  getSkillStatLines,
  getRelicStatLines,
  getShopStatLines,
  getClassStatLines,
  getGameLogoSvg,
  getSlotSvg,
  getImplantSvg,
  getSkillSvg,
  drawSkillNodeCanvasIcon,
  getRelicSvg,
  getShopSvg,
  getClassSvg,
  getEnemyPortraitDataUrl,
} from '../rendering/MenuArtwork';

const SLOTS_ORDER: SlimewareSlot[] = ['core', 'thrusters', 'weapon', 'membrane', 'optics', 'wetware'];

export type ModalTab = 'ripper' | 'skills' | 'shop' | 'bestiary' | 'stats';

export class UIController {
  private activeTab: ModalTab = 'ripper';
  private selectedSlotIdx = 1; // Default on Vector-Thrusters / Weapons!
  private selectedImplantIdx = 0;
  private selectedSkillIdx = 0;
  private selectedShopIdx = 0;
  private selectedDraftIdx = 0;
  private titleFocusIdx = 0; // 0..4 classes, 5: Start Run, 6: Daily Dive
  private pauseFocusIdx = 0;
  private commsTimer = 0;

  // Cached HUD DOM nodes (Zero-GC per frame!)
  private el: Record<string, HTMLElement> = {};
  private lastCache: Record<string, string | number> = {};

  // Canvases for Ripperdoc X-Ray, Skill Constellation & Dopamine Reward Showcase
  private xrayCanvas!: HTMLCanvasElement;
  private xrayCtx!: CanvasRenderingContext2D;
  private skCanvas!: HTMLCanvasElement;
  private skCtx!: CanvasRenderingContext2D;
  private rwCanvas!: HTMLCanvasElement;
  private rwCtx!: CanvasRenderingContext2D;
  private skHoverNode: SkillNodeDef | null = null;
  private skHoldNode: SkillNodeDef | null = null;
  private skHoldProgress = 0;
  private skTickCd = 0;

  // Dopamine Reward Showcase State
  private rewardOpen = false;
  private rewardTimer = 0;
  private rewardAccent = '#2ef79f';
  private prevModeBeforeReward: GameSimulation['mode'] = 'playing';
  private rwSparks: { x: number; y: number; vx: number; vy: number; r: number; col: string; life: number; max: number; rot: number; vr: number }[] = [];

  constructor(private sim: GameSimulation) {}

  init(): void {
    const ids = [
      'game-shell', 'hud', 'hp-fill', 'hp-text', 'plasma-fill', 'xp-fill', 'fever-fill',
      'lives-row', 'hud-lvl', 'hud-sp', 'hud-gems', 'hud-shards', 'hud-score',
      'hud-depth', 'hud-zone', 'hud-speed', 'fever-banner',
      'combo-box', 'combo-rank', 'combo-sub', 'combo-bar-fill', 'hud-kills', 'hud-maxcombo',
      'boss-bar-wrap', 'boss-title', 'boss-hp-fill',
      'comms-box', 'comms-avatar', 'comms-speaker', 'comms-text',
      'checkpoint-prompt', 'cp-title', 'cp-sub', 'btn-cp-ripper', 'btn-cp-drop', 'btn-cp-risk',
      'badge-thruster', 'badge-weapon', 'badge-wetware', 'badge-chrome',
      'btn-audio', 'btn-open-ripper', 'btn-pause',
      'title-screen', 'best-strip', 'class-strip', 'btn-title-resume', 'btn-title-start', 'btn-title-daily',
      'upgrade-modal', 'm-sp', 'm-gems', 'm-shards', 'm-lives',
      'view-ripper', 'view-skills', 'view-shop', 'view-bestiary', 'view-stats',
      'slot-pills', 'implant-list', 'chrome-load-txt', 'chrome-bar-fill',
      'sk-branch', 'sk-name', 'sk-desc', 'sk-cost', 'sk-req', 'sk-icon-box', 'sk-stats-box',
      'shop-grid', 'bestiary-content', 'rpg-stats-grid',
      'gameover-modal', 'go-title', 'go-desc', 'go-stats', 'btn-go-retry', 'btn-resume-pause', 'btn-go-endless',
      'title-crest-slot', 'modal-crest-slot', 'go-crest-slot', 'hud-device-pill', 'title-controls-grid',
      'reward-showcase', 'reward-card', 'rw-category', 'rw-art-halo', 'rw-icon-slot',
      'rw-title', 'rw-subtitle', 'rw-stats', 'btn-reward-ok',
    ];
    for (const id of ids) {
      const node = document.getElementById(id);
      if (node) this.el[id] = node;
    }

    const logoSvg = getGameLogoSvg();
    if (this.el['title-crest-slot']) this.el['title-crest-slot'].innerHTML = logoSvg;
    if (this.el['modal-crest-slot']) this.el['modal-crest-slot'].innerHTML = logoSvg.replace('width="66" height="66"', 'width="44" height="44"');
    if (this.el['go-crest-slot']) this.el['go-crest-slot'].innerHTML = logoSvg.replace('width="66" height="66"', 'width="54" height="54"');

    coach.init();

    this.xrayCanvas = document.getElementById('ripperXrayCanvas') as HTMLCanvasElement;
    this.xrayCtx = this.xrayCanvas.getContext('2d')!;
    this.skCanvas = document.getElementById('skillTreeCanvas') as HTMLCanvasElement;
    this.skCtx = this.skCanvas.getContext('2d')!;
    this.rwCanvas = document.getElementById('rewardFxCanvas') as HTMLCanvasElement;
    this.rwCtx = this.rwCanvas.getContext('2d')!;

    this.bindTouchControls();
    this.bindMouseEvents();
    this.bindEventBus();
    this.applySavedSettings();
    this.applyLanguage();
    this.renderTitleScreen();
    this.refreshDynamicGlyphs();
    input.onDeviceChange(() => this.refreshDynamicGlyphs());
  }

  private applyLanguage(): void {
    const lang = saveStore.data.settings.lang || 'sv';
    if (this.el['btn-title-start']) this.el['btn-title-start'].textContent = tr('startLab', lang);
    if (this.el['btn-title-daily']) this.el['btn-title-daily'].textContent = tr('dailyDive', lang);
    if (this.el['btn-cp-risk']) this.el['btn-cp-risk'].textContent = tr('riskDive', lang);
    if (this.el['btn-go-endless']) this.el['btn-go-endless'].textContent = tr('endlessContinue', lang);
    if (this.el['btn-go-retry']) this.el['btn-go-retry'].textContent = tr('newRunLab', lang);
    const tabMap: [string, string][] = [
      ['tab-ripper', `${tr('tabRipper', lang)} [LB/RB]`],
      ['tab-skills', tr('tabSkills', lang)],
      ['tab-shop', tr('tabShop', lang)],
      ['tab-bestiary', tr('tabBestiary', lang)],
      ['tab-stats', tr('tabSettings', lang)],
    ];
    for (const [id, label] of tabMap) {
      const el = document.getElementById(id);
      if (el) el.textContent = label;
    }
    this.refreshDynamicGlyphs();
  }

  private applySavedSettings(): void {
    const s = saveStore.data.settings;
    cam.shakeScale = s.shakeScale;
    cam.flashEnabled = s.flashEnabled;
    input.hapticsEnabled = s.hapticsEnabled;
    if (s.controllerProfile) {
      input.setProfileOverride(s.controllerProfile);
    }
  }

  private bindTouchControls(): void {
    const bind = (id: string, prop: keyof typeof input.touch, action?: any) => {
      const b = document.getElementById(id);
      if (!b) return;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        input.touch[prop] = true;
        if (action) input.queue(action);
      });
      const off = (e: Event) => {
        e.preventDefault();
        input.touch[prop] = false;
      };
      b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off);
      b.addEventListener('pointerleave', off);
    };
    bind('t-left', 'left');
    bind('t-right', 'right');
    bind('t-down', 'down', 'slam');
    bind('t-dash', 'dash', 'dash');
    bind('t-jump', 'jump', 'jump');
    bind('t-whip', 'grapple', 'grapple');
    bind('t-fire', 'fire', 'fire');
  }

  private bindMouseEvents(): void {
    this.el['btn-title-resume']?.addEventListener('click', () => this.resumeGameFromTitle());
    this.el['btn-title-start']?.addEventListener('click', () => this.startGameFromTitle(false));
    this.el['btn-title-daily']?.addEventListener('click', () => this.startGameFromTitle(true));
    this.el['btn-audio']?.addEventListener('click', () => {
      sfx.init();
      sfx.setMuted(!sfx.muted);
      this.el['btn-audio'].textContent = sfx.muted ? '🔇 Ljud: AV' : '🔊 Stereo: PÅ';
    });
    this.el['btn-open-ripper']?.addEventListener('click', () => this.openRipperModal('ripper'));
    this.el['btn-cp-ripper']?.addEventListener('click', () => this.openRipperModal('ripper'));
    this.el['btn-cp-drop']?.addEventListener('click', () => this.sim.retractBridgeAndDrop(false));
    this.el['btn-cp-risk']?.addEventListener('click', () => this.sim.retractBridgeAndDrop(true));
    this.el['btn-pause']?.addEventListener('click', () => this.togglePause());
    this.el['btn-go-retry']?.addEventListener('click', () => this.startGameFromTitle(false));
    this.el['btn-resume-pause']?.addEventListener('click', () => this.togglePause());
    this.el['btn-go-endless']?.addEventListener('click', () => this.continueEndlessMode());
    this.el['btn-reward-ok']?.addEventListener('click', () => this.dismissRewardShowcase());
    this.el['reward-showcase']?.addEventListener('click', (e) => {
      if (e.target === this.el['reward-showcase'] && this.rewardTimer > 0.22) {
        this.dismissRewardShowcase();
      }
    });

    document.getElementById('btn-close-modal')?.addEventListener('click', () => this.closeRipperModal());
    document.getElementById('tab-ripper')?.addEventListener('click', () => this.switchTab('ripper'));
    document.getElementById('tab-skills')?.addEventListener('click', () => this.switchTab('skills'));
    document.getElementById('tab-shop')?.addEventListener('click', () => this.switchTab('shop'));
    document.getElementById('tab-bestiary')?.addEventListener('click', () => this.switchTab('bestiary'));
    document.getElementById('tab-stats')?.addEventListener('click', () => this.switchTab('stats'));

    // Skill tree mouse pointer hold-to-unlock
    const getSkPos = (e: PointerEvent) => {
      const r = this.skCanvas.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) * (this.skCanvas.width / r.width),
        y: (e.clientY - r.top) * (this.skCanvas.height / r.height),
      };
    };
    this.skCanvas.addEventListener('pointermove', (e) => {
      const p = getSkPos(e);
      const found = SKILL_NODES.find((n) => Math.hypot(n.x - p.x, n.y - p.y) <= 24) || null;
      if (found) {
        this.selectedSkillIdx = SKILL_NODES.indexOf(found);
        this.skHoverNode = found;
        this.updateSkillSidebar(found);
      }
      if (this.skHoldNode && this.skHoldNode !== found) {
        this.skHoldNode = null;
        this.skHoldProgress = 0;
      }
    });
    this.skCanvas.addEventListener('pointerdown', (e) => {
      const p = getSkPos(e);
      const n = SKILL_NODES.find((nd) => Math.hypot(nd.x - p.x, nd.y - p.y) <= 24);
      if (n) {
        this.selectedSkillIdx = SKILL_NODES.indexOf(n);
        this.skHoverNode = n;
        this.updateSkillSidebar(n);
        if (this.canUnlockSkill(n)) {
          this.skHoldNode = n;
          this.skHoldProgress = 0;
        }
      }
    });
    window.addEventListener('pointerup', () => {
      this.skHoldNode = null;
      this.skHoldProgress = 0;
    });
  }

  private bindEventBus(): void {
    bus.on('hud:dirty', () => this.syncHUD());
    bus.on('slimeware:updated', () => {
      if (this.sim.mode === 'ripper') this.renderRipperLists();
      this.syncHUD();
    });
    bus.on('comms:show', ({ speaker, avatar, text, dur = 5.5, tone = 'kaelen' }) => {
      this.el['comms-speaker'].textContent = speaker;
      this.el['comms-avatar'].textContent = avatar;
      this.el['comms-text'].textContent = text;
      this.el['comms-box'].classList.add('show');
      this.commsTimer = dur;
      sfx.playVoiceComms(tone);
    });
    bus.on('boss:spawn', ({ name }) => {
      this.el['boss-title'].textContent = `⚠ ${name} — FAS 1`;
      this.el['boss-hp-fill'].style.width = '100%';
      this.el['boss-bar-wrap'].classList.add('show');
    });
    bus.on('boss:update', ({ hp, maxHp, phase }) => {
      if (this.sim.activeBoss) {
        this.el['boss-title'].textContent = `⚠ ${this.sim.activeBoss.name} — FAS ${phase}`;
      }
      this.el['boss-hp-fill'].style.width = `${Math.max(0, (hp / maxHp) * 100)}%`;
    });
    bus.on('boss:defeated', () => {
      this.el['boss-bar-wrap'].classList.remove('show');
    });
    bus.on('screen:changed', ({ top }) => {
      if (top === 'gameover') this.showGameOverModal('gameover');
      else if (top === 'victory') this.showGameOverModal('victory');
    });
    bus.on('combat:milestone', () => {
      const shell = this.el['game-shell'];
      if (shell) {
        shell.classList.remove('dopamine-surge');
        void shell.offsetWidth;
        shell.classList.add('dopamine-surge');
      }
    });
    bus.on('reward:claim', (payload) => this.showRewardShowcase(payload));
  }

  private refreshDynamicGlyphs(): void {
    const iKey = input.glyph('interact');
    const dKey = input.glyph('retractBridge');
    const pKey = input.glyph('pause');
    if (this.el['hud-device-pill']) this.el['hud-device-pill'].textContent = input.deviceLabel();
    this.el['game-shell']?.classList.toggle('kb-aiming', input.device === 'kb');
    if (this.el['btn-open-ripper']) this.el['btn-open-ripper'].textContent = `🦿 Ripperdoc [${iKey}]`;
    if (this.el['btn-pause']) this.el['btn-pause'].textContent = `⏸ Paus [${pKey}]`;
    if (this.el['btn-cp-ripper']) this.el['btn-cp-ripper'].textContent = `🦿 Ripperdoc & DNA [${iKey}]`;
    if (this.el['btn-cp-drop']) this.el['btn-cp-drop'].textContent = `Öppna Luckan! [${dKey}]`;
    const closeBtn = document.getElementById('btn-close-modal');
    if (closeBtn) closeBtn.textContent = `Stäng [${input.device === 'kb' ? 'ESC / E' : input.glyph('slam')}]`;

    // Live Dynamic Controls Cheat-Sheet on Title Screen (ROG Ally X / PS4 / iPega / KB+Mouse!)
    if (this.el['title-controls-grid']) {
      this.el['title-controls-grid'].innerHTML = `
        <div class="ctrl-item"><kbd>${input.glyph('move')}</kbd> <span style="color:#64748b;font-size:10px;">(${input.deviceLabel()})</span><br/>Rulla, Luftbromsa & Sikta 360°-Dash</div>
        <div class="ctrl-item"><kbd>${input.glyph('jump')}</kbd> & <kbd>${input.glyph('dash')}</kbd><br/>Hoppa / Hurricane Flip & <b>Kurvad Vector-Dash</b></div>
        <div class="ctrl-item"><kbd>${input.glyph('fire')}</kbd><br/>Skjut <b>Inbäddat Cyber-Vapen</b> (Rekyl-lyft!)</div>
        <div class="ctrl-item"><kbd>${input.glyph('grapple')}</kbd><br/><b>Sticky Grapple-Whip</b> & Parasite Mech-Kapning</div>
        <div class="ctrl-item"><kbd>${input.glyph('slam')}</kbd> & <kbd>${input.glyph('chrono')}</kbd><br/><b>Heavy Meteor Slam</b> & <b>Chrono-Parry / Katamari</b></div>
        <div class="ctrl-item"><kbd>${iKey}</kbd> & <kbd>${dKey}</kbd><br/><b>Ripperdoc Röntgen-Stol</b> & Öppna Störtluckan</div>`;
    }
  }

  /** Called every animation frame: handles 100% ROG Ally X / Gamepad Menu Navigation & smooth bars! */
  update(rawDt: number): void {
    achievements.updateToast(rawDt);
    coach.update(rawDt);
    if (this.commsTimer > 0) {
      this.commsTimer -= rawDt;
      if (this.commsTimer <= 0) this.el['comms-box'].classList.remove('show');
    }

    // ★ DOPAMINE REWARD SHOWCASE OVERLAY INTERCEPT ★
    if (this.rewardOpen) {
      this.updateRewardFxCanvas(rawDt);
      if (
        this.rewardTimer > 0.18 &&
        (input.consumePress('menuConfirm') ||
          input.consumePress('jump') ||
          input.consumePress('menuBack') ||
          input.consumePress('pause') ||
          input.consumePress('interact'))
      ) {
        this.dismissRewardShowcase();
      }
      return;
    }

    // Global Gameplay Shortcuts (ROG Ally X & Keyboard)
    if (this.sim.mode === 'playing') {
      if (input.consumePress('interact')) {
        this.openRipperModal('ripper');
        return;
      }
      if (
        (this.sim.checkpointPhase === 'active_bridge' || this.sim.checkpointPhase === 'lab_intro') &&
        input.consumePress('retractBridge')
      ) {
        this.sim.retractBridgeAndDrop(false);
        return;
      }
      if (input.consumePress('pause')) {
        this.togglePause();
        return;
      }
      this.updateSmoothHudBars();
      return;
    }

    // ================= 100% CONTROLLER NAVIGATION FOR TITLE SCREEN =================
    if (this.sim.mode === 'title') {
      if (input.consumePress('menuLeft')) {
        this.titleFocusIdx = Math.max(0, this.titleFocusIdx - 1);
        sfx.playUiMove();
        this.renderTitleScreen();
      } else if (input.consumePress('menuRight')) {
        this.titleFocusIdx = Math.min(6, this.titleFocusIdx + 1);
        sfx.playUiMove();
        this.renderTitleScreen();
      } else if (input.consumePress('menuDown')) {
        this.titleFocusIdx = this.titleFocusIdx < 5 ? 5 : 6;
        sfx.playUiMove();
        this.renderTitleScreen();
      } else if (input.consumePress('menuUp')) {
        if (this.titleFocusIdx >= 5) {
          this.titleFocusIdx = SLIME_CLASSES.findIndex((c) => c.id === saveStore.data.selectedClass);
          sfx.playUiMove();
          this.renderTitleScreen();
        }
      } else if (input.consumePress('menuConfirm')) {
        if (this.titleFocusIdx < 5) {
          this.selectOrUnlockClass(SLIME_CLASSES[this.titleFocusIdx].id);
          this.titleFocusIdx = 5;
          this.renderTitleScreen();
        } else if (this.titleFocusIdx === 5) {
          this.startGameFromTitle(false);
        } else {
          this.startGameFromTitle(true);
        }
      }
      return;
    }

    // ================= 100% CONTROLLER NAVIGATION FOR RIPPERDOC / DNA / SHOP =================
    if (this.sim.mode === 'ripper') {
      if (input.consumePress('menuBack') || input.consumePress('interact') || input.consumePress('pause')) {
        this.closeRipperModal();
        return;
      }
      const tabs: ModalTab[] = ['ripper', 'skills', 'shop', 'bestiary', 'stats'];
      if (input.consumePress('menuTabPrev')) {
        const idx = (tabs.indexOf(this.activeTab) - 1 + tabs.length) % tabs.length;
        this.switchTab(tabs[idx]);
        sfx.playUiMove();
      } else if (input.consumePress('menuTabNext')) {
        const idx = (tabs.indexOf(this.activeTab) + 1) % tabs.length;
        this.switchTab(tabs[idx]);
        sfx.playUiMove();
      }

      if (this.activeTab === 'ripper') {
        const slot = SLOTS_ORDER[this.selectedSlotIdx];
        const list = IMPLANT_CATALOG.filter((x) => x.slot === slot);
        if (input.consumePress('menuLeft')) {
          this.selectedSlotIdx = (this.selectedSlotIdx - 1 + SLOTS_ORDER.length) % SLOTS_ORDER.length;
          this.selectedImplantIdx = 0;
          sfx.playUiMove();
          this.renderRipperLists();
        } else if (input.consumePress('menuRight')) {
          this.selectedSlotIdx = (this.selectedSlotIdx + 1) % SLOTS_ORDER.length;
          this.selectedImplantIdx = 0;
          sfx.playUiMove();
          this.renderRipperLists();
        } else if (input.consumePress('menuUp')) {
          this.selectedImplantIdx = (this.selectedImplantIdx - 1 + list.length) % list.length;
          sfx.playUiMove();
          this.renderRipperLists();
        } else if (input.consumePress('menuDown')) {
          this.selectedImplantIdx = (this.selectedImplantIdx + 1) % list.length;
          sfx.playUiMove();
          this.renderRipperLists();
        } else if (input.consumePress('menuConfirm')) {
          const def = list[this.selectedImplantIdx];
          if (def) this.installOrUpgradeImplant(def);
        }
        this.renderRipperXrayCanvas();
      } else if (this.activeTab === 'skills') {
        // 4 rows x 5 cols constellation grid navigation with D-Pad / Stick!
        const row = Math.floor(this.selectedSkillIdx / 5);
        const col = this.selectedSkillIdx % 5;
        if (input.consumePress('menuLeft')) {
          this.selectedSkillIdx = row * 5 + Math.max(0, col - 1);
          sfx.playUiMove();
        } else if (input.consumePress('menuRight')) {
          this.selectedSkillIdx = row * 5 + Math.min(4, col + 1);
          sfx.playUiMove();
        } else if (input.consumePress('menuUp')) {
          this.selectedSkillIdx = Math.max(0, row - 1) * 5 + col;
          sfx.playUiMove();
        } else if (input.consumePress('menuDown')) {
          this.selectedSkillIdx = Math.min(3, row + 1) * 5 + col;
          sfx.playUiMove();
        }
        this.skHoverNode = SKILL_NODES[this.selectedSkillIdx];
        this.updateSkillSidebar(this.skHoverNode);
        if (input.consumePress('menuConfirm') && this.canUnlockSkill(this.skHoverNode)) {
          this.unlockSkillImmediate(this.skHoverNode);
        }
        this.renderSkillTreeCanvas(rawDt);
      } else if (this.activeTab === 'shop') {
        if (rpg.pendingRelicChoices.length > 0) {
          const n = rpg.pendingRelicChoices.length;
          if (input.consumePress('menuLeft') || input.consumePress('menuUp')) {
            this.selectedDraftIdx = (this.selectedDraftIdx - 1 + n) % n;
            sfx.playUiMove();
            this.renderShop();
          } else if (input.consumePress('menuRight') || input.consumePress('menuDown')) {
            this.selectedDraftIdx = (this.selectedDraftIdx + 1) % n;
            sfx.playUiMove();
            this.renderShop();
          } else if (input.consumePress('menuConfirm')) {
            const pick = rpg.pendingRelicChoices[this.selectedDraftIdx];
            if (pick) this.pickDraftRelic(pick.id);
          }
        } else {
          if (input.consumePress('menuLeft') || input.consumePress('menuUp')) {
            this.selectedShopIdx = (this.selectedShopIdx - 1 + SHOP_ITEMS.length) % SHOP_ITEMS.length;
            sfx.playUiMove();
            this.renderShop();
          } else if (input.consumePress('menuRight') || input.consumePress('menuDown')) {
            this.selectedShopIdx = (this.selectedShopIdx + 1) % SHOP_ITEMS.length;
            sfx.playUiMove();
            this.renderShop();
          } else if (input.consumePress('menuConfirm')) {
            this.buyShopItem(SHOP_ITEMS[this.selectedShopIdx].id);
          }
        }
      }
      return;
    }

    // ================= CONTROLLER NAVIGATION FOR PAUSE, VICTORY & GAME OVER =================
    if (this.sim.mode === 'paused' || this.sim.mode === 'gameover' || this.sim.mode === 'victory') {
      if (this.sim.mode === 'paused' && (input.consumePress('pause') || input.consumePress('menuBack'))) {
        this.togglePause();
        return;
      }
      if (input.consumePress('menuLeft') || input.consumePress('menuRight')) {
        this.pauseFocusIdx = this.pauseFocusIdx === 0 ? 1 : 0;
        sfx.playUiMove();
        this.updatePauseFocusHighlight();
      }
      if (input.consumePress('menuConfirm')) {
        if (this.sim.mode === 'paused' && this.pauseFocusIdx === 0) this.togglePause();
        else if (this.sim.mode === 'victory' && this.pauseFocusIdx === 0) this.continueEndlessMode();
        else this.startGameFromTitle(false);
      }
    }
  }

  private setDirtyText(id: string, val: string | number): void {
    if (this.lastCache[id] === val) return;
    this.lastCache[id] = val;
    const node = this.el[id];
    if (node) node.textContent = String(val);
  }

  private updateSmoothHudBars(): void {
    this.setDirtyText('hud-score', this.sim.displayedScore);
    this.setDirtyText('hud-depth', `${Math.floor(this.sim.depth)} m`);
    this.setDirtyText(
      'hud-speed',
      `Fart: ${Math.round(this.sim.scrollSpeed)} px/s • Nästa Utpost: ${this.sim.nextCheckpointDepth} m`
    );

    const pPct = `${Math.round((rpg.plasma / rpg.maxPlasma) * 100)}%`;
    if (this.lastCache['pPct'] !== pPct) {
      this.lastCache['pPct'] = pPct;
      this.el['plasma-fill'].style.width = pPct;
    }

    const fPct = `${Math.round(Math.min(100, rpg.fever))}%`;
    if (this.lastCache['fPct'] !== fPct) {
      this.lastCache['fPct'] = fPct;
      this.el['fever-fill'].style.width = fPct;
      this.el['fever-fill'].classList.toggle('max', rpg.feverTimer > 0);
      this.el['fever-banner'].classList.toggle('on', rpg.feverTimer > 0);
      this.el['game-shell'].classList.toggle('fever', rpg.feverTimer > 0);
    }

    if (this.sim.combo > 0) {
      this.el['combo-box'].classList.add('active');
      this.el['combo-box'].classList.toggle('rank-sss', this.sim.combo >= 15);
      const rk =
        this.sim.combo >= 15
          ? 'SSS CYBER-GUD!'
          : this.sim.combo >= 10
          ? 'SS BRUTAL!'
          : this.sim.combo >= 5
          ? 'S MÄSTARE!'
          : this.sim.combo >= 3
          ? 'A SNYGGT!'
          : 'B KEDJA!';
      this.setDirtyText('combo-rank', `${rk} x${this.sim.combo}`);
      const nextGoal =
        this.sim.combo < 5
          ? 'NÄSTA: x5 (+15💎)'
          : this.sim.combo < 10
          ? 'NÄSTA: x10 (+3 Ω)'
          : this.sim.combo < 18
          ? 'NÄSTA: x18 (+1 SP)'
          : 'NÄSTA: x25 (+1 LIV!)';
      this.setDirtyText('combo-sub', nextGoal);
      this.el['combo-bar-fill'].style.width = `${Math.min(
        100,
        (this.sim.comboTimer / rpg.getStats().comboDur) * 100
      )}%`;
    } else {
      this.el['combo-box'].classList.remove('active');
    }

    // Checkpoint / Lab 9 Bridge Banner visibility
    const showBridge =
      (this.sim.checkpointPhase === 'active_bridge' && this.sim.bridge.triggered) ||
      this.sim.checkpointPhase === 'lab_intro';
    this.el['checkpoint-prompt'].classList.toggle('show', showBridge);
    if (showBridge) {
      const isLab = this.sim.checkpointPhase === 'lab_intro';
      this.setDirtyText(
        'cp-title',
        isLab ? '🧪 LABB 9 // DR. KAELENS BIO-RIPPER-KLINIK' : '🦿 UTPOST-BRO SÄKRAD! (+1 Skill Point)'
      );
      this.setDirtyText(
        'cp-sub',
        isLab
          ? 'Testa ditt Cyber-Vapen & 360°-Dash här uppe, eller öppna Ripperdoc-stolen innan du dyker!'
          : 'Trimma Thrusters, byt Cyber-Vapen eller mutera DNA innan bron dras undan!'
      );
    }
  }

  syncHUD(): void {
    const hpPct = Math.max(0, Math.min(100, (rpg.hp / rpg.maxHp) * 100));
    this.el['hp-fill'].style.width = `${hpPct}%`;
    this.el['hp-fill'].classList.toggle('low', hpPct < 30);
    this.setDirtyText('hp-text', `${Math.ceil(rpg.hp)} / ${rpg.maxHp} HP`);
    this.el['xp-fill'].style.width = `${Math.min(100, (rpg.xp / rpg.xpNext) * 100)}%`;

    this.setDirtyText('lives-row', '❤'.repeat(Math.max(0, rpg.lives)));
    this.setDirtyText('hud-lvl', rpg.level);
    this.setDirtyText('hud-sp', rpg.sp);
    this.setDirtyText('hud-gems', rpg.gems);
    this.setDirtyText('hud-shards', saveStore.data.coreShards);
    this.setDirtyText('hud-zone', ZONES[this.sim.zoneIdx].name);
    this.setDirtyText('hud-kills', this.sim.kills);
    this.setDirtyText('hud-maxcombo', this.sim.maxCombo);

    // Bottom Active Slimeware Loadout Strip!
    const sw = slimeware.computeStats();
    const thr = slimeware.getEquipped('thrusters');
    const wpn = slimeware.getEquipped('weapon');
    const wet = slimeware.getEquipped('wetware');
    this.el['badge-thruster'].innerHTML = `<b>🚀 ${thr.name}</b>Hopp +${Math.round(
      (sw.jumpHeightMult - 1) * 100
    )}% • Dash +${Math.round((sw.dashLengthMult - 1) * 100)}%`;
    this.el['badge-weapon'].innerHTML = `<b>🔫 ${wpn.name} [${input.glyph('fire')}]</b>DPS x${sw.weaponDpsMult.toFixed(
      2
    )} • Whip [${input.glyph('grapple')}]`;
    this.el['badge-wetware'].innerHTML = `<b>🧬 ${wet.name}</b>Reliker: ${rpg.relics.length} aktiva`;
    this.el['badge-chrome'].innerHTML = `<b>⚡ CHROME: ${sw.chromeLoad}/${sw.maxSafeLoad} MW</b>${
      sw.overclockPct > 0 ? `OVERCLOCK +${Math.round(sw.overclockPct * 130)}% SKADA!` : 'Bio-Stabil'
    }`;
    this.el['badge-chrome'].classList.toggle('overclock', sw.overclockPct > 0);

    this.setDirtyText('m-sp', rpg.sp);
    this.setDirtyText('m-gems', rpg.gems);
    this.setDirtyText('m-shards', saveStore.data.coreShards);
    this.setDirtyText('m-lives', rpg.lives);
  }

  // ================= TITLE SCREEN & SLIME CLASS PICKER =================
  renderTitleScreen(): void {
    const d = saveStore.data;
    this.el['best-strip'].textContent = `REKORD: ${d.bestDepth} m  •  POÄNG: ${d.bestScore}  •  MAX COMBO: x${d.maxCombo}  •  Ω KÄRNSKÄRVOR: ${d.coreShards}`;

    this.el['class-strip'].innerHTML = SLIME_CLASSES.map((c, idx) => {
      const unlocked = d.unlockedClasses.includes(c.id);
      const selected = d.selectedClass === c.id;
      const focused = this.titleFocusIdx === idx;
      return `
        <div class="class-card ${selected ? 'selected' : ''} ${focused ? 'gp-focus' : ''}" data-cls="${c.id}">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:5px;">
            ${getClassSvg(c, 42)}
            <div>
              <div style="font-size:12px;font-weight:950;color:${c.color};">${c.name} ${selected ? '✓' : ''}</div>
              <div style="font-size:9.8px;color:#94a3b8;font-weight:800;">${c.title}</div>
            </div>
          </div>
          ${renderStatLinesHtml(getClassStatLines(c), true)}
          ${
            unlocked
              ? ''
              : `<div style="margin-top:6px;font-size:10px;font-weight:900;color:#ffbe3b;">🔒 Lås upp: ${c.unlockShards} Ω</div>`
          }
        </div>`;
    }).join('');

    this.el['class-strip'].querySelectorAll('.class-card').forEach((card) => {
      card.addEventListener('pointerenter', () => sfx.playUiHover());
      card.addEventListener('click', () => {
        const id = (card as HTMLElement).dataset.cls as any;
        this.selectOrUnlockClass(id);
        this.renderTitleScreen();
      });
    });

    this.el['btn-title-start'].classList.toggle('gp-focus', this.titleFocusIdx === 5);
    this.el['btn-title-daily'].classList.toggle('gp-focus', this.titleFocusIdx === 6);

    const snap = achievements.loadSuspendedRun();
    if (this.el['btn-title-resume']) {
      this.el['btn-title-resume'].style.display = snap ? 'inline-block' : 'none';
      if (snap) {
        this.el['btn-title-resume'].textContent = `▶ FORTSÄTT UTPOST (${Math.floor(snap.depth)} m)`;
      }
    }
  }

  private selectOrUnlockClass(id: any): void {
    const def = SLIME_CLASSES.find((c) => c.id === id);
    if (!def) return;
    if (!saveStore.data.unlockedClasses.includes(id)) {
      if (saveStore.data.coreShards >= def.unlockShards) {
        saveStore.data.coreShards -= def.unlockShards;
        saveStore.data.unlockedClasses.push(id);
        saveStore.data.selectedClass = id;
        saveStore.save();
        if (saveStore.data.unlockedClasses.length >= 2) achievements.unlock('ach_class2');
        sfx.init();
        this.showRewardShowcase({
          category: '🧪 NY SLEM-ART UPPLÅST',
          title: def.name,
          subtitle: `${def.title} • GENETISK ART`,
          svgHtml: getClassSvg(def, 96),
          accentColor: def.color,
          tier: 'iconic',
          stats: getClassStatLines(def),
        });
      } else {
        sfx.init();
        sfx.playHurt();
      }
      return;
    }
    saveStore.data.selectedClass = id;
    saveStore.save();
    sfx.init();
    sfx.playUiMove();
  }

  resumeGameFromTitle(): void {
    this.el['title-screen'].classList.remove('show');
    this.el['gameover-modal'].classList.remove('show');
    this.el['upgrade-modal'].classList.remove('show');
    this.el['hud'].style.display = 'flex';
    this.sim.resumeSuspendedRun();
    this.syncHUD();
  }

  startGameFromTitle(daily: boolean): void {
    this.el['title-screen'].classList.remove('show');
    this.el['gameover-modal'].classList.remove('show');
    this.el['upgrade-modal'].classList.remove('show');
    this.el['hud'].style.display = 'flex';
    this.sim.startRun(undefined, daily);
    this.syncHUD();
  }

  // ================= RIPPERDOC X-RAY CLINIC & UPGRADE MODAL =================
  openRipperModal(tab: ModalTab = 'ripper'): void {
    if (this.sim.mode === 'title' || this.sim.mode === 'gameover' || this.sim.mode === 'victory') return;
    coach.completeIfActive('tut_lab_ripper_drop');
    this.sim.mode = 'ripper';
    const targetTab = tab === 'ripper' && rpg.pendingRelicChoices.length > 0 ? 'shop' : tab;
    this.switchTab(targetTab);
    this.syncHUD();
    this.el['upgrade-modal'].classList.add('show');
  }

  closeRipperModal(): void {
    this.el['upgrade-modal'].classList.remove('show');
    if (coach.activeStep?.startsWith('tut_menu_')) coach.completeCurrent(false);
    if (this.sim.mode === 'ripper') this.sim.mode = 'playing';
    this.syncHUD();
  }

  switchTab(tab: ModalTab): void {
    this.activeTab = tab;
    if (coach.activeStep?.startsWith('tut_menu_')) coach.completeCurrent(false);
    (['ripper', 'skills', 'shop', 'bestiary', 'stats'] as const).forEach((t) => {
      if (this.el[`view-${t}`]) {
        this.el[`view-${t}`].style.display =
          t === tab ? (t === 'ripper' || t === 'skills' ? 'grid' : 'block') : 'none';
      }
      document.getElementById(`tab-${t}`)?.classList.toggle('active', t === tab);
    });
    if (tab === 'ripper') {
      this.renderRipperLists();
      this.renderRipperXrayCanvas();
      coach.tryTrigger('tut_menu_ripper');
    } else if (tab === 'skills') {
      this.skHoverNode = SKILL_NODES[this.selectedSkillIdx];
      this.updateSkillSidebar(this.skHoverNode);
      this.renderSkillTreeCanvas(0.016);
      coach.tryTrigger('tut_menu_skills');
    } else if (tab === 'shop') {
      this.renderShop();
      coach.tryTrigger('tut_menu_shop');
    } else if (tab === 'bestiary') {
      this.renderBestiaryAndAchievements();
    } else if (tab === 'stats') {
      this.renderStatsAndSettings();
    }
  }

  private renderRipperLists(): void {
    const activeSlot = SLOTS_ORDER[this.selectedSlotIdx];
    this.el['slot-pills'].innerHTML = SLOTS_ORDER.map((s, idx) => {
      const eq = slimeware.getEquipped(s);
      const meta = SLOT_LABELS[s];
      return `
        <button class="slot-pill ${idx === this.selectedSlotIdx ? 'active gp-focus' : ''}" data-sidx="${idx}" style="display:flex;align-items:center;gap:8px;">
          ${getSlotSvg(s, eq.color)}
          <div>
            <div>${meta.title}</div>
            <div style="font-size:10px;color:${eq.color};margin-top:1px;">${eq.name} (MK.${slimeware.getLevel(eq.id)})</div>
          </div>
        </button>`;
    }).join('');

    this.el['slot-pills'].querySelectorAll('.slot-pill').forEach((btn) => {
      btn.addEventListener('pointerenter', () => sfx.playUiHover());
      btn.addEventListener('click', () => {
        this.selectedSlotIdx = Number((btn as HTMLElement).dataset.sidx);
        this.selectedImplantIdx = 0;
        sfx.playUiMove();
        this.renderRipperLists();
      });
    });

    const list = IMPLANT_CATALOG.filter((x) => x.slot === activeSlot);
    if (this.selectedImplantIdx >= list.length) this.selectedImplantIdx = 0;

    this.el['implant-list'].innerHTML = list
      .map((imp, idx) => {
        const owned = slimeware.unlocked.has(imp.id);
        const equipped = slimeware.equipped[imp.slot] === imp.id;
        const lvl = slimeware.getLevel(imp.id);
        const upCost = slimeware.getUpgradeCost(imp.id);
        const rCol = RARITY_COLORS[imp.rarity];
        const btnLabel = !owned
          ? `OPERERA IN (${imp.costGems} 💎)`
          : !equipped
          ? 'MONTERA (ÄGD)'
          : lvl < 5
          ? `UPPGRADERA MK.${lvl + 1} (${upCost} 💎)`
          : 'MAXAD MK.V ✓';

        const statComparisonHtml = renderStatLinesHtml(compareImplantStats(imp));

        return `
        <div class="implant-card ${equipped ? 'equipped' : ''} ${idx === this.selectedImplantIdx ? 'gp-focus' : ''}" data-iidx="${idx}">
          <div class="card-with-art">
            <div class="card-art-box">${getImplantSvg(imp, 58)}</div>
            <div style="flex:1;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span style="font-size:14px;font-weight:950;color:${imp.color};">${imp.name} ${owned ? `(MK.${lvl})` : ''}</span>
                <span style="font-size:9.5px;padding:1px 7px;border-radius:99px;background:rgba(255,255,255,0.07);color:${rCol};font-weight:900;">${imp.rarity.toUpperCase()} • ${imp.chromeLoad} MW</span>
              </div>
              <div style="font-size:10.5px;font-weight:900;color:#ffbe3b;margin-top:2px;">${imp.tagline}</div>
              ${statComparisonHtml}
            </div>
          </div>
          <button class="btn-pill ${equipped && lvl < 5 ? 'warn' : 'accent'}" style="flex-shrink:0;">${btnLabel}</button>
        </div>`;
      })
      .join('');

    this.el['implant-list'].querySelectorAll('.implant-card').forEach((card) => {
      card.addEventListener('pointerenter', () => sfx.playUiHover());
      card.addEventListener('click', () => {
        const idx = Number((card as HTMLElement).dataset.iidx);
        this.selectedImplantIdx = idx;
        this.installOrUpgradeImplant(list[idx]);
      });
    });

    const sw = slimeware.computeStats();
    const pct = Math.min(100, (sw.chromeLoad / slimeware.maxHardCapLoad) * 100);
    this.el['chrome-bar-fill'].style.width = `${pct}%`;
    this.el['chrome-load-txt'].innerHTML =
      sw.overclockPct > 0
        ? `<span style="color:#f0abfc;">⚡ EDGERUNNER OVERCLOCK: ${sw.chromeLoad} / ${sw.maxSafeLoad} MW (+${Math.round(
            sw.overclockPct * 130
          )}% DPS & 2X Ω!)</span>`
        : `<span style="color:#2ef79f;">BIO-TOLERANS: ${sw.chromeLoad} / ${sw.maxSafeLoad} MW (Stabil — Max Overclock 150 MW)</span>`;
  }

  private installOrUpgradeImplant(def: ImplantDef): void {
    const isEquipped = slimeware.equipped[def.slot] === def.id;
    const wasOwned = slimeware.unlocked.has(def.id);
    // Capture exact Green/Red stat diffs BEFORE mutating equipped state so the Reward Screen displays what changed!
    const preDiffStats = compareImplantStats(def);
    let ok = false;
    let wasMkUpgrade = false;
    if (isEquipped && wasOwned) {
      const res = slimeware.upgradeImplant(def, rpg.gems);
      if (res.ok) {
        rpg.gems -= res.spent;
        ok = true;
        wasMkUpgrade = true;
        if (slimeware.getLevel(def.id) >= 5) achievements.unlock('ach_mk5');
      }
    } else {
      const res = slimeware.equipOrBuy(def, rpg.gems);
      if (res.ok) {
        rpg.gems -= res.spent;
        ok = true;
      }
    }
    if (ok) {
      achievements.unlock('ach_chrome');
      const sw = slimeware.computeStats();
      if (sw.overclockPct > 0) achievements.unlock('ach_overclock');
      if (sw.chromeLoad >= 135) achievements.unlock('ach_maxchrome');
      sfx.playRipperSurgery();
      input.rumble(0.65, 0.85, 160);
      const newLvl = slimeware.getLevel(def.id);

      // Show Dopamine Reward Showcase for new surgery purchase or MK upgrade!
      if (!wasOwned || wasMkUpgrade) {
        this.showRewardShowcase({
          category: wasMkUpgrade ? `⚡ SLIMEWARE TRIMMAD TILL MK.${newLvl}` : '🦿 NYTT SLIMEWARE OPERERAT',
          title: def.name,
          subtitle: `${def.rarity.toUpperCase()} • MK.${newLvl} • ${def.chromeLoad} MW`,
          svgHtml: getImplantSvg(def, 96),
          accentColor: def.color,
          tier: def.rarity === 'iconic' || newLvl === 5 ? 'iconic' : def.rarity === 'prototype' ? 'epic' : 'standard',
          stats: preDiffStats,
        });
      }
    } else {
      sfx.playHurt();
    }
    this.renderRipperLists();
    this.syncHUD();
  }

  /** Renders Live Cyberpunk X-Ray Slime Anatomy + 6-Axis Radar Stat Spider Graph! */
  private renderRipperXrayCanvas(): void {
    const c = this.xrayCanvas;
    const g = this.xrayCtx;
    const w = c.width;
    const h = c.height;
    const t = performance.now() * 0.002;
    const sw = slimeware.computeStats();

    g.clearRect(0, 0, w, h);

    // X-Ray Blueprint Grid
    g.strokeStyle = 'rgba(46,247,159,0.07)';
    g.lineWidth = 1;
    for (let x = 0; x < w; x += 24) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke();
    }
    for (let y = 0; y < h; y += 24) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
    }

    // Left Half: Translucent X-Ray Slime Body + 6 Anatomical Implant Pinpoints!
    const sx = 95;
    const sy = 138;
    const sr = 58;

    const halo = g.createRadialGradient(sx, sy, 10, sx, sy, sr * 1.45);
    halo.addColorStop(0, sw.overclockPct > 0 ? 'rgba(232,121,249,0.32)' : 'rgba(46,247,159,0.28)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = halo;
    g.beginPath(); g.arc(sx, sy, sr * 1.45, 0, Math.PI * 2); g.fill();

    g.strokeStyle = sw.overclockPct > 0 ? '#f0abfc' : '#2ef79f';
    g.lineWidth = 2.5;
    g.beginPath();
    for (let i = 0; i <= 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const r = sr + Math.sin(a * 4 + t * 3) * 2.8;
      if (i === 0) g.moveTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
      else g.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
    }
    g.closePath();
    g.fillStyle = 'rgba(16, 48, 42, 0.45)';
    g.fill();
    g.stroke();

    // 6 Anatomical Implant Nodes inside Vex X-Ray
    const nodeCoords: [number, number][] = [
      [sx, sy],             // 0: Core
      [sx - 34, sy + 28],   // 1: Thrusters
      [sx + 26, sy + 6],    // 2: Cyber-Weapon
      [sx, sy + 52],        // 3: Membrane
      [sx + 18, sy - 24],   // 4: Kiroshi Optics
      [sx - 26, sy - 20],   // 5: Wetware Splice
    ];
    nodeCoords.forEach(([nx, ny], idx) => {
      const slot = SLOTS_ORDER[idx];
      const imp = slimeware.getEquipped(slot);
      const active = idx === this.selectedSlotIdx;
      g.fillStyle = imp.color;
      g.beginPath();
      g.arc(nx, ny, active ? 8 + Math.sin(t * 6) * 2 : 5.5, 0, Math.PI * 2);
      g.fill();
      if (active) {
        g.strokeStyle = '#fff';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(nx, ny, 14, 0, Math.PI * 2);
        g.stroke();
      }
    });

    // Right Half: 6-Axis Radar Spider Graph of Live Tuned Physics & Combat!
    const rx = 232;
    const ry = 132;
    const rr = 62;
    const axes = [
      { lbl: 'HOPP', val: Math.min(1, sw.jumpHeightMult / 1.75) },
      { lbl: 'DASH', val: Math.min(1, sw.dashLengthMult / 1.85) },
      { lbl: 'DPS', val: Math.min(1, sw.weaponDpsMult / 2.1) },
      { lbl: 'REKYL', val: Math.min(1, sw.recoilLiftMult / 1.45) },
      { lbl: 'STYR', val: Math.min(1, sw.airControlMult / 1.6) },
      { lbl: 'CRIT', val: Math.min(1, sw.critChance / 0.65) },
    ];

    g.strokeStyle = 'rgba(148,163,184,0.25)';
    g.lineWidth = 1;
    for (const ring of [0.35, 0.7, 1.0]) {
      g.beginPath();
      axes.forEach((_, i) => {
        const a = -Math.PI / 2 + (i / 6) * Math.PI * 2;
        const px = rx + Math.cos(a) * rr * ring;
        const py = ry + Math.sin(a) * rr * ring;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      });
      g.closePath();
      g.stroke();
    }

    g.beginPath();
    axes.forEach((ax, i) => {
      const a = -Math.PI / 2 + (i / 6) * Math.PI * 2;
      const px = rx + Math.cos(a) * rr * Math.max(0.2, ax.val);
      const py = ry + Math.sin(a) * rr * Math.max(0.2, ax.val);
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    });
    g.closePath();
    g.fillStyle = 'rgba(56, 232, 255, 0.26)';
    g.fill();
    g.strokeStyle = '#38e8ff';
    g.lineWidth = 2.2;
    g.stroke();

    g.fillStyle = '#cbd5e1';
    g.font = '900 9.5px sans-serif';
    g.textAlign = 'center';
    axes.forEach((ax, i) => {
      const a = -Math.PI / 2 + (i / 6) * Math.PI * 2;
      g.fillText(ax.lbl, rx + Math.cos(a) * (rr + 15), ry + Math.sin(a) * (rr + 15) + 3);
    });

    // Live Tuned Telemetry Footer on X-Ray Screen
    const st = rpg.getStats();
    g.fillStyle = '#2ef79f';
    g.font = '900 10.5px sans-serif';
    g.textAlign = 'left';
    g.fillText(
      `HOPP: ${Math.round(st.jumpVel)} px/s  •  DASH: ${Math.round(st.dashSpeed * st.dashDuration)} px (${sw.thrusterMode.toUpperCase()})`,
      12,
      268
    );
    g.fillStyle = '#7dd3fc';
    g.fillText(
      `LUFTKONTROLL: ${Math.round(st.airControl * 100)}%  •  VAPEN-DPS: ${Math.round(st.weaponDmg / st.fireInterval)}`,
      12,
      284
    );
  }

  // ================= 20-NODE CONSTELLATION SKILL TREE =================
  private canUnlockSkill(n: SkillNodeDef): boolean {
    return !rpg.hasSkill(n.id) && rpg.sp >= n.cost && n.req.every((r) => rpg.hasSkill(r));
  }

  private updateSkillSidebar(n: SkillNodeDef): void {
    this.el['sk-branch'].textContent = n.branch;
    this.el['sk-name'].textContent = n.name;
    this.el['sk-name'].style.color = n.color;
    this.el['sk-desc'].textContent = n.desc;
    if (this.el['sk-icon-box']) {
      this.el['sk-icon-box'].innerHTML = getSkillSvg(n, 56);
    }
    if (this.el['sk-stats-box']) {
      this.el['sk-stats-box'].innerHTML = renderStatLinesHtml(getSkillStatLines(n));
    }
    this.el['sk-cost'].textContent = `Kostnad: ${n.cost} Skill Point(s)`;
    this.el['sk-req'].textContent = rpg.hasSkill(n.id)
      ? '✓ MUTATION AKTIV!'
      : this.canUnlockSkill(n)
      ? `● TRYCK [${input.device === 'kb' ? 'HÅLL MUS / ENTER' : 'A'}] FÖR ATT MUTERA!`
      : '🔒 Lås upp föregående nod / Kräver fler SP';
  }

  private unlockSkillImmediate(n: SkillNodeDef): void {
    rpg.sp -= n.cost;
    rpg.unlockedSkills.add(n.id);
    if (n.id === 'v1') {
      rpg.maxHp += 45;
      rpg.hp += 45;
    }
    if (n.id === 'v5') rpg.lives += 1;
    input.rumble(0.55, 0.8, 160);
    this.updateSkillSidebar(n);
    this.syncHUD();
    this.showRewardShowcase({
      category: '🧬 DNA-MUTATION UPPLÅST',
      title: n.name,
      subtitle: `${n.branch.toUpperCase()} • TIER ${n.id.slice(1)}`,
      svgHtml: getSkillSvg(n, 96),
      accentColor: n.color,
      tier: n.cost >= 3 ? 'iconic' : 'epic',
      stats: getSkillStatLines(n),
    });
  }

  private renderSkillTreeCanvas(dt: number): void {
    if (this.skHoldNode && this.canUnlockSkill(this.skHoldNode)) {
      this.skHoldProgress += dt / 0.48;
      this.skTickCd -= dt;
      if (this.skTickCd <= 0) {
        this.skTickCd = 0.07;
        sfx.playSkillTick(this.skHoldProgress);
      }
      if (this.skHoldProgress >= 1) {
        this.unlockSkillImmediate(this.skHoldNode);
        this.skHoldNode = null;
        this.skHoldProgress = 0;
      }
    }

    const skCtx = this.skCtx;
    const w = this.skCanvas.width;
    const h = this.skCanvas.height;
    skCtx.clearRect(0, 0, w, h);

    skCtx.strokeStyle = 'rgba(56,232,255,0.05)';
    skCtx.lineWidth = 1;
    for (let gx = 0; gx < w; gx += 32) {
      skCtx.beginPath(); skCtx.moveTo(gx, 0); skCtx.lineTo(gx, h); skCtx.stroke();
    }
    for (let gy = 0; gy < h; gy += 32) {
      skCtx.beginPath(); skCtx.moveTo(0, gy); skCtx.lineTo(w, gy); skCtx.stroke();
    }

    skCtx.font = '900 10px sans-serif';
    skCtx.fillStyle = 'rgba(255,255,255,0.38)';
    skCtx.fillText('KINETIK', 12, 76);
    skCtx.fillText('COMBO', 12, 172);
    skCtx.fillText('CYBER', 12, 270);
    skCtx.fillText('VITALITET', 12, 368);

    for (const n of SKILL_NODES) {
      for (const rid of n.req) {
        const par = SKILL_NODES.find((x) => x.id === rid)!;
        const lit = rpg.hasSkill(n.id) && rpg.hasSkill(par.id);
        const ready = rpg.hasSkill(par.id) && !rpg.hasSkill(n.id);
        skCtx.save();
        if (lit) {
          skCtx.strokeStyle = n.color;
          skCtx.lineWidth = 4.2;
          skCtx.beginPath(); skCtx.moveTo(par.x, par.y); skCtx.lineTo(n.x, n.y); skCtx.stroke();
        } else if (ready) {
          skCtx.strokeStyle = 'rgba(255,255,255,0.38)';
          skCtx.setLineDash([6, 6]);
          skCtx.lineWidth = 2.4;
          skCtx.beginPath(); skCtx.moveTo(par.x, par.y); skCtx.lineTo(n.x, n.y); skCtx.stroke();
        } else {
          skCtx.strokeStyle = 'rgba(255,255,255,0.1)';
          skCtx.lineWidth = 2;
          skCtx.beginPath(); skCtx.moveTo(par.x, par.y); skCtx.lineTo(n.x, n.y); skCtx.stroke();
        }
        skCtx.restore();
      }
    }

    const pulseT = performance.now() * 0.004;
    SKILL_NODES.forEach((n, idx) => {
      const owned = rpg.hasSkill(n.id);
      const avail = this.canUnlockSkill(n);
      const focused = idx === this.selectedSkillIdx;
      skCtx.save();
      skCtx.translate(n.x, n.y);

      if (owned || avail || focused) {
        const halo = skCtx.createRadialGradient(0, 0, 10, 0, 0, 34);
        halo.addColorStop(0, focused ? 'rgba(255,190,59,0.34)' : `${n.color}44`);
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        skCtx.fillStyle = halo;
        skCtx.beginPath();
        skCtx.arc(0, 0, 34, 0, Math.PI * 2);
        skCtx.fill();
      }

      // Hexagonal / Circular Cyberpunk Node Frame
      skCtx.fillStyle = owned ? n.color : avail ? '#15253d' : '#0a0f1a';
      skCtx.beginPath();
      skCtx.arc(0, 0, 22, 0, Math.PI * 2);
      skCtx.fill();
      skCtx.lineWidth = focused ? 3.6 : owned ? 3 : 2;
      skCtx.strokeStyle = focused ? '#ffbe3b' : owned ? '#ffffff' : avail ? n.color : '#334155';
      skCtx.stroke();

      if (avail && !owned) {
        const orbA = pulseT + idx;
        skCtx.fillStyle = n.color;
        skCtx.beginPath();
        skCtx.arc(Math.cos(orbA) * 25, Math.sin(orbA) * 25, 2.5, 0, Math.PI * 2);
        skCtx.fill();
      }

      if (this.skHoldNode === n && this.skHoldProgress > 0) {
        skCtx.strokeStyle = '#fff';
        skCtx.lineWidth = 5;
        skCtx.beginPath();
        skCtx.arc(0, 0, 28, -Math.PI / 2, -Math.PI / 2 + this.skHoldProgress * Math.PI * 2);
        skCtx.stroke();
      }

      // ★ BESPOKE VECTOR LOGO / ICON INSIDE EACH SKILL NODE ★
      drawSkillNodeCanvasIcon(skCtx, n, owned, avail);

      // Cost / Owned Pill Badge directly below node
      skCtx.fillStyle = owned ? '#052e16' : 'rgba(6, 11, 22, 0.92)';
      skCtx.strokeStyle = owned ? '#2ef79f' : avail ? n.color : '#334155';
      skCtx.lineWidth = 1.4;
      skCtx.beginPath();
      skCtx.roundRect(-19, 17, 38, 14, 6);
      skCtx.fill();
      skCtx.stroke();

      skCtx.fillStyle = owned ? '#2ef79f' : avail ? '#eef6ff' : '#64748b';
      skCtx.font = '900 9px sans-serif';
      skCtx.textAlign = 'center';
      skCtx.textBaseline = 'middle';
      skCtx.fillText(owned ? 'AKTIV ✓' : `${n.cost} SP`, 0, 24.5);
      skCtx.restore();
    });
  }

  // ================= SHOP, 3-CHOICE RELIC FORGE DRAFT, BESTIARY & SETTINGS =================
  private renderShop(): void {
    const lang = saveStore.data.settings.lang || 'sv';

    // 1. 3-Choice Relic Forge Draft Panel (if rolled from Shop or Boss!)
    let draftHtml = '';
    if (rpg.pendingRelicChoices.length > 0) {
      if (this.selectedDraftIdx >= rpg.pendingRelicChoices.length) this.selectedDraftIdx = 0;
      draftHtml = `
        <div class="draft-panel">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
            <span style="font-size:12.5px;font-weight:950;color:#e879f9;letter-spacing:1.2px;">${tr('relicDraftTitle', lang)}</span>
            <button class="btn-pill" id="btn-reroll-draft">${tr('rerollRelics', lang)}</button>
          </div>
          <div class="draft-grid">
            ${rpg.pendingRelicChoices
              .map(
                (r, idx) => `
              <div class="draft-card ${idx === this.selectedDraftIdx ? 'gp-focus' : ''}" data-rid="${r.id}">
                <div>
                  <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">
                    ${getRelicSvg(r, 52)}
                    <div>
                      <div style="font-size:13px;font-weight:950;color:${r.color};">${r.name}</div>
                      <div style="font-size:10px;font-weight:900;color:#fde68a;margin-top:2px;">[${r.tags[0]} • ${r.tags[1]}]</div>
                    </div>
                  </div>
                  ${renderStatLinesHtml(getRelicStatLines(r), true)}
                </div>
                <button class="btn-pill accent" style="margin-top:8px;width:100%;">CLAIM RELIK</button>
              </div>`
              )
              .join('')}
          </div>
        </div>`;
    }

    // 2. 6-Family Tag Synergy Set-Bonus Tracker (2x / 4x)
    const setStripHtml = `
      <div class="tag-set-strip">
        ${TAG_SET_BONUSES.map((tb) => {
          const cnt = rpg.countTag(tb.tag);
          const cls = cnt >= 4 ? 'tier4' : cnt >= 2 ? 'tier2' : '';
          return `
            <div class="tag-pill ${cls}">
              <div style="display:flex;justify-content:space-between;font-weight:950;color:${tb.color};">
                <span>${tb.tag.toUpperCase()}</span>
                <span>${cnt} / 4</span>
              </div>
              <div style="color:${cnt >= 2 ? '#eef6ff' : '#64748b'};font-size:9.8px;">${tb.tier2}</div>
              <div style="color:${cnt >= 4 ? '#fde047' : '#64748b'};font-size:9.8px;">${tb.tier4}</div>
            </div>`;
        }).join('')}
      </div>`;

    // 3. Active Relics Badge List (with Mini Relic Logos!)
    const relicHtml =
      rpg.relics.length === 0
        ? '<div style="font-size:12px;color:#8298ba;margin-bottom:8px;">Inga Synergi-Reliker ännu — krossa Bossar, Altare eller öppna Relik-Smedjan nedan! (45 Reliker i katalogen)</div>'
        : `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">${rpg.relics
            .map((id) => {
              const r = RELIC_CATALOG.find((x) => x.id === id);
              if (!r) return '';
              return `<span style="display:inline-flex;align-items:center;gap:6px;font-size:11px;padding:4px 9px;border-radius:8px;background:rgba(255,255,255,0.06);border:1px solid ${r.color};color:#fff;" title="${r.desc}">${getRelicSvg(r, 22)} <b>${r.name}</b> [${r.tags.join('•')}]</span>`;
            })
            .join('')}</div>`;

    this.el['shop-grid'].innerHTML =
      draftHtml +
      setStripHtml +
      `<div style="grid-column:1/-1;">${relicHtml}</div>` +
      SHOP_ITEMS.map(
        (item, idx) => `
      <div class="shop-card ${rpg.pendingRelicChoices.length === 0 && idx === this.selectedShopIdx ? 'gp-focus' : ''}" data-shid="${item.id}">
        <div class="card-with-art">
          <div class="card-art-box">${getShopSvg(item.id, 50)}</div>
          <div>
            <h4>${item.title}</h4>
            ${renderStatLinesHtml(getShopStatLines(item), true)}
          </div>
        </div>
        <button class="btn-pill ${rpg.gems >= item.cost ? 'accent' : ''}" style="flex-shrink:0;">${item.cost} 💎</button>
      </div>`
      ).join('');

    this.el['shop-grid'].querySelectorAll('.draft-card').forEach((card) => {
      card.addEventListener('pointerenter', () => sfx.playUiHover());
      card.addEventListener('click', () => {
        const rid = (card as HTMLElement).dataset.rid!;
        this.pickDraftRelic(rid);
      });
    });

    document.getElementById('btn-reroll-draft')?.addEventListener('click', () => {
      if (rpg.gems < 10) {
        sfx.playHurt();
        return;
      }
      rpg.gems -= 10;
      rpg.rollRelicDraftChoices(3);
      sfx.playUiMove();
      this.renderShop();
      this.syncHUD();
    });

    this.el['shop-grid'].querySelectorAll('.shop-card').forEach((c) => {
      c.addEventListener('pointerenter', () => sfx.playUiHover());
      c.addEventListener('click', () => this.buyShopItem((c as HTMLElement).dataset.shid!));
    });
  }

  private pickDraftRelic(id: string): void {
    const def = RELIC_CATALOG.find((r) => r.id === id);
    const preStats = def ? getRelicStatLines(def) : [];
    const picked = rpg.pickRelicFromDraft(id);
    if (!picked) return;
    if (rpg.relics.length >= 6) achievements.unlock('ach_relics6');
    let hitSet4 = false;
    for (const tb of TAG_SET_BONUSES) {
      if (rpg.countTag(tb.tag) >= 4) {
        achievements.unlock('ach_set4');
        hitSet4 = true;
      }
    }
    input.rumble(0.6, 0.85, 160);
    this.renderShop();
    this.syncHUD();
    this.showRewardShowcase({
      category: hitSet4 ? '👑 4X SETBONUS & RELIK CLAIMAD!' : '🔮 SYNERGI-RELIK CLAIMAD',
      title: picked.name,
      subtitle: `[${picked.tags[0].toUpperCase()} • ${picked.tags[1].toUpperCase()}] • AKTIV RELIK #${rpg.relics.length}`,
      svgHtml: getRelicSvg(picked, 96),
      accentColor: picked.color,
      tier: hitSet4 ? 'iconic' : 'epic',
      stats: preStats,
    });
  }

  private buyShopItem(id: string): void {
    const item = SHOP_ITEMS.find((i) => i.id === id);
    if (!item || rpg.gems < item.cost) {
      sfx.playHurt();
      return;
    }
    const preShopStats = getShopStatLines(item);
    rpg.gems -= item.cost;
    if (id === 'heal') {
      rpg.hp = rpg.maxHp;
      slimeware.overheat = 0;
    } else if (id === 'life') rpg.lives++;
    else if (id === 'sp') rpg.sp++;
    else if (id === 'draft' || id === 'relic') {
      rpg.rollRelicDraftChoices(3);
      this.selectedDraftIdx = 0;
      sfx.playSkillUnlock();
      this.renderShop();
      this.syncHUD();
      return;
    } else if (id === 'cap') rpg.bonusSafeLoad += 15;
    else if (id === 'plasma') {
      rpg.plasma = rpg.maxPlasma;
      rpg.fever = 100;
      rpg.feverTimer = 7.4;
    }
    this.renderShop();
    this.syncHUD();
    this.showRewardShowcase({
      category: '💎 GRUVBUTIK UPPGRADERING',
      title: item.title,
      subtitle: 'OMEDELBAR BIO-CYBER FÖRSTÄRKNING',
      svgHtml: getShopSvg(item.id, 96),
      accentColor: id === 'life' ? '#ff3358' : id === 'plasma' ? '#fb923c' : '#2ef79f',
      tier: id === 'life' || id === 'sp' ? 'epic' : 'standard',
      stats: preShopStats,
    });
  }

  private renderBestiaryAndAchievements(): void {
    const best = saveStore.data.bestiary;
    const enemyKeys = Object.keys(ENEMY_INFO) as EnemyType[];
    const seenCount = enemyKeys.filter((k) => (best[k] || 0) > 0).length;

    const bestHtml = `
      <div class="bestiary-section-title">👾 BESTIARIUM — TAKTISK FIENDEKATALOG (${seenCount} / ${enemyKeys.length} UPPTÄCKTA)</div>
      <div class="bestiary-grid">
        ${enemyKeys
          .map((k) => {
            const info = ENEMY_INFO[k];
            const kills = best[k] || 0;
            const portraitUrl = getEnemyPortraitDataUrl(k);
            return `
              <div class="bestiary-card ${kills > 0 ? 'seen' : ''}" style="display:flex;gap:10px;align-items:center;">
                <img class="bestiary-portrait" src="${portraitUrl}" alt="${info.name}" style="${kills > 0 ? '' : 'filter:grayscale(1) brightness(0.45);'}" />
                <div style="flex:1;">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <b style="color:${kills > 0 ? '#2ef79f' : '#94a3b8'};font-size:12px;">${info.name}</b>
                    <span style="font-size:10px;color:#38e8ff;font-weight:900;">${kills} kills</span>
                  </div>
                  <div style="color:#fbbf24;font-size:10px;margin:2px 0;">${info.role}</div>
                  <div style="color:#cbd5e1;font-size:10.5px;">Motdrag: ${info.counter}</div>
                </div>
              </div>`;
          })
          .join('')}
      </div>`;

    const unlockedCount = ACHIEVEMENTS.filter((a) => achievements.unlocked.has(a.id)).length;
    const achHtml = `
      <div class="bestiary-section-title">🏆 STEAM-TROFÉER (${unlockedCount} / ${ACHIEVEMENTS.length} UPPLÅSTA)</div>
      <div class="ach-grid">
        ${ACHIEVEMENTS.map((a) => {
          const ok = achievements.unlocked.has(a.id);
          return `
            <div class="ach-card ${ok ? 'unlocked' : ''}">
              <div style="font-size:20px;line-height:1;">${a.icon}</div>
              <div>
                <div style="font-size:11px;font-weight:950;color:${ok ? '#ffbe3b' : '#94a3b8'};">${a.title} ${ok ? '✓' : ''}</div>
                <div style="font-size:10px;color:#cbd5e1;line-height:1.3;margin-top:2px;">${a.desc}</div>
              </div>
            </div>`;
        }).join('')}
      </div>`;

    if (this.el['bestiary-content']) {
      this.el['bestiary-content'].innerHTML = bestHtml + achHtml;
    }
  }

  private renderStatsAndSettings(): void {
    const s = rpg.getStats();
    const set = saveStore.data.settings;
    const heat = saveStore.data.activeHeatLevel || 0;
    const lang = set.lang || 'sv';

    const fmtBoost = (curr: number, base: number, suffix: string): string => {
      const pct = Math.round(((curr - base) / base) * 100);
      const badge =
        pct > 0
          ? `<span style="font-size:11px;color:#2ef79f;margin-left:6px;">▲ +${pct}%</span>`
          : pct < 0
          ? `<span style="font-size:11px;color:#ff5c7a;margin-left:6px;">▼ ${pct}%</span>`
          : `<span style="font-size:10.5px;color:#94a3b8;margin-left:6px;">(Bas)</span>`;
      return `${Math.round(curr)}${suffix}${badge}`;
    };

    const rows = [
      ['Rullhastighet', fmtBoost(s.moveSpeed, 305, ' px/s')],
      ['Hoppkraft', fmtBoost(s.jumpVel, 540, ' px/s')],
      ['Dash-Räckvidd', `${fmtBoost(s.dashSpeed * s.dashDuration, 175, ' px')} <small style="color:#94a3b8;">(${s.sw.thrusterMode})</small>`],
      ['Luftkontroll', fmtBoost(s.airControl * 100, 80, '%')],
      ['Cyber-Vapen DPS', fmtBoost(s.weaponDmg / s.fireInterval, 130, ' DPS')],
      ['Kritisk Chans', `${Math.round(s.sw.critChance * 100)}% ${s.sw.critChance > 0.08 ? `<span style="font-size:11px;color:#2ef79f;">▲ +${Math.round((s.sw.critChance - 0.08) * 100)}%</span>` : ''}`],
      ['Skadereducering', `${Math.round((1 - s.sw.damageTakenMult) * 100)}% ${1 - s.sw.damageTakenMult > 0 ? '<span style="font-size:11px;color:#2ef79f;">▲ PANSAR</span>' : ''}`],
      ['Besegrade Arter', `${Object.keys(saveStore.data.bestiary).length} / 11 i Bestiariet`],
      ['Run Seed', this.sim.rng.seedString],
    ];

    this.el['rpg-stats-grid'].innerHTML =
      rows.map((r) => `<div class="rpg-stat-card">${r[0]}<b>${r[1]}</b></div>`).join('') +
      `<div class="rpg-stat-card" style="grid-column:1/-1;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;border-color:rgba(249,115,22,0.45);">
        <div>
          <span style="color:#fb923c;font-weight:950;">${tr('heatProtocol', lang)}: NIVÅ ${heat} / 10</span>
          <div style="font-size:10.5px;color:#cbd5e1;">+${heat * 18}% Fiende-HP & Fart  •  +${heat * 20}% Ω Kärnskärvor (gäller nästa run / bossar)</div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <button class="btn-pill" id="btn-heat-dec">− Heat</button>
          <button class="btn-pill warn" id="btn-heat-inc">+ Heat</button>
        </div>
      </div>` +
      `<div class="rpg-stat-card" style="grid-column:1/-1;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;border-color:rgba(56,232,255,0.4);">
        <div>
          <span style="color:#38e8ff;font-weight:950;">🎮 KONTROLL-PROFIL (ROG ALLY X / PS4 / IPEGA / MUS):</span>
          <div style="font-size:10.5px;color:#cbd5e1;">Aktiv: <b>${input.deviceLabel()}</b> • Detekterad hårdvara: <i>${input.detectedGamepadName}</i></div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="btn-pill ${set.controllerProfile === 'auto' ? 'accent' : ''}" data-prof="auto">Auto</button>
          <button class="btn-pill ${set.controllerProfile === 'ally' ? 'accent' : ''}" data-prof="ally">ROG Ally X</button>
          <button class="btn-pill ${set.controllerProfile === 'ps' ? 'accent' : ''}" data-prof="ps">PS4 DualShock</button>
          <button class="btn-pill ${set.controllerProfile === 'ipega_std' ? 'accent' : ''}" data-prof="ipega_std">iPega (X-Mode)</button>
          <button class="btn-pill ${set.controllerProfile === 'ipega_hid' ? 'accent' : ''}" data-prof="ipega_hid">iPega (HID/D-Input)</button>
          <button class="btn-pill ${set.controllerProfile === 'kb' ? 'accent' : ''}" data-prof="kb">KB + Mus</button>
        </div>
      </div>` +
      `<div class="rpg-stat-card" style="grid-column:1/-1;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;">
        <span><b>Tillgänglighet, Tutorial & Haptics:</b></span>
        <button class="btn-pill" id="tog-tut">Guidad Tutorial: ${set.tutorialEnabled !== false ? 'PÅ' : 'AV'}</button>
        <button class="btn-pill warn" id="btn-reset-tut">🎓 Återställ Tutorial</button>
        <button class="btn-pill" id="tog-lang">Språk: ${lang === 'sv' ? '🇸🇪 SV' : '🇬🇧 EN'}</button>
        <button class="btn-pill" id="tog-shake">Skakning: ${Math.round(set.shakeScale * 100)}%</button>
        <button class="btn-pill" id="tog-flash">Blixtar: ${set.flashEnabled ? 'PÅ' : 'AV'}</button>
        <button class="btn-pill" id="tog-rumble">Rumble: ${set.hapticsEnabled ? 'PÅ' : 'AV'}</button>
      </div>`;

    this.el['rpg-stats-grid'].querySelectorAll('[data-prof]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const prof = (btn as HTMLElement).dataset.prof as ControllerProfileOverride;
        set.controllerProfile = prof;
        input.setProfileOverride(prof);
        saveStore.save();
        sfx.playUiMove();
        this.refreshDynamicGlyphs();
        this.renderStatsAndSettings();
      });
    });
    document.getElementById('tog-tut')?.addEventListener('click', () => {
      set.tutorialEnabled = set.tutorialEnabled === false ? true : false;
      if (!set.tutorialEnabled) coach.completeCurrent(false);
      saveStore.save();
      sfx.playUiMove();
      this.renderStatsAndSettings();
    });
    document.getElementById('btn-reset-tut')?.addEventListener('click', () => {
      coach.resetAllTutorials();
      sfx.playSkillUnlock();
      this.renderStatsAndSettings();
      coach.tryTrigger('tut_menu_ripper');
    });

    document.getElementById('btn-heat-dec')?.addEventListener('click', () => {
      saveStore.data.activeHeatLevel = Math.max(0, (saveStore.data.activeHeatLevel || 0) - 1);
      saveStore.save();
      sfx.playUiMove();
      this.renderStatsAndSettings();
    });
    document.getElementById('btn-heat-inc')?.addEventListener('click', () => {
      saveStore.data.activeHeatLevel = Math.min(10, (saveStore.data.activeHeatLevel || 0) + 1);
      saveStore.save();
      sfx.playUiMove();
      this.renderStatsAndSettings();
    });
    document.getElementById('tog-lang')?.addEventListener('click', () => {
      set.lang = set.lang === 'sv' ? 'en' : 'sv';
      saveStore.save();
      this.applyLanguage();
      this.renderStatsAndSettings();
    });
    document.getElementById('tog-shake')?.addEventListener('click', () => {
      set.shakeScale = set.shakeScale >= 1.0 ? 0.4 : set.shakeScale >= 0.4 ? 0.0 : 1.0;
      cam.shakeScale = set.shakeScale;
      saveStore.save();
      this.renderStatsAndSettings();
    });
    document.getElementById('tog-flash')?.addEventListener('click', () => {
      set.flashEnabled = !set.flashEnabled;
      cam.flashEnabled = set.flashEnabled;
      saveStore.save();
      this.renderStatsAndSettings();
    });
    document.getElementById('tog-rumble')?.addEventListener('click', () => {
      set.hapticsEnabled = !set.hapticsEnabled;
      input.hapticsEnabled = set.hapticsEnabled;
      saveStore.save();
      this.renderStatsAndSettings();
    });
  }

  // ================= ★ AAA DOPAMINE REWARD / CLAIM SHOWCASE ENGINE ★ =================
  showRewardShowcase(payload: RewardShowcasePayload): void {
    if (!this.rewardOpen) {
      this.prevModeBeforeReward = this.sim.mode;
      if (this.sim.mode === 'playing') {
        this.sim.mode = 'paused';
      }
    }
    this.rewardOpen = true;
    this.rewardTimer = 0;
    this.rewardAccent = payload.accentColor || '#2ef79f';

    const card = this.el['reward-card'];
    if (card) {
      card.style.setProperty('--rw-accent', this.rewardAccent);
      card.style.animation = 'none';
      void card.offsetWidth;
      card.style.animation = '';
    }
    if (this.el['rw-category']) this.el['rw-category'].textContent = payload.category;
    if (this.el['rw-title']) this.el['rw-title'].textContent = payload.title;
    if (this.el['rw-subtitle']) this.el['rw-subtitle'].textContent = payload.subtitle;
    if (this.el['rw-icon-slot']) this.el['rw-icon-slot'].innerHTML = payload.svgHtml;
    if (this.el['rw-stats']) this.el['rw-stats'].innerHTML = renderStatLinesHtml(payload.stats);
    if (this.el['btn-reward-ok']) {
      const k = input.device === 'kb' ? 'SPACE / ENTER / KLICK' : 'A';
      this.el['btn-reward-ok'].textContent = `GRYMT! FORTSÄTT [${k}]`;
    }

    // Burst 90 celebratory neon confetti & plasma sparks!
    const palette = [this.rewardAccent, '#2ef79f', '#38e8ff', '#ffbe3b', '#f0abfc', '#ffffff'];
    this.rwSparks = [];
    const cx = this.rwCanvas.width / 2;
    const cy = this.rwCanvas.height / 2 - 20;
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 120 + Math.random() * 380;
      const max = 0.8 + Math.random() * 1.3;
      this.rwSparks.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 70,
        r: 2.5 + Math.random() * 5.2,
        col: palette[i % palette.length],
        life: max,
        max,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 14,
      });
    }

    this.el['reward-showcase']?.classList.add('show');
    sfx.init();
    sfx.playDopamineReward(payload.tier || 'epic');
    input.rumble(0.75, 1.0, 220);
  }

  dismissRewardShowcase(): void {
    if (!this.rewardOpen) return;
    this.rewardOpen = false;
    this.el['reward-showcase']?.classList.remove('show');
    sfx.playUiMove();
    if (this.prevModeBeforeReward === 'playing') {
      this.sim.mode = 'playing';
      // Grant brief Sandevistan bullet-time + invulnerability grace when returning directly to mid-air gameplay!
      this.sim.player.invulnTimer = Math.max(this.sim.player.invulnTimer, 0.75);
      this.sim.slowMoTimer = Math.max(this.sim.slowMoTimer, 0.25);
    } else {
      this.sim.mode = this.prevModeBeforeReward;
    }
    this.syncHUD();
  }

  private updateRewardFxCanvas(dt: number): void {
    this.rewardTimer += dt;
    const g = this.rwCtx;
    const w = this.rwCanvas.width;
    const h = this.rwCanvas.height;
    const cx = w / 2;
    const cy = h / 2 - 15;

    g.clearRect(0, 0, w, h);

    // 1. Rotating Volumetric Cyberpunk God-Rays
    g.save();
    g.translate(cx, cy);
    g.rotate(this.rewardTimer * 0.45);
    const rayCount = 14;
    for (let i = 0; i < rayCount; i++) {
      const a0 = (i / rayCount) * Math.PI * 2;
      const grad = g.createRadialGradient(0, 0, 20, 0, 0, 390);
      grad.addColorStop(0, `${this.rewardAccent}44`);
      grad.addColorStop(0.55, `${this.rewardAccent}14`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, 390, a0, a0 + 0.14);
      g.closePath();
      g.fill();
    }
    g.restore();

    // 2. Expanding Holographic Shockwave Ring
    if (this.rewardTimer < 0.75) {
      const p = this.rewardTimer / 0.75;
      g.save();
      g.globalAlpha = 1 - p;
      g.strokeStyle = this.rewardAccent;
      g.lineWidth = 4 * (1 - p) + 1;
      g.beginPath();
      g.arc(cx, cy, 40 + p * 340, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }

    // 3. Celebratory Dopamine Confetti & Plasma Sparks
    for (const sp of this.rwSparks) {
      if (sp.life <= 0) continue;
      sp.life -= dt;
      sp.vy += 320 * dt;
      sp.vx *= Math.pow(0.96, dt * 60);
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.rot += sp.vr * dt;

      g.save();
      g.globalAlpha = Math.max(0, sp.life / sp.max);
      g.translate(sp.x, sp.y);
      g.rotate(sp.rot);
      g.fillStyle = sp.col;
      g.fillRect(-sp.r, -sp.r * 0.45, sp.r * 2, sp.r * 0.9);
      g.restore();
    }
  }

  continueEndlessMode(): void {
    this.el['gameover-modal'].classList.remove('show');
    this.sim.mode = 'playing';
    sfx.playSkillUnlock();
    bus.emit('comms:show', {
      speaker: 'RIPPER-DOC KAELEN // ENDLESS',
      avatar: 'DK',
      text: 'ENDLESS ABYSS AKTIVERAD! Du har krossat Overseer-9 Omega — nu väntar oändligt djup och +2X Kärnskärvor!',
      dur: 6,
      tone: 'kaelen',
    });
    this.syncHUD();
  }

  togglePause(): void {
    if (this.sim.mode === 'playing') {
      this.sim.mode = 'paused';
      this.showGameOverModal('pause');
    } else if (this.sim.mode === 'paused') {
      this.el['gameover-modal'].classList.remove('show');
      this.sim.mode = 'playing';
    }
  }

  private showGameOverModal(kind: 'pause' | 'gameover' | 'victory'): void {
    const lang = saveStore.data.settings.lang || 'sv';
    this.pauseFocusIdx = 0;
    const isPause = kind === 'pause';
    const isVictory = kind === 'victory';

    this.el['go-title'].textContent = isVictory
      ? tr('victory', lang)
      : isPause
      ? tr('paused', lang)
      : tr('crushed', lang);
    this.el['go-title'].style.color = isVictory ? 'var(--amber)' : isPause ? 'var(--cyan)' : 'var(--crimson)';
    this.el['go-desc'].textContent = isVictory
      ? `Du förintade Slutbossen på ${Math.floor(this.sim.depth)} m med Heat ${saveStore.data.activeHeatLevel}! Fortsätt ner i ENDLESS ABYSS eller starta en ny Heat-run!`
      : isPause
      ? `Seed: ${this.sim.rng.seedString} — Hämta andan eller justera taktiken.`
      : `Du nådde ${Math.floor(this.sim.depth)} m i ${ZONES[this.sim.zoneIdx].name} (+${this.sim.runShardsEarned} Ω Kärnskärvor sparade till Labb 9!)`;

    this.el['btn-resume-pause'].style.display = isPause ? 'inline-block' : 'none';
    if (this.el['btn-go-endless']) {
      this.el['btn-go-endless'].style.display = isVictory ? 'inline-block' : 'none';
    }
    this.el['go-stats'].innerHTML = `
      <div class="rpg-stat-card">Djup nått<b>${Math.floor(this.sim.depth)} m</b></div>
      <div class="rpg-stat-card">Total Poäng<b>${this.sim.score}</b></div>
      <div class="rpg-stat-card">Kills<b>${this.sim.kills}</b></div>
      <div class="rpg-stat-card">Max Combo / Skärvor<b>x${this.sim.maxCombo} / +${this.sim.runShardsEarned} Ω</b></div>`;
    this.updatePauseFocusHighlight();
    this.el['gameover-modal'].classList.add('show');
  }

  private updatePauseFocusHighlight(): void {
    const isPause = this.sim.mode === 'paused';
    const isVictory = this.sim.mode === 'victory';
    this.el['btn-resume-pause'].classList.toggle('gp-focus', isPause && this.pauseFocusIdx === 0);
    if (this.el['btn-go-endless']) {
      this.el['btn-go-endless'].classList.toggle('gp-focus', isVictory && this.pauseFocusIdx === 0);
    }
    this.el['btn-go-retry'].classList.toggle('gp-focus', (!isPause && !isVictory) || this.pauseFocusIdx === 1);
  }
}
