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
  TAG_SET_BONUSES,
  SKILL_NODES,
  META_UPGRADES,
  MetaUpgradeDef,
  SkillNodeDef,
  SynergyTag,
} from '../rpg/Progression';
import {
  storyRewards,
  DIFFICULTY_MODES,
  DifficultyId,
  STORY_ACTS,
  DAILY_LOGIN_REWARDS,
  MILESTONE_CHEST_NODES,
  QuestDef,
} from '../rpg/StoryAndRewards';
import { GameSimulation } from '../game/GameSimulation';
import { achievements, ACHIEVEMENTS } from '../platform/Achievements';
import { ENEMY_INFO, EnemyType, BOSS_ROSTER } from '../world/ChunkGenerator';
import { coach } from './TutorialCoach';
import { RunScreen, RunScreenQueue, resolveRunMode } from './RunFlow';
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
  getChestSvg,
  getDifficultySvg,
  getStoryCharacterSvg,
  getQuestEmblemSvg,
  getLevelUpCrestSvg,
  getHudWeaponBadgeSvg,
  getBossPortraitDataUrl,
  getSynergyTagSvg,
} from '../rendering/MenuArtwork';

const BODY_SLOTS_ORDER: SlimewareSlot[] = ['core', 'thrusters', 'membrane', 'optics', 'wetware'];

/** A held jump key must not pick a card the instant the draft opens. */
const LEVELUP_INPUT_GUARD = 0.35;

export type LabTab = 'meta' | 'armory' | 'ripper' | 'story' | 'rewards' | 'classes';
export type CodexTab = 'trophies' | 'bestiary' | 'synergies';
export type MetaFilter = 'all' | 'mobility' | 'vitality' | 'economy';
type ActiveOverlay = 'none' | 'title' | 'lab' | 'levelup' | 'outpost' | 'codex' | 'settings' | 'gameover';

export class UIController {
  private overlay: ActiveOverlay = 'title';
  private prevOverlayBeforeSettings: ActiveOverlay = 'title';
  private labTab: LabTab = 'meta';
  private codexTab: CodexTab = 'trophies';
  private metaFilter: MetaFilter = 'all';

  // Gamepad Focus Indices per clean separated screen
  private titleFocusIdx = 0; // 0: Start, 1: Labb 9, 2: Armory, 3: Rewards, 4: Quests, 5: Codex, 6: Daily, 7: Settings
  private selectedMetaIdx = 0;
  private selectedArmoryIdx = 0;
  private selectedSlotIdx = 0;
  private selectedImplantIdx = 0;
  private selectedClassIdx = 0;
  private levelupFocusIdx = 0;
  private outpostFocusIdx = 0;
  private pauseFocusIdx = 0;
  private commsTimer = 0;

  private el: Record<string, HTMLElement> = {};
  private lastCache: Record<string, string | number> = {};

  private xrayCanvas!: HTMLCanvasElement;
  private xrayCtx!: CanvasRenderingContext2D;
  private armoryCanvas!: HTMLCanvasElement;
  private armoryCtx!: CanvasRenderingContext2D;
  private rwCanvas!: HTMLCanvasElement;
  private rwCtx!: CanvasRenderingContext2D;

  // Dopamine Reward Showcase State + FIFO Queue (Never misses or overwrites Chest / Level-Up rewards!)
  private rewardOpen = false;
  private rewardQueue: RewardShowcasePayload[] = [];
  private runScreens = new RunScreenQueue();
  private screenAge = 0;
  private rewardTimer = 0;
  private rewardAccent = '#2ef79f';
  private rwSparks: { x: number; y: number; vx: number; vy: number; r: number; col: string; life: number; max: number; rot: number; vr: number }[] = [];

  constructor(private sim: GameSimulation) {}

  init(): void {
    storyRewards.syncDailyLoginOnBoot();

    const ids = [
      'game-shell', 'hud', 'hp-fill', 'hp-text', 'plasma-fill', 'xp-fill', 'fever-fill',
      'lives-row', 'hud-lvl', 'hud-diff-pill', 'hud-device-pill', 'hud-depth', 'hud-zone', 'fever-banner',
      'hud-quest-pill', 'hud-quest-title', 'hud-quest-prog', 'hud-quest-fill',
      'boss-bar-wrap', 'boss-title', 'boss-hp-fill',
      'hud-gold', 'hud-keys', 'hud-gems', 'btn-audio', 'btn-pause',
      'hud-loadout-pill', 'hud-wpn-svg', 'hud-wpn-name', 'hud-stomp-tag',
      'combo-box', 'combo-rank', 'combo-sub', 'combo-bar-fill',
      'comms-box', 'comms-avatar', 'comms-speaker', 'comms-text',
      'gauge-top-lbl', 'gauge-fill', 'gauge-dot', 'gauge-next-lbl',
      'title-screen', 'title-crest-slot', 'best-strip', 'title-story-banner',
      'title-diff-row', 'title-diff-desc', 'title-device-banner',
      'btn-title-resume', 'btn-title-start', 'btn-title-lab', 'btn-title-armory',
      'btn-title-rewards', 'btn-title-quests', 'btn-title-daily', 'btn-title-codex', 'btn-title-settings',
      'lab-modal', 'modal-crest-slot', 'lab-gold', 'lab-shards', 'lab-bps', 'lab-evo-stage', 'lab-active-class',
      'tab-lab-meta', 'tab-lab-armory', 'tab-lab-ripper', 'tab-lab-story', 'tab-lab-rewards', 'tab-lab-classes',
      'view-lab-meta', 'view-lab-armory', 'view-lab-ripper', 'view-lab-story', 'view-lab-rewards', 'view-lab-classes',
      'lab-build-summary', 'lab-meta-filters', 'lab-evo-banner', 'lab-meta-grid',
      'armory-stat-bars', 'btn-armory-scan', 'armory-weapon-list',
      'story-campaign-content', 'rewards-vault-content',
      'chrome-load-txt', 'chrome-bar-fill', 'btn-scan-blueprint', 'slot-pills', 'implant-list',
      'contracts-grid', 'class-strip', 'btn-lab-back', 'lab-diff-label', 'btn-lab-dive',
      'levelup-modal', 'levelup-grid',
      'outpost-modal', 'outpost-gems', 'outpost-keys', 'outpost-hp', 'outpost-build-strip', 'outpost-shop-grid', 'btn-outpost-drop', 'btn-outpost-risk',
      'codex-modal', 'tab-codex-trophies', 'tab-codex-bestiary', 'tab-codex-synergies', 'btn-close-codex', 'bestiary-content',
      'settings-modal', 'btn-close-settings', 'title-controls-grid', 'rpg-stats-grid',
      'gameover-modal', 'go-crest-slot', 'go-title', 'go-desc', 'go-stats', 'go-build-strip', 'go-unlocks-box',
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
    this.armoryCanvas = document.getElementById('armoryPreviewCanvas') as HTMLCanvasElement;
    this.armoryCtx = this.armoryCanvas.getContext('2d')!;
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
    this.el['btn-title-lab']?.addEventListener('click', () => this.openLabHubFromMenu('meta'));
    this.el['btn-title-armory']?.addEventListener('click', () => this.openLabHubFromMenu('armory'));
    this.el['btn-title-rewards']?.addEventListener('click', () => this.openLabHubFromMenu('rewards'));
    this.el['btn-title-quests']?.addEventListener('click', () => this.openLabHubFromMenu('story'));
    this.el['btn-title-daily']?.addEventListener('click', () => this.startGameFromTitle(true));
    this.el['btn-title-codex']?.addEventListener('click', () => this.openCodexModal());
    this.el['btn-title-settings']?.addEventListener('click', () => this.openSettingsModal('title'));

    this.el['btn-audio']?.addEventListener('click', () => {
      sfx.init();
      sfx.setMuted(!sfx.muted);
      this.el['btn-audio'].textContent = sfx.muted ? '🔇' : '🔊';
    });
    this.el['btn-pause']?.addEventListener('click', () => this.togglePause());

    // Labb 9 Navigation (6 Organized Tabs!)
    this.el['tab-lab-meta']?.addEventListener('click', () => this.switchLabTab('meta'));
    this.el['tab-lab-armory']?.addEventListener('click', () => this.switchLabTab('armory'));
    this.el['tab-lab-ripper']?.addEventListener('click', () => this.switchLabTab('ripper'));
    this.el['tab-lab-story']?.addEventListener('click', () => this.switchLabTab('story'));
    this.el['tab-lab-rewards']?.addEventListener('click', () => this.switchLabTab('rewards'));
    this.el['tab-lab-classes']?.addEventListener('click', () => this.switchLabTab('classes'));
    this.el['btn-armory-scan']?.addEventListener('click', () => this.scanRandomBlueprintWithGold('weapon'));
    this.el['btn-scan-blueprint']?.addEventListener('click', () => this.scanRandomBlueprintWithGold('body'));
    this.el['btn-lab-back']?.addEventListener('click', () => this.closeLabToTitle());
    this.el['btn-lab-dive']?.addEventListener('click', () => this.startGameFromTitle(false));

    // Outpost Station
    this.el['btn-outpost-drop']?.addEventListener('click', () => this.leaveOutpostAndDrop(false));
    this.el['btn-outpost-risk']?.addEventListener('click', () => this.leaveOutpostAndDrop(true));

    // Codex 3-Tab Archive & Light-Dismiss Backdrops
    this.el['tab-codex-trophies']?.addEventListener('click', () => this.switchCodexTab('trophies'));
    this.el['tab-codex-bestiary']?.addEventListener('click', () => this.switchCodexTab('bestiary'));
    this.el['tab-codex-synergies']?.addEventListener('click', () => this.switchCodexTab('synergies'));
    this.el['btn-close-codex']?.addEventListener('click', () => this.closeCodexModal());
    this.el['btn-close-settings']?.addEventListener('click', () => this.closeSettingsModal());
    this.el['codex-modal']?.addEventListener('click', (e) => {
      if (e.target === this.el['codex-modal']) this.closeCodexModal();
    });
    this.el['settings-modal']?.addEventListener('click', (e) => {
      if (e.target === this.el['settings-modal']) this.closeSettingsModal();
    });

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
      if (this.overlay === 'lab' && this.labTab === 'armory') this.renderArmoryTab();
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
    bus.on('levelup:draft', ({ level }) => {
      if (this.sim.mode !== 'gameover') this.enqueueRunScreen({ kind: 'levelup', level });
    });
    bus.on('outpost:arrived', () => this.enqueueRunScreen({ kind: 'outpost' }));
    bus.on('screen:changed', ({ top }) => {
      if (top === 'gameover' || top === 'victory') this.enqueueRunScreen({ kind: 'end', result: top });
    });
    bus.on('combat:milestone', () => {
      const shell = this.el['game-shell'];
      if (shell) {
        shell.classList.remove('dopamine-surge');
        void shell.offsetWidth;
        shell.classList.add('dopamine-surge');
      }
    });
    bus.on('reward:claim', (payload) => this.enqueueRunScreen({ kind: 'reward', payload }));
  }

  // ================= RUN FLOW: ONE BLOCKING SCREEN AT A TIME =================
  private isScreenOpen(): boolean {
    return this.rewardOpen || this.overlay !== 'none';
  }

  /** Every run event that needs the player's attention goes through here. */
  private enqueueRunScreen(screen: RunScreen): void {
    this.runScreens.push(screen);
    if (!this.isScreenOpen()) this.advanceRunFlow();
    else if (this.rewardOpen) this.refreshRewardOkButtonLabel();
  }

  /** Call after closing a screen: opens the next queued one, or lets the run continue. */
  private advanceRunFlow(): void {
    while (!this.isScreenOpen()) {
      const next = this.runScreens.next();
      if (!next) break;
      if (next.kind === 'reward') this.presentRewardPayloadNow(next.payload);
      else if (next.kind === 'levelup') this.openLevelUpDraftModal(next.level);
      else if (next.kind === 'outpost') this.openOutpostModal();
      else this.showGameOverModal(next.result);
    }
    this.syncRunMode();
  }

  /** The simulation mode is derived from the open screen, so a run can never stay paused behind nothing. */
  private syncRunMode(): void {
    const mode = resolveRunMode(this.sim.mode, this.isScreenOpen());
    if (mode === this.sim.mode) return;
    this.sim.mode = mode;
    if (mode === 'playing') {
      this.sim.player.invulnTimer = Math.max(this.sim.player.invulnTimer, 0.85);
      this.sim.slowMoTimer = Math.max(this.sim.slowMoTimer, 0.28);
      input.clearPresses();
    }
  }

  private resetRunFlow(): void {
    this.runScreens.clear();
    this.rewardQueue.length = 0;
    this.rewardOpen = false;
    this.el['reward-showcase']?.classList.remove('show');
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
      this.el['title-device-banner'].textContent = `✓ Aktiv styrning: ${input.deviceLabel()} • PixiJS v8 Custom Normal-Lights • ROG Ally X / PS4 / iPega / PC`;
    }

    if (this.el['title-controls-grid']) {
      this.el['title-controls-grid'].innerHTML = `
        <div class="ctrl-item"><kbd>${input.glyph('move')}</kbd> <span style="color:#64748b;font-size:10px;">(${input.deviceLabel()})</span><br/>Rulla, Snabbdyk i luckor [Ner] & Sikta Dash</div>
        <div class="ctrl-item"><kbd>${input.glyph('jump')}</kbd> & <kbd>${input.glyph('dash')}</kbd><br/>Hoppa (håll för högre) / <b>Mario-Flipsnurr</b> & <b>Dash</b></div>
        <div class="ctrl-item"><kbd>${input.glyph('fire')}</kbd><br/>Skjut <b>Enkel Gruvpistol → Cyber-Vapen</b></div>
        <div class="ctrl-item"><kbd>${input.glyph('grapple')}</kbd><br/><b>Sticky Grapple-Whip</b> & Mech-Kapning</div>
        <div class="ctrl-item"><kbd>${input.glyph('slam')}</kbd> & <kbd>${input.glyph('chrono')}</kbd><br/><b>Stomp-Dash Nedåt</b> (Lås upp i Labb 9!) & <b>Chrono-Parry</b></div>
        <div class="ctrl-item"><kbd>${pKey}</kbd><br/><b>Pausa</b> & Kontroll-inställningar</div>`;
    }
  }

  update(rawDt: number): void {
    this.syncRunMode();
    this.screenAge += rawDt;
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

    // 3. Clean Title Screen Gamepad Navigation (+ [LB / RB] cycles 3 Difficulty Modes!)
    if (this.overlay === 'title') {
      const diffs: DifficultyId[] = ['standard', 'hard', 'very_hard'];
      if (input.consumePress('menuTabPrev')) {
        const cur = diffs.indexOf(saveStore.data.difficulty || 'standard');
        storyRewards.setDifficulty(diffs[(cur - 1 + 3) % 3]);
        sfx.playUiMove();
        this.renderTitleScreen();
      } else if (input.consumePress('menuTabNext')) {
        const cur = diffs.indexOf(saveStore.data.difficulty || 'standard');
        storyRewards.setDifficulty(diffs[(cur + 1) % 3]);
        sfx.playUiMove();
        this.renderTitleScreen();
      } else if (input.consumePress('menuLeft') || input.consumePress('menuUp')) {
        this.titleFocusIdx = (this.titleFocusIdx - 1 + 8) % 8;
        sfx.playUiMove();
        this.updateTitleFocus();
      } else if (input.consumePress('menuRight') || input.consumePress('menuDown')) {
        this.titleFocusIdx = (this.titleFocusIdx + 1) % 8;
        sfx.playUiMove();
        this.updateTitleFocus();
      } else if (input.consumePress('menuConfirm')) {
        if (this.titleFocusIdx === 0) this.startGameFromTitle(false);
        else if (this.titleFocusIdx === 1) this.openLabHubFromMenu('meta');
        else if (this.titleFocusIdx === 2) this.openLabHubFromMenu('armory');
        else if (this.titleFocusIdx === 3) this.openLabHubFromMenu('rewards');
        else if (this.titleFocusIdx === 4) this.openLabHubFromMenu('story');
        else if (this.titleFocusIdx === 5) this.openCodexModal();
        else if (this.titleFocusIdx === 6) this.startGameFromTitle(true);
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
      const tabs: LabTab[] = ['meta', 'armory', 'ripper', 'story', 'rewards', 'classes'];
      if (input.consumePress('menuTabPrev')) {
        this.switchLabTab(tabs[(tabs.indexOf(this.labTab) - 1 + tabs.length) % tabs.length]);
        sfx.playUiMove();
      } else if (input.consumePress('menuTabNext')) {
        this.switchLabTab(tabs[(tabs.indexOf(this.labTab) + 1) % tabs.length]);
        sfx.playUiMove();
      }

      if (this.labTab === 'meta') {
        const sorted = this.getFilteredMetaUpgrades();
        const n = Math.max(1, sorted.length);
        if (input.consumePress('menuLeft') || input.consumePress('menuUp')) {
          this.selectedMetaIdx = (this.selectedMetaIdx - 1 + n) % n;
          sfx.playUiMove();
          this.renderLabMetaGrid();
        } else if (input.consumePress('menuRight') || input.consumePress('menuDown')) {
          this.selectedMetaIdx = (this.selectedMetaIdx + 1) % n;
          sfx.playUiMove();
          this.renderLabMetaGrid();
        } else if (input.consumePress('menuConfirm') && sorted[this.selectedMetaIdx]) {
          this.buyMetaUpgrade(sorted[this.selectedMetaIdx]);
        }
      } else if (this.labTab === 'armory') {
        const wList = this.getSortedArmoryWeapons();
        if (input.consumePress('menuUp') || input.consumePress('menuLeft')) {
          this.selectedArmoryIdx = (this.selectedArmoryIdx - 1 + wList.length) % wList.length;
          sfx.playUiMove();
          this.renderArmoryTab();
        } else if (input.consumePress('menuDown') || input.consumePress('menuRight')) {
          this.selectedArmoryIdx = (this.selectedArmoryIdx + 1) % wList.length;
          sfx.playUiMove();
          this.renderArmoryTab();
        } else if (input.consumePress('menuConfirm')) {
          const def = wList[this.selectedArmoryIdx];
          if (def) this.installOrUpgradeWeaponInArmory(def);
        }
        this.renderArmoryPreviewCanvas();
      } else if (this.labTab === 'ripper') {
        const slot = BODY_SLOTS_ORDER[this.selectedSlotIdx];
        const list = this.getSortedSlotImplants(slot);
        if (input.consumePress('menuLeft')) {
          this.selectedSlotIdx = (this.selectedSlotIdx - 1 + BODY_SLOTS_ORDER.length) % BODY_SLOTS_ORDER.length;
          this.selectedImplantIdx = 0;
          sfx.playUiMove();
          this.renderRipperLists();
        } else if (input.consumePress('menuRight')) {
          this.selectedSlotIdx = (this.selectedSlotIdx + 1) % BODY_SLOTS_ORDER.length;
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
      } else if (this.labTab === 'story') {
        if (input.consumePress('menuConfirm')) {
          this.claimFirstAvailableQuest();
        }
      } else if (this.labTab === 'rewards') {
        if (input.consumePress('menuConfirm')) {
          this.claimFirstAvailableLoginOrMilestone();
        }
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
      } else if (input.consumePress('menuConfirm') && this.screenAge > LEVELUP_INPUT_GUARD) {
        const chosen = rpg.pendingSkillChoices[this.levelupFocusIdx];
        if (chosen) this.pickLevelUpSkill(chosen);
      }
      return;
    }

    // 6. Outpost Checkpoint Station Navigation
    if (this.overlay === 'outpost') {
      const cardList = rpg.pendingRelicChoices.length > 0 ? rpg.pendingRelicChoices : SHOP_ITEMS;
      const totalSlots = cardList.length + 2;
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

    // 7. Codex (with [LB/RB] Sub-Tab Switching!) & Settings Back Navigation
    if (this.overlay === 'codex') {
      const cTabs: CodexTab[] = ['trophies', 'bestiary', 'synergies'];
      if (input.consumePress('menuBack') || input.consumePress('pause')) {
        this.closeCodexModal();
      } else if (input.consumePress('menuTabPrev') || input.consumePress('menuLeft')) {
        this.switchCodexTab(cTabs[(cTabs.indexOf(this.codexTab) - 1 + 3) % 3]);
        sfx.playUiMove();
      } else if (input.consumePress('menuTabNext') || input.consumePress('menuRight')) {
        this.switchCodexTab(cTabs[(cTabs.indexOf(this.codexTab) + 1) % 3]);
        sfx.playUiMove();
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

    // Update Compact Live Story Quest Pill!
    const mq = storyRewards.getActiveMainQuest() || storyRewards.getActiveSideQuests()[0] || null;
    if (this.el['hud-quest-pill']) {
      if (mq) {
        this.el['hud-quest-pill'].style.display = 'block';
        const curVal =
          mq.metric === 'best_depth'
            ? Math.max(saveStore.data.bestDepth, d)
            : storyRewards.getMetricValue(mq.metric);
        const clamped = Math.min(mq.target, curVal);
        const ready = clamped >= mq.target;
        this.el['hud-quest-pill'].classList.toggle('ready', ready);
        this.setDirtyText('hud-quest-title', `${mq.isMain ? '📖' : '⚔'} ${mq.title}`);
        this.setDirtyText('hud-quest-prog', ready ? 'KLAR! 🎁' : `${clamped}/${mq.target}`);
        if (this.el['hud-quest-fill']) {
          this.el['hud-quest-fill'].style.width = `${Math.round((clamped / Math.max(1, mq.target)) * 100)}%`;
        }
      } else {
        this.el['hud-quest-pill'].style.display = 'none';
      }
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

    const diff = storyRewards.getDifficulty();
    if (this.el['hud-diff-pill']) {
      this.el['hud-diff-pill'].textContent = diff.name;
      this.el['hud-diff-pill'].style.color = diff.color;
    }

    this.setDirtyText('lives-row', '❤'.repeat(Math.max(0, rpg.lives)));
    this.setDirtyText('hud-lvl', rpg.level);
    this.setDirtyText('hud-gold', saveStore.data.gold);
    this.setDirtyText('hud-keys', rpg.keys);
    this.setDirtyText('hud-gems', rpg.gems);
    this.setDirtyText('hud-zone', ZONES[this.sim.zoneIdx].name);

    // Sync Live Equipped Weapon Emblem & Stomp-Dash Unlock Status!
    const stats = rpg.getStats();
    const wpnEq = slimeware.getEquipped('weapon');
    const wpnKey = `${stats.sw.weaponKind}_${stats.pistolMk}_${slimeware.getLevel(wpnEq.id)}`;
    if (this.lastCache['hudWpnKey'] !== wpnKey) {
      this.lastCache['hudWpnKey'] = wpnKey;
      if (this.el['hud-wpn-svg']) {
        this.el['hud-wpn-svg'].innerHTML = getHudWeaponBadgeSvg(stats.sw.weaponKind, stats.pistolMk, 24);
      }
      if (this.el['hud-wpn-name']) {
        const wTitle =
          stats.sw.weaponKind === 'pistol'
            ? stats.pistolMk >= 5
              ? 'Guld-Magnum Mk.5'
              : stats.pistolMk >= 3
              ? `Dubbelpistol Mk.${stats.pistolMk}`
              : `Enkel Pistol Mk.${stats.pistolMk}`
            : `${wpnEq.name.split(' ')[0]} Mk.${slimeware.getLevel(wpnEq.id)}`;
        this.el['hud-wpn-name'].textContent = wTitle;
      }
    }
    if (this.el['hud-stomp-tag']) {
      const unlocked = stats.stompDashTier > 0;
      this.el['hud-stomp-tag'].classList.toggle('locked', !unlocked);
      this.setDirtyText(
        'hud-stomp-tag',
        unlocked ? `☄ Stomp LV.${stats.stompDashTier} [${input.glyph('slam')}]` : '🔒 Stomp Låst'
      );
    }
  }

  // ================= 1. CLEAN AAA TITLE SCREEN (WITH 3 DIFFICULTIES & STORY BRIEF!) =================
  renderTitleScreen(): void {
    const d = saveStore.data;
    const diff = storyRewards.getDifficulty();
    const act = storyRewards.getCurrentStoryAct();
    const mq = storyRewards.getActiveMainQuest();

    if (this.el['best-strip']) {
      if (d.runsPlayed > 0) {
        this.el['best-strip'].style.display = 'inline-block';
        this.el['best-strip'].textContent = `🚩 REKORD: ${d.bestDepth} m  •  🪙 GULD: ${d.gold}  •  Ω SKÄRVOR: ${d.coreShards}  •  EVOLUTION: STEG ${storyRewards.computeVisualEvolutionTier()}`;
      } else {
        this.el['best-strip'].style.display = 'none';
      }
    }

    // Active Story Act & Main Quest Brief on Title
    if (this.el['title-story-banner']) {
      this.el['title-story-banner'].innerHTML = `
        ${getStoryCharacterSvg(act.avatar, 48)}
        <div style="flex:1;">
          <div style="font-size:10.5px;font-weight:950;color:${act.color};letter-spacing:1.2px;">${act.title}</div>
          <div style="font-size:11.5px;color:#e2e8f0;margin-top:2px;line-height:1.35;">
            ${mq ? `<b>Aktivt Uppdrag:</b> ${mq.objectiveText} <span style="color:#fde047;">(+${mq.rewardGold}🪙 & Kista!)</span>` : act.synopsis}
          </div>
        </div>`;
    }

    // 3 Official Difficulty Mode Pills (STANDARD / HARD / VERY HARD)
    if (this.el['title-diff-row']) {
      const modes: DifficultyId[] = ['standard', 'hard', 'very_hard'];
      this.el['title-diff-row'].innerHTML = modes
        .map((id) => {
          const cfg = DIFFICULTY_MODES[id];
          const active = diff.id === id;
          return `
            <button type="button" class="diff-pill-btn ${active ? 'active' : ''}" data-diff="${id}" style="${active ? `border-color:${cfg.color};` : ''}">
              ${getDifficultySvg(id, 24)}
              <span>${cfg.shortBadge}</span>
            </button>`;
        })
        .join('');

      this.el['title-diff-row'].querySelectorAll('[data-diff]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = (btn as HTMLElement).dataset.diff as DifficultyId;
          storyRewards.setDifficulty(id);
          sfx.init();
          sfx.playUiMove();
          this.renderTitleScreen();
        });
      });
    }
    if (this.el['title-diff-desc']) {
      this.el['title-diff-desc'].innerHTML = `<span style="color:${diff.color};font-weight:900;">${diff.name}:</span> ${diff.desc}`;
    }

    const totalClaims = storyRewards.countTotalUnclaimedRewards();
    const labBtn = this.el['btn-title-lab'];
    if (labBtn) {
      if (d.runsPlayed === 0) {
        labBtn.classList.add('locked');
        labBtn.innerHTML = '🔒 LABB 9 // BAS & RIPPERDOC <small style="display:block;font-size:10px;color:#94a3b8;">(Kör ditt första dyk för att låsa upp!)</small>';
      } else {
        labBtn.classList.remove('locked');
        const badgeCount = totalClaims + (saveStore.canAffordAnyLabUpgrade() ? 1 : 0);
        const badge = badgeCount > 0 ? `<span class="notif-badge">${badgeCount}</span>` : '';
        labBtn.innerHTML = `🏥 LABB 9 // BAS & RIPPERDOC (${d.gold} 🪙)${badge}`;
      }
    }

    // Notification Badges on Rewards, Quests & Codex shortcuts!
    const loginAndMsReady =
      d.runsPlayed >= 1
        ? DAILY_LOGIN_REWARDS.filter((x) => storyRewards.canClaimLoginDay(x.day)).length +
          MILESTONE_CHEST_NODES.filter((m) => storyRewards.canClaimMilestone(m.id)).length
        : 0;
    if (this.el['btn-title-rewards']) {
      this.el['btn-title-rewards'].innerHTML = `🎁 7-Dagars & Milstolpar${loginAndMsReady > 0 ? `<span class="notif-badge">${loginAndMsReady}</span>` : ''}`;
    }

    const questsReady =
      d.runsPlayed >= 1
        ? (mq && storyRewards.isQuestReadyToClaim(mq) ? 1 : 0) +
          storyRewards.getActiveSideQuests().filter((q) => storyRewards.isQuestReadyToClaim(q)).length
        : 0;
    if (this.el['btn-title-quests']) {
      this.el['btn-title-quests'].innerHTML = `📖 Story & Uppdrag${questsReady > 0 ? `<span class="notif-badge">${questsReady}</span>` : ''}`;
    }

    const achReady = d.runsPlayed >= 1 ? ACHIEVEMENTS.filter((a) => storyRewards.canClaimAchievementReward(a.id)).length : 0;
    if (this.el['btn-title-codex']) {
      this.el['btn-title-codex'].innerHTML = `🏆 Troféer & Katalog${achReady > 0 ? `<span class="notif-badge">${achReady}</span>` : ''}`;
    }
    if (this.el['btn-title-armory']) {
      const wEq = slimeware.getEquipped('weapon');
      const wShort = wEq.id === 'wpn_pistol' ? `Pistol Mk.${rpg.getStats().pistolMk}` : wEq.name.split(' ')[0];
      this.el['btn-title-armory'].innerHTML = d.runsPlayed === 0 ? '🔒 Vapen-Smedja' : `🔫 Vapen (${wShort})`;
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
    this.el['btn-title-armory']?.classList.toggle('gp-focus', this.titleFocusIdx === 2);
    this.el['btn-title-rewards']?.classList.toggle('gp-focus', this.titleFocusIdx === 3);
    this.el['btn-title-quests']?.classList.toggle('gp-focus', this.titleFocusIdx === 4);
    this.el['btn-title-codex']?.classList.toggle('gp-focus', this.titleFocusIdx === 5);
    this.el['btn-title-daily']?.classList.toggle('gp-focus', this.titleFocusIdx === 6);
    this.el['btn-title-settings']?.classList.toggle('gp-focus', this.titleFocusIdx === 7);
  }

  resumeGameFromTitle(): void {
    coach.completeCurrent(false);
    this.resetRunFlow();
    this.hideAllModals();
    this.overlay = 'none';
    this.el['hud'].style.display = 'flex';
    this.sim.resumeSuspendedRun();
    this.syncHUD();
  }

  startGameFromTitle(daily: boolean): void {
    coach.completeCurrent(false);
    this.resetRunFlow();
    this.hideAllModals();
    this.overlay = 'none';
    this.el['hud'].style.display = 'flex';
    this.sim.startRun(undefined, daily);
    this.syncHUD();
  }

  // ================= 2. LABB 9 // ORGANIZED & SORTED ROGUELITE COMMAND HUB =================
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
    this.resetRunFlow();
    this.hideAllModals();
    this.el['hud'].style.display = 'none';
    this.overlay = 'lab';
    this.sim.mode = 'title';
    this.el['lab-modal'].classList.add('show');
    this.syncLabWallet();
    // Automatically open Rewards or Story tab if a chest/quest is waiting to be claimed!
    const hasLoginOrMs =
      DAILY_LOGIN_REWARDS.some((x) => storyRewards.canClaimLoginDay(x.day)) ||
      MILESTONE_CHEST_NODES.some((m) => storyRewards.canClaimMilestone(m.id));
    const mq = storyRewards.getActiveMainQuest();
    const hasQuest =
      (mq && storyRewards.isQuestReadyToClaim(mq)) ||
      storyRewards.getActiveSideQuests().some((q) => storyRewards.isQuestReadyToClaim(q));

    this.switchLabTab(hasLoginOrMs ? 'rewards' : hasQuest ? 'story' : 'meta');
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
    const evo = storyRewards.computeVisualEvolutionTier();
    const diff = storyRewards.getDifficulty();

    if (this.el['lab-gold']) this.el['lab-gold'].textContent = String(d.gold);
    if (this.el['lab-shards']) this.el['lab-shards'].textContent = String(d.coreShards);
    if (this.el['lab-bps']) this.el['lab-bps'].textContent = `${slimeware.blueprints.size} / ${IMPLANT_CATALOG.length}`;
    if (this.el['lab-evo-stage']) this.el['lab-evo-stage'].textContent = `STEG ${evo} / 4`;
    if (this.el['lab-active-class']) {
      this.el['lab-active-class'].textContent = cls.name;
      this.el['lab-active-class'].style.color = cls.color;
    }
    if (this.el['lab-diff-label']) {
      this.el['lab-diff-label'].textContent = diff.shortBadge;
      this.el['lab-diff-label'].style.color = diff.color;
    }

    // Live Tab Notification Badges across ALL Labb 9 Sections!
    const affordableMeta = META_UPGRADES.filter(
      (m) => saveStore.getMetaLevel(m.id) < m.maxLevel && d.gold >= saveStore.getMetaCost(m)
    ).length;
    if (this.el['tab-lab-meta']) {
      this.el['tab-lab-meta'].innerHTML = `🧬 1. Fysik & Förmågor${affordableMeta > 0 ? `<span class="tab-dot-badge emerald">${affordableMeta}</span>` : ''}`;
    }

    const pistolLvl = slimeware.getLevel('wpn_pistol');
    const pistolGoldCost = 22 + pistolLvl * 18;
    const canAffordWeapon =
      (pistolLvl < 5 && (d.gold >= pistolGoldCost || d.coreShards >= this.getImplantUpgradeShardCost(slimeware.getImplant('wpn_pistol')))) ||
      IMPLANT_CATALOG.some(
        (i) => i.slot === 'weapon' && slimeware.hasBlueprint(i.id) && !slimeware.unlocked.has(i.id) && d.coreShards >= this.getImplantShardCost(i)
      );
    if (this.el['tab-lab-armory']) {
      this.el['tab-lab-armory'].innerHTML = `🔫 2. Vapen-Smedja${canAffordWeapon ? '<span class="tab-dot-badge emerald">!</span>' : ''}`;
    }

    const canAffordBody = IMPLANT_CATALOG.some(
      (i) => i.slot !== 'weapon' && i.chromeLoad > 0 && slimeware.hasBlueprint(i.id) && !slimeware.unlocked.has(i.id) && d.coreShards >= this.getImplantShardCost(i)
    );
    if (this.el['tab-lab-ripper']) {
      this.el['tab-lab-ripper'].innerHTML = `🦿 3. Ripperdoc Krom${canAffordBody ? '<span class="tab-dot-badge emerald">!</span>' : ''}`;
    }

    const mq = storyRewards.getActiveMainQuest();
    const qReady =
      (mq && storyRewards.isQuestReadyToClaim(mq) ? 1 : 0) +
      storyRewards.getActiveSideQuests().filter((q) => storyRewards.isQuestReadyToClaim(q)).length;
    if (this.el['tab-lab-story']) {
      this.el['tab-lab-story'].innerHTML = `📖 4. Story & Quests${qReady > 0 ? `<span class="tab-dot-badge">${qReady}</span>` : ''}`;
    }

    const rReady =
      DAILY_LOGIN_REWARDS.filter((x) => storyRewards.canClaimLoginDay(x.day)).length +
      MILESTONE_CHEST_NODES.filter((m) => storyRewards.canClaimMilestone(m.id)).length;
    if (this.el['tab-lab-rewards']) {
      this.el['tab-lab-rewards'].innerHTML = `🎁 5. Kistor & 7-Dagars${rReady > 0 ? `<span class="tab-dot-badge">${rReady}</span>` : ''}`;
    }
  }

  switchLabTab(tab: LabTab): void {
    this.labTab = tab;
    coach.completeCurrent(false);
    (['meta', 'armory', 'ripper', 'story', 'rewards', 'classes'] as const).forEach((t) => {
      if (this.el[`view-lab-${t}`]) {
        const isGrid = t === 'ripper' || t === 'armory';
        this.el[`view-lab-${t}`].style.display = t === tab ? (isGrid ? 'grid' : 'block') : 'none';
      }
      const btn = this.el[`tab-lab-${t}`];
      if (btn) {
        btn.classList.toggle('active', t === tab);
        btn.setAttribute('aria-selected', t === tab ? 'true' : 'false');
        if (t === tab) btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    });

    if (tab === 'meta') {
      this.renderLabMetaGrid();
      setTimeout(() => coach.tryTrigger('tut_lab_meta_gold'), 120);
    } else if (tab === 'armory') {
      this.renderArmoryTab();
      this.renderArmoryPreviewCanvas();
    } else if (tab === 'ripper') {
      this.renderRipperLists();
      this.renderRipperXrayCanvas();
      setTimeout(() => coach.tryTrigger('tut_lab_ripper_tab'), 120);
    } else if (tab === 'story') {
      this.renderStoryAndQuestsTab();
    } else if (tab === 'rewards') {
      this.renderDailyLoginAndMilestonesTab();
    } else if (tab === 'classes') {
      this.renderLabClassesAndContracts();
    }
  }

  private getSortedMetaUpgrades(): MetaUpgradeDef[] {
    const order: Record<MetaUpgradeDef['category'], number> = { mobility: 0, vitality: 1, economy: 2 };
    return [...META_UPGRADES].sort((a, b) => order[a.category] - order[b.category]);
  }

  private getFilteredMetaUpgrades(): MetaUpgradeDef[] {
    const sorted = this.getSortedMetaUpgrades();
    if (this.metaFilter === 'all') return sorted;
    return sorted.filter((m) => m.category === this.metaFilter);
  }

  private renderLabMetaGrid(): void {
    const gold = saveStore.data.gold;
    const evo = storyRewards.computeVisualEvolutionTier();
    const st = rpg.getStats();
    const jumpPx = Math.round((st.jumpVel * st.jumpVel) / (2 * 1820));
    const maxHp = 100 + saveStore.getMetaLevel('meta_hp') * 15;
    const startLives = 1 + saveStore.getMetaLevel('meta_lives');
    const eqWpn = slimeware.getEquipped('weapon');
    const wLabel = eqWpn.id === 'wpn_pistol' ? `Pistol Mk.${st.pistolMk}` : eqWpn.name.split(' ')[0];

    if (this.el['lab-build-summary']) {
      this.el['lab-build-summary'].innerHTML = `
        <div class="build-stat-chip"><span>Hopphöjd</span><b style="color:#2ef79f;">~${jumpPx} px (${Math.round(st.jumpVel)} px/s)</b></div>
        <div class="build-stat-chip"><span>Stomp-Dash</span><b style="color:${st.stompDashTier > 0 ? '#a5b4fc' : '#94a3b8'};">${st.stompDashTier > 0 ? `☄ Nivå ${st.stompDashTier} / 3` : '🔒 Låst'}</b></div>
        <div class="build-stat-chip"><span>Rullfart & Dash</span><b style="color:#38e8ff;">${Math.round(st.moveSpeed)} px/s • ${Math.round(st.dashSpeed * st.dashDuration)} px</b></div>
        <div class="build-stat-chip"><span>Vitalitet</span><b style="color:#4ade80;">${maxHp} HP • ${startLives} ❤ Liv</b></div>
        <div class="build-stat-chip"><span>Aktivt Vapen</span><b style="color:#fb923c;">🔫 ${wLabel}</b></div>`;
    }

    if (this.el['lab-meta-filters']) {
      const filters: { id: MetaFilter; label: string }[] = [
        { id: 'all', label: `Alla (${META_UPGRADES.length})` },
        { id: 'mobility', label: '🚀 Rörelse, Hopp & Stomp (4)' },
        { id: 'vitality', label: '🛡 Vitalitet & MW (3)' },
        { id: 'economy', label: '🪙 Guld & Nycklar (3)' },
      ];
      this.el['lab-meta-filters'].innerHTML = filters
        .map(
          (f) =>
            `<button type="button" class="filter-pill-btn ${this.metaFilter === f.id ? 'active' : ''}" data-mfilt="${f.id}">${f.label}</button>`
        )
        .join('');
      this.el['lab-meta-filters'].querySelectorAll('[data-mfilt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.metaFilter = (btn as HTMLElement).dataset.mfilt as MetaFilter;
          this.selectedMetaIdx = 0;
          sfx.playUiMove();
          this.renderLabMetaGrid();
        });
      });
    }

    const evoTitles = [
      'STEG 0: Helt Naken Slemboll + Enkel Gruvpistol Mk.1 (Inga implantat)',
      'STEG 1: Förstärkt Cell (Första spänsten, Stomp-Dash eller trimmad pistol)',
      'STEG 2: Vektor-Muterad (Synliga sido-thrusters, inre bio-nerver & tyngre vapen)',
      'STEG 3: Cyber-Bepansrad (Ryggfena, visir-pansar & dubbelpipig kylmantel)',
      'STEG 4: APEX OMEGA-FORM (Fullt utbyggda jetvingar, gyro-krona & tung kanon!)',
    ];
    if (this.el['lab-evo-banner']) {
      this.el['lab-evo-banner'].innerHTML = `<b>Visuell & Fysisk Evolution — ${evoTitles[evo]}:</b> Varje uppgradering gör Vex både <i>fysiskt spänstigare/starkare</i> och <i>visuellt mer utbyggd</i> i schaktet!`;
    }

    const sorted = this.getFilteredMetaUpgrades();
    if (this.selectedMetaIdx >= sorted.length) this.selectedMetaIdx = 0;
    const catHeaders: Record<MetaUpgradeDef['category'], string> = {
      mobility: '🚀 STEG 1: HOPPHÖJD, STOMP-DASH, LUFTSTYRNING & PISTOLTRIM',
      vitality: '🛡 STEG 2: MAX HP, EXTRA LIV & SÄKER BIO-TOLERANS (MW)',
      economy: '🪙 STEG 3: GULD-RAFFINADERI, START-NYCKLAR & LOOT-MAGNET',
    };

    let lastCat = '';
    const cardsHtml: string[] = [];
    sorted.forEach((m, idx) => {
      if (this.metaFilter === 'all' && m.category !== lastCat) {
        lastCat = m.category;
        cardsHtml.push(`<div class="meta-cat-title">${catHeaders[m.category]}</div>`);
      }
      const lvl = saveStore.getMetaLevel(m.id);
      const maxed = lvl >= m.maxLevel;
      const cost = saveStore.getMetaCost(m);
      const canBuy = !maxed && gold >= cost;
      const isRecommended = lvl === 0 && (m.id === 'meta_stompdash' || m.id === 'meta_jump');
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

      cardsHtml.push(`
        <div class="meta-card ${idx === this.selectedMetaIdx ? 'gp-focus' : ''}" data-midx="${idx}" style="${canBuy ? 'border-color:rgba(46,247,159,0.55);' : ''}">
          <div class="card-with-art">
            <div class="card-art-box">${getMetaUpgradeSvg(m.iconType, m.color, 52)}</div>
            <div style="flex:1;min-inline-size:0;">
              <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
                <b style="font-size:14px;color:${m.color};">${m.name}</b>
                <span style="font-size:10.5px;color:#94a3b8;font-weight:900;">LV ${lvl} / ${m.maxLevel}</span>
                ${isRecommended ? '<span class="rec-tag">★ REKOMMENDERAD</span>' : ''}
              </div>
              <div class="level-pips">${pips}</div>
              ${effectHtml}
            </div>
          </div>
          <button type="button" class="btn-pill ${maxed ? '' : canBuy ? 'accent' : ''}" style="flex-shrink:0;">
            ${maxed ? 'MAXAD ✓' : `${cost} 🪙`}
          </button>
        </div>`);
    });

    this.el['lab-meta-grid'].innerHTML = `<div class="meta-upgrade-grid">${cardsHtml.join('')}</div>`;

    this.el['lab-meta-grid'].querySelectorAll('.meta-card').forEach((card) => {
      card.addEventListener('pointerenter', () => sfx.playUiHover());
      card.addEventListener('click', () => {
        const idx = Number((card as HTMLElement).dataset.midx);
        this.selectedMetaIdx = idx;
        this.buyMetaUpgrade(sorted[idx]);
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
      subtitle: `EVOLUTION STEG ${storyRewards.computeVisualEvolutionTier()} • GÄLLER ALLA DYK`,
      svgHtml: getMetaUpgradeSvg(def.iconType, def.color, 96),
      accentColor: def.color,
      tier: lvl + 1 >= def.maxLevel ? 'iconic' : 'epic',
      stats: [
        { tone: 'up', text: def.shortEffect(lvl + 1) },
        { tone: 'neutral', text: def.desc },
      ],
    });
  }

  // ================= TAB 3: STORYLINE CAMPAIGN, ACTIVE MAIN QUEST & SIDEQUESTS =================
  private renderStoryAndQuestsTab(): void {
    const act = storyRewards.getCurrentStoryAct();
    const mq = storyRewards.getActiveMainQuest();
    const sideQuests = [...storyRewards.getActiveSideQuests()].sort(
      (a, b) => Number(storyRewards.isQuestReadyToClaim(b)) - Number(storyRewards.isQuestReadyToClaim(a))
    );

    const renderQuestCard = (q: QuestDef) => {
      const cur = Math.min(q.target, storyRewards.getMetricValue(q.metric));
      const ready = storyRewards.isQuestReadyToClaim(q);
      const pct = Math.round((cur / Math.max(1, q.target)) * 100);
      return `
        <div class="quest-card ${q.isMain ? 'main-quest' : ''} ${ready ? 'claim-ready' : ''}" data-qid="${q.id}">
          <div class="card-with-art" style="align-items:center;">
            <div class="card-art-box">${getQuestEmblemSvg(q.isMain, q.isMain ? '#2ef79f' : '#38e8ff', 50)}</div>
            <div style="flex:1;">
              <div style="font-size:10px;font-weight:950;color:${q.isMain ? '#2ef79f' : '#38e8ff'};letter-spacing:1.2px;">
                ${q.isMain ? `📖 HUVUDUPPDRAG • AKT ${q.act}` : '⚔ SIDOUPPDRAG'}
              </div>
              <div style="font-size:14.5px;font-weight:950;color:#ffffff;margin-top:1px;">${q.title}</div>
              <div style="font-size:11.5px;color:#a7f3d0;font-style:italic;margin-top:2px;">${q.storyQuote}</div>
              <div style="font-size:12px;color:#e2e8f0;font-weight:800;margin-top:4px;">Mål: ${q.objectiveText} (${cur} / ${q.target})</div>
              <div class="quest-prog-track"><div class="quest-prog-fill" style="width:${pct}%;"></div></div>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;align-items:center;gap:5px;flex-shrink:0;">
            ${getChestSvg(q.chestTier, 46, false)}
            <div style="font-size:10.5px;font-weight:900;color:#fde047;">+${q.rewardGold}🪙 +${q.rewardShards}Ω${q.grantsBlueprint ? ' +📜' : ''}</div>
            <button type="button" class="btn-pill ${ready ? 'warn' : ''}" data-claim-q="${q.id}">
              ${ready ? '🎁 ÖPPNA KISTA!' : `${pct}%`}
            </button>
          </div>
        </div>`;
    };

    const actStepperHtml = STORY_ACTS.map((a) => {
      const reached = saveStore.data.bestDepth >= a.minDepth;
      const isCur = a.act === act.act;
      return `<div class="act-step-chip ${reached ? 'reached' : ''} ${isCur ? 'current' : ''}">
        <div>AKT ${a.act}</div>
        <div style="font-size:9px;font-weight:700;opacity:0.85;">${a.minDepth}–${a.maxDepth}m</div>
      </div>`;
    }).join('');

    const readyQuestsCount =
      (mq && storyRewards.isQuestReadyToClaim(mq) ? 1 : 0) +
      sideQuests.filter((q) => storyRewards.isQuestReadyToClaim(q)).length;

    this.el['story-campaign-content'].innerHTML = `
      <div class="act-stepper-row">${actStepperHtml}</div>
      <div class="story-act-hero" style="border-color:${act.color};">
        ${getStoryCharacterSvg(act.avatar, 64)}
        <div style="flex:1;">
          <div style="font-size:11px;font-weight:950;color:${act.color};letter-spacing:1.5px;">${act.title} (${act.minDepth}–${act.maxDepth} m)</div>
          <div style="font-size:11px;color:#94a3b8;font-weight:800;margin-top:1px;">SÄNDARE: ${act.speaker}</div>
          <div style="font-size:12.5px;color:#eef6ff;line-height:1.42;margin-top:5px;">${act.synopsis}</div>
        </div>
        ${readyQuestsCount >= 2 ? `<button type="button" class="btn-pill warn" id="btn-claim-all-quests">🎁 HÄMTA ALLA (${readyQuestsCount})</button>` : ''}
      </div>

      <div class="bestiary-section-title">📖 AKTIVT STORY-HUVUDUPPDRAG</div>
      ${
        mq
          ? renderQuestCard(mq)
          : `<div class="quest-card main-quest"><b style="color:#2ef79f;">🏆 Hela Huvudberättelsen (Projekt Omega) är avklarad!</b></div>`
      }

      <div class="bestiary-section-title" style="margin-top:14px;">⚔ AKTIVA SIDOUPPDRAG (SORTERADE EFTER KLARA FÖRST)</div>
      ${
        sideQuests.length > 0
          ? sideQuests.map(renderQuestCard).join('')
          : `<div class="quest-card"><b style="color:#2ef79f;">Alla sidouppdrag är avklarade!</b></div>`
      }
    `;

    this.el['story-campaign-content'].querySelectorAll('[data-claim-q]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const qid = (btn as HTMLElement).dataset.claimQ!;
        this.claimQuestWithChestCeremony(qid);
      });
    });
    document.getElementById('btn-claim-all-quests')?.addEventListener('click', () => {
      while (true) {
        const activeM = storyRewards.getActiveMainQuest();
        if (activeM && storyRewards.isQuestReadyToClaim(activeM)) {
          this.claimQuestWithChestCeremony(activeM.id);
          continue;
        }
        const activeS = storyRewards.getActiveSideQuests().find((q) => storyRewards.isQuestReadyToClaim(q));
        if (activeS) {
          this.claimQuestWithChestCeremony(activeS.id);
          continue;
        }
        break;
      }
    });
  }

  private claimFirstAvailableQuest(): void {
    const mq = storyRewards.getActiveMainQuest();
    if (mq && storyRewards.isQuestReadyToClaim(mq)) {
      this.claimQuestWithChestCeremony(mq.id);
      return;
    }
    const sq = storyRewards.getActiveSideQuests().find((q) => storyRewards.isQuestReadyToClaim(q));
    if (sq) this.claimQuestWithChestCeremony(sq.id);
  }

  private claimQuestWithChestCeremony(qid: string): void {
    const res = storyRewards.claimQuest(qid);
    if (!res) {
      sfx.init();
      sfx.playHurt();
      return;
    }
    this.syncLabWallet();
    this.renderStoryAndQuestsTab();
    const q = res.quest;
    this.showRewardShowcase({
      category: q.isMain ? '📖 STORY-KISTA ÖPPNAD!' : '⚔ SIDOUPPDRAGS-KISTA ÖPPNAD!',
      title: q.title,
      subtitle: `+${q.rewardGold} 🪙 GULD • +${q.rewardShards} Ω SKÄRVOR${res.bpName ? ' • NY RITNING 📜!' : ''}`,
      svgHtml: getChestSvg(q.chestTier, 96, true),
      accentColor: q.chestTier === 'mythic' ? '#e879f9' : q.chestTier === 'cyber' ? '#38e8ff' : '#fde047',
      tier: q.chestTier === 'mythic' || q.chestTier === 'cyber' ? 'iconic' : 'epic',
      stats: [
        { tone: 'up', text: `+${q.rewardGold} 🪙 Permanent Guld & +${q.rewardShards} Ω Kärnskärvor` },
        ...(res.bpName ? [{ tone: 'up' as const, text: `Ny Ripperdoc-Ritning upplåst: ${res.bpName}!` }] : []),
        { tone: 'neutral', text: 'Nästa uppdrag i kedjan är nu aktivt!' },
      ],
    });
  }

  // ================= TAB 4: 7-DAY DAILY LOGIN & MILESTONE CHEST NODE ROAD =================
  private renderDailyLoginAndMilestonesTab(): void {
    const d = saveStore.data;
    const unlockedDays = d.unlockedLoginDays || 1;
    const claimedDays = d.claimedLoginDays || [];

    const loginHtml = DAILY_LOGIN_REWARDS.map((item) => {
      const claimed = claimedDays.includes(item.day);
      const ready = storyRewards.canClaimLoginDay(item.day);
      return `
        <div class="daily-day-card ${item.day === 7 ? 'day7' : ''} ${claimed ? 'claimed' : ''} ${ready ? 'ready' : ''}" data-lday="${item.day}">
          <div style="font-size:10.5px;font-weight:950;color:${item.day === 7 ? '#f0abfc' : '#38e8ff'};">DAG ${item.day}</div>
          ${getChestSvg(item.chestTier, 48, claimed)}
          <div style="font-size:10px;font-weight:900;color:#fde047;line-height:1.25;">
            +${item.gold} 🪙<br/>+${item.shards} Ω${item.grantsBlueprint ? ' +📜' : ''}
          </div>
          <span style="font-size:9.5px;font-weight:950;color:${claimed ? '#2ef79f' : ready ? '#fde047' : '#64748b'};">
            ${claimed ? 'HÄMTAD ✓' : ready ? '🎁 ÖPPNA!' : item.day <= unlockedDays ? 'REDO' : 'IMORGON'}
          </span>
        </div>`;
    }).join('');

    const maxMilestoneDepth = 3000;
    const roadPct = Math.min(100, Math.round((d.bestDepth / maxMilestoneDepth) * 100));
    const claimedMs = d.claimedMilestones || [];

    const nodesHtml = MILESTONE_CHEST_NODES.map((node) => {
      const claimed = claimedMs.includes(node.id);
      const ready = storyRewards.canClaimMilestone(node.id);
      const reached = d.bestDepth >= node.depthReq;
      return `
        <div class="ms-chest-node ${claimed ? 'claimed' : ''} ${ready ? 'ready' : ''}" data-msid="${node.id}">
          <div style="font-size:11px;font-weight:950;color:${reached ? '#2ef79f' : '#94a3b8'};">${node.depthReq} m</div>
          ${getChestSvg(node.chestTier, 46, claimed)}
          <div style="font-size:10px;font-weight:850;color:#e2e8f0;">${node.title}</div>
          <div style="font-size:10px;font-weight:900;color:#fde047;">+${node.gold}🪙 +${node.shards}Ω${node.grantsBlueprint ? ' +📜' : ''}</div>
          <span style="font-size:9.5px;font-weight:950;color:${claimed ? '#2ef79f' : ready ? '#fde047' : '#64748b'};">
            ${claimed ? 'ÖPPNAD ✓' : ready ? '🎁 ÖPPNA KISTA!' : `LÅST (${d.bestDepth}/${node.depthReq}m)`}
          </span>
        </div>`;
    }).join('');

    const readyVaultCount =
      DAILY_LOGIN_REWARDS.filter((x) => storyRewards.canClaimLoginDay(x.day)).length +
      MILESTONE_CHEST_NODES.filter((m) => storyRewards.canClaimMilestone(m.id)).length;

    this.el['rewards-vault-content'].innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:4px;">
        <div class="bestiary-section-title" style="margin:0;">📅 7-DAGARS DAGLIG INLOGGNING (DAG 7 GER MYTISK OMEGA-KISTA!)</div>
        ${readyVaultCount >= 2 ? `<button type="button" class="btn-pill warn" id="btn-claim-all-vault">🎁 ÖPPNA ALLA KLARA KISTOR (${readyVaultCount})</button>` : ''}
      </div>
      <div class="daily-login-grid">${loginHtml}</div>

      <div class="bestiary-section-title">🗺 DJUP-MILSTOLPAR MED KIST-NODER (DITT REKORD: ${d.bestDepth} m)</div>
      <div class="milestone-road-wrap">
        <div class="milestone-track-line"><div class="milestone-track-fill" style="width:${roadPct}%;"></div></div>
        <div class="milestone-nodes-row">${nodesHtml}</div>
      </div>
    `;

    document.getElementById('btn-claim-all-vault')?.addEventListener('click', () => {
      for (const item of DAILY_LOGIN_REWARDS) {
        if (storyRewards.canClaimLoginDay(item.day)) this.claimDailyLoginChest(item.day);
      }
      for (const node of MILESTONE_CHEST_NODES) {
        if (storyRewards.canClaimMilestone(node.id)) this.claimMilestoneChestNode(node.id);
      }
    });

    this.el['rewards-vault-content'].querySelectorAll('[data-lday]').forEach((el) => {
      el.addEventListener('click', () => {
        const day = Number((el as HTMLElement).dataset.lday);
        this.claimDailyLoginChest(day);
      });
    });

    this.el['rewards-vault-content'].querySelectorAll('[data-msid]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = (el as HTMLElement).dataset.msid!;
        this.claimMilestoneChestNode(id);
      });
    });
  }

  private claimFirstAvailableLoginOrMilestone(): void {
    const ld = DAILY_LOGIN_REWARDS.find((x) => storyRewards.canClaimLoginDay(x.day));
    if (ld) {
      this.claimDailyLoginChest(ld.day);
      return;
    }
    const ms = MILESTONE_CHEST_NODES.find((m) => storyRewards.canClaimMilestone(m.id));
    if (ms) this.claimMilestoneChestNode(ms.id);
  }

  private claimDailyLoginChest(day: number): void {
    const res = storyRewards.claimLoginDay(day);
    if (!res) {
      sfx.init();
      sfx.playHurt();
      return;
    }
    this.syncLabWallet();
    this.renderDailyLoginAndMilestonesTab();
    const d = res.def;
    this.showRewardShowcase({
      category: `📅 DAG ${d.day} INLOGGNINGS-KISTA ÖPPNAD!`,
      title: d.title,
      subtitle: `+${d.gold} 🪙 GULD • +${d.shards} Ω SKÄRVOR${res.bpName ? ' • NY RITNING 📜!' : ''}`,
      svgHtml: getChestSvg(d.chestTier, 96, true),
      accentColor: d.chestTier === 'mythic' ? '#e879f9' : d.chestTier === 'cyber' ? '#38e8ff' : '#fde047',
      tier: d.day === 7 || d.chestTier === 'cyber' ? 'iconic' : 'epic',
      stats: [
        { tone: 'up', text: `+${d.gold} 🪙 Permanent Guld & +${d.shards} Ω Kärnskärvor` },
        ...(res.bpName ? [{ tone: 'up' as const, text: `Permanent Ripperdoc-Ritning: ${res.bpName}!` }] : []),
        { tone: 'neutral', text: 'Kom tillbaka imorgon för nästa kistnivå i 7-dagarskedjan!' },
      ],
    });
  }

  private claimMilestoneChestNode(id: string): void {
    const res = storyRewards.claimMilestone(id);
    if (!res) {
      sfx.init();
      sfx.playHurt();
      return;
    }
    this.syncLabWallet();
    this.renderDailyLoginAndMilestonesTab();
    const n = res.node;
    this.showRewardShowcase({
      category: `🚩 ${n.depthReq} M MILSTOLPE-KISTA ÖPPNAD!`,
      title: n.title,
      subtitle: `+${n.gold} 🪙 GULD • +${n.shards} Ω SKÄRVOR${res.bpName ? ' • NY RITNING 📜!' : ''}`,
      svgHtml: getChestSvg(n.chestTier, 96, true),
      accentColor: n.chestTier === 'mythic' ? '#e879f9' : n.chestTier === 'cyber' ? '#38e8ff' : '#fde047',
      tier: n.chestTier === 'mythic' || n.chestTier === 'cyber' ? 'iconic' : 'epic',
      stats: [
        { tone: 'up', text: `+${n.gold} 🪙 Permanent Guld & +${n.shards} Ω Kärnskärvor` },
        ...(res.bpName ? [{ tone: 'up' as const, text: `Ny Ripperdoc-Ritning upplåst: ${res.bpName}!` }] : []),
      ],
    });
  }

  private scanRandomBlueprintWithGold(scope: 'weapon' | 'body' | 'all' = 'all'): void {
    const cost = scope === 'weapon' ? 80 : 90;
    const pool = IMPLANT_CATALOG.filter(
      (i) =>
        !slimeware.hasBlueprint(i.id) &&
        (scope === 'all' ? true : scope === 'weapon' ? i.slot === 'weapon' : i.slot !== 'weapon')
    );
    if (pool.length === 0 || saveStore.data.gold < cost) {
      sfx.init();
      sfx.playHurt();
      return;
    }
    saveStore.data.gold -= cost;
    const bp = pool[Math.floor(Math.random() * pool.length)];
    slimeware.blueprints.add(bp.id);
    saveStore.save();
    this.syncLabWallet();
    if (this.labTab === 'armory') this.renderArmoryTab();
    if (this.labTab === 'ripper') this.renderRipperLists();
    this.showRewardShowcase({
      category: scope === 'weapon' ? '🔫 NY VAPEN-RITNING SKANNAD!' : '📜 NY SLIMEWARE-RITNING SKANNAD!',
      title: bp.name,
      subtitle: `${SLOT_LABELS[bp.slot].title} • KAN NU OPERERAS IN`,
      svgHtml: getImplantSvg(bp, 96),
      accentColor: bp.color,
      tier: bp.rarity === 'iconic' ? 'iconic' : 'epic',
      stats: compareImplantStats(bp),
    });
  }

  private getImplantShardCost(imp: ImplantDef): number {
    return Math.max(6, Math.round(imp.costGems * 0.5));
  }

  private getImplantUpgradeShardCost(imp: ImplantDef): number {
    const lvl = slimeware.getLevel(imp.id);
    if (imp.id === 'wpn_pistol') return Math.round(5 + lvl * 6);
    return Math.round(8 + lvl * 8);
  }

  private getSortedSlotImplants(slot: SlimewareSlot): ImplantDef[] {
    return IMPLANT_CATALOG.filter((x) => x.slot === slot).sort((a, b) => {
      const eqA = slimeware.equipped[a.slot] === a.id ? 3 : slimeware.unlocked.has(a.id) ? 2 : slimeware.hasBlueprint(a.id) ? 1 : 0;
      const eqB = slimeware.equipped[b.slot] === b.id ? 3 : slimeware.unlocked.has(b.id) ? 2 : slimeware.hasBlueprint(b.id) ? 1 : 0;
      if (eqB !== eqA) return eqB - eqA;
      return a.costGems - b.costGems;
    });
  }

  // ================= TAB 2: DEDICATED WEAPON ARMORY & LIVE FIRING RANGE =================
  private getSortedArmoryWeapons(): ImplantDef[] {
    const rarityOrder: Record<string, number> = { standard: 0, milspec: 1, prototype: 2, iconic: 3 };
    return IMPLANT_CATALOG.filter((x) => x.slot === 'weapon').sort((a, b) => {
      if (a.id === 'wpn_pistol') return -1;
      if (b.id === 'wpn_pistol') return 1;
      return (rarityOrder[a.rarity] ?? 9) - (rarityOrder[b.rarity] ?? 9) || a.costGems - b.costGems;
    });
  }

  private renderArmoryTab(): void {
    slimeware.maxSafeLoad = 100 + saveStore.getMetaLevel('meta_chrome') * 10;
    const wList = this.getSortedArmoryWeapons();
    if (this.selectedArmoryIdx >= wList.length) this.selectedArmoryIdx = 0;
    const sel = wList[this.selectedArmoryIdx] || wList[0];

    const undiscoveredWeapons = wList.filter((i) => !slimeware.hasBlueprint(i.id)).length;
    if (this.el['btn-armory-scan']) {
      this.el['btn-armory-scan'].style.display = undiscoveredWeapons > 0 ? 'block' : 'none';
      this.el['btn-armory-scan'].textContent = `📜 Skanna Ny Vapen-Ritning (80 🪙) — ${undiscoveredWeapons} kvar`;
    }

    // Render 5 Visual Weapon Telemetry Bars for currently focused weapon!
    if (this.el['armory-stat-bars'] && sel) {
      const hasBp = slimeware.hasBlueprint(sel.id);
      const mk = slimeware.getLevel(sel.id);
      const kind = sel.weaponKind || 'pistol';
      const dmgScore =
        kind === 'pistol'
          ? 28 + (mk - 1) * 14
          : kind === 'shotgun'
          ? 74 + (mk - 1) * 6
          : kind === 'smart'
          ? 62 + (mk - 1) * 6
          : kind === 'saw'
          ? 68 + (mk - 1) * 6
          : kind === 'monowire'
          ? 78 + (mk - 1) * 5
          : kind === 'graviton'
          ? 85 + (mk - 1) * 4
          : 96;
      const rateScore =
        kind === 'pistol'
          ? 52 + (mk - 1) * 9
          : kind === 'smart'
          ? 92
          : kind === 'monowire'
          ? 72
          : kind === 'saw'
          ? 66
          : kind === 'shotgun'
          ? 54
          : 36;
      const recoilScore = Math.min(100, Math.round(((sel.recoilLiftBonus || 0.34) / 1.35) * 100));
      const plasmaCost = kind === 'pistol' ? 3.2 : kind === 'railgun' ? 14 : kind === 'graviton' ? 15 : 5.5;
      const bar = (lbl: string, pct: number, valTxt: string, col: string) => `
        <div class="armory-bar-row">
          <span>${lbl}</span>
          <div class="armory-bar-track"><div class="armory-bar-fill" style="width:${hasBp ? Math.min(100, pct) : 12}%;background:${col};"></div></div>
          <span style="text-align:right;color:${col};">${hasBp ? valTxt : '???'}</span>
        </div>`;
      this.el['armory-stat-bars'].innerHTML = [
        bar('SALV-KRAFT', dmgScore, `${Math.min(100, dmgScore)}%`, '#fb923c'),
        bar('ELDTAKT', rateScore, `${Math.min(100, rateScore)}%`, '#38e8ff'),
        bar('REKYL-LYFT', recoilScore, `${recoilScore}%`, '#2ef79f'),
        bar('PLASMA/SKOTT', (plasmaCost / 15) * 100, `${plasmaCost}`, '#c074ff'),
        bar('CHROME-LAST', (sel.chromeLoad / 36) * 100, `${sel.chromeLoad} MW`, '#fde047'),
      ].join('');
    }

    if (this.el['armory-weapon-list']) {
      this.el['armory-weapon-list'].innerHTML = wList
        .map((imp, idx) => {
          const hasBp = slimeware.hasBlueprint(imp.id);
          if (!hasBp) {
            return `
              <div class="implant-card ${idx === this.selectedArmoryIdx ? 'gp-focus' : ''}" style="opacity:0.65;" data-widx="${idx}">
                <div class="card-with-art">
                  <div class="card-art-box">${getBlueprintSvg('#475569', 54)}</div>
                  <div>
                    <div style="font-size:13.5px;font-weight:950;color:#94a3b8;">🔒 LÅST VAPEN-RITNING (${imp.rarity.toUpperCase()})</div>
                    <div style="font-size:11px;color:#cbd5e1;margin-top:3px;">Hitta ritningen 📜 i <b>Cyber-Kistor</b>, <b>Boss-Valv</b> eller skanna för 80 🪙 till vänster!</div>
                  </div>
                </div>
                <span style="font-size:11px;font-weight:900;color:#64748b;">LÅST 📜</span>
              </div>`;
          }

          const owned = slimeware.unlocked.has(imp.id);
          const equipped = slimeware.equipped.weapon === imp.id;
          const lvl = slimeware.getLevel(imp.id);
          const buyShards = this.getImplantShardCost(imp);
          const upShards = this.getImplantUpgradeShardCost(imp);
          const pistolGoldCost = 22 + lvl * 18;
          const rCol = RARITY_COLORS[imp.rarity];

          let btnLabel = '';
          if (!owned) {
            btnLabel = `LÅS UPP (${buyShards} Ω)`;
          } else if (!equipped) {
            btnLabel = 'BYT TILL VAPEN';
          } else if (lvl < 5) {
            btnLabel =
              imp.id === 'wpn_pistol' && saveStore.data.coreShards < upShards
                ? `TRIMMA MK.${lvl + 1} (${pistolGoldCost} 🪙)`
                : `TRIMMA MK.${lvl + 1} (${upShards} Ω)`;
          } else {
            btnLabel = 'MAXAD MK.V ✓';
          }

          const pistolStageTitle =
            imp.id === 'wpn_pistol'
              ? lvl >= 5
                ? 'Guld-Magnum Revolver (MK.5)'
                : lvl >= 3
                ? `Taktisk Dubbelpistol (MK.${lvl})`
                : `Enkel Gruvpistol (MK.${lvl})`
              : `${imp.name} ${owned ? `(MK.${lvl})` : ''}`;

          return `
            <div class="implant-card ${equipped ? 'equipped' : ''} ${idx === this.selectedArmoryIdx ? 'gp-focus' : ''}" data-widx="${idx}">
              <div class="card-with-art">
                <div class="card-art-box">${getImplantSvg(imp, 58)}</div>
                <div style="flex:1;min-inline-size:0;">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <span style="font-size:14px;font-weight:950;color:${imp.color};">${pistolStageTitle}</span>
                    <span style="font-size:9.5px;padding:1px 7px;border-radius:99px;background:rgba(255,255,255,0.07);color:${rCol};font-weight:900;">${imp.id === 'wpn_pistol' ? 'STARTVAPEN' : imp.rarity.toUpperCase()} • ${imp.chromeLoad} MW</span>
                    ${equipped ? '<span class="rec-tag" style="background:#2ef79f;">AKTIVT VAPEN</span>' : ''}
                  </div>
                  <div style="font-size:10.5px;font-weight:900;color:#ffbe3b;margin-top:2px;">${imp.tagline}</div>
                  ${renderStatLinesHtml(compareImplantStats(imp), true)}
                </div>
              </div>
              <button type="button" class="btn-pill ${equipped && lvl < 5 ? 'warn' : 'accent'}" style="flex-shrink:0;">${btnLabel}</button>
            </div>`;
        })
        .join('');

      this.el['armory-weapon-list'].querySelectorAll('.implant-card').forEach((card) => {
        card.addEventListener('pointerenter', () => {
          const idx = Number((card as HTMLElement).dataset.widx);
          if (this.selectedArmoryIdx !== idx) {
            this.selectedArmoryIdx = idx;
            sfx.playUiHover();
            this.renderArmoryTab();
          }
        });
        card.addEventListener('click', () => {
          const idx = Number((card as HTMLElement).dataset.widx);
          this.selectedArmoryIdx = idx;
          this.installOrUpgradeWeaponInArmory(wList[idx]);
        });
      });
    }
  }

  private installOrUpgradeWeaponInArmory(def: ImplantDef): void {
    if (!slimeware.hasBlueprint(def.id)) {
      sfx.init();
      sfx.playHurt();
      return;
    }
    const isEquipped = slimeware.equipped.weapon === def.id;
    const wasOwned = slimeware.unlocked.has(def.id);

    // Special convenience for starter pistol: can be trimmed with Shards OR Gold!
    if (def.id === 'wpn_pistol' && isEquipped && wasOwned) {
      const lvl = slimeware.getLevel('wpn_pistol');
      const shardCost = this.getImplantUpgradeShardCost(def);
      const goldCost = 22 + lvl * 18;
      if (lvl >= 5) {
        sfx.playHurt();
        return;
      }
      const preDiff = compareImplantStats(def);
      if (saveStore.data.coreShards >= shardCost) {
        saveStore.data.coreShards -= shardCost;
      } else if (saveStore.data.gold >= goldCost) {
        saveStore.data.gold -= goldCost;
      } else {
        sfx.playHurt();
        return;
      }
      slimeware.levels.wpn_pistol = lvl + 1;
      if (lvl + 1 >= 5) achievements.unlock('ach_mk5');
      saveStore.save();
      this.syncLabWallet();
      this.renderArmoryTab();
      const stageName = lvl + 1 >= 5 ? 'Guld-Magnum Mk.5!' : lvl + 1 >= 3 ? `Taktisk Dubbelpistol Mk.${lvl + 1}!` : `Enkel Gruvpistol Mk.${lvl + 1}`;
      this.showRewardShowcase({
        category: `🔫 PISTOLSMEDJA // TRIMMAD TILL MK.${lvl + 1}!`,
        title: stageName,
        subtitle: lvl + 1 === 3 ? 'NY ELDFORM: DUBBELSALVA UPPLÅST!' : lvl + 1 === 5 ? 'MAXFORM: GULD-MAGNUM TRI-BURST!' : '+16% SKADA & +9% ELDHASTIGHET',
        svgHtml: getImplantSvg(def, 96),
        accentColor: lvl + 1 >= 5 ? '#fde047' : '#38e8ff',
        tier: lvl + 1 >= 3 ? 'iconic' : 'epic',
        stats: preDiff,
      });
      return;
    }

    this.installOrUpgradeImplantInLab(def);
    this.renderArmoryTab();
  }

  private renderArmoryPreviewCanvas(): void {
    if (!this.armoryCanvas || !this.armoryCtx) return;
    const g = this.armoryCtx;
    const w = this.armoryCanvas.width;
    const h = this.armoryCanvas.height;
    const t = performance.now() * 0.001;
    const wList = this.getSortedArmoryWeapons();
    const sel = wList[this.selectedArmoryIdx] || wList[0];
    const hasBp = slimeware.hasBlueprint(sel.id);
    const kind = hasBp ? sel.weaponKind || 'pistol' : 'pistol';
    const mk = slimeware.getLevel(sel.id);

    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(56,232,255,0.08)';
    g.lineWidth = 1;
    for (let x = 0; x < w; x += 26) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y < h; y += 26) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }

    // Floor & Target Dummy on Right
    g.strokeStyle = 'rgba(148,163,184,0.35)';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(16, 178); g.lineTo(w - 16, 178); g.stroke();

    const tx = 252;
    const ty = 116 + Math.sin(t * 3.2) * 14;
    g.strokeStyle = '#ff3358';
    g.lineWidth = 2;
    g.beginPath(); g.arc(tx, ty, 20, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(tx, ty, 9, 0, Math.PI * 2); g.stroke();
    g.fillStyle = 'rgba(255,51,88,0.22)';
    g.fill();

    // Vex on Left firing toward Target Dummy!
    const cycle = (t * (kind === 'smart' ? 3.4 : kind === 'railgun' ? 1.1 : 2.1)) % 1;
    const recoil = Math.max(0, 1 - cycle * 5);
    const vx = 68 - recoil * (kind === 'shotgun' || kind === 'railgun' ? 7 : 3);
    const vy = 132 - (kind === 'shotgun' ? Math.sin(cycle * Math.PI) * 10 : 0);

    // Vex body
    g.fillStyle = '#059669';
    g.strokeStyle = '#021c15';
    g.lineWidth = 2.6;
    g.beginPath(); g.arc(vx, vy, 21, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(vx + 6, vy - 5, 4, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#022c22';
    g.beginPath(); g.arc(vx + 7, vy - 5, 2, 0, Math.PI * 2); g.fill();

    // Barrel
    g.fillStyle = '#1e293b';
    g.strokeStyle = hasBp ? sel.color : '#475569';
    g.lineWidth = 1.6;
    g.fillRect(vx + 10 - recoil * 4, vy - 3, kind === 'railgun' ? 24 : 17, 6);
    g.strokeRect(vx + 10 - recoil * 4, vy - 3, kind === 'railgun' ? 24 : 17, 6);

    if (hasBp) {
      const mx = vx + 28;
      const my = vy;
      const bx = mx + cycle * (tx - mx);
      const by = my + cycle * (ty - my);

      if (kind === 'pistol') {
        g.fillStyle = mk >= 5 ? '#fde047' : mk >= 3 ? '#38e8ff' : '#e2e8f0';
        const count = mk >= 5 ? 3 : mk >= 3 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const offY = (i - (count - 1) * 0.5) * 6;
          g.beginPath(); g.arc(bx, by + offY, 3.5, 0, Math.PI * 2); g.fill();
        }
      } else if (kind === 'shotgun') {
        g.fillStyle = '#fb923c';
        for (let i = -2; i <= 2; i++) {
          g.beginPath(); g.arc(bx, by + i * cycle * 15, 3.2, 0, Math.PI * 2); g.fill();
        }
      } else if (kind === 'smart') {
        g.strokeStyle = '#38e8ff';
        g.lineWidth = 2;
        for (let i = -1; i <= 1; i++) {
          g.beginPath();
          g.moveTo(mx, my);
          g.quadraticCurveTo((mx + tx) * 0.5, my + i * 32, bx, by);
          g.stroke();
        }
      } else if (kind === 'railgun') {
        if (cycle < 0.45) {
          g.strokeStyle = '#fde047';
          g.lineWidth = 6 * (1 - cycle * 2);
          g.beginPath(); g.moveTo(mx, my); g.lineTo(tx + 24, ty); g.stroke();
        }
      } else if (kind === 'monowire') {
        g.strokeStyle = '#ff3358';
        g.lineWidth = 3;
        g.beginPath(); g.arc(vx + 22, vy, 38 + cycle * 25, -0.7, 0.7); g.stroke();
      } else if (kind === 'graviton') {
        g.fillStyle = '#090214';
        g.strokeStyle = '#c074ff';
        g.lineWidth = 2.4;
        g.beginPath(); g.arc(bx, by, 9 + Math.sin(t * 14) * 2, 0, Math.PI * 2); g.fill(); g.stroke();
      } else if (kind === 'saw') {
        for (let i = 0; i < 3; i++) {
          const sa = t * 5 + (i / 3) * Math.PI * 2;
          g.fillStyle = '#2ef79f';
          g.beginPath(); g.arc(vx + Math.cos(sa) * 30, vy + Math.sin(sa) * 30, 4.5, 0, Math.PI * 2); g.fill();
        }
        g.fillStyle = '#a7f3d0';
        g.beginPath(); g.arc(bx, by, 5.5, 0, Math.PI * 2); g.fill();
      }
    }

    g.fillStyle = hasBp ? sel.color : '#64748b';
    g.font = '950 11px sans-serif';
    g.textAlign = 'left';
    g.fillText(hasBp ? `${sel.name} (MK.${mk})` : '🔒 OKÄND VAPEN-RITNING', 12, 204);
    g.fillStyle = '#94a3b8';
    g.font = '800 9.5px sans-serif';
    g.fillText(hasBp ? sel.tagline : 'Hitta eller skanna ritningen för att låsa upp!', 12, 218);
  }

  private renderRipperLists(): void {
    slimeware.maxSafeLoad = 100 + saveStore.getMetaLevel('meta_chrome') * 10;
    if (this.selectedSlotIdx >= BODY_SLOTS_ORDER.length) this.selectedSlotIdx = 0;
    const activeSlot = BODY_SLOTS_ORDER[this.selectedSlotIdx];

    this.el['slot-pills'].innerHTML = BODY_SLOTS_ORDER.map((s, idx) => {
      const eq = slimeware.getEquipped(s);
      const meta = SLOT_LABELS[s];
      const isNaked = eq.chromeLoad === 0;
      return `
        <button type="button" class="slot-pill ${idx === this.selectedSlotIdx ? 'active gp-focus' : ''}" data-sidx="${idx}" style="display:flex;align-items:center;gap:8px;">
          ${getSlotSvg(s, eq.color)}
          <div>
            <div>${meta.title}</div>
            <div style="font-size:10px;color:${eq.color};margin-top:1px;">${eq.name}${isNaked ? '' : ` (MK.${slimeware.getLevel(eq.id)})`}</div>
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

    const list = this.getSortedSlotImplants(activeSlot);
    if (this.selectedImplantIdx >= list.length) this.selectedImplantIdx = 0;

    const undiscoveredCount = IMPLANT_CATALOG.filter((i) => i.slot !== 'weapon' && !slimeware.hasBlueprint(i.id)).length;
    if (this.el['btn-scan-blueprint']) {
      this.el['btn-scan-blueprint'].style.display = undiscoveredCount > 0 ? 'block' : 'none';
      this.el['btn-scan-blueprint'].textContent = `📜 Skanna Ny Krom-Ritning (90 🪙) — ${undiscoveredCount} kvar`;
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
                  <div style="font-size:11px;color:#cbd5e1;margin-top:3px;">Hitta ritningen 📜 i <b>Cyber-Kistor</b>, <b>Milstolpe-Kistor</b>, <b>7-Dagars</b> eller skanna till vänster!</div>
                </div>
              </div>
              <span style="font-size:11px;font-weight:900;color:#64748b;">LÅST 📜</span>
            </div>`;
        }

        const owned = slimeware.unlocked.has(imp.id);
        const equipped = slimeware.equipped[imp.slot] === imp.id;
        const isNakedEmpty = imp.chromeLoad === 0 && imp.id !== 'wpn_pistol';
        const lvl = slimeware.getLevel(imp.id);
        const buyShards = this.getImplantShardCost(imp);
        const upShards = this.getImplantUpgradeShardCost(imp);
        const rCol = RARITY_COLORS[imp.rarity];
        const btnLabel = !owned
          ? `OPERERA IN (${buyShards} Ω)`
          : !equipped
          ? 'MONTERA (ÄGD)'
          : isNakedEmpty
          ? 'NAKEN BAS (0 MW) ✓'
          : lvl < 5
          ? `TRIMMA MK.${lvl + 1} (${upShards} Ω)`
          : 'MAXAD MK.V ✓';

        return `
        <div class="implant-card ${equipped ? 'equipped' : ''} ${idx === this.selectedImplantIdx ? 'gp-focus' : ''}" data-iidx="${idx}">
          <div class="card-with-art">
            <div class="card-art-box">${getImplantSvg(imp, 58)}</div>
            <div style="flex:1;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span style="font-size:14px;font-weight:950;color:${imp.color};">${imp.name} ${owned && !isNakedEmpty ? `(MK.${lvl})` : ''}</span>
                <span style="font-size:9.5px;padding:1px 7px;border-radius:99px;background:rgba(255,255,255,0.07);color:${rCol};font-weight:900;">${imp.rarity.toUpperCase()} • ${imp.chromeLoad} MW</span>
              </div>
              <div style="font-size:10.5px;font-weight:900;color:#ffbe3b;margin-top:2px;">${imp.tagline}</div>
              ${renderStatLinesHtml(compareImplantStats(imp))}
            </div>
          </div>
          <button type="button" class="btn-pill ${equipped && !isNakedEmpty && lvl < 5 ? 'warn' : 'accent'}" style="flex-shrink:0;">${btnLabel}</button>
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
      if (def.chromeLoad === 0 && def.id !== 'wpn_pistol') {
        sfx.playUiMove();
        return;
      }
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
        subtitle: `${def.rarity.toUpperCase()} • MK.${lvl + 1} • EVOLUTION STEG ${storyRewards.computeVisualEvolutionTier()}`,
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
        subtitle: `${def.rarity.toUpperCase()} • MK.1 • EVOLUTION STEG ${storyRewards.computeVisualEvolutionTier()}`,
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
          ? '<div class="contract-card" style="grid-column:1/-1;color:#2ef79f;font-weight:900;">🏆 Alla Kaelens Snabb-Kontrakt är avklarade!</div>'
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
  private openLevelUpDraftModal(level: number): void {
    // Rolled when shown, so two level-ups in a row never offer something already owned.
    if (rpg.rollLevelUpSkillChoices(3).length === 0) {
      this.presentRewardPayloadNow({
        category: `⬆ LEVEL ${level} UPPNÅDD!`,
        title: `Apex Bio-Nivå ${level}`,
        subtitle: '+6 MAX HP • +24 HP LÄKNING',
        svgHtml: getLevelUpCrestSvg(level, '#2ef79f', 96),
        accentColor: '#2ef79f',
        tier: 'epic',
        stats: [
          { tone: 'up', text: `+6 Max HP under dyket (Nu: ${rpg.maxHp} HP)` },
          { tone: 'up', text: '+24 HP cell-läkning' },
        ],
      });
      return;
    }
    this.overlay = 'levelup';
    this.levelupFocusIdx = 0;
    this.screenAge = 0;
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
          <button type="button" class="btn-pill accent" style="margin-top:10px;width:100%;">VÄLJ MUTATION [A]</button>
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
    this.syncHUD();

    this.presentRewardPayloadNow({
      category: `⬆ LEVEL ${rpg.level} UPPNÅDD // NY MUTATION!`,
      title: n.name,
      subtitle: `${n.branch.toUpperCase()} • +6 MAX HP • +24 HP LÄKNING`,
      svgHtml: getLevelUpCrestSvg(rpg.level, n.color, 96),
      accentColor: n.color,
      tier: 'epic',
      stats: [
        { tone: 'up', text: `Level ${rpg.level} Bonus: +6 Max HP (Nu: ${rpg.maxHp} HP) & +24 HP Läkning` },
        ...getSkillStatLines(n),
      ],
    });
  }

  // ================= 4. CLEAN TAB-FREE OUTPOST CHECKPOINT STATION =================
  private openOutpostModal(): void {
    this.overlay = 'outpost';
    this.outpostFocusIdx = SHOP_ITEMS.length;
    if (this.el['btn-outpost-risk']) {
      this.el['btn-outpost-risk'].style.display = saveStore.data.runsPlayed >= 1 ? 'inline-block' : 'none';
    }
    this.renderOutpostStation();
    this.el['outpost-modal'].classList.add('show');
    setTimeout(() => coach.tryTrigger('tut_outpost_station'), 120);
  }

  private buildActiveRunLoadoutHtml(): string {
    const st = rpg.getStats();
    const wEq = slimeware.getEquipped('weapon');
    const wTitle =
      st.sw.weaponKind === 'pistol'
        ? st.pistolMk >= 5
          ? 'Guld-Magnum Mk.5'
          : st.pistolMk >= 3
          ? `Dubbelpistol Mk.${st.pistolMk}`
          : `Enkel Pistol Mk.${st.pistolMk}`
        : `${wEq.name.split(' ')[0]} Mk.${slimeware.getLevel(wEq.id)}`;
    const stompTxt = st.stompDashTier > 0 ? `☄ Stomp-Dash LV.${st.stompDashTier}` : '🔒 Stomp Låst';

    const tagPills = TAG_SET_BONUSES.map((tb) => {
      const cnt = rpg.countTag(tb.tag);
      if (cnt <= 0) return '';
      const cls = cnt >= 4 ? 'tier4' : cnt >= 2 ? 'tier2' : '';
      return `<span class="synergy-chip ${cls}" style="color:${tb.color};">${getSynergyTagSvg(tb.tag, 16)} ${tb.tag} ${cnt}/4</span>`;
    })
      .filter(Boolean)
      .join('');

    const mutNames = [...rpg.unlockedSkills]
      .map((sid) => SKILL_NODES.find((n) => n.id === sid)?.name)
      .filter(Boolean);

    return `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;font-size:11.5px;">
        <span>🔫 <b>${wTitle}</b> &nbsp;•&nbsp; <b style="color:${st.stompDashTier > 0 ? '#a5b4fc' : '#94a3b8'};">${stompTxt}</b> &nbsp;•&nbsp; LVL <b style="color:#2ef79f;">${rpg.level}</b></span>
        <span style="color:#cbd5e1;font-size:10.5px;">Mutationer (${mutNames.length}): <b>${mutNames.length ? mutNames.join(', ') : 'Inga än'}</b></span>
      </div>
      ${
        tagPills
          ? `<div class="synergy-pill-row">${tagPills}</div>`
          : `<div style="font-size:10.5px;color:#94a3b8;margin-top:4px;">🔮 Inga aktiva Relik-taggar än — samla 2x eller 4x av samma element för Setbonusar!</div>`
      }`;
  }

  private renderOutpostStation(): void {
    if (this.el['outpost-gems']) this.el['outpost-gems'].textContent = String(rpg.gems);
    if (this.el['outpost-keys']) this.el['outpost-keys'].textContent = String(rpg.keys);
    if (this.el['outpost-hp']) this.el['outpost-hp'].textContent = `${Math.ceil(rpg.hp)}/${rpg.maxHp}`;
    if (this.el['outpost-build-strip']) {
      this.el['outpost-build-strip'].innerHTML = this.buildActiveRunLoadoutHtml();
    }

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
                <button type="button" class="btn-pill accent" style="margin-top:8px;width:100%;">TA RELIK</button>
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
            <button type="button" class="btn-pill ${rpg.gems >= item.cost ? 'accent' : ''}" style="margin-top:8px;width:100%;">${item.cost} 💎</button>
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
    this.sim.retractBridgeAndDrop(risk);
    this.advanceRunFlow();
    this.syncHUD();
  }

  // ================= 5. STANDALONE CODEX (CLAIMABLE TROPHIES!) & SETTINGS MODALS =================
  private openCodexModal(tab: CodexTab = 'trophies'): void {
    coach.completeCurrent(false);
    this.hideAllModals();
    this.overlay = 'codex';
    this.switchCodexTab(tab);
    this.el['codex-modal'].classList.add('show');
  }

  private switchCodexTab(tab: CodexTab): void {
    this.codexTab = tab;
    (['trophies', 'bestiary', 'synergies'] as const).forEach((t) => {
      const btn = this.el[`tab-codex-${t}`];
      if (btn) {
        btn.classList.toggle('active', t === tab);
        btn.setAttribute('aria-selected', t === tab ? 'true' : 'false');
      }
    });
    this.renderBestiaryAndAchievements();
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
    const evo = storyRewards.computeVisualEvolutionTier();

    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(46,247,159,0.07)';
    g.lineWidth = 1;
    for (let x = 0; x < w; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y < h; y += 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }

    const sx = 95, sy = 134, sr = 50 + evo * 2;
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
      [sx, sy], [sx - 34, sy + 26], [sx, sy + 50], [sx + 18, sy - 24], [sx - 26, sy - 20],
    ];
    nodeCoords.forEach(([nx, ny], idx) => {
      const imp = slimeware.getEquipped(BODY_SLOTS_ORDER[idx]);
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
    g.fillText(`MAX HP: ${100 + saveStore.getMetaLevel('meta_hp') * 15}  •  EVOLUTION: STEG ${evo}/4`, 10, 276);
  }

  private renderBestiaryAndAchievements(): void {
    if (!this.el['bestiary-content']) return;

    // Update Trophy badge count on Codex Tab!
    const readyTrophies = ACHIEVEMENTS.filter((a) => storyRewards.canClaimAchievementReward(a.id));
    if (this.el['tab-codex-trophies']) {
      this.el['tab-codex-trophies'].innerHTML = `🏆 Troféer (${ACHIEVEMENTS.filter((a) => achievements.unlocked.has(a.id)).length}/35)${readyTrophies.length > 0 ? `<span class="tab-dot-badge">${readyTrophies.length}</span>` : ''}`;
    }

    if (this.codexTab === 'trophies') {
      const sortedAch = [...ACHIEVEMENTS].sort((a, b) => {
        const rank = (id: string) =>
          storyRewards.canClaimAchievementReward(id) ? 2 : achievements.unlocked.has(id) ? 1 : 0;
        return rank(b.id) - rank(a.id);
      });
      const unlockedCount = ACHIEVEMENTS.filter((a) => achievements.unlocked.has(a.id)).length;

      this.el['bestiary-content'].innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
          <div class="bestiary-section-title" style="margin:0;">🏆 35 TROFÉER MED GULD- & SKÄRV-BELÖNINGAR (${unlockedCount} / ${ACHIEVEMENTS.length} UPPLÅSTA)</div>
          ${readyTrophies.length >= 2 ? `<button type="button" class="btn-pill warn" id="btn-claim-all-ach">🎁 HÄMTA ALLA TROFÉER (${readyTrophies.length})</button>` : ''}
        </div>
        <div class="ach-grid">
          ${sortedAch
            .map((a) => {
              const ok = achievements.unlocked.has(a.id);
              const claimable = storyRewards.canClaimAchievementReward(a.id);
              const { gold, shards } = storyRewards.getAchievementRewardAmounts(a.id);
              const rwTxt = `+${gold}🪙 +${shards}Ω`;
              return `
              <div class="ach-card ${ok ? 'unlocked' : ''}" style="${claimable ? 'border-color:#fde047;box-shadow:0 0 18px rgba(253,224,71,0.32);' : ''}">
                <div style="font-size:20px;line-height:1;">${a.icon}</div>
                <div style="flex:1;">
                  <div style="font-size:11px;font-weight:950;color:${ok ? '#ffbe3b' : '#94a3b8'};">${a.title} ${ok && !claimable ? '✓' : ''}</div>
                  <div style="font-size:10px;color:#cbd5e1;line-height:1.3;margin-top:2px;">${a.desc}</div>
                  ${
                    claimable
                      ? `<button type="button" class="btn-pill warn" data-claim-ach="${a.id}" style="margin-top:6px;padding:4px 9px;font-size:10px;">🎁 HÄMTA ${rwTxt}</button>`
                      : `<div style="font-size:9.5px;color:#94a3b8;margin-top:4px;font-weight:800;">Belöning: ${rwTxt}</div>`
                  }
                </div>
              </div>`;
            })
            .join('')}
        </div>`;

      const claimOne = (id: string) => {
        const res = storyRewards.claimAchievementReward(id);
        if (res) {
          this.showRewardShowcase({
            category: '🏆 TROFÉ-BELÖNING HÄMTAD!',
            title: res.title,
            subtitle: `+${res.gold} 🪙 GULD • +${res.shards} Ω SKÄRVOR`,
            svgHtml: getChestSvg(res.gold >= 50 ? 'cyber' : 'gold', 96, true),
            accentColor: '#fde047',
            tier: 'epic',
            stats: [{ tone: 'up', text: `+${res.gold} 🪙 Permanent Guld & +${res.shards} Ω Kärnskärvor sparade till Labb 9!` }],
          });
        }
      };

      this.el['bestiary-content'].querySelectorAll('[data-claim-ach]').forEach((btn) => {
        btn.addEventListener('click', () => {
          claimOne((btn as HTMLElement).dataset.claimAch!);
          this.renderBestiaryAndAchievements();
        });
      });
      document.getElementById('btn-claim-all-ach')?.addEventListener('click', () => {
        for (const a of readyTrophies) claimOne(a.id);
        this.renderBestiaryAndAchievements();
      });
      return;
    }

    if (this.codexTab === 'bestiary') {
      const best = saveStore.data.bestiary;
      const enemyKeys = (Object.keys(ENEMY_INFO) as EnemyType[]).sort((a, b) => (best[b] || 0) - (best[a] || 0));
      const seenCount = enemyKeys.filter((k) => (best[k] || 0) > 0).length;
      const bossHints = [
        'Stanna ovanför borren, vänta tills den kilar fast sig i väggen och krossa reaktorkärnan!',
        'Använd hennes studsande isnät för gratis Hurricane Flips och krossa hennes is-sköld!',
        'Håll dig högt när giftvågen stiger och spräng de flytande TNT-tunnorna mot kolossen!',
        'Dasha genom det roterande 4-strålars magmakorset och skjut reaktorn!',
        'Krossa spegelklonerna för gratis studs + Bio-Plasma tills den äkta kärnan blottas!',
        'Slutbossen på 3 000 m! Kombinera all din krom, pisk-sving, TNT och Overdrive Fever!',
      ];

      const bossHtml = `
        <div class="bestiary-section-title">💀 6 FLERFAS-BOSSAR I AVGRUNDEN (BESEGRADE: ${saveStore.data.highestBossCleared || 0} / 6)</div>
        <div class="bestiary-grid" style="margin-bottom:16px;">
          ${BOSS_ROSTER.map((b, idx) => {
            const cleared = (saveStore.data.highestBossCleared || 0) > idx;
            const seen = saveStore.data.bestDepth >= b.depth - 30 || cleared;
            return `
              <div class="bestiary-card ${seen ? 'seen' : ''}" style="display:flex;gap:10px;align-items:center;border-color:${cleared ? 'rgba(46,247,159,0.5)' : 'rgba(255,51,88,0.28)'};">
                <img class="bestiary-portrait" src="${getBossPortraitDataUrl(idx)}" alt="${b.name}" style="width:60px;height:60px;${seen ? '' : 'filter:grayscale(1) brightness(0.35);'}" />
                <div style="flex:1;">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <b style="color:${cleared ? '#2ef79f' : seen ? '#fb7185' : '#94a3b8'};font-size:12px;">${seen ? b.name : `??? (${b.depth} m Boss)`} ${cleared ? '✓' : ''}</b>
                    <span style="font-size:10px;color:#fde047;font-weight:900;">${b.depth} m • ${b.hp} HP</span>
                  </div>
                  <div style="color:#cbd5e1;font-size:10.5px;margin-top:3px;">Taktik: ${seen ? bossHints[idx] : 'Nå detta djup i schaktet för att avslöja bossen.'}</div>
                </div>
              </div>`;
          }).join('')}
        </div>`;

      const enemyHtml = `
        <div class="bestiary-section-title">👾 11 FIENDE-ARTER (${seenCount} / ${enemyKeys.length} UPPTÄCKTA — SORTERADE EFTER KILLS)</div>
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

      this.el['bestiary-content'].innerHTML = bossHtml + enemyHtml;
      return;
    }

    // Tab 3: 6 Element Set-Bonuses & 45 Synergy Relics Catalog!
    const setsHtml = `
      <div class="bestiary-section-title">🔗 6 ELEMENT-SETBONUSAR (SAMLA 2x & 4x RELIK-TAGGAR UNDER ETT DYK!)</div>
      <div class="bestiary-grid" style="margin-bottom:16px;">
        ${TAG_SET_BONUSES.map(
          (tb) => `
          <div class="bestiary-card seen" style="display:flex;gap:10px;align-items:flex-start;border-color:${tb.color}55;">
            ${getSynergyTagSvg(tb.tag, 40)}
            <div style="flex:1;">
              <b style="color:${tb.color};font-size:12.5px;">[${tb.tag.toUpperCase()}]-SYNERGI</b>
              <div style="color:#34f9a7;font-size:10.5px;font-weight:800;margin-top:2px;">▲ ${tb.tier2}</div>
              <div style="color:#fde047;font-size:10.5px;font-weight:900;margin-top:2px;">★ ${tb.tier4}</div>
            </div>
          </div>`
        ).join('')}
      </div>`;

    const relicsHtml = `
      <div class="bestiary-section-title">🔮 SYNERGI-RELIKER I SCHAKTET (${RELIC_CATALOG.length} ST — HITTAS I GULDKISTOR & UTPOSTER)</div>
      <div class="bestiary-grid">
        ${RELIC_CATALOG.map(
          (r) => `
          <div class="bestiary-card seen" style="display:flex;gap:10px;align-items:center;">
            ${getRelicSvg(r, 44)}
            <div style="flex:1;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <b style="color:${r.color};font-size:11.5px;">${r.name}</b>
                <span style="font-size:9.5px;color:#fde68a;font-weight:900;">[${r.tags[0]} • ${r.tags[1]}]</span>
              </div>
              <div style="color:#cbd5e1;font-size:10.5px;margin-top:2px;">${r.desc}</div>
            </div>
          </div>`
        ).join('')}
      </div>`;

    this.el['bestiary-content'].innerHTML = setsHtml + relicsHtml;
  }

  private renderStatsAndSettings(): void {
    const set = saveStore.data.settings;

    this.el['rpg-stats-grid'].innerHTML =
      `<div class="rpg-stat-card" style="grid-column:1/-1;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;border-color:rgba(56,232,255,0.4);">
        <div>
          <span style="color:#38e8ff;font-weight:950;">🎮 KONTROLL-PROFIL (ROG ALLY X / PS4 / IPEGA / MUS):</span>
          <div style="font-size:10.5px;color:#cbd5e1;">Aktiv: <b>${input.deviceLabel()}</b> • Detekterad: <i>${input.detectedGamepadName}</i></div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn-pill ${set.controllerProfile === 'auto' ? 'accent' : ''}" data-prof="auto">Auto</button>
          <button type="button" class="btn-pill ${set.controllerProfile === 'ally' ? 'accent' : ''}" data-prof="ally">ROG Ally X</button>
          <button type="button" class="btn-pill ${set.controllerProfile === 'ps' ? 'accent' : ''}" data-prof="ps">PS4 DualShock</button>
          <button type="button" class="btn-pill ${set.controllerProfile === 'ipega_std' ? 'accent' : ''}" data-prof="ipega_std">iPega (X-Mode)</button>
          <button type="button" class="btn-pill ${set.controllerProfile === 'ipega_hid' ? 'accent' : ''}" data-prof="ipega_hid">iPega (HID)</button>
          <button type="button" class="btn-pill ${set.controllerProfile === 'kb' ? 'accent' : ''}" data-prof="kb">KB + Mus</button>
        </div>
      </div>` +
      `<div class="rpg-stat-card" style="grid-column:1/-1;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;">
        <span><b>Tutorial, Visuellt & Haptics:</b></span>
        <button type="button" class="btn-pill" id="tog-tut">Guidad Tutorial: ${set.tutorialEnabled !== false ? 'PÅ' : 'AV'}</button>
        <button type="button" class="btn-pill warn" id="btn-reset-tut">🎓 Återställ Tutorial</button>
        <button type="button" class="btn-pill" id="tog-shake">Skakning: ${Math.round(set.shakeScale * 100)}%</button>
        <button type="button" class="btn-pill" id="tog-flash">Blixtar: ${set.flashEnabled ? 'PÅ' : 'AV'}</button>
        <button type="button" class="btn-pill" id="tog-rumble">Rumble: ${set.hapticsEnabled ? 'PÅ' : 'AV'}</button>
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

  // ================= 7. DOPAMINE REWARD SHOWCASE SCREEN (WITH FIFO QUEUE!) =================
  showRewardShowcase(payload: RewardShowcasePayload): void {
    if (this.rewardOpen) {
      // Queue cleanly so simultaneous Chest + Level-Up rewards NEVER overwrite each other!
      this.rewardQueue.push(payload);
      this.refreshRewardOkButtonLabel();
      return;
    }
    this.presentRewardPayloadNow(payload);
    this.syncRunMode();
  }

  private refreshRewardOkButtonLabel(): void {
    if (!this.el['btn-reward-ok']) return;
    const k = input.device === 'kb' ? 'SPACE / KLICK' : input.glyph('jump');
    const more = this.rewardQueue.length + this.runScreens.count('reward') + this.runScreens.count('levelup');
    this.el['btn-reward-ok'].textContent =
      more > 0 ? `NÄSTA BELÖNING (+${more} KVAR) [${k}]` : `GRYMT! FORTSÄTT [${k}]`;
  }

  private presentRewardPayloadNow(payload: RewardShowcasePayload): void {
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
    this.refreshRewardOkButtonLabel();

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

    // 1. Pop next queued Reward Screen if multiple rewards triggered together!
    if (this.rewardQueue.length > 0) {
      const next = this.rewardQueue.shift()!;
      this.presentRewardPayloadNow(next);
      return;
    }

    this.rewardOpen = false;
    this.el['reward-showcase']?.classList.remove('show');
    sfx.playUiMove();

    // 2. Hand over to the next queued run screen, or let the run continue.
    this.advanceRunFlow();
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
    this.advanceRunFlow();
    sfx.playSkillUnlock();
    this.syncHUD();
  }

  togglePause(): void {
    if (this.sim.mode === 'playing' && this.overlay === 'none') {
      this.showGameOverModal('pause');
      this.syncRunMode();
    } else if (this.sim.mode === 'paused' && this.overlay === 'gameover') {
      this.el['gameover-modal'].classList.remove('show');
      this.overlay = 'none';
      this.advanceRunFlow();
    }
  }

  private showGameOverModal(kind: 'pause' | 'gameover' | 'victory'): void {
    coach.completeCurrent(false);
    this.overlay = 'gameover';
    this.pauseFocusIdx = 0;
    const isPause = kind === 'pause';
    const isVictory = kind === 'victory';
    const dReached = Math.floor(this.sim.depth);
    const unclaimed = storyRewards.countTotalUnclaimedRewards();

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
      ? `Aktuellt djup: ${dReached} m • Svårighet: ${storyRewards.getDifficulty().name} • +${rpg.runGoldEarned} 🪙 detta dyk.`
      : `Dr. Kaelen teleporterade hem din kärna från ${dReached} m med all din insamlade loot!`;

    this.el['btn-resume-pause'].style.display = isPause ? 'inline-block' : 'none';
    if (this.el['btn-pause-settings']) this.el['btn-pause-settings'].style.display = isPause ? 'inline-block' : 'none';
    if (this.el['btn-go-endless']) this.el['btn-go-endless'].style.display = isVictory ? 'inline-block' : 'none';
    if (this.el['btn-go-lab']) {
      this.el['btn-go-lab'].style.display = isPause ? 'none' : 'inline-block';
      const badge = unclaimed > 0 ? ` • 🎁 ${unclaimed} KISTOR REDO!` : '';
      this.el['btn-go-lab'].textContent = `🏥 TILL LABB 9 (${saveStore.data.gold} 🪙 / ${saveStore.data.coreShards} Ω${badge})`;
    }

    this.el['go-stats'].innerHTML = `
      <div class="rpg-stat-card">Djup nått (Rekord: ${saveStore.data.bestDepth} m)<b>${dReached} m</b></div>
      <div class="rpg-stat-card">Guld Tjänat (Totalt: ${saveStore.data.gold} 🪙)<b style="color:#facc15;">+${rpg.runGoldEarned} 🪙</b></div>
      <div class="rpg-stat-card">Kärnskärvor (Totalt: ${saveStore.data.coreShards} Ω)<b style="color:#c074ff;">+${this.sim.runShardsEarned} Ω</b></div>
      <div class="rpg-stat-card">Kistor Öppnade / Kills<b>${rpg.runChestsOpened} 🧰 / ${this.sim.kills} kills</b></div>`;

    if (this.el['go-build-strip']) {
      this.el['go-build-strip'].innerHTML = this.buildActiveRunLoadoutHtml();
    }

    if (this.el['go-unlocks-box']) {
      const notes: string[] = [];
      if (!isPause && saveStore.data.runsPlayed === 1) {
        notes.push('🎉 <b>NYTT UPPLÅST: LABB 9, 7-DAGARS KISTOR & STORY-UPPDRAG!</b>');
      }
      if (!isPause && unclaimed > 0) {
        notes.push(`🎁 <b>${unclaimed} st Belöningskistor / Uppdrag / Milstolpar</b> väntar på att öppnas i Labb 9!`);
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
    const isPause = this.sim.mode === 'paused' || this.sim.mode === 'playing';
    const isVictory = this.sim.mode === 'victory';
    this.el['btn-resume-pause']?.classList.toggle('gp-focus', isPause && this.pauseFocusIdx === 0);
    this.el['btn-go-endless']?.classList.toggle('gp-focus', isVictory && this.pauseFocusIdx === 0);
    this.el['btn-go-lab']?.classList.toggle('gp-focus', !isPause && !isVictory && this.pauseFocusIdx === 0);
    this.el['btn-go-retry']?.classList.toggle('gp-focus', this.pauseFocusIdx === 1);
  }
}
