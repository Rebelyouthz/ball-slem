import { ZONES } from '../core/Constants';
import { bus, RewardShowcasePayload } from '../core/EventBus';
import { input, ControllerProfileOverride } from '../input/InputManager';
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
  SHOP_ITEMS,
  RELIC_CATALOG,
  META_UPGRADES,
  MetaUpgradeDef,
  SkillNodeDef,
} from '../rpg/Progression';
import { GameSimulation } from '../game/GameSimulation';
import { achievements, ACHIEVEMENTS } from '../platform/Achievements';
import { ENEMY_INFO, EnemyType, BOSS_ROSTER } from '../world/ChunkGenerator';
import { tr } from '../core/Localization';
import { coach } from './TutorialCoach';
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
  getRelicSvg,
  getShopSvg,
  getClassSvg,
  getEnemyPortraitDataUrl,
  getMetaUpgradeSvg,
  getBlueprintSvg,
} from '../rendering/MenuArtwork';

const SLOTS_ORDER: SlimewareSlot[] = ['core', 'thrusters', 'weapon', 'membrane', 'optics', 'wetware'];

export type LabTab = 'meta' | 'ripper' | 'classes';
type ActiveOverlay = 'none' | 'title' | 'lab' | 'levelup' | 'outpost' | 'codex' | 'settings' | 'gameover';

export class UIController {
  private overlay: ActiveOverlay = 'title';
  private prevOverlayBeforeSettings: ActiveOverlay = 'title';
  private labTab: LabTab = 'meta';

  // Gamepad Focus Indices per clean separated screen
  private titleFocusIdx = 0; // 0: Start, 1: Labb 9, 2: Daily, 3: Codex, 4: Settings
  private selectedMetaIdx = 0;
  private selectedSlotIdx = 1;
  private selectedImplantIdx = 0;
  private selectedClassIdx = 0;
  private levelupFocusIdx = 0;
  private outpostFocusIdx = 0; // 0..2 shop/draft cards, 3: Drop, 4: Risk Drop
  private pauseFocusIdx = 0;
  private commsTimer = 0;

  private el: Record<string, HTMLElement> = {};
  private lastCache: Record<string, string | number> = {};

  private xrayCanvas!: HTMLCanvasElement;
  private xrayCtx!: CanvasRenderingContext2D;
  private rwCanvas!: HTMLCanvasElement;
  private rwCtx!: CanvasRenderingContext2D;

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
      'lives-row', 'hud-lvl', 'hud-device-pill', 'hud-depth', 'hud-zone', 'fever-banner',
      'boss-bar-wrap', 'boss-title', 'boss-hp-fill',
      'hud-gold', 'hud-keys', 'hud-gems', 'btn-audio', 'btn-pause',
      'combo-box', 'combo-rank', 'combo-sub', 'combo-bar-fill',
      'comms-box', 'comms-avatar', 'comms-speaker', 'comms-text',
      'gauge-top-lbl', 'gauge-fill', 'gauge-dot', 'gauge-next-lbl',
      'title-screen', 'title-crest-slot', 'best-strip', 'title-device-banner',
      'btn-title-resume', 'btn-title-start', 'btn-title-lab', 'btn-title-daily', 'btn-title-codex', 'btn-title-settings',
      'lab-modal', 'modal-crest-slot', 'lab-gold', 'lab-shards', 'lab-bps', 'lab-active-class',
      'tab-lab-meta', 'tab-lab-ripper', 'tab-lab-classes',
      'view-lab-meta', 'view-lab-ripper', 'view-lab-classes', 'lab-meta-grid',
      'chrome-load-txt', 'chrome-bar-fill', 'btn-scan-blueprint', 'slot-pills', 'implant-list',
      'contracts-grid', 'class-strip', 'btn-lab-back', 'btn-lab-dive',
      'levelup-modal', 'levelup-grid',
      'outpost-modal', 'outpost-gems', 'outpost-keys', 'outpost-hp', 'outpost-shop-grid', 'btn-outpost-drop', 'btn-outpost-risk',
      'codex-modal', 'btn-close-codex', 'bestiary-content',
      'settings-modal', 'btn-close-settings', 'title-controls-grid', 'rpg-stats-grid',
      'gameover-modal', 'go-crest-slot', 'go-title', 'go-desc', 'go-stats', 'go-unlocks-box',
      'btn-resume-pause', 'btn-pause-settings', 'btn-go-endless', 'btn-go-lab', 'btn-go-retry',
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
    if (this.el['go-crest-slot']) this.el['go-crest-slot'].innerHTML = logoSvg.replace('width="66" height="66"', 'width="52" height="52"');

    this.xrayCanvas = document.getElementById('ripperXrayCanvas') as HTMLCanvasElement;
    this.xrayCtx = this.xrayCanvas.getContext('2d')!;
    this.rwCanvas = document.getElementById('rewardFxCanvas') as HTMLCanvasElement;
    this.rwCtx = this.rwCanvas.getContext('2d')!;

    coach.init();
    this.bindTouchControls();
    this.bindMouseEvents();
    this.bindEventBus();
    this.applySavedSettings();
    this.renderTitleScreen();
    this.refreshDynamicGlyphs();
    input.onDeviceChange(() => this.refreshDynamicGlyphs());

    setTimeout(() => {
      if (this.overlay === 'title') coach.tryTrigger('tut_title_welcome');
    }, 250);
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
    this.el['btn-title-lab']?.addEventListener('click', () => this.openLabHubFromMenu());
    this.el['btn-title-daily']?.addEventListener('click', () => this.startGameFromTitle(true));
    this.el['btn-title-codex']?.addEventListener('click', () => this.openCodexModal());
    this.el['btn-title-settings']?.addEventListener('click', () => this.openSettingsModal('title'));

    this.el['btn-audio']?.addEventListener('click', () => {
      sfx.init();
      sfx.setMuted(!sfx.muted);
      this.el['btn-audio'].textContent = sfx.muted ? '🔇' : '🔊';
    });
    this.el['btn-pause']?.addEventListener('click', () => this.togglePause());

    // Labb 9 Navigation
    this.el['tab-lab-meta']?.addEventListener('click', () => this.switchLabTab('meta'));
    this.el['tab-lab-ripper']?.addEventListener('click', () => this.switchLabTab('ripper'));
    this.el['tab-lab-classes']?.addEventListener('click', () => this.switchLabTab('classes'));
    this.el['btn-scan-blueprint']?.addEventListener('click', () => this.scanRandomBlueprintWithGold());
    this.el['btn-lab-back']?.addEventListener('click', () => this.closeLabToTitle());
    this.el['btn-lab-dive']?.addEventListener('click', () => this.startGameFromTitle(false));

    // Outpost Station
    this.el['btn-outpost-drop']?.addEventListener('click', () => this.leaveOutpostAndDrop(false));
    this.el['btn-outpost-risk']?.addEventListener('click', () => this.leaveOutpostAndDrop(true));

    // Codex & Settings Close
    this.el['btn-close-codex']?.addEventListener('click', () => this.closeCodexModal());
    this.el['btn-close-settings']?.addEventListener('click', () => this.closeSettingsModal());

    // Pause / Game Over / Victory
    this.el['btn-resume-pause']?.addEventListener('click', () => this.togglePause());
    this.el['btn-pause-settings']?.addEventListener('click', () => this.openSettingsModal('gameover'));
    this.el['btn-go-endless']?.addEventListener('click', () => this.continueEndlessMode());
    this.el['btn-go-lab']?.addEventListener('click', () => this.openLabFromGameOver());
    this.el['btn-go-retry']?.addEventListener('click', () => this.startGameFromTitle(false));

    // Dopamine Reward Screen
    this.el['btn-reward-ok']?.addEventListener('click', () => this.dismissRewardShowcase());
    this.el['reward-showcase']?.addEventListener('click', (e) => {
      if (e.target === this.el['reward-showcase'] && this.rewardTimer > 0.22) {
        this.dismissRewardShowcase();
      }
    });
  }

  private bindEventBus(): void {
    bus.on('hud:dirty', () => this.syncHUD());
    bus.on('slimeware:updated', () => {
      if (this.overlay === 'lab' && this.labTab === 'ripper') this.renderRipperLists();
      this.syncHUD();
    });
    bus.on('comms:show', ({ speaker, avatar, text, dur = 5.0, tone = 'kaelen' }) => {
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
    bus.on('levelup:draft', () => this.openLevelUpDraftModal());
    bus.on('outpost:arrived', () => this.openOutpostModal());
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

  private hideAllModals(): void {
    for (const id of ['title-screen', 'lab-modal', 'levelup-modal', 'outpost-modal', 'codex-modal', 'settings-modal', 'gameover-modal']) {
      this.el[id]?.classList.remove('show');
    }
  }

  private refreshDynamicGlyphs(): void {
    const pKey = input.glyph('pause');
    if (this.el['hud-device-pill']) this.el['hud-device-pill'].textContent = input.deviceLabel();
    this.el['game-shell']?.classList.toggle('kb-aiming', input.device === 'kb');
    if (this.el['btn-pause']) this.el['btn-pause'].title = `Paus [${pKey}]`;
    if (this.el['title-device-banner']) {
      this.el['title-device-banner'].textContent = `✓ Aktiv styrning: ${input.deviceLabel()} • 120Hz WebGL2 • ROG Ally X / PS4 / iPega / PC`;
    }

    if (this.el['title-controls-grid']) {
      this.el['title-controls-grid'].innerHTML = `
        <div class="ctrl-item"><kbd>${input.glyph('move')}</kbd> <span style="color:#64748b;font-size:10px;">(${input.deviceLabel()})</span><br/>Rulla, Luftbromsa & Sikta 360°-Dash</div>
        <div class="ctrl-item"><kbd>${input.glyph('jump')}</kbd> & <kbd>${input.glyph('dash')}</kbd><br/>Hoppa / Hurricane Flip & <b>Vector-Dash</b></div>
        <div class="ctrl-item"><kbd>${input.glyph('fire')}</kbd><br/>Skjut <b>Inbäddat Cyber-Vapen</b> (Rekyl-lyft!)</div>
        <div class="ctrl-item"><kbd>${input.glyph('grapple')}</kbd><br/><b>Sticky Grapple-Whip</b> & Mech-Kapning</div>
        <div class="ctrl-item"><kbd>${input.glyph('slam')}</kbd> & <kbd>${input.glyph('chrono')}</kbd><br/><b>Heavy Meteor Slam</b> & <b>Chrono-Parry</b></div>
        <div class="ctrl-item"><kbd>${pKey}</kbd><br/><b>Pausa</b> & Kontroll-inställningar</div>`;
    }
  }

  update(rawDt: number): void {
    achievements.updateToast(rawDt);
    coach.update(rawDt);
    if (this.commsTimer > 0) {
      this.commsTimer -= rawDt;
      if (this.commsTimer <= 0) this.el['comms-box'].classList.remove('show');
    }

    // 1. Dopamine Reward Showcase Intercept
    if (this.rewardOpen) {
      this.updateRewardFxCanvas(rawDt);
      if (
        this.rewardTimer > 0.18 &&
        (input.consumePress('menuConfirm') ||
          input.consumePress('jump') ||
          input.consumePress('menuBack') ||
          input.consumePress('pause'))
      ) {
        this.dismissRewardShowcase();
      }
      return;
    }

    // 2. Active Shaft Gameplay
    if (this.overlay === 'none' && this.sim.mode === 'playing') {
      if (input.consumePress('pause')) {
        this.togglePause();
        return;
      }
      this.updateSmoothHudBars();
      return;
    }

    // 3. Clean Title Screen Gamepad Navigation
    if (this.overlay === 'title') {
      if (input.consumePress('menuLeft') || input.consumePress('menuUp')) {
        this.titleFocusIdx = (this.titleFocusIdx - 1 + 5) % 5;
        sfx.playUiMove();
        this.updateTitleFocus();
      } else if (input.consumePress('menuRight') || input.consumePress('menuDown')) {
        this.titleFocusIdx = (this.titleFocusIdx + 1) % 5;
        sfx.playUiMove();
        this.updateTitleFocus();
      } else if (input.consumePress('menuConfirm')) {
        if (this.titleFocusIdx === 0) this.startGameFromTitle(false);
        else if (this.titleFocusIdx === 1) this.openLabHubFromMenu();
        else if (this.titleFocusIdx === 2) this.startGameFromTitle(true);
        else if (this.titleFocusIdx === 3) this.openCodexModal();
        else this.openSettingsModal('title');
      }
      return;
    }

    // 4. Labb 9 Meta-Hub Gamepad Navigation
    if (this.overlay === 'lab') {
      if (input.consumePress('menuBack') || input.consumePress('pause')) {
        this.closeLabToTitle();
        return;
      }
      if (input.consumePress('retractBridge')) {
        this.startGameFromTitle(false);
        return;
      }
      const tabs: LabTab[] = ['meta', 'ripper', 'classes'];
      if (input.consumePress('menuTabPrev')) {
        this.switchLabTab(tabs[(tabs.indexOf(this.labTab) - 1 + tabs.length) % tabs.length]);
        sfx.playUiMove();
      } else if (input.consumePress('menuTabNext')) {
        this.switchLabTab(tabs[(tabs.indexOf(this.labTab) + 1) % tabs.length]);
        sfx.playUiMove();
      }

      if (this.labTab === 'meta') {
        const n = META_UPGRADES.length;
        if (input.consumePress('menuLeft') || input.consumePress('menuUp')) {
          this.selectedMetaIdx = (this.selectedMetaIdx - 1 + n) % n;
          sfx.playUiMove();
          this.renderLabMetaGrid();
        } else if (input.consumePress('menuRight') || input.consumePress('menuDown')) {
          this.selectedMetaIdx = (this.selectedMetaIdx + 1) % n;
          sfx.playUiMove();
          this.renderLabMetaGrid();
        } else if (input.consumePress('menuConfirm')) {
          this.buyMetaUpgrade(META_UPGRADES[this.selectedMetaIdx]);
        }
      } else if (this.labTab === 'ripper') {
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
          if (def) this.installOrUpgradeImplantInLab(def);
        }
        this.renderRipperXrayCanvas();
      } else if (this.labTab === 'classes') {
        if (input.consumePress('menuLeft') || input.consumePress('menuUp')) {
          this.selectedClassIdx = (this.selectedClassIdx - 1 + SLIME_CLASSES.length) % SLIME_CLASSES.length;
          sfx.playUiMove();
          this.renderLabClassesAndContracts();
        } else if (input.consumePress('menuRight') || input.consumePress('menuDown')) {
          this.selectedClassIdx = (this.selectedClassIdx + 1) % SLIME_CLASSES.length;
          sfx.playUiMove();
          this.renderLabClassesAndContracts();
        } else if (input.consumePress('menuConfirm')) {
          this.selectOrUnlockClass(SLIME_CLASSES[this.selectedClassIdx].id);
          this.renderLabClassesAndContracts();
          this.syncLabWallet();
        }
      }
      return;
    }

    // 5. Fast 3-Card In-Run Level-Up Draft Navigation
    if (this.overlay === 'levelup') {
      const n = Math.max(1, rpg.pendingSkillChoices.length);
      if (input.consumePress('menuLeft') || input.consumePress('menuUp')) {
        this.levelupFocusIdx = (this.levelupFocusIdx - 1 + n) % n;
        sfx.playUiMove();
        this.renderLevelUpCards();
      } else if (input.consumePress('menuRight') || input.consumePress('menuDown')) {
        this.levelupFocusIdx = (this.levelupFocusIdx + 1) % n;
        sfx.playUiMove();
        this.renderLevelUpCards();
      } else if (input.consumePress('menuConfirm')) {
        const chosen = rpg.pendingSkillChoices[this.levelupFocusIdx];
        if (chosen) this.pickLevelUpSkill(chosen);
      }
      return;
    }

    // 6. Outpost Checkpoint Station Navigation
    if (this.overlay === 'outpost') {
      const cardList = rpg.pendingRelicChoices.length > 0 ? rpg.pendingRelicChoices : SHOP_ITEMS;
      const totalSlots = cardList.length + 2; // cards + Drop + Risk
      if (input.consumePress('menuLeft') || input.consumePress('menuUp')) {
        this.outpostFocusIdx = (this.outpostFocusIdx - 1 + totalSlots) % totalSlots;
        sfx.playUiMove();
        this.renderOutpostStation();
      } else if (input.consumePress('menuRight') || input.consumePress('menuDown')) {
        this.outpostFocusIdx = (this.outpostFocusIdx + 1) % totalSlots;
        sfx.playUiMove();
        this.renderOutpostStation();
      } else if (input.consumePress('retractBridge')) {
        this.leaveOutpostAndDrop(false);
      } else if (input.consumePress('menuConfirm')) {
        if (this.outpostFocusIdx < cardList.length) {
          if (rpg.pendingRelicChoices.length > 0) {
            this.pickOutpostRelic(rpg.pendingRelicChoices[this.outpostFocusIdx].id);
          } else {
            this.buyOutpostItem(SHOP_ITEMS[this.outpostFocusIdx].id);
          }
        } else if (this.outpostFocusIdx === cardList.length) {
          this.leaveOutpostAndDrop(false);
        } else {
          this.leaveOutpostAndDrop(true);
        }
      }
      return;
    }

    // 7. Codex & Settings Back Navigation
    if (this.overlay === 'codex') {
      if (input.consumePress('menuBack') || input.consumePress('pause') || input.consumePress('menuConfirm')) {
        this.closeCodexModal();
      }
      return;
    }
    if (this.overlay === 'settings') {
      if (input.consumePress('menuBack') || input.consumePress('pause')) {
        this.closeSettingsModal();
      }
      return;
    }

    // 8. Pause / Expedition Report / Victory Navigation
    if (this.overlay === 'gameover') {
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
        if (this.sim.mode === 'paused') {
          if (this.pauseFocusIdx === 0) this.togglePause();
          else this.startGameFromTitle(false);
        } else if (this.sim.mode === 'victory') {
          if (this.pauseFocusIdx === 0) this.continueEndlessMode();
          else this.openLabFromGameOver();
        } else {
          if (this.pauseFocusIdx === 0) this.openLabFromGameOver();
          else this.startGameFromTitle(false);
        }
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
    const d = Math.floor(this.sim.depth);
    this.setDirtyText('hud-depth', `${d} m`);
    this.setDirtyText('hud-gold', saveStore.data.gold);
    this.setDirtyText('hud-keys', rpg.keys);
    this.setDirtyText('hud-gems', rpg.gems);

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

    if (this.sim.combo >= 2) {
      this.el['combo-box'].classList.add('active');
      this.el['combo-box'].classList.toggle('rank-sss', this.sim.combo >= 15);
      const rk =
        this.sim.combo >= 15
          ? 'SSS GUD!'
          : this.sim.combo >= 10
          ? 'SS BRUTAL!'
          : this.sim.combo >= 5
          ? 'S MÄSTARE!'
          : 'KEDJA!';
      this.setDirtyText('combo-rank', `${rk} x${this.sim.combo}`);
      const nextGoal =
        this.sim.combo < 5
          ? 'x5: +15💎'
          : this.sim.combo < 10
          ? 'x10: +3 Ω'
          : this.sim.combo < 18
          ? 'x18: +30 HP'
          : 'x25: +1 ❤ LIV!';
      this.setDirtyText('combo-sub', nextGoal);
      this.el['combo-bar-fill'].style.width = `${Math.min(
        100,
        (this.sim.comboTimer / rpg.getStats().comboDur) * 100
      )}%`;
    } else {
      this.el['combo-box'].classList.remove('active');
    }

    // Right-Edge Vertical Shaft Progress Thermometer!
    const nextBoss = BOSS_ROSTER[this.sim.nextBossRosterIdx];
    const nextOutpost = this.sim.nextCheckpointDepth;
    const goalDepth = nextBoss && nextBoss.depth < nextOutpost + 80 ? nextBoss.depth : nextOutpost;
    const isBossGoal = nextBoss && goalDepth === nextBoss.depth;
    const segStart = Math.max(0, goalDepth - 280);
    const pct = Math.max(0, Math.min(100, ((this.sim.depth - segStart) / Math.max(1, goalDepth - segStart)) * 100));
    this.setDirtyText('gauge-top-lbl', `${d}m`);
    this.setDirtyText('gauge-next-lbl', `${isBossGoal ? '💀' : '🏕'} ${goalDepth}m`);
    if (this.el['gauge-fill']) this.el['gauge-fill'].style.height = `${pct}%`;
    if (this.el['gauge-dot']) this.el['gauge-dot'].style.top = `calc(${pct}% - 5px)`;
  }

  syncHUD(): void {
    const hpPct = Math.max(0, Math.min(100, (rpg.hp / rpg.maxHp) * 100));
    this.el['hp-fill'].style.width = `${hpPct}%`;
    this.el['hp-fill'].classList.toggle('low', hpPct < 30);
    this.setDirtyText('hp-text', `${Math.ceil(rpg.hp)} / ${rpg.maxHp} HP`);
    this.el['xp-fill'].style.width = `${Math.min(100, (rpg.xp / rpg.xpNext) * 100)}%`;

    this.setDirtyText('lives-row', '❤'.repeat(Math.max(0, rpg.lives)));
    this.setDirtyText('hud-lvl', rpg.level);
    this.setDirtyText('hud-gold', saveStore.data.gold);
    this.setDirtyText('hud-keys', rpg.keys);
    this.setDirtyText('hud-gems', rpg.gems);
    this.setDirtyText('hud-zone', ZONES[this.sim.zoneIdx].name);
  }

  // ================= 1. CLEAN AAA TITLE SCREEN =================
  renderTitleScreen(): void {
    const d = saveStore.data;
    if (this.el['best-strip']) {
      if (d.runsPlayed > 0) {
        this.el['best-strip'].style.display = 'inline-block';
        this.el['best-strip'].textContent = `🚩 REKORD: ${d.bestDepth} m  •  🪙 GULD: ${d.gold}  •  Ω SKÄRVOR: ${d.coreShards}  •  DYK: ${d.runsPlayed}`;
      } else {
        this.el['best-strip'].style.display = 'none';
      }
    }

    const labBtn = this.el['btn-title-lab'];
    if (labBtn) {
      if (d.runsPlayed === 0) {
        labBtn.classList.add('locked');
        labBtn.innerHTML = '🔒 LABB 9 // BAS & RIPPERDOC <small style="display:block;font-size:10px;color:#94a3b8;">(Kör ditt första dyk för att låsa upp!)</small>';
      } else {
        labBtn.classList.remove('locked');
        const dot = saveStore.canAffordAnyLabUpgrade() ? '<span class="notif-dot"></span>' : '';
        labBtn.innerHTML = `🏥 LABB 9 // BAS & RIPPERDOC (${d.gold} 🪙)${dot}`;
      }
    }

    const snap = achievements.loadSuspendedRun();
    if (this.el['btn-title-resume']) {
      this.el['btn-title-resume'].style.display = snap ? 'inline-block' : 'none';
      if (snap) {
        this.el['btn-title-resume'].textContent = `▶ FORTSÄTT UTPOST (${Math.floor(snap.depth)} m)`;
      }
    }
    this.updateTitleFocus();
  }

  private updateTitleFocus(): void {
    this.el['btn-title-start']?.classList.toggle('gp-focus', this.titleFocusIdx === 0);
    this.el['btn-title-lab']?.classList.toggle('gp-focus', this.titleFocusIdx === 1);
    this.el['btn-title-daily']?.classList.toggle('gp-focus', this.titleFocusIdx === 2);
    this.el['btn-title-codex']?.classList.toggle('gp-focus', this.titleFocusIdx === 3);
    this.el['btn-title-settings']?.classList.toggle('gp-focus', this.titleFocusIdx === 4);
  }

  resumeGameFromTitle(): void {
    coach.completeCurrent(false);
    this.hideAllModals();
    this.overlay = 'none';
    this.el['hud'].style.display = 'flex';
    this.sim.resumeSuspendedRun();
    this.syncHUD();
  }

  startGameFromTitle(daily: boolean): void {
    coach.completeCurrent(false);
    this.hideAllModals();
    this.overlay = 'none';
    this.el['hud'].style.display = 'flex';
    this.sim.startRun(undefined, daily);
    this.syncHUD();
  }

  // ================= 2. LABB 9 // PERMANENT ROGUELITE BASE (BETWEEN RUNS!) =================
  openLabHubFromMenu(tab: LabTab = 'meta'): void {
    if (saveStore.data.runsPlayed === 0) {
      sfx.init();
      sfx.playHurt();
      coach.tryTrigger('tut_title_welcome');
      return;
    }
    coach.completeCurrent(false);
    this.hideAllModals();
    this.overlay = 'lab';
    this.sim.mode = 'title';
    this.el['lab-modal'].classList.add('show');
    this.syncLabWallet();
    this.switchLabTab(tab);
  }

  openLabFromGameOver(): void {
    coach.completeCurrent(false);
    this.hideAllModals();
    this.el['hud'].style.display = 'none';
    this.overlay = 'lab';
    this.sim.mode = 'title';
    this.el['lab-modal'].classList.add('show');
    this.syncLabWallet();
    this.switchLabTab('meta');
  }

  closeLabToTitle(): void {
    coach.completeCurrent(false);
    this.hideAllModals();
    this.overlay = 'title';
    this.sim.mode = 'title';
    this.renderTitleScreen();
    this.el['title-screen'].classList.add('show');
  }

  private syncLabWallet(): void {
    const d = saveStore.data;
    const cls = SLIME_CLASSES.find((c) => c.id === d.selectedClass) || SLIME_CLASSES[0];
    if (this.el['lab-gold']) this.el['lab-gold'].textContent = String(d.gold);
    if (this.el['lab-shards']) this.el['lab-shards'].textContent = String(d.coreShards);
    if (this.el['lab-bps']) this.el['lab-bps'].textContent = `${slimeware.blueprints.size} / ${IMPLANT_CATALOG.length}`;
    if (this.el['lab-active-class']) {
      this.el['lab-active-class'].textContent = cls.name;
      this.el['lab-active-class'].style.color = cls.color;
    }
  }

  switchLabTab(tab: LabTab): void {
    this.labTab = tab;
    coach.completeCurrent(false);
    (['meta', 'ripper', 'classes'] as const).forEach((t) => {
      if (this.el[`view-lab-${t}`]) {
        this.el[`view-lab-${t}`].style.display = t === tab ? (t === 'ripper' ? 'grid' : 'block') : 'none';
      }
      this.el[`tab-lab-${t}`]?.classList.toggle('active', t === tab);
    });

    if (tab === 'meta') {
      this.renderLabMetaGrid();
      setTimeout(() => coach.tryTrigger('tut_lab_meta_gold'), 120);
    } else if (tab === 'ripper') {
      this.renderRipperLists();
      this.renderRipperXrayCanvas();
      setTimeout(() => coach.tryTrigger('tut_lab_ripper_tab'), 120);
    } else if (tab === 'classes') {
      this.renderLabClassesAndContracts();
    }
  }

  private renderLabMetaGrid(): void {
    const gold = saveStore.data.gold;
    this.el['lab-meta-grid'].innerHTML = META_UPGRADES.map((m, idx) => {
      const lvl = saveStore.getMetaLevel(m.id);
      const maxed = lvl >= m.maxLevel;
      const cost = saveStore.getMetaCost(m);
      const canBuy = !maxed && gold >= cost;

      const pips = Array.from({ length: m.maxLevel }, (_, i) => `<span class="level-pip ${i < lvl ? 'on' : ''}"></span>`).join('');
      const effectHtml = renderStatLinesHtml(
        [
          {
            tone: 'up',
            text: maxed ? `MAXAD NIVÅ ${lvl}/${m.maxLevel}: ${m.shortEffect(lvl)}` : m.shortEffect(lvl + 1),
          },
          { tone: 'neutral', text: m.desc },
        ],
        true
      );

      return `
        <div class="meta-card ${idx === this.selectedMetaIdx ? 'gp-focus' : ''}" data-midx="${idx}">
          <div class="card-with-art">
            <div class="card-art-box">${getMetaUpgradeSvg(m.iconType, m.color, 52)}</div>
            <div style="flex:1;">
              <div style="display:flex;align-items:center;gap:8px;">
                <b style="font-size:14px;color:${m.color};">${m.name}</b>
                <span style="font-size:10.5px;color:#94a3b8;font-weight:900;">LV ${lvl} / ${m.maxLevel}</span>
              </div>
              <div class="level-pips">${pips}</div>
              ${effectHtml}
            </div>
          </div>
          <button class="btn-pill ${maxed ? '' : canBuy ? 'accent' : ''}" style="flex-shrink:0;">
            ${maxed ? 'MAXAD ✓' : `${cost} 🪙`}
          </button>
        </div>`;
    }).join('');

    this.el['lab-meta-grid'].querySelectorAll('.meta-card').forEach((card) => {
      card.addEventListener('pointerenter', () => sfx.playUiHover());
      card.addEventListener('click', () => {
        const idx = Number((card as HTMLElement).dataset.midx);
        this.selectedMetaIdx = idx;
        this.buyMetaUpgrade(META_UPGRADES[idx]);
      });
    });
  }

  private buyMetaUpgrade(def: MetaUpgradeDef): void {
    const lvl = saveStore.getMetaLevel(def.id);
    const cost = saveStore.getMetaCost(def);
    if (lvl >= def.maxLevel || saveStore.data.gold < cost) {
      sfx.init();
      sfx.playHurt();
      return;
    }
    saveStore.data.gold -= cost;
    saveStore.data.metaLevels[def.id] = lvl + 1;
    saveStore.save();
    this.syncLabWallet();
    this.renderLabMetaGrid();

    this.showRewardShowcase({
      category: '🧬 PERMANENT BIO-GENETIK UPPGRADERAD!',
      title: `${def.name} (LV.${lvl + 1})`,
      subtitle: `PERMANENT BAS-STAT • GÄLLER ALLA FRAMTIDA DYK`,
      svgHtml: getMetaUpgradeSvg(def.iconType, def.color, 96),
      accentColor: def.color,
      tier: lvl + 1 >= def.maxLevel ? 'iconic' : 'epic',
      stats: [
        { tone: 'up', text: def.shortEffect(lvl + 1) },
        { tone: 'neutral', text: def.desc },
      ],
    });
  }

  private scanRandomBlueprintWithGold(): void {
    const undiscovered = IMPLANT_CATALOG.filter((i) => !slimeware.hasBlueprint(i.id));
    if (undiscovered.length === 0 || saveStore.data.gold < 90) {
      sfx.init();
      sfx.playHurt();
      return;
    }
    saveStore.data.gold -= 90;
    const bp = slimeware.discoverRandomBlueprint();
    saveStore.save();
    this.syncLabWallet();
    this.renderRipperLists();
    if (bp) {
      this.showRewardShowcase({
        category: '📜 NY SLIMEWARE-RITNING SKANNAD!',
        title: bp.name,
        subtitle: `${SLOT_LABELS[bp.slot].title} • KAN NU OPERERAS IN`,
        svgHtml: getImplantSvg(bp, 96),
        accentColor: bp.color,
        tier: bp.rarity === 'iconic' ? 'iconic' : 'epic',
        stats: compareImplantStats(bp),
      });
    }
  }

  private getImplantShardCost(imp: ImplantDef): number {
    return Math.max(12, Math.round(imp.costGems * 0.55));
  }

  private getImplantUpgradeShardCost(imp: ImplantDef): number {
    const lvl = slimeware.getLevel(imp.id);
    return Math.round(10 + lvl * 9);
  }

  private renderRipperLists(): void {
    slimeware.maxSafeLoad = 100 + saveStore.getMetaLevel('meta_chrome') * 10;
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

    const undiscoveredCount = IMPLANT_CATALOG.filter((i) => !slimeware.hasBlueprint(i.id)).length;
    if (this.el['btn-scan-blueprint']) {
      this.el['btn-scan-blueprint'].style.display = undiscoveredCount > 0 ? 'block' : 'none';
      this.el['btn-scan-blueprint'].textContent = `📜 Skanna Ny Ritning (90 🪙) — ${undiscoveredCount} kvar`;
    }

    this.el['implant-list'].innerHTML = list
      .map((imp, idx) => {
        const hasBp = slimeware.hasBlueprint(imp.id);
        if (!hasBp) {
          return `
            <div class="implant-card ${idx === this.selectedImplantIdx ? 'gp-focus' : ''}" style="opacity:0.65;" data-iidx="${idx}">
              <div class="card-with-art">
                <div class="card-art-box">${getBlueprintSvg('#475569', 54)}</div>
                <div>
                  <div style="font-size:13.5px;font-weight:950;color:#94a3b8;">🔒 OKÄND RITNING (${RARITY_COLORS[imp.rarity] ? imp.rarity.toUpperCase() : ''})</div>
                  <div style="font-size:11px;color:#cbd5e1;margin-top:3px;">Hitta ritningen 📜 i <b>Låsta Cyber-Valvkistor</b>, besegra <b>Bossar</b> eller skanna med Guld till vänster!</div>
                </div>
              </div>
              <span style="font-size:11px;font-weight:900;color:#64748b;">LÅST 📜</span>
            </div>`;
        }

        const owned = slimeware.unlocked.has(imp.id);
        const equipped = slimeware.equipped[imp.slot] === imp.id;
        const lvl = slimeware.getLevel(imp.id);
        const buyShards = this.getImplantShardCost(imp);
        const upShards = this.getImplantUpgradeShardCost(imp);
        const rCol = RARITY_COLORS[imp.rarity];
        const btnLabel = !owned
          ? `OPERERA IN (${buyShards} Ω)`
          : !equipped
          ? 'MONTERA (ÄGD)'
          : lvl < 5
          ? `TRIMMA MK.${lvl + 1} (${upShards} Ω)`
          : 'MAXAD MK.V ✓';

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
              ${renderStatLinesHtml(compareImplantStats(imp))}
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
        this.installOrUpgradeImplantInLab(list[idx]);
      });
    });

    const sw = slimeware.computeStats();
    const pct = Math.min(100, (sw.chromeLoad / slimeware.maxHardCapLoad) * 100);
    this.el['chrome-bar-fill'].style.width = `${pct}%`;
    this.el['chrome-load-txt'].innerHTML =
      sw.overclockPct > 0
        ? `<span style="color:#f0abfc;">⚡ OVERCLOCK: ${sw.chromeLoad}/${sw.maxSafeLoad} MW (+${Math.round(sw.overclockPct * 130)}% DPS!)</span>`
        : `<span style="color:#2ef79f;">BIO-TOLERANS: ${sw.chromeLoad} / ${sw.maxSafeLoad} MW (Stabil)</span>`;
  }

  private installOrUpgradeImplantInLab(def: ImplantDef): void {
    if (!slimeware.hasBlueprint(def.id)) {
      sfx.init();
      sfx.playHurt();
      return;
    }
    const isEquipped = slimeware.equipped[def.slot] === def.id;
    const wasOwned = slimeware.unlocked.has(def.id);
    const preDiffStats = compareImplantStats(def);

    if (isEquipped && wasOwned) {
      const lvl = slimeware.getLevel(def.id);
      const cost = this.getImplantUpgradeShardCost(def);
      if (lvl >= 5 || saveStore.data.coreShards < cost) {
        sfx.playHurt();
        return;
      }
      saveStore.data.coreShards -= cost;
      slimeware.levels[def.id] = lvl + 1;
      if (lvl + 1 >= 5) achievements.unlock('ach_mk5');
      saveStore.save();
      this.syncLabWallet();
      this.renderRipperLists();
      this.showRewardShowcase({
        category: `⚡ PERMANENT TRIMMAD TILL MK.${lvl + 1}!`,
        title: def.name,
        subtitle: `${def.rarity.toUpperCase()} • MK.${lvl + 1} • SPARAD I LABB 9`,
        svgHtml: getImplantSvg(def, 96),
        accentColor: def.color,
        tier: lvl + 1 === 5 ? 'iconic' : 'epic',
        stats: preDiffStats,
      });
      return;
    }

    if (!slimeware.canEquip(def)) {
      sfx.playHurt();
      return;
    }

    if (!wasOwned) {
      const buyCost = this.getImplantShardCost(def);
      if (saveStore.data.coreShards < buyCost) {
        sfx.playHurt();
        return;
      }
      saveStore.data.coreShards -= buyCost;
      slimeware.unlocked.add(def.id);
      slimeware.levels[def.id] = 1;
    }

    slimeware.equipped[def.slot] = def.id;
    saveStore.save();
    achievements.unlock('ach_chrome');
    const sw = slimeware.computeStats();
    if (sw.overclockPct > 0) achievements.unlock('ach_overclock');
    if (sw.chromeLoad >= 135) achievements.unlock('ach_maxchrome');
    sfx.playRipperSurgery();
    this.syncLabWallet();
    this.renderRipperLists();

    if (!wasOwned) {
      this.showRewardShowcase({
        category: '🦿 PERMANENT SLIMEWARE OPERERAT!',
        title: def.name,
        subtitle: `${def.rarity.toUpperCase()} • MK.1 • ${def.chromeLoad} MW`,
        svgHtml: getImplantSvg(def, 96),
        accentColor: def.color,
        tier: def.rarity === 'iconic' ? 'iconic' : 'epic',
        stats: preDiffStats,
      });
    }
  }

  private renderLabClassesAndContracts(): void {
    const d = saveStore.data;
    const contracts = saveStore.getActiveContracts();
    if (this.el['contracts-grid']) {
      this.el['contracts-grid'].innerHTML =
        contracts.length === 0
          ? '<div class="contract-card" style="grid-column:1/-1;color:#2ef79f;font-weight:900;">🏆 Alla Kaelens Kontrakt är avklarade — Avgrundsmästare!</div>'
          : contracts
              .map(
                (c) => `
              <div class="contract-card">
                <div style="font-size:12.5px;font-weight:950;color:#38e8ff;">🎯 ${c.title}</div>
                <div style="font-size:11.5px;color:#e2e8f0;margin:4px 0 8px;line-height:1.35;">${c.desc}</div>
                <div style="font-size:11px;font-weight:900;color:#fde047;">
                  Belöning: +${c.rewardGold} 🪙 &nbsp;+${c.rewardShards} Ω ${c.grantsBlueprint ? '&nbsp;+1 📜 Ritning!' : ''}
                </div>
              </div>`
              )
              .join('');
    }

    this.el['class-strip'].innerHTML = SLIME_CLASSES.map((c, idx) => {
      const unlocked = d.unlockedClasses.includes(c.id);
      const selected = d.selectedClass === c.id;
      const focused = this.selectedClassIdx === idx;
      const depthMet = d.runsPlayed >= c.minRuns && d.bestDepth >= c.minDepth;

      let lockFooter = '';
      if (!unlocked) {
        if (!depthMet) {
          lockFooter = `<div style="margin-top:6px;font-size:10px;font-weight:900;color:#ff5c7a;">🔒 Kräver ${c.minDepth} m rekord (Nu: ${d.bestDepth} m)</div>`;
        } else {
          lockFooter = `<div style="margin-top:6px;font-size:10.5px;font-weight:950;color:#fde047;">🔓 Lås upp nu: ${c.unlockShards} Ω</div>`;
        }
      }

      return `
        <div class="class-card ${selected ? 'selected' : ''} ${focused ? 'gp-focus' : ''}" data-cls="${c.id}" style="${!unlocked && !depthMet ? 'opacity:0.65;' : ''}">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:5px;">
            ${getClassSvg(c, 42)}
            <div>
              <div style="font-size:12px;font-weight:950;color:${c.color};">${c.name} ${selected ? '✓' : ''}</div>
              <div style="font-size:9.8px;color:#94a3b8;font-weight:800;">${c.title}</div>
            </div>
          </div>
          ${renderStatLinesHtml(getClassStatLines(c), true)}
          ${lockFooter}
        </div>`;
    }).join('');

    this.el['class-strip'].querySelectorAll('.class-card').forEach((card) => {
      card.addEventListener('pointerenter', () => sfx.playUiHover());
      card.addEventListener('click', () => {
        const id = (card as HTMLElement).dataset.cls as any;
        this.selectOrUnlockClass(id);
        this.renderLabClassesAndContracts();
        this.syncLabWallet();
      });
    });
  }

  private selectOrUnlockClass(id: any): void {
    const def = SLIME_CLASSES.find((c) => c.id === id);
    if (!def) return;
    const d = saveStore.data;
    if (!d.unlockedClasses.includes(id)) {
      const meetsMilestone = d.runsPlayed >= def.minRuns && d.bestDepth >= def.minDepth;
      if (meetsMilestone && d.coreShards >= def.unlockShards) {
        d.coreShards -= def.unlockShards;
        d.unlockedClasses.push(id);
        d.selectedClass = id;
        saveStore.save();
        if (d.unlockedClasses.length >= 2) achievements.unlock('ach_class2');
        sfx.init();
        this.showRewardShowcase({
          category: '🧪 NY SLEM-KARAKTÄR UPPLÅST!',
          title: def.name,
          subtitle: `${def.title} • REDO FÖR DYK`,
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
    d.selectedClass = id;
    saveStore.save();
    sfx.init();
    sfx.playUiMove();
  }

  // ================= 3. FAST 3-CARD IN-RUN LEVEL-UP DRAFT =================
  private openLevelUpDraftModal(): void {
    if (rpg.pendingSkillChoices.length === 0) return;
    this.sim.mode = 'paused';
    this.overlay = 'levelup';
    this.levelupFocusIdx = 0;
    this.renderLevelUpCards();
    this.el['levelup-modal'].classList.add('show');
    setTimeout(() => coach.tryTrigger('tut_levelup_draft'), 120);
  }

  private renderLevelUpCards(): void {
    this.el['levelup-grid'].innerHTML = rpg.pendingSkillChoices
      .map(
        (n, idx) => `
        <div class="draft-card ${idx === this.levelupFocusIdx ? 'gp-focus' : ''}" data-skid="${n.id}">
          <div>
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
              ${getSkillSvg(n, 54)}
              <div>
                <div style="font-size:10px;font-weight:900;color:#94a3b8;text-transform:uppercase;">${n.branch}</div>
                <div style="font-size:15px;font-weight:950;color:${n.color};">${n.name}</div>
              </div>
            </div>
            ${renderStatLinesHtml(getSkillStatLines(n))}
          </div>
          <button class="btn-pill accent" style="margin-top:10px;width:100%;">VÄLJ MUTATION [A]</button>
        </div>`
      )
      .join('');

    this.el['levelup-grid'].querySelectorAll('.draft-card').forEach((card) => {
      card.addEventListener('pointerenter', () => sfx.playUiHover());
      card.addEventListener('click', () => {
        const id = (card as HTMLElement).dataset.skid!;
        const node = rpg.pendingSkillChoices.find((x) => x.id === id);
        if (node) this.pickLevelUpSkill(node);
      });
    });
  }

  private pickLevelUpSkill(n: SkillNodeDef): void {
    rpg.unlockedSkills.add(n.id);
    rpg.pendingSkillChoices = [];
    if (n.id === 'v1') {
      rpg.maxHp += 45;
      rpg.hp += 45;
    }
    if (n.id === 'v5') rpg.lives += 1;

    coach.completeCurrent(false);
    this.el['levelup-modal'].classList.remove('show');
    this.overlay = 'none';
    this.sim.mode = 'playing';
    this.sim.player.invulnTimer = Math.max(this.sim.player.invulnTimer, 0.75);
    this.sim.slowMoTimer = Math.max(this.sim.slowMoTimer, 0.25);
    sfx.playDopamineReward('standard');
    input.rumble(0.45, 0.7, 130);
    this.syncHUD();
  }

  // ================= 4. CLEAN TAB-FREE OUTPOST CHECKPOINT STATION =================
  private openOutpostModal(): void {
    this.sim.mode = 'paused';
    this.overlay = 'outpost';
    this.outpostFocusIdx = SHOP_ITEMS.length; // Default focus on "Dyk Vidare" button!
    if (this.el['btn-outpost-risk']) {
      this.el['btn-outpost-risk'].style.display = saveStore.data.runsPlayed >= 1 ? 'inline-block' : 'none';
    }
    this.renderOutpostStation();
    this.el['outpost-modal'].classList.add('show');
    setTimeout(() => coach.tryTrigger('tut_outpost_station'), 120);
  }

  private renderOutpostStation(): void {
    if (this.el['outpost-gems']) this.el['outpost-gems'].textContent = String(rpg.gems);
    if (this.el['outpost-keys']) this.el['outpost-keys'].textContent = String(rpg.keys);
    if (this.el['outpost-hp']) this.el['outpost-hp'].textContent = `${Math.ceil(rpg.hp)}/${rpg.maxHp}`;

    if (rpg.pendingRelicChoices.length > 0) {
      this.el['outpost-shop-grid'].innerHTML = `
        <div class="draft-panel">
          <div style="font-size:12.5px;font-weight:950;color:#e879f9;margin-bottom:6px;">🔮 VÄLJ 1 FÄLT-RELIK FÖR DETTA DYK:</div>
          <div class="draft-grid">
            ${rpg.pendingRelicChoices
              .map(
                (r, idx) => `
              <div class="draft-card ${idx === this.outpostFocusIdx ? 'gp-focus' : ''}" data-orid="${r.id}">
                <div>
                  <div style="display:flex;align-items:center;gap:9px;margin-bottom:6px;">
                    ${getRelicSvg(r, 48)}
                    <div>
                      <div style="font-size:13px;font-weight:950;color:${r.color};">${r.name}</div>
                      <div style="font-size:10px;color:#fde68a;font-weight:900;">[${r.tags.join(' • ')}]</div>
                    </div>
                  </div>
                  ${renderStatLinesHtml(getRelicStatLines(r), true)}
                </div>
                <button class="btn-pill accent" style="margin-top:8px;width:100%;">TA RELIK</button>
              </div>`
              )
              .join('')}
          </div>
        </div>`;

      this.el['outpost-shop-grid'].querySelectorAll('.draft-card').forEach((c) => {
        c.addEventListener('click', () => this.pickOutpostRelic((c as HTMLElement).dataset.orid!));
      });
    } else {
      this.el['outpost-shop-grid'].innerHTML = `<div class="draft-grid">${SHOP_ITEMS.map(
        (item, idx) => `
          <div class="draft-card ${idx === this.outpostFocusIdx ? 'gp-focus' : ''}" data-oshid="${item.id}">
            <div>
              <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">
                ${getShopSvg(item.id, 48)}
                <div style="font-size:13.5px;font-weight:950;color:#eef6ff;">${item.title}</div>
              </div>
              ${renderStatLinesHtml(getShopStatLines(item), true)}
            </div>
            <button class="btn-pill ${rpg.gems >= item.cost ? 'accent' : ''}" style="margin-top:8px;width:100%;">${item.cost} 💎</button>
          </div>`
      ).join('')}</div>`;

      this.el['outpost-shop-grid'].querySelectorAll('.draft-card').forEach((c) => {
        c.addEventListener('click', () => this.buyOutpostItem((c as HTMLElement).dataset.oshid!));
      });
    }

    const baseCount = rpg.pendingRelicChoices.length > 0 ? rpg.pendingRelicChoices.length : SHOP_ITEMS.length;
    this.el['btn-outpost-drop']?.classList.toggle('gp-focus', this.outpostFocusIdx === baseCount);
    this.el['btn-outpost-risk']?.classList.toggle('gp-focus', this.outpostFocusIdx === baseCount + 1);
  }

  private buyOutpostItem(id: string): void {
    const item = SHOP_ITEMS.find((x) => x.id === id);
    if (!item || rpg.gems < item.cost) {
      sfx.playHurt();
      return;
    }
    rpg.gems -= item.cost;
    if (id === 'heal') {
      rpg.hp = Math.min(rpg.maxHp, rpg.hp + 50);
      slimeware.overheat = 0;
    } else if (id === 'key') {
      rpg.keys += 1;
    } else if (id === 'draft') {
      rpg.rollRelicDraftChoices(3);
      this.outpostFocusIdx = 0;
    }
    sfx.playSkillUnlock();
    this.renderOutpostStation();
    this.syncHUD();
  }

  private pickOutpostRelic(id: string): void {
    const def = RELIC_CATALOG.find((r) => r.id === id);
    const pre = def ? getRelicStatLines(def) : [];
    const picked = rpg.pickRelicFromDraft(id);
    if (!picked) return;
    this.outpostFocusIdx = SHOP_ITEMS.length;
    this.renderOutpostStation();
    this.syncHUD();
    this.showRewardShowcase({
      category: '🔮 FÄLT-RELIK AKTIVERAD!',
      title: picked.name,
      subtitle: `[${picked.tags.join(' • ')}]`,
      svgHtml: getRelicSvg(picked, 96),
      accentColor: picked.color,
      tier: 'epic',
      stats: pre,
    });
  }

  private leaveOutpostAndDrop(risk: boolean): void {
    coach.completeCurrent(false);
    this.el['outpost-modal'].classList.remove('show');
    this.overlay = 'none';
    this.sim.mode = 'playing';
    this.sim.retractBridgeAndDrop(risk);
    this.syncHUD();
  }

  // ================= 5. STANDALONE CODEX & SETTINGS MODALS =================
  private openCodexModal(): void {
    coach.completeCurrent(false);
    this.hideAllModals();
    this.overlay = 'codex';
    this.renderBestiaryAndAchievements();
    this.el['codex-modal'].classList.add('show');
  }

  private closeCodexModal(): void {
    this.hideAllModals();
    this.overlay = 'title';
    this.renderTitleScreen();
    this.el['title-screen'].classList.add('show');
  }

  private openSettingsModal(from: ActiveOverlay): void {
    coach.completeCurrent(false);
    this.prevOverlayBeforeSettings = from;
    this.hideAllModals();
    this.overlay = 'settings';
    this.refreshDynamicGlyphs();
    this.renderStatsAndSettings();
    this.el['settings-modal'].classList.add('show');
  }

  private closeSettingsModal(): void {
    this.hideAllModals();
    if (this.prevOverlayBeforeSettings === 'gameover') {
      this.overlay = 'gameover';
      this.el['gameover-modal'].classList.add('show');
    } else {
      this.overlay = 'title';
      this.renderTitleScreen();
      this.el['title-screen'].classList.add('show');
    }
  }

  // ================= 6. RIPPERDOC X-RAY CANVAS =================
  private renderRipperXrayCanvas(): void {
    const c = this.xrayCanvas;
    const g = this.xrayCtx;
    const w = c.width;
    const h = c.height;
    const t = performance.now() * 0.002;
    const sw = slimeware.computeStats();

    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(46,247,159,0.07)';
    g.lineWidth = 1;
    for (let x = 0; x < w; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y < h; y += 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }

    const sx = 95, sy = 134, sr = 56;
    g.strokeStyle = sw.overclockPct > 0 ? '#f0abfc' : '#2ef79f';
    g.lineWidth = 2.5;
    g.beginPath();
    for (let i = 0; i <= 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const r = sr + Math.sin(a * 4 + t * 3) * 2.5;
      if (i === 0) g.moveTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
      else g.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
    }
    g.closePath();
    g.fillStyle = 'rgba(16, 48, 42, 0.45)';
    g.fill();
    g.stroke();

    const nodeCoords: [number, number][] = [
      [sx, sy], [sx - 34, sy + 26], [sx + 26, sy + 6], [sx, sy + 50], [sx + 18, sy - 24], [sx - 26, sy - 20],
    ];
    nodeCoords.forEach(([nx, ny], idx) => {
      const imp = slimeware.getEquipped(SLOTS_ORDER[idx]);
      const active = idx === this.selectedSlotIdx;
      g.fillStyle = imp.color;
      g.beginPath();
      g.arc(nx, ny, active ? 8 + Math.sin(t * 6) * 2 : 5.5, 0, Math.PI * 2);
      g.fill();
      if (active) {
        g.strokeStyle = '#fff';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(nx, ny, 13.5, 0, Math.PI * 2);
        g.stroke();
      }
    });

    const rx = 232, ry = 130, rr = 60;
    const axes = [
      { lbl: 'HOPP', val: Math.min(1, sw.jumpHeightMult / 1.75) },
      { lbl: 'DASH', val: Math.min(1, sw.dashLengthMult / 1.85) },
      { lbl: 'DPS', val: Math.min(1, sw.weaponDpsMult / 2.1) },
      { lbl: 'REKYL', val: Math.min(1, sw.recoilLiftMult / 1.45) },
      { lbl: 'STYR', val: Math.min(1, sw.airControlMult / 1.6) },
      { lbl: 'CRIT', val: Math.min(1, sw.critChance / 0.65) },
    ];
    g.strokeStyle = 'rgba(148,163,184,0.25)';
    for (const ring of [0.35, 0.7, 1.0]) {
      g.beginPath();
      axes.forEach((_, i) => {
        const a = -Math.PI / 2 + (i / 6) * Math.PI * 2;
        const px = rx + Math.cos(a) * rr * ring;
        const py = ry + Math.sin(a) * rr * ring;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      });
      g.closePath();
      g.stroke();
    }
    g.beginPath();
    axes.forEach((ax, i) => {
      const a = -Math.PI / 2 + (i / 6) * Math.PI * 2;
      const px = rx + Math.cos(a) * rr * Math.max(0.2, ax.val);
      const py = ry + Math.sin(a) * rr * Math.max(0.2, ax.val);
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    });
    g.closePath();
    g.fillStyle = 'rgba(56, 232, 255, 0.26)';
    g.fill();
    g.strokeStyle = '#38e8ff';
    g.lineWidth = 2;
    g.stroke();

    g.fillStyle = '#cbd5e1';
    g.font = '900 9.5px sans-serif';
    g.textAlign = 'center';
    axes.forEach((ax, i) => {
      const a = -Math.PI / 2 + (i / 6) * Math.PI * 2;
      g.fillText(ax.lbl, rx + Math.cos(a) * (rr + 14), ry + Math.sin(a) * (rr + 14) + 3);
    });

    const st = rpg.getStats();
    g.fillStyle = '#2ef79f';
    g.font = '900 10.5px sans-serif';
    g.textAlign = 'left';
    g.fillText(`HOPP: ${Math.round(st.jumpVel)} px/s  •  DASH: ${Math.round(st.dashSpeed * st.dashDuration)} px`, 10, 260);
    g.fillStyle = '#7dd3fc';
    g.fillText(`MAX HP: ${100 + saveStore.getMetaLevel('meta_hp') * 15}  •  VAPEN-DPS: ${Math.round(st.weaponDmg / st.fireInterval)}`, 10, 276);
  }

  private renderBestiaryAndAchievements(): void {
    const best = saveStore.data.bestiary;
    const enemyKeys = Object.keys(ENEMY_INFO) as EnemyType[];
    const seenCount = enemyKeys.filter((k) => (best[k] || 0) > 0).length;

    const bestHtml = `
      <div class="bestiary-section-title">👾 BESTIARIUM (${seenCount} / ${enemyKeys.length} UPPTÄCKTA ARTER)</div>
      <div class="bestiary-grid">
        ${enemyKeys
          .map((k) => {
            const info = ENEMY_INFO[k];
            const kills = best[k] || 0;
            return `
              <div class="bestiary-card ${kills > 0 ? 'seen' : ''}" style="display:flex;gap:10px;align-items:center;">
                <img class="bestiary-portrait" src="${getEnemyPortraitDataUrl(k)}" alt="${info.name}" style="${kills > 0 ? '' : 'filter:grayscale(1) brightness(0.42);'}" />
                <div style="flex:1;">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <b style="color:${kills > 0 ? '#2ef79f' : '#94a3b8'};font-size:12px;">${kills > 0 ? info.name : '???'}</b>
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

    if (this.el['bestiary-content']) this.el['bestiary-content'].innerHTML = bestHtml + achHtml;
  }

  private renderStatsAndSettings(): void {
    const set = saveStore.data.settings;
    const heat = saveStore.data.activeHeatLevel || 0;
    const lang = set.lang || 'sv';

    this.el['rpg-stats-grid'].innerHTML =
      `<div class="rpg-stat-card" style="grid-column:1/-1;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;border-color:rgba(56,232,255,0.4);">
        <div>
          <span style="color:#38e8ff;font-weight:950;">🎮 KONTROLL-PROFIL (ROG ALLY X / PS4 / IPEGA / MUS):</span>
          <div style="font-size:10.5px;color:#cbd5e1;">Aktiv: <b>${input.deviceLabel()}</b> • Detekterad: <i>${input.detectedGamepadName}</i></div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="btn-pill ${set.controllerProfile === 'auto' ? 'accent' : ''}" data-prof="auto">Auto</button>
          <button class="btn-pill ${set.controllerProfile === 'ally' ? 'accent' : ''}" data-prof="ally">ROG Ally X</button>
          <button class="btn-pill ${set.controllerProfile === 'ps' ? 'accent' : ''}" data-prof="ps">PS4 DualShock</button>
          <button class="btn-pill ${set.controllerProfile === 'ipega_std' ? 'accent' : ''}" data-prof="ipega_std">iPega (X-Mode)</button>
          <button class="btn-pill ${set.controllerProfile === 'ipega_hid' ? 'accent' : ''}" data-prof="ipega_hid">iPega (HID)</button>
          <button class="btn-pill ${set.controllerProfile === 'kb' ? 'accent' : ''}" data-prof="kb">KB + Mus</button>
        </div>
      </div>` +
      `<div class="rpg-stat-card" style="grid-column:1/-1;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;border-color:rgba(249,115,22,0.45);">
        <div>
          <span style="color:#fb923c;font-weight:950;">${tr('heatProtocol', lang)}: NIVÅ ${heat} / 10</span>
          <div style="font-size:10.5px;color:#cbd5e1;">+${heat * 18}% Fiende-HP & Fart  •  +${heat * 20}% Ω Kärnskärvor</div>
        </div>
        <div style="display:flex;gap:8px;">
          <button class="btn-pill" id="btn-heat-dec">− Heat</button>
          <button class="btn-pill warn" id="btn-heat-inc">+ Heat</button>
        </div>
      </div>` +
      `<div class="rpg-stat-card" style="grid-column:1/-1;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;">
        <span><b>Tutorial, Visuellt & Haptics:</b></span>
        <button class="btn-pill" id="tog-tut">Guidad Tutorial: ${set.tutorialEnabled !== false ? 'PÅ' : 'AV'}</button>
        <button class="btn-pill warn" id="btn-reset-tut">🎓 Återställ Tutorial</button>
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

  // ================= 7. DOPAMINE REWARD SHOWCASE SCREEN =================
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
      const k = input.device === 'kb' ? 'SPACE / KLICK' : input.glyph('jump');
      this.el['btn-reward-ok'].textContent = `GRYMT! FORTSÄTT [${k}]`;
    }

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
    if (this.prevModeBeforeReward === 'playing' && this.overlay === 'none') {
      this.sim.mode = 'playing';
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
    g.save();
    g.translate(cx, cy);
    g.rotate(this.rewardTimer * 0.45);
    for (let i = 0; i < 14; i++) {
      const a0 = (i / 14) * Math.PI * 2;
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

  // ================= 8. PAUSE / EXPEDITION REPORT (GAME OVER) / VICTORY =================
  continueEndlessMode(): void {
    this.el['gameover-modal'].classList.remove('show');
    this.overlay = 'none';
    this.sim.mode = 'playing';
    sfx.playSkillUnlock();
    this.syncHUD();
  }

  togglePause(): void {
    if (this.sim.mode === 'playing' && this.overlay === 'none') {
      this.sim.mode = 'paused';
      this.showGameOverModal('pause');
    } else if (this.sim.mode === 'paused' && this.overlay === 'gameover') {
      this.el['gameover-modal'].classList.remove('show');
      this.overlay = 'none';
      this.sim.mode = 'playing';
    }
  }

  private showGameOverModal(kind: 'pause' | 'gameover' | 'victory'): void {
    coach.completeCurrent(false);
    this.overlay = 'gameover';
    this.pauseFocusIdx = 0;
    const isPause = kind === 'pause';
    const isVictory = kind === 'victory';
    const dReached = Math.floor(this.sim.depth);

    this.el['go-title'].textContent = isVictory
      ? '🏆 OVERSEER-9 FÖRINTAD — SEGER! 🏆'
      : isPause
      ? '⏸ DYKET PAUSAT'
      : dReached > this.sim.prevBestDepthAtRunStart && dReached > 5
      ? '🚩 NYTT DJUPREKORD! EXPEDITIONS-RAPPORT'
      : 'EXPEDITIONS-RAPPORT // VEX RÄDDAD TILL LABB 9';

    this.el['go-title'].style.color = isVictory ? 'var(--amber)' : isPause ? 'var(--cyan)' : 'var(--emerald)';
    this.el['go-desc'].textContent = isVictory
      ? `Du krossade Slutbossen på ${dReached} m! Allt ditt Guld och dina Skärvor är säkrade!`
      : isPause
      ? `Aktuellt djup: ${dReached} m • Du har samlat +${rpg.runGoldEarned} 🪙 detta dyk.`
      : `Dr. Kaelen teleporterade hem din kärna från ${dReached} m med all din insamlade loot!`;

    this.el['btn-resume-pause'].style.display = isPause ? 'inline-block' : 'none';
    if (this.el['btn-pause-settings']) this.el['btn-pause-settings'].style.display = isPause ? 'inline-block' : 'none';
    if (this.el['btn-go-endless']) this.el['btn-go-endless'].style.display = isVictory ? 'inline-block' : 'none';
    if (this.el['btn-go-lab']) {
      this.el['btn-go-lab'].style.display = isPause ? 'none' : 'inline-block';
      this.el['btn-go-lab'].textContent = `🏥 TILL LABB 9 (${saveStore.data.gold} 🪙 / ${saveStore.data.coreShards} Ω)`;
    }

    this.el['go-stats'].innerHTML = `
      <div class="rpg-stat-card">Djup nått (Rekord: ${saveStore.data.bestDepth} m)<b>${dReached} m</b></div>
      <div class="rpg-stat-card">Guld Tjänat (Totalt: ${saveStore.data.gold} 🪙)<b style="color:#facc15;">+${rpg.runGoldEarned} 🪙</b></div>
      <div class="rpg-stat-card">Kärnskärvor (Totalt: ${saveStore.data.coreShards} Ω)<b style="color:#c074ff;">+${this.sim.runShardsEarned} Ω</b></div>
      <div class="rpg-stat-card">Kistor Öppnade / Kills<b>${rpg.runChestsOpened} 🧰 / ${this.sim.kills} kills</b></div>`;

    if (this.el['go-unlocks-box']) {
      const notes: string[] = [];
      if (!isPause && saveStore.data.runsPlayed === 1) {
        notes.push('🎉 <b>NYTT UPPLÅST: LABB 9 & RIPPERDOC KAELEN!</b> Bygg om Vex permanent inför nästa dyk!');
      }
      if (rpg.runBlueprintsFound.length > 0) {
        notes.push(`📜 <b>Nya Ritningar till Ripperdoc:</b> ${rpg.runBlueprintsFound.join(', ')}`);
      }
      if (rpg.runContractsDone.length > 0) {
        notes.push(`🎯 <b>Kontrakt Avklarade:</b> ${rpg.runContractsDone.map((c) => c.title).join(', ')}`);
      }
      this.el['go-unlocks-box'].innerHTML = notes.length
        ? `<div style="background:rgba(46,247,159,0.1);border:1px solid #2ef79f;border-radius:10px;padding:9px 12px;font-size:12px;color:#eef6ff;text-align:left;line-height:1.45;">${notes.join('<br/>')}</div>`
        : '';
    }

    this.updatePauseFocusHighlight();
    this.el['gameover-modal'].classList.add('show');

    if (!isPause) {
      setTimeout(() => coach.tryTrigger('tut_gameover_to_lab'), 180);
    }
  }

  private updatePauseFocusHighlight(): void {
    const isPause = this.sim.mode === 'paused';
    const isVictory = this.sim.mode === 'victory';
    this.el['btn-resume-pause']?.classList.toggle('gp-focus', isPause && this.pauseFocusIdx === 0);
    this.el['btn-go-endless']?.classList.toggle('gp-focus', isVictory && this.pauseFocusIdx === 0);
    this.el['btn-go-lab']?.classList.toggle('gp-focus', !isPause && !isVictory && this.pauseFocusIdx === 0);
    this.el['btn-go-retry']?.classList.toggle('gp-focus', this.pauseFocusIdx === 1);
  }
}
