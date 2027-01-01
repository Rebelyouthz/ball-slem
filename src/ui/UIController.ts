import { unleash } from '../game/dive/Powers';
import { BossWin } from './BossWin';
import { another, best, feat } from '../rpg/Emblems';
import { EmblemPlaque } from './EmblemPlaque';
import { type Better, UpgradeShow } from './UpgradeShow';
import { CeilingScreen } from './screens/CeilingScreen';
import { slimeware } from '../slimeware/SlimewareSystem';
import { hear, heard } from '../game/Moments';
import { memoryLines } from '../rpg/Memories';
import { TALES } from '../rpg/catalog/Quests';
import { replayLines, sideRecording } from '../audio/StoryVoices';
import { countGoal, hasVisitor, shiftHint } from '../rpg/Profile';
import { answer, canAnswer, letterLines, letters } from '../rpg/Letters';
import { Hunt } from './screens/Hunt';
import type { Sprint } from '../race/Online';
import { sfx } from '../audio/AudioEngine';
import { direct, type Stage } from '../audio/Director';
import { bus, RewardShowcasePayload } from '../core/EventBus';
import type { GameSimulation } from '../game/GameSimulation';
import { H, W, ZONE_LORE } from '../core/Constants';
import { callDoor, doorHere } from '../game/rooms/Door';
import { arrive, callOut, wayOut } from '../game/side/Run';
import { GuideHud } from './GuideHud';
import { sendTo, spotAt } from '../game/home/Guide';
import { callLift, openDaily, refreshHome, sayAt } from '../game/home/Home';
import { tr } from '../i18n';
import { input } from '../input/InputManager';
import { achievements } from '../platform/Achievements';
import { applySettings } from '../platform/Settings';
import { SurfaceScene } from '../rendering/SurfaceScene';
import { liftStop, payLift } from '../rpg/Lift';
import { recordEnd } from '../rpg/Ends';
import { warmOuch } from './face/Ouch';
import { rpg } from '../rpg/Progression';
import { STORY, PEOPLE } from '../rpg/catalog/Story';
import { SHARDS } from '../rpg/Economy';
import { MEMORIES } from '../rpg/catalog/Memories';
import { AFTER_KNIFE, ANVIL, BEFORE_KNIFE, stepsDone, chatWith, foundLines, radio, Talk, mustHear, talkHeld, talkWaiting, wakeLine } from '../rpg/Story';
import { growthOffer } from '../rpg/Growth';
import { PACKS } from '../rpg/Pack';
import { buildingDef } from '../rpg/Settlement';
import { saveStore } from '../rpg/SaveStore';
import { storyRewards } from '../rpg/StoryAndRewards';
import { preload } from './Art';
import { FocusNav } from './FocusNav';
import { Hud } from './Hud';
import { DeedButton } from './DeedButton';
import { HomeHud } from './HomeHud';
import { readyQuests } from './Claims';
import { roomOpen } from './LabEconomy';
import { TouchPad } from './TouchPad';
import { installIcons } from './Icons';
import { CHEST_KINDS } from '../rpg/catalog/ChestKinds';
import { grade, grades } from '../rpg/Grade';
import { loot, lootBits, num } from './html';
import { Paperdoll } from './Paperdoll';
import { warmCoins } from '../rendering/Coin';
import { fx } from '../core/ParticlePool';
import { enterSchool, leaveSchool, skipStep, understood } from '../game/school/School';
import { can, moveById, type MoveId, MOVES, needsPrologue, startNaked } from '../rpg/Mastery';
import { STAGES } from '../rendering/living/story';
import { enterCart, rideOn } from '../game/cart/Cart';
import { DerailScreen } from './screens/DerailScreen';
import { dropCart, plugged } from '../game/cart/Plug';
import { awardGold } from '../game/dive/Rewards';
import { CART_ART } from '../rendering/world/CartArt';
import { worldArt } from '../rendering/world/WorldArt';
import { visitSchool } from '../game/school/Visit';
import { closeTunnel, startSlide, startStreet } from '../game/side/Run';
import { SchoolHud } from './SchoolHud';
import { OperationScreen } from './screens/OperationScreen';
import { EchoScreen } from './screens/EchoScreen';
import { dizzyHere, swallow } from '../game/dive/Swallow';
import { NightScreen } from './screens/NightScreen';
import { ACT } from '../story/Act';
import { FallHud } from './FallHud';
import { FallScreen } from './screens/FallScreen';
import { TaleScreen } from './screens/TaleScreen';
import { UpwardScreen } from './screens/UpwardScreen';
import { gooPress } from './GooPress';
import { MINERS, minersHome } from '../story/Miners';
import type { TaleId } from '../story/Tales';
import { CreditsScreen } from './screens/CreditsScreen';
import { PapersScreen } from './screens/PapersScreen';
import { PipesScreen } from './screens/PipesScreen';
import { RadioScreen } from './screens/RadioScreen';
import { DetourScreen } from './screens/DetourScreen';
import { SchoolScreen } from './screens/SchoolScreen';
import { RewardCeremony } from './RewardCeremony';
import { resolveRunMode, RunScreen, RunScreenQueue } from './RunFlow';
import type { CodexTab, LabTab, Screen, UiHost } from './Screen';
import { CodexScreen } from './screens/CodexScreen';
import { setDollCanvas } from './screens/lab/LabView';
import { LabScreen } from './screens/LabScreen';
import { GrowthScreen } from './screens/GrowthScreen';
import { HouseScreen } from './screens/HouseScreen';
import { LevelUpScreen } from './screens/LevelUpScreen';
import { OutpostScreen } from './screens/OutpostScreen';
import { PackScreen } from './screens/PackScreen';
import { ContractScreen } from './screens/ContractScreen';
import { ReportKind, ReportScreen } from './screens/ReportScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { TalkPlan, TalkScreen } from './screens/TalkScreen';
import { TitleScreen } from './screens/TitleScreen';
import { Toasts } from './Toasts';
import { claimLogin, claimOwedLooks } from './Claims';
import { coach } from './TutorialCoach';
import { HP } from '../rpg/Vitality';

/** Seconds a screen that opens in the middle of a fight ignores presses meant for the game. */
const INPUT_GUARD = 0.35;
/** Seconds at home before the very first talk begins by itself. */
const HELLO = 1.1;
/** Seconds out of the tank before Kaelen asks what should grow. */
const WAKE = 0.9;
/** A save from before the story that got further than this may want to begin again. */
const OLD_HAND = 250;

/**
 * Runs the interface: one screen at a time, the reward ceremony on top of it, and the HUD when
 * nothing is open. The simulation is paused exactly when something blocks the view of it.
 */
const NIGHT_TALK = ['k18-07', 'k18-08', 'k18-09', 'k18-10', 'k18-11', 'k18-12', 'k18-13', 'k18-14', 'k18-15', 'k18-16', 'k18-17', 'k18-18', 'k18-19'] as const;

export class UIController implements UiHost {
  readonly nav = new FocusNav();
  readonly toasts = new Toasts();
  readonly runScreens = new RunScreenQueue();
  readonly scene: SurfaceScene;
  readonly doll: Paperdoll;

  private hud: Hud;
  private homeHud: HomeHud;
  private pad: TouchPad;
  private ceremony: RewardCeremony;
  private hunt: Hunt;
  private title: TitleScreen;
  private lab: LabScreen;
  private codex: CodexScreen;
  private settings: SettingsScreen;
  private levelUp: LevelUpScreen;
  private outpost: OutpostScreen;
  private report: ReportScreen;
  private talk: TalkScreen;
  private house: HouseScreen;
  private growth: GrowthScreen;
  private school: SchoolScreen;
  private operation: OperationScreen;
  private radioSet: RadioScreen;
  private pipeRoom: PipesScreen;
  private office: PapersScreen;
  private credits: CreditsScreen;
  private night: NightScreen;
  private freefall: FallScreen;
  private tale: TaleScreen;
  private upward: UpwardScreen;
  private readonly fallHud = new FallHud();
  private novaRoom: EchoScreen;
  private roof: CeilingScreen;
  private wreck: DerailScreen;
  private schoolHud: SchoolHud;
  private packing: PackScreen;
  private contract: ContractScreen;
  private deed: DeedButton;
  /** What Kaelen says about the way Vex died, kept for the talk by the tank. */
  private wake = '';

  private current: Screen | null = null;
  private returnTo: Screen | null = null;
  private age = 0;
  private surfaceOn = false;
  private diving = false;
  private guide: GuideHud;
  private surface = document.getElementById('surface') as HTMLCanvasElement;

  constructor(readonly sim: GameSimulation) {
    installIcons();
    this.scene = new SurfaceScene(this.surface);
    const dollCanvas = document.createElement('canvas');
    dollCanvas.id = 'doll';
    setDollCanvas(dollCanvas);
    this.doll = new Paperdoll(dollCanvas);
    this.deed = new DeedButton();
    this.hud = new Hud(sim, this.deed);
    this.homeHud = new HomeHud(sim, this.deed);
    this.pad = new TouchPad(sim);
    this.ceremony = new RewardCeremony(() => this.afterCeremony());
    this.hunt = new Hunt(this,'hunt-screen');
    this.guide = new GuideHud(this.sim, () => {
      this.openCodex('emblems');
      this.syncRunMode();
      const claim = this.codex.el.querySelector<HTMLElement>('.album__all,.set-card__gift');
      if (claim) this.nav.enter(this.codex.el, claim.dataset.nav);
    });
    this.title = new TitleScreen(this, 'title-screen');
    this.lab = new LabScreen(this);
    this.codex = new CodexScreen(this);
    this.school = new SchoolScreen(this, 'school-screen');
    this.operation = new OperationScreen(this, 'operation-screen');
    this.radioSet = new RadioScreen(this, 'radio-screen');
    this.pipeRoom = new PipesScreen(this, 'pipes-screen');
    this.office = new PapersScreen(this, 'papers-screen');
    this.credits = new CreditsScreen(this, 'credits-screen');
    this.night = new NightScreen(this, 'night-screen');
    this.freefall = new FallScreen(this, 'fall-screen');
    this.tale = new TaleScreen(this, 'tale-screen');
    this.upward = new UpwardScreen(this, 'upward-screen');
    this.novaRoom = new EchoScreen(this, 'echo-screen');
    this.roof = new CeilingScreen(this);
    this.wreck = new DerailScreen(this);
    this.schoolHud = new SchoolHud(sim);
    this.settings = new SettingsScreen(this, () => this.closeSettings());
    this.levelUp = new LevelUpScreen(this);
    this.outpost = new OutpostScreen(this);
    this.report = new ReportScreen(this, {
      resume: () => this.togglePause(),
      endless: () => this.continueEndlessMode(),
      home: () => this.openHome(),
      restart: () => this.diveAgain(),
    });
    this.talk = new TalkScreen(this);
    this.house = new HouseScreen(this, () => this.closeRunScreen());
    this.growth = new GrowthScreen(this);
    this.packing = new PackScreen(this, () => this.closeRunScreen());
    this.contract = new ContractScreen(this, () => this.openTitle());
  }

  init(): void {
    storyRewards.syncLoginDay();
    this.toasts.init();
    this.nav.init();
    coach.init();
    applySettings();

    this.nav.onChange = (el, viaPointer) => {
      if (viaPointer) sfx.playUiHover();
      this.current?.focus(el, viaPointer);
    };
    document.addEventListener('click', (e) => this.onClick(e));
    document.addEventListener('pointerdown', () => sfx.init(), { passive: true });
    gooPress(document.body);
    input.onDeviceChange(() => {
      // Key names on buttons follow the device in use.
      if (this.current && this.current !== this.talk && !this.ceremony.isOpen) this.current.repaint();
    });
    this.listen();
    this.openTitle();
    if(new URLSearchParams(location.search).get('hunt')==='1')this.openHunt();
    // Pictures the first dive needs, so no chest or card opens on an empty frame.
    warmCoins();
    window.setTimeout(warmOuch, 2500);
    window.setTimeout(() => preload(['chest_wood', 'chest_wood_open', 'cur_gold', 'cur_gems', 'cur_key', 'cur_hp', 'k1', 'e1', 'b1', 'v1']), 1500);
  }

  private listen(): void {
    bus.on('recipe:found',p=>this.toasts.push({
      title:p.name,body:tr`Hemligt recept · +15 skärvor`,art:p.art,color:p.color,seconds:3.2,rank:3,
    }));
    bus.on('wild:found',p=>this.toasts.push({
      title:p.name,body:tr`Nytt bygge · +1 profilpoäng`,art:p.art,color:p.color,seconds:2.6,rank:3,
    }));
    bus.on('pair:found',p=>{ feat('mv-syskonkarlek'); another('mv-kocksmastare', p.name); });
    bus.on('pair:found',p=>this.toasts.push({
      title:p.name,body:tr`Ny profilram · +1 profilpoäng`,art:p.art,color:p.color,seconds:2.6,rank:2,
    }));
    bus.on('stunt:done',s=>this.toasts.push({
      title:s.name,body:s.rank ? tr`${s.rank} · +1 profilpoäng` : s.blueprint ? tr`Ny ritning · Käftsmäll` : !s.target ? tr`Nytt stunt · +1 profilpoäng` : s.first?tr`Stuntmål klart · +1 profilpoäng`:tr`Stuntmål klart`,
      mood:s.medal ? undefined : s.mood,art:s.medal ?? 'tab_tricks',color:s.color,seconds:2.6,rank:s.medal?.includes('gold') ? 4 : s.medal?.includes('silver') ? 2 : s.medal ? 1 : 0,
    }));
    bus.on('move:mastered', ({ id }) => {
      const m = moveById(id);
      const p = this.sim.player;
      fx.spawnText(p.x, p.y - 76, tr`Ny rörelse: ${m.name}`, '#ffd76a', 28);
      fx.spawnShockwave(p.x, p.y, '#ffd76a', 190);
      sfx.jingle('new-move');
      this.toasts.push({ title: m.name, body: tr`Bemästrad på riktigt`, art: m.art, color: '#ffd76a', seconds: 3, rank: 4 });
    });
    bus.on('hud:dirty', () => this.hud.sync());
    bus.on('slimeware:updated', () => this.hud.sync());
    bus.on('comms:show', (p) => {
      if(p.tip && (this.hud.onAir || this.isScreenOpen()))return;
      if (p.take) {
        this.hud.comms(p);
        void sfx.recorded(p.take, { near: p.who === 'one' });
        return;
      }
      const clip = p.who && sideRecording([p.who, p.text]);
      this.hud.comms(clip ? { ...p, dur: Math.max(p.dur ?? 5, clip.seconds + 1) } : p, clip?.name);
      if(p.tip){sfx.landingFeedback(p.tip);return;}
      if (clip) {
        if (!this.isScreenOpen()) void sfx.speak(clip.name);
      } else sfx.playVoiceComms(p.tone ?? 'kaelen');
    });
    bus.on('boss:spawn', (p) => {
      const tier = this.sim.activeBoss?.tier ?? 0;
      this.hud.showBoss(p, tier);
    });
    bus.on('boss:update', (p) => this.hud.updateBoss(p));
    bus.on('boss:defeated', () => this.hud.hideBoss());
    bus.on('boss:won', (v) => this.bossWin.push(v));
    this.bossWin.onDone = () => {
      input.clearPresses();
      this.age = 0;
      for (const payload of this.afterWin.splice(0)) this.ceremony.show(payload);
      this.advanceRunFlow();
      this.syncRunMode();
    };
    bus.on('combat:milestone', (p) => this.hud.milestone(p.color));
    bus.on('levelup:draft', ({ level }) => {
      if (this.sim.mode === 'gameover') return;
      sfx.jingle('level-up');
      sfx.react('triumph');
      this.enqueueRunScreen({ kind: 'levelup', level });
    });
    bus.on('outpost:arrived', () => this.enqueueRunScreen({ kind: 'outpost' }));
    bus.on('screen:changed', ({ top }) => {
      if (top === 'gameover' || top === 'victory') this.enqueueRunScreen({ kind: 'end', result: top });
    });
    bus.on('memory:found', ({ id }) => {
      best('mj-drommar', saveStore.data.memories.length);
      const m = MEMORIES.find((o) => o.id === id)!;
      this.toasts.push({ title: m.title, body: tr`Ett nytt minne i Arkivet.`, art: 'st_memory', color: '#c79bff', aside: loot(0, SHARDS.memory), seconds: 5 });
      sfx.jingle('secret');
      radio('vex', m.text, 9);
    });
    bus.on('story:found', ({ id }) => {
      sfx.jingle('quest-new');
      this.enqueueRunScreen({ kind: 'talk', id });
    });
    bus.on('story:credits', () => this.enqueueRunScreen({ kind: 'credits' }));
    bus.on('zone:entered', () => sfx.jingle('chapter', .5));
    bus.on('shift:done',()=>{
      sfx.jingle('quest-done');
      this.toasts.push({title:shiftHint(true),art:'cur_shards',color:'#e4acff',seconds:3});
      bus.emit('hud:dirty',undefined);
    });
    bus.on('emblem:won', ({ id }) => this.plaque.push(id));
    bus.on('home:badge', () => this.toasts.push({title:tr`Nytt dagsmärke i Arkivet`,art:'medal_gold',color:'#ffc857'}));
    bus.on('limb:found', ({ id }) => this.remember(id));
    bus.on('cart:called', () => this.rideCart());
    bus.on('cart:over', () => this.enqueueRunScreen({ kind: 'derailed' }));
    bus.on('ceiling:raised', ({ from, to }) => this.enqueueRunScreen({ kind: 'ceiling', from, to }));
    bus.on('lamp:home', ({ name, line, art, home, all }) => this.toasts.push({ title: name, body: home < all ? tr`${line} Hemma: ${home} av ${all}.` : tr`${line} Alla är hemma. Tomma händer, säger Mor. Så känns det.`, art, color: '#ffcf5e', seconds: 7, rank: 4 }));
    bus.on('piece:grown', ({ name, what, color, art }) => this.toasts.push({ title: name, body: what, art, color, seconds: 6, rank: 4 }));
    bus.on('street:done', ({ caught, gold }) => {
      if (!this.replaying && !caught) feat('ml-tyst');
      if (this.replaying) return this.openTitle();
      const body = caught ? tr`Hörd ${caught} gånger. Ingen dömer dig.` : tr`Ingen hörde dig. Inte ens du.`;
      this.toasts.push({ title: tr`Kvarnens gata`, body, art: 'cur_gold', color: '#ffd76a', aside: loot(gold, 0), seconds: 5, rank: caught ? 3 : 4 });
      this.hud.sync();
    });
    bus.on('slide:done', () => {
      if (this.replaying) return this.openTitle();
      saveStore.data.prologue = 2;
      saveStore.save();
      this.openHome();
    });
    bus.on('home:dive', (stop) => {
      coach.completeCurrent(false);
      this.beginRun();
      if (stop) this.sim.rideDown(stop);
      else {
        this.sim.startRun();
        this.introPending = !saveStore.data.runsPlayed;
      }
      this.hud.sync();
    });
    bus.on('reward:claim', (p) => {
      // In the middle of a dive nothing may stand between Vex and the next ledge. Only a beaten boss stops the clock.
      const quick = this.sim.mode === 'playing' && !this.sim.home && (p.chest || p.tier !== 'iconic');
      if (!quick) return this.enqueueRunScreen({ kind: 'reward', payload: p });
      const rank = p.kind ? CHEST_KINDS[p.kind].grade : grades.indexOf(grade(p.art));
      const first = p.stats.find((s) => s.tone === 'up');
      this.toasts.push({
        title: p.title, body: first ? first.text : p.category, art: p.art, color: grades[rank].color,
        aside: p.loot?.length ? lootBits(p.loot) : undefined, seconds: 2.6 + rank * 0.3, rank,
      });
    });
    achievements.onUnlock = (def) => {
      const sum = storyRewards.getAchievementRewardAmounts(def.id);
      this.toasts.push({ title: def.title, body: tr`Trofé · Arkivet → Emblemen`, art: 'tab_trophies', color: '#ffcb52', aside: loot(sum.gold, sum.shards), seconds: 4.6, rank: sum.shards >= 30 ? 5 : sum.shards >= 15 ? 4 : sum.shards >= 8 ? 3 : 2 });
    };
  }

  // ---------------------------------------------------------------- One screen at a time
  private readonly bossWin = new BossWin();
  /** What was won with it waits until it has been celebrated. */
  private readonly afterWin: RewardShowcasePayload[] = [];
  private readonly stage: Stage = { title: true, house: null, covered: false, report: false };

  isScreenOpen(): boolean {
    return this.current !== null || this.ceremony.isOpen || this.bossWin.open;
  }

  /** The start screen, with nothing on top of it. */
  get atTitle(): boolean {
    return this.current === this.title && !this.ceremony.isOpen && !document.querySelector('dialog[open]');
  }

  /** The game is completely hidden, so neither simulating nor drawing it does any good. */
  get coversGame(): boolean {
    return !!this.current?.opaque;
  }

  private open(screen: Screen): void {
    if (this.current === screen) {
      screen.repaint();
      return;
    }
    this.close();
    sfx.stopLine();
    this.current = screen;
    this.age = 0;
    screen.paint();
    screen.show();
    this.nav.enter(screen.el, screen.startFocus());
    document.documentElement.classList.toggle('menu-open', screen.opaque);
  }

  private close(): void {
    coach.leaveMenu();
    if (!this.current) return;
    this.current.leave();
    this.current.hide();
    this.current = null;
    this.nav.enter(null);
    document.documentElement.classList.remove('menu-open');
  }

  showSurface(on: boolean): void {
    this.surfaceOn = on;
    this.surface.classList.toggle('on', on);
  }

  openFall(): void {
    this.freefall.prepare(null);
    this.open(this.freefall);
  }

  /** Straight down. Everybody has the same gear, and nothing of the story is in the way. */
  startFall(): void {
    if (this.diving) return;
    sfx.init();
    this.beginRun();
    this.sim.startRun(undefined, true, true);
    this.hud.sync();
  }

  openHunt(): void {
    if(this.sim.race) this.openTitle();
    this.open(this.hunt);
    void this.hunt.load();
  }

  startSprint(s: Sprint): void {
    sfx.init();
    this.beginRun();
    saveStore.borrow();
    this.sim.race=s;
    document.documentElement.classList.add('in-hunt');
    window.dispatchEvent(new Event('hunt-stage'));
    this.sim.startRun('SPRINT-'+s.state.seed,true);
    this.hud.sync();
  }

  openTitle(): void {
    this.leaveLesson();
    if(this.sim.race) {
      this.sim.race=null;
      this.sim.burst=null;
      this.sim.mode='title';
      sfx.isPlaying=false;
      saveStore.returnCampaign();
      rpg.reset();
      document.documentElement.classList.remove('in-hunt');
      window.dispatchEvent(new Event('hunt-stage'));
    }
    this.resetRunFlow();
    this.sim.leaveHome();
    if (this.sim.side?.slide || this.sim.side?.street) closeTunnel(this.sim);
    dropCart(this.sim);
    this.sim.limb = null;
    this.sim.script.reset();
    this.endReplay();
    this.sim.mode = 'title';
    this.hud.show(false);
    this.homeHud.show(false);
    this.scene.settle();
    this.scene.setLevels(saveStore.data.settlement);
    this.scene.vex.sync();
    this.showSurface(true);
    this.open(this.title);
  }

  /** Home to Randen: out of a dive, in from the title, or out of one of the houses. */
  openHome(): void {
    if (this.diving) return;
    const { sim } = this;
    sfx.init();
    if (sim.home) {
      this.close();
      refreshHome(sim);
      this.syncRunMode();
      return;
    }
    const cause = sim.mode === 'gameover' ? sim.lastHurt : null;
    coach.completeCurrent(false);
    this.resetRunFlow();
    this.title.el.classList.remove('is-leaving');
    this.close();
    this.showSurface(false);
    this.hud.reset();
    this.hud.show(false);
    this.homeHud.show(true);
    input.clearPresses();
    storyRewards.syncLoginDay();
    sim.goHome();
    arrive(sim);
    for (const payload of claimOwedLooks()) this.enqueueRunScreen({ kind: 'reward', payload });
    this.wake = cause === null ? '' : wakeLine(cause, saveStore.data.runsPlayed);
    if (this.wake && !talkWaiting() && !growthOffer()) sayAt(sim, 'kaelen', this.wake);
  }

  openLab(tab: LabTab): void {
    if (!roomOpen(tab)) {
      this.refuse(tr`Det rummet finns i ett hus som inte är byggt än`);
      return;
    }
    if (this.current === this.lab) {
      this.lab.setTab(tab);
      return;
    }
    if (tab === 'ripper' && saveStore.data.limbs && stepsDone() === 1 && !heard('operated')) {
      this.close();
      this.openTalk({ lines: BEFORE_KNIFE, scene: { house: 'clinic' }, done: () => this.operate() });
      return;
    }
    if (tab === 'armory' && saveStore.data.limbs && stepsDone() === 2 && !heard('anvil')) {
      hear('anvil');
      this.close();
      this.openTalk({
        lines: ANVIL,
        scene: { house: 'forge' },
        done: () => {
          this.closeRunScreen();
          this.openLab(tab);
        },
      });
      return;
    }
    this.close();
    this.doll.sync();
    this.lab.setTab(tab);
    this.open(this.lab);
    this.lab.coachFor();
  }

  openCodex(tab: CodexTab = 'emblems'): void {
    this.showSurface(false);
    this.codex.setTab(tab);
    this.open(this.codex);
  }

  openContract(): void {
    sfx.init();
    this.open(this.contract);
  }

  openSettings(): void {
    this.returnTo = this.current;
    this.showSurface(false);
    this.open(this.settings);
  }

  /** The gym. Out of a lesson it is the same way back. */
  openSchool(): void {
    if (this.diving) return;
    if (this.sim.school || this.sim.mode !== 'title') this.openTitle();
    this.showSurface(false);
    this.open(this.school);
  }

  startLesson(id: MoveId): void {
    if (this.diving) return;
    sfx.init();
    coach.completeCurrent(false);
    this.resetRunFlow();
    this.close();
    this.showSurface(false);
    this.hud.reset();
    this.hud.show(false);
    this.homeHud.show(false);
    this.schoolHud.show(true);
    input.clearPresses();
    enterSchool(this.sim, id);
  }

  /** Vex has touched a piece of One. White, and then the gym. */
  private remember(id: MoveId): void {
    this.whiten(() => {
      const { sim } = this;
      if (sim.school || sim.mode !== 'playing') {
        // The school came by itself, and something got in the way: it comes back when it is quiet again.
        if (sim.limb && !sim.limb.plat && !sim.home && !sim.side) {
          sim.limb = null;
          sim.fetched = false;
        } else if (sim.limb) sim.limb.t = -0.5;
        return;
      }
      coach.completeCurrent(false);
      this.hud.reset();
      this.hud.show(false);
      this.homeHud.show(false);
      this.schoolHud.show(true);
      input.clearPresses();
      visitSchool(sim, id);
    });
  }

  private whiten(then: () => void | Promise<void>, dark = false): void {
    const veil = document.createElement('div');
    veil.className = dark ? 'memory memory--dark' : 'memory';
    document.getElementById('game-shell')!.append(veil);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: calm ? 120 : 420, easing: 'ease-in', fill: 'forwards' }).finished.then(async () => {
      await then();
      void veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: calm ? 160 : 620, easing: 'ease-out', fill: 'forwards' }).finished.then(() => veil.remove());
    });
  }

  /** Out of the gym: to the school's own menu, or to wherever Vex was picked up. */
  private outOfSchool(): void {
    const s = this.sim.school;
    if (!s?.back) return this.openSchool();
    if (this.fading) return;
    this.fading = true;
    this.whiten(() => {
      this.fading = false;
      if (this.sim.school !== s) return;
      this.schoolHud.show(false);
      s.back!();
      if (this.sim.home) {
        this.homeHud.show(true);
        refreshHome(this.sim);
      } else this.hud.show(true);
      this.hud.sync();
    });
  }
  private fading = false;
  private fromArchive = false;

  /** Onto the ore line: from the middle of a dive, or once more from the Archive. */
  rideCart(again = false): void {
    if (this.diving || this.fading || this.sim.cart) return;
    sfx.init();
    worldArt.fetch(CART_ART);
    this.fading = true;
    this.whiten(async () => {
      // Never a ride in front of nothing. After four seconds it goes anyway.
      for (let i = 0; i < 40 && CART_ART.some((id) => !worldArt.image(id)); i++) await new Promise((r) => setTimeout(r, 100));
      this.fading = false;
      const { sim } = this;
      if (!again && (sim.mode !== 'playing' || !plugged(sim))) return;
      this.close();
      this.showSurface(false);
      coach.completeCurrent(false);
      this.hud.reset();
      this.hud.show(true);
      input.clearPresses();
      this.fromArchive = again;
      enterCart(sim, (won, c) => {
        const d = saveStore.data;
        if (won) {
          const first = !d.cart;
          const best = d.cart ?? { coins: 0, crashes: 99, trips: 0 };
          d.cart = { coins: Math.max(best.coins, c.coins), crashes: Math.min(best.crashes, c.crashes), trips: best.trips + 1 };
          saveStore.save();
          if (!again) {
            const gold = awardGold(sim, c.coins * 2 + (c.crashes ? 0 : 60));
            this.toasts.push({ title: tr`Malmbanan`, body: tr`+${gold} guld`, art: 'cur_gold', color: '#ffd76a', seconds: 4, rank: 4 });
          } else if (first) d.cart = undefined;
        }
        if (again) this.openTitle();
        else this.hud.sync();
      });
    }, true);
  }

  /** Three chances are gone. A new cart, or no more carts today. */
  private derailed(): void {
    const { sim } = this;
    const c = sim.cart;
    if (!c) return;
    const again = !!this.fromArchive;
    if (!again) recordEnd('cart');
    this.wreck.prepare({
      cart: c, again,
      retry: () => {
        rideOn(sim, c);
        this.closeRunScreen();
      },
      leave: () => {
        this.close();
        c.back(false);
        if (again) return;
        // The shaft is still full of drilling machine, so the dive ends here.
        sim.abandonRun();
        this.toasts.push({ title: tr`Dyket avslutades`, body: tr`Guld och skärvor är sparade.`, art: 'tab_base' });
        this.openHome();
      },
    });
    this.open(this.wreck);
  }

  private replaying = false;
  /** Seconds the pause menu has been open. */
  private holding = 0;
  private endReplay(): boolean {
    if (!this.replaying) return false;
    this.replaying = false;
    saveStore.returnCampaign();
    rpg.reset();
    return true;
  }

  /** The first thing anybody ever plays. */
  /** Sprak is in there somewhere, behind the noise. */
  tuneRadio(again = false, then?: () => void): void {
    sfx.init();
    this.showSurface(false);
    this.radioSet.prepare({
      again,
      done: () => {
        if (again) return this.openCodex('memories');
        hear('tuned');
        then?.();
      },
    });
    this.open(this.radioSet);
    this.syncRunMode();
  }

  /** Three rooms of pipes, and Vex is what is missing. */
  bePipe(again = false, then?: () => void): void {
    sfx.init();
    this.showSurface(false);
    this.pipeRoom.prepare({
      again,
      done: () => {
        if (again) return this.openCodex('memories');
        hear('piped');
        then?.();
      },
    });
    this.open(this.pipeRoom);
    this.syncRunMode();
  }

  /** Nova learns to walk by doing what he does. He learns something too. */
  teachNova(again = false, then?: () => void): void {
    sfx.init();
    this.showSurface(false);
    this.novaRoom.prepare({
      again,
      done: () => {
        const first = !heard('echoed') && this.novaRoom.learned;
        if (first) hear('echoed');
        if (again) this.openCodex('memories');
        else then?.();
        if (first) this.toasts.push({ title: tr`Dubbelhoppet`, body: tr`Hoppa en gång till i luften. För alltid.`, art: 'jm_double', color: '#b77bff', seconds: 6 });
      },
    });
    this.open(this.novaRoom);
    this.syncRunMode();
  }

  /** The archive is only open to the dead, and that has to be proved. */
  stampPapers(again = false, then?: () => void): void {
    sfx.init();
    this.showSurface(false);
    this.office.prepare({
      again,
      done: () => {
        if (again) return this.openCodex('memories');
        if (!heard('filed')) this.toasts.push({ title: tr`Klyvning`, body: tr`Parera och håll kvar, så delar du dig. De jagar den andra halvan.`, art: 'btn_parry', color: '#8dffd6', seconds: 7, rank: 4 });
        hear('filed');
        then?.();
      },
    });
    this.open(this.office);
    this.syncRunMode();
  }

  /** The night before the last dive: a dance, and then the steps where Kaelen sits alone. */
  lastNight(again = false, then?: () => void): void {
    sfx.init();
    this.showSurface(false);
    this.night.prepare({
      again,
      done: () => this.openTalk({
        lines: NIGHT_TALK.map((id) => ACT[id]),
        scene: 'h21',
        done: () => {
          hear('night');
          if (again) this.openCodex('memories');
          else then?.();
        },
      }),
    });
    this.open(this.night);
    this.syncRunMode();
  }

  private tell(id: TaleId, then: () => void): void {
    this.tale.prepare(id, then);
    this.open(this.tale);
    this.syncRunMode();
  }

  playSigned(again = false, then?: () => void): void {
    sfx.init();
    this.showSurface(false);
    this.tell('signed', () => {
      hear('signed');
      if (again) this.openCodex('memories');
      else then?.();
    });
  }

  /** All the lamps in the tree, and what Mother dreams of when her hands are empty. */
  playTree(again = false): void {
    sfx.init();
    this.showSurface(false);
    this.tell('tree', () => this.tell('dream', () => {
      hear('tree');
      if (again) this.openCodex('memories');
      else this.openHome();
    }));
  }

  /** Down there with Mother, all the way up through everything, the edge, and breakfast. */
  playHomecoming(again = false, then?: () => void): void {
    sfx.init();
    this.showSurface(false);
    this.tell('cradle', () => {
      this.upward.prepare({
        again,
        done: (used, lamps) => {
          this.toasts.push({ title: tr`Alla är uppe`, body: used ? tr`${used} av dig själv hjälpte till. ${lamps} lampor.` : tr`Utan att väcka henne. ${lamps} lampor.`, art: 'body_patched', color: '#ffd76a', seconds: 6, rank: 4 });
          this.tell('edge', () => this.tell('breakfast', () => {
            hear('elva');
            if (again) this.openCodex('memories');
            else then?.();
          }));
        },
      });
      this.open(this.upward);
      this.syncRunMode();
    });
  }

  /** Who did what, until somebody knocks. */
  rollCredits(again = false): void {
    sfx.init();
    this.showSurface(false);
    this.credits.prepare(again, () => (again ? this.openCodex('memories') : this.closeRunScreen()));
    this.open(this.credits);
    this.syncRunMode();
  }

  /** Vex on Skarv's table. The first time it ends with a piece of chrome in his body. */
  operate(again = false): void {
    sfx.init();
    this.showSurface(false);
    this.operation.prepare({
      again,
      done: (op) => {
        if (again || !op) return this.openCodex('memories');
        hear('operated');
        const def = slimeware.getImplant(op.chrome ?? 'core_biosync');
        slimeware.equipOrBuy(def, Infinity);
        const gold = { gold: 60, silver: 35, bronze: 15 }[op.medal];
        saveStore.addGold(gold);
        saveStore.save();
        this.doll.sync();
        this.openTalk({
          lines: AFTER_KNIFE,
          scene: { house: 'clinic' },
          done: () => {
            this.closeRunScreen();
            this.toasts.push({ title: def.name, body: tr`Sitter i dig nu, för alltid eller tills du byter.`, art: def.id, color: def.color, aside: loot(gold, 0), seconds: 5 });
            this.openLab('ripper');
          },
        });
      },
    });
    this.open(this.operation);
    this.syncRunMode();
  }

  startPrologue(again = false): void {
    if (this.diving) return;
    sfx.init();
    // Whoever has come further plays it on a borrowed save, and gets the real one back afterwards.
    if (again && !needsPrologue()) {
      saveStore.borrow();
      this.replaying = true;
    }
    this.close();
    this.showSurface(false);
    this.homeHud.show(false);
    if (!saveStore.data.limbs) startNaked();
    this.title.el.classList.remove('is-leaving');
    this.resetRunFlow();
    this.beginRun();
    this.sim.startRun();
    startSlide(this.sim);
    this.introPending = false;
    this.hud.sync();
  }

  /** The sunken street once more, on a borrowed save. */
  walkStreet(): void {
    if (this.diving) return;
    sfx.init();
    saveStore.borrow();
    this.replaying = true;
    this.close();
    this.showSurface(false);
    this.homeHud.show(false);
    this.title.el.classList.remove('is-leaving');
    this.resetRunFlow();
    this.beginRun();
    this.sim.startRun();
    startStreet(this.sim);
    this.introPending = false;
    this.hud.sync();
  }

  private leaveLesson(): void {
    this.schoolHud.show(false);
    leaveSchool(this.sim);
  }

  private atSchool(dt: number): void {
    const s = this.sim.school!;
    this.schoolHud.update(dt);
    if (s.back && saveStore.data.settings.beginner) {
      if (s.phase === 'done' && s.since > 1.6) this.outOfSchool();
      return;
    }
    if (input.consumePress('pause') || input.consumePress('menuBack')) return this.outOfSchool();
    if ((s.phase === 'show' || s.phase === 'try') && s.since > 0.4 && input.consumePress('interact')) return skipStep(this.sim);
    if ((s.phase === 'done' || s.phase === 'why') && s.since > 0.6 && (input.consumePress('menuConfirm') || input.consumePress('jump'))) this.schoolHud.confirm();
  }

  openFallSchool(): void {
    this.openSettings();
    this.settings.act('practice', '');
  }

  openStuntSchool(): void {
    this.openSettings();
    this.settings.startSchool(true);
  }

  private closeSettings(): void {
    const back = this.returnTo;
    this.returnTo = null;
    if (back === this.school) this.open(this.school);
    else if (back === this.codex) {
      this.openCodex('tricks');
      this.nav.enter(this.codex.el,'school');
      this.codex.el.querySelector('[data-nav=school]')?.scrollIntoView({block:'center'});
    }
    else if (back === this.report) this.open(this.report);
    else this.openTitle();
  }

  refuse(reason: string): void {
    sfx.init();
    sfx.touched = undefined;
    sfx.ui('no', .7);
    sfx.react('sob');
    const el = this.nav.focused;
    if (el) {
      el.classList.remove('is-refused');
      void el.offsetWidth;
      el.classList.add('is-refused');
    }
    if (reason) this.toasts.push({ title: reason, art: 'set_help', color: '#ff7a86', seconds: 2 });
  }

  refreshHud(): void {
    this.hud.sync();
  }

  // ---------------------------------------------------------------- Runs
  startRun(daily: boolean): void {
    if (this.diving) return;
    sfx.init();
    const go = () => {
      this.diving = false;
      this.homeHud.show(false);
      this.beginRun();
      this.sim.startRun(undefined, daily);
      if (!daily) this.introPending = !saveStore.data.runsPlayed;
      this.hud.sync();
    };
    if (this.current === this.title) {
      this.diving = true;
      this.title.el.classList.add('is-leaving');
      sfx.playStomp();
      this.scene.startDive(go);
    } else go();
  }

  /** Straight down again from the report. What grew is chosen on the way. */
  private diveAgain(): void {
    if (this.sim.mode === 'paused') this.sim.abandonRun();
    else if (growthOffer()) {
      this.wake = wakeLine(this.sim.lastHurt, saveStore.data.runsPlayed);
      return this.openGrowth(() => (mustHear() ? this.hearFirst() : this.startRun(false)));
    }
    if (mustHear()) return this.hearFirst();
    this.startRun(false);
  }

  /** Somebody at home has a piece of the story. It comes first, and then the shaft. */
  private hearFirst(): void {
    this.openHome();
    this.toasts.push({ title: tr`Hem först`, body: tr`Någon har sett något. Lyssna, så dyker vi sen.`, art: 'npc_kaelen', color: '#ffd76a', seconds: 4 });
  }

  private openGrowth(done: () => void): void {
    const words = this.wake || tr`Det var lite kvar av dig i syltburken. Lite räcker.`;
    this.growth.prepare(words, done);
    this.open(this.growth);
    const clip = sideRecording(['kaelen', words]);
    if (clip) void sfx.speak(clip.name);
    this.syncRunMode();
  }

  resumeRun(): void {
    if (this.diving) return;
    sfx.init();
    this.beginRun();
    this.sim.resumeSuspendedRun();
    this.hud.sync();
  }

  // The first zone has no boundary crossing. Do not repeat this on lift rides or retries.
  private introPending = false;
  private firstTransmission(): void {
    if (this.sim.depth > 38 || this.sim.side || this.sim.arena) this.introPending = false;
    if (!this.introPending || this.sim.looseEye || this.sim.depth < 4 || this.hud.onAir || coach.activeStep) return;
    this.introPending = false;
    const [, , line, who] = ZONE_LORE[0];
    radio(who, line, 7);
  }

  private beginRun(): void {
    this.introPending = false;
    sfx.stopLine();
    coach.completeCurrent(false);
    this.resetRunFlow();
    this.title.el.classList.remove('is-leaving');
    this.close();
    this.showSurface(false);
    this.homeHud.show(false);
    this.hud.reset();
    this.hud.show(true);
    input.clearPresses();
  }

  togglePause(): void {
    if (this.sim.school) return this.outOfSchool();
    if (this.sim.side?.slide || (this.sim.side?.street && this.replaying)) return this.openTitle();
    if (this.sim.cart && this.fromArchive) return this.sim.cart.back(false);
    if (this.sim.home) {
      if (!this.isScreenOpen()) this.openTitle();
      return;
    }
    if (this.sim.mode === 'playing' && !this.isScreenOpen()) {
      this.openReport('pause');
      this.syncRunMode();
    } else if (this.current === this.report && this.sim.mode === 'paused') {
      if(!this.sim.race?.result)this.closeRunScreen();
    }
  }

  /** The phone was turned in the middle of a dive. The thumbs have to find their places first. */
  screenTurned(): void {
    if (this.sim.mode === 'playing' && !this.sim.home && !this.isScreenOpen()) this.togglePause();
  }

  continueEndlessMode(): void {
    this.close();
    this.sim.mode = 'playing';
    this.advanceRunFlow();
    sfx.playSkillUnlock();
    this.hud.sync();
  }

  // ---------------------------------------------------------------- At home
  /** A tap right on a person, a house or the board: Vex goes there, or uses it at once when already close. */
  private tapHome(e: MouseEvent): void {
    const canvas = document.getElementById('gameCanvas')!;
    if (e.target !== canvas) return;
    const h = this.sim.home!;
    const r = canvas.getBoundingClientRect();
    const spot = spotAt(h, ((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H);
    if (!spot || h.ride || this.sim.passage) return;
    if (spot === h.near) return this.useSpot();
    sfx.init();
    sfx.playUiMove();
    sendTo(h, spot);
  }

  /** The one button: talk, build, walk in or read, whatever is closest. In the shaft it is a door. */
  private useSpot(): void {
    if (!this.sim.home) {
      if (!doorHere(this.sim) && !dizzyHere(this.sim) && !wayOut(this.sim) && unleash(this.sim)) return;
      return this.useDoor();
    }
    const { near } = this.sim.home;
    if (!near || this.sim.passage) return;
    sfx.init();
    input.clearPresses();
    if (near.kind === 'person') {
      const badge = countGoal('chat');
      if (near.who === 'ripper' && hasVisitor()) {
        const h = this.sim.home;
        const earned = countGoal('visit') || badge;
        if (h.visitAt === undefined) {
          this.toasts.push({
            title: earned ? tr`Nytt dagsmärke i Arkivet` : tr`Besökstider`,
            body: tr`Din gamla kropp har nummer 01. Du har 02.`,
            art: earned ? 'medal_gold' : 'npc_ripper', color: earned ? '#ffc857' : '#7adfff',
          });
        } else if (earned) bus.emit('home:badge', undefined);
        h.visitAt = h.awake;
      } else if (badge) bus.emit('home:badge', undefined);
      const talk = near.who === this.sim.home!.caller ? talkWaiting() : null;
      if (talk) return this.holdTalk(talk);
      const [line] = chatWith(near.who);
      if (!line) return;
      sayAt(this.sim, near.who, line[1]);
      return;
    }
    if (near.kind === 'lift') {
      const first = mustHear() || saveStore.data.settings.beginner ? talkWaiting() : null;
      if (first) return this.holdTalk(first);
      const stop = liftStop();
      if (!stop) return;
      if (!payLift(stop)) return this.refuse(tr`Hissen eldar med guld. ${num(stop.fare - saveStore.data.gold)} till, så går den.`);
      callLift(this.sim, stop);
      return;
    }
    if (near.kind === 'daily') {
      const day = storyRewards.nextLoginDay();
      const found = day && claimLogin(day.day);
      if (found) {
        sfx.jingle('stamp-day');
        feat('mk-manadens');
      }
      if (!found) return refreshHome(this.sim);
      openDaily(this.sim);
      this.showRewardShowcase(found);
      this.syncRunMode();
      return;
    }
    sfx.playUiMove();
    if (near.kind === 'board') {
      const quests = readyQuests();
      this.openLab(!quests && storyRewards.countTotalUnclaimedRewards() ? 'rewards' : 'story');
      return;
    }
    if (near.kind === 'crate') this.open(this.packing);
    else {
      this.house.prepare(near.id);
      this.sim.watch.visits.add(near.id);
      best('mu-kaffet', this.sim.watch.visits.size);
      this.open(this.house);
    }
    this.syncRunMode();
  }

  private useDoor(): void {
    const { sim } = this;
    if (sim.mode !== 'playing') return;
    const food = dizzyHere(sim);
    const door = doorHere(sim);
    if (food && !door) swallow(sim, food);
    else if (door) callDoor(sim, door);
    else if (wayOut(sim)) callOut(sim);
  }

  playMemory(id: string): void {
    if (this.current !== this.codex) return;
    const lines = memoryLines(id);
    if (!lines.length) return;
    sfx.init();
    this.openTalk({
      lines, continuous: true,
      done: () => {
        this.openCodex('memories');
        this.nav.enter(this.codex.el, 'memory-' + id);
        this.nav.focused?.scrollIntoView({ block: 'nearest' });
      },
    });
  }

  playLetter(id: string): void {
    if (this.current !== this.lab) return;
    const quest = TALES.find(q => q.id === id);
    if (!quest || (!canAnswer(id) && !storyRewards.getActiveSideQuests().includes(quest))) return;
    const lines = letterLines(quest);
    if (!lines.length) return;
    sfx.init();
    this.openTalk({
      lines, continuous: lines.length > 1,
      done: () => {
        this.openLab('story');
        this.nav.enter(this.lab.el, 'play-' + id);
        this.nav.focused?.scrollIntoView({ block: 'nearest' });
      },
    });
  }

  replayStory(index: number, continuous = false): void {
    if (this.current !== this.codex) return;
    const lines = replayLines(index, saveStore.data.story, continuous);
    if (!lines.length) return;
    sfx.init();
    this.openTalk({
      lines, continuous,
      done: () => {
        this.openCodex('memories');
        this.nav.enter(this.codex.el, continuous ? 'listen-chapter' : 'listen-' + index);
      },
    });
  }

  private openTalk(plan: TalkPlan): void {
    this.talk.prepare(plan);
    this.open(this.talk);
    this.syncRunMode();
  }

  private holdTalk(talk: Talk): void {
    // Before the machine there is one night left.
    if (talk.id === 'code' && !heard('night')) return this.lastNight(false, () => this.holdTalk(talk));
    // What nobody has wanted to say, and then the way home.
    if (talk.id === 'song+' && !heard('signed')) return this.playSigned(false, () => this.holdTalk(talk));
    if (talk.id === 'mother+' && !heard('elva')) return this.playHomecoming(false, () => this.holdTalk(talk));
    const d = saveStore.data;
    const done = () => {
      const gift = talkHeld(talk.id);
      this.closeRunScreen();
      refreshHome(this.sim);
      if (talk.from?.house) {
        const pack = PACKS[talk.from.house];
        const told = (): void => {
          sfx.playDopamineReward('standard');
          this.toasts.push({ title: tr`Nytt i packlådan: ${pack.name}`, body: tr`${pack.text} i varje dyk du tar med det.`, art: pack.art, color: '#7dffc6', aside: loot(0, gift), seconds: 5.4 });
        };
        if (talk.id !== 'nova+' || heard('echoed')) return told();
        // She wants to learn to walk at once. What is in the box can wait.
        return this.teachNova(false, () => {
          this.closeRunScreen();
          refreshHome(this.sim);
          told();
        });
      }
      if (talk.id === 'intro') {
        coach.tryTrigger('tut_lab_move_jump');
        coach.tryTrigger('tut_home_pit');
      }
      const house = STORY.find((s) => s.id === talk.id)?.house;
      if (house) this.toasts.push({ title: tr`${buildingDef(house).name} går att bygga`, body: tr`Tomten är klar i Randen.`, art: `bld_${house}`, color: buildingDef(house).color, seconds: 4.4 });
    };
    const letter = letters[talk.id];
    const quest = TALES.find(q => q.id === talk.id);
    if (quest) best('mb-gransamja', TALES.filter((q) => saveStore.data.claimedQuests.includes(q.id)).length);
    if (letter && quest) {
      this.openTalk({
        lines: letterLines(quest, true),
        done,
        answers: letter.options.map((option,i)=>({label:option.label, pick:()=>{
          if (!answer(talk.id,i)) return;
          const person=PEOPLE[letter.who];
          this.toasts.push({title:option.label,body:option.goal,art:person.face,color:person.color,seconds:5});
        }})),
      });
      return;
    }
    // Somebody who played before there was a story chooses: the whole of it, or everything they own.
    if (talk.id === 'intro' && d.runsPlayed > 0 && d.bestDepth > OLD_HAND) {
      this.openTalk({
        scene: STAGES.intro,
        lines: [...talk.lines, ['kaelen', tr`En sak till. Du bär på mycket från förr. Ska vi börja om från noll, som det är tänkt, eller behåller du allt? Det gamla sparas, så du kan ångra dig i Inställningar.`]],
        answers: [
          { label: tr`Börja om från noll`, pick: () => this.startOver() },
          { label: tr`Behåll allt`, pick: () => {} },
        ],
        done,
      });
    } else this.openTalk({ lines: talk.lines, scene: talk.id === 'first-death' ? { house: 'genelab' } : STAGES[talk.id] ?? (talk.from?.house ? { house: talk.from.house } : undefined), done });
  }

  private startOver(): void {
    saveStore.startOver();
    achievements.clearSuspendedRun();
    talkHeld('intro');
    rpg.reset();
    this.sim.goHome();
    arrive(this.sim);
    this.toasts.push({ title: tr`Ett nytt försök`, body: tr`Den gamla sparfilen finns kvar i Inställningar.`, art: 'set_help', seconds: 4.6 });
  }

  private openReport(kind: ReportKind): void {
    const { fall } = this.sim;
    if (fall && kind === 'gameover') {
      this.freefall.prepare(fall.finish(this.sim), fall.place, fall.won);
      return this.open(this.freefall);
    }
    if(this.sim.race)input.clearPresses();
    this.report.prepare(kind);
    this.open(this.report);
  }

  // ---------------------------------------------------------------- Run flow: what blocks the run
  /** Every run event that needs the player's attention goes through here. */
  enqueueRunScreen(screen: RunScreen): void {
    this.runScreens.push(screen);
    if (!this.isScreenOpen()) this.advanceRunFlow();
  }

  /** Opens the next queued screen, or lets the run continue. */
  private advanceRunFlow(): void {
    while (!this.isScreenOpen()) {
      const next = this.runScreens.next();
      if (!next) break;
      if (next.kind === 'talk') {
        const talk = (): void => this.openTalk({ lines: foundLines(next.id), scene: STAGES[`${next.id}!`], done: () => this.stepDone(next.id) });
        // Some of them have to be reached in another way first.
        if (next.id === 'radio' && !heard('tuned')) this.tuneRadio(false, talk);
        else if (next.id === 'engineer' && !heard('piped')) this.bePipe(false, talk);
        else if (next.id === 'code' && !heard('filed')) this.stampPapers(false, talk);
        else talk();
      }
      else if (next.kind === 'ceiling') {
        this.roof.prepare(next.from, next.to, () => this.closeRunScreen());
        this.open(this.roof);
      }
      else if (next.kind === 'derailed') this.derailed();
      else if (next.kind === 'credits') this.rollCredits();
      else if (next.kind === 'reward') this.showRewardShowcase(next.payload);
      else if (next.kind === 'levelup') this.openLevelUp(next.level);
      else if (next.kind === 'outpost') {
        this.open(this.outpost);
        coach.tryTrigger('tut_outpost_station');
      } else this.openReport(next.result);
    }
    this.syncRunMode();
  }

  /** What the find was worth, once everybody has said what they wanted. */
  private stepDone(id: string): void {
    best('mb-allahemma', stepsDone());
    const step = STORY.find((s) => s.id === id);
    if (step) {
      const who = step.who === 'mother' ? tr`Hon har hittat er.` : step.who ? tr`${PEOPLE[step.who].name} är på väg hem.` : tr`Den är på väg hem i rörposten.`;
      this.toasts.push({ title: step.title, body: step.door ? tr`${who} Du är helt läkt.` : '', art: step.door?.item ?? 'record', color: '#ffcb52', aside: loot(step.gold, step.shards), seconds: 5 });
    }
    this.closeRunScreen();
  }

  private openLevelUp(level: number): void {
    // Rolled when shown, so two levels in a row never offer something already owned.
    rpg.offerDepth = this.sim.depth;
    if (rpg.rollLevelUpSkillChoices(3).length === 0) {
      this.showRewardShowcase({
        category: tr`Nivå ${level}`,
        title: tr`Fullt utvecklad`,
        subtitle: tr`Vex har alla mutationer`,
        art: 'cur_xp',
        accentColor: '#3df2a0',
        tier: 'epic',
        stats: [
          { tone: 'up', text: `+${HP.level} max HP` },
          { tone: 'up', text: tr`+${HP.levelHeal} HP läkning` },
        ],
      });
      return;
    }
    this.levelUp.prepare(level);
    this.open(this.levelUp);
    coach.completeCurrent(false);
  }

  /** A run screen is done. Opens the next one or hands control back to the game. */
  closeRunScreen(): void {
    this.close();
    this.advanceRunFlow();
    this.hud.sync();
  }

  /** The mode follows from what is open, so a run can never stay paused behind nothing. */
  private syncRunMode(): void {
    const mode = resolveRunMode(this.sim.mode, this.isScreenOpen());
    if (mode === this.sim.mode) return;
    this.sim.mode = mode;
    if (mode === 'playing') {
      input.clearPresses();
      if (this.sim.home) return;
      this.sim.player.invulnTimer = Math.max(this.sim.player.invulnTimer, 0.85);
      this.sim.slowMoTimer = Math.max(this.sim.slowMoTimer, 0.28);
    }
  }

  private resetRunFlow(): void {
    this.runScreens.clear();
    this.bossWin.clear();
    this.afterWin.length = 0;
    this.ceremony.clear();
  }

  // ---------------------------------------------------------------- Rewards
  private readonly upgrades = new UpgradeShow();
  private readonly plaque = new EmblemPlaque();
  better(b: Better): void {
    this.upgrades.show(b);
  }

  celebrate(payload: RewardShowcasePayload): void {
    this.showRewardShowcase(payload);
  }

  showRewardShowcase(payload: RewardShowcasePayload): void {
    if (this.bossWin.open || this.bossWin.waiting) return void this.afterWin.push(payload);
    this.ceremony.show(payload);
  }

  private afterCeremony(): void {
    input.clearPresses();
    this.age = 0;
    if (this.current) this.current.repaint();
    else this.advanceRunFlow();
    this.hud.sync();
  }

  // ---------------------------------------------------------------- Input and frame
  private onClick(e: MouseEvent): void {
    const el = (e.target as Element).closest<HTMLElement>('[data-act]');
    if (this.ceremony.isOpen || this.diving) return;
    if (!el) {
      if (this.sim.home && !this.current && this.sim.mode === 'playing') return this.tapHome(e);
      if (this.current === this.title && this.scene.onVex(e.clientX, e.clientY)) this.title.poke();
      return;
    }
    if (el.dataset.act === 'pause' || el.dataset.act === 'menu') {
      this.togglePause();
      return;
    }
    if (el.dataset.act === 'swap-gun') {
      if (!this.current) this.sim.swapGun();
      return;
    }
    if (el.dataset.act === 'power') {
      if (!this.current) unleash(this.sim);
      return;
    }
    if (el.dataset.act === 'deed') {
      if (!this.current) this.useSpot();
      return;
    }
    if (this.sim.school && !this.current) {
      if (el.dataset.act === 'school-leave') this.outOfSchool();
      else if (el.dataset.act === 'school-start') understood(this.sim);
      else if (el.dataset.act === 'school-skip') skipStep(this.sim);
      else if (el.dataset.act === 'school-lesson') this.startLesson(el.dataset.arg as MoveId);
      else if (el.dataset.act === 'school-dive') {
        this.leaveLesson();
        if (needsPrologue()) this.startPrologue();
        else this.startRun(false);
      }
      return;
    }
    if (!this.current?.el.contains(el)) return;
    // A shot fired as the cards appear must not pick one.
    if (!this.current.opaque && this.age < INPUT_GUARD) return;
    sfx.init();
    const act = el.dataset.act!;
    sfx.touched = el.getAttribute('aria-disabled') === 'true' ? 'no' : act === 'back' || act === 'leave' ? 'back' : act === 'tab' || act === 'page' || act === 'top' ? 'tab' : act.includes('letter') ? 'letter' : undefined;
    const marked = !!sfx.touched;
    this.current.act(act, el.dataset.arg ?? '', el);
    // Screens that say nothing of their own still answer the finger.
    if (marked && sfx.touched) sfx.playUiMove();
    sfx.touched = undefined;
  }

  update(rawDt: number): void {
    this.syncRunMode();
    const { stage } = this;
    stage.title = this.sim.mode === 'title';
    stage.house = this.current === this.house ? this.house.showing : this.current === this.lab && this.sim.home ? 'clinic' : null;
    stage.covered = this.isScreenOpen();
    stage.silent = this.current === this.credits && this.credits.silent || (this.current === this.night && this.night.playing);
    stage.report = this.current === this.report;
    direct(this.sim, stage, rawDt);
    if (this.isScreenOpen() || this.sim.mode !== 'playing') this.deed.hide();
    this.age += rawDt;
    this.strip();
    this.pad.update(rawDt, this.sim.mode === 'playing' && !this.current && !this.ceremony.isOpen);
    const blocking = this.bossWin.open || this.ceremony.isOpen || (this.current !== null && !this.current.opaque);
    // One voice at a time during a dive, all in the same spot: the radio, then a tip, then news.
    const root = document.documentElement;
    const inside = !!this.sim.side;
    root.classList.toggle('in-slide', !!this.sim.side?.slide || !!this.sim.side?.street || !!this.sim.cart);
    if (root.classList.contains('in-side') !== inside) {
      root.classList.toggle('in-side', inside);
      coach.leavePlace();
    }
    const spoken = this.sim.mode === 'playing' && !this.sim.home && !this.sim.school && !this.isScreenOpen() && (this.hud.onAir || coach.activeStep !== null);
    // Nothing hangs in front of somebody's last words, or of the credits.
    this.fallHud.update(this.sim.mode === 'playing' && !this.current ? this.sim.fall : null);
    this.guide.update(blocking || this.isScreenOpen() || this.fading || this.plaque.visible, spoken);
    const solemn = !!this.sim.wreck?.plea || this.current === this.credits;
    // Never cover a boss, a road choice, a warning or dialogue with a reward.
    const busy = blocking || spoken || solemn || (!this.current && !!(this.sim.activeBoss || this.sim.cart || this.sim.side?.slide));
    // Never hide a door confirmation behind the tall medal. Keep its full reading time for later.
    const atDoor = !this.current && (wayOut(this.sim) || !!doorHere(this.sim) || !!this.sim.passage);
    this.plaque.update(rawDt, busy || atDoor || this.current === this.codex);
    this.toasts.update(rawDt, busy || this.plaque.visible || (this.current === this.codex && this.codex.el.dataset.tab === 'emblems'));
    this.upgrades.update(rawDt);
    // Somebody who can wait that long deserves something.
    if (this.sim.mode === 'paused' && this.current === this.report) best('mu-ko', (this.holding += rawDt));
    else this.holding = 0;
    if (!this.sim.race) coach.update(rawDt, this.isScreenOpen(), this.ceremony.isOpen, this.hud.onAir);

    this.bossWin.wake(this.current !== null || this.ceremony.isOpen);
    if (this.bossWin.open) {
      this.bossWin.update(rawDt);
    } else if (this.ceremony.isOpen) {
      this.ceremony.update(rawDt);
      if (input.consumePress('menuConfirm') || input.consumePress('menuBack') || input.consumePress('pause') || input.consumePress('jump')) {
        this.ceremony.press();
      }
    } else if (this.current) {
      if (!this.diving) this.navigate(this.current);
      this.current?.update(rawDt);
    } else if (this.sim.mode === 'playing') {
      if (!this.sim.school && input.consumePress('pause')) this.togglePause();
      else if (this.sim.school) this.atSchool(rawDt);
      else if (this.sim.home) this.atHome();
      else {
        if (input.consumePress('swapGun')) this.sim.swapGun();
        if (input.consumePress('interact')) this.useDoor();
        if (this.introPending) this.firstTransmission();
        this.hud.update(rawDt);
      }
    }

    if (this.surfaceOn && !(this.ceremony.isOpen && !this.diving)) {
      this.scene.update(rawDt);
      this.scene.render();
    }
  }

  private bare = '';
  /** Buttons for what nobody has learnt yet are not there. */
  private strip(): void {
    const { sim } = this;
    const now = sim.cart ? 'dash rope parry' : MOVES.filter((m) => !can(sim, m.id)).map((m) => m.id).join(' ');
    if (now === this.bare) return;
    this.bare = now;
    document.documentElement.dataset.lacks = now;
  }

  private atHome(): void {
    this.homeHud.update();
    const talk = this.sim.home!.awake > HELLO && !this.sim.passage ? talkWaiting() : null;
    if (talk && (talk.id === 'intro' || saveStore.data.settings.beginner)) this.holdTalk(talk);
    else if (this.sim.home!.awake > HELLO && !this.sim.passage && !heard('tree') && minersHome() === MINERS.length) this.playTree();
    else if (this.sim.home!.called && talk) {
      this.sim.home!.called = false;
      this.holdTalk(talk);
    }
    else if (growthOffer() && this.sim.home!.awake > WAKE && !this.sim.passage) this.openGrowth(() => this.closeRunScreen());
    else if (input.consumePress('interact')) this.useSpot();
    else if (this.sim.home!.arrived) {
      this.sim.home!.arrived = null;
      this.useSpot();
    }
  }

  private navigate(screen: Screen): void {
    // Movement belongs to the active exercise. Back still exits immediately.
    if (screen instanceof DetourScreen && screen.busy) {
      if (input.consumePress('menuBack') || input.consumePress('pause')) screen.back();
      return;
    }
    if (screen === this.settings && this.settings.practising) {
      if (input.consumePress('menuBack') || input.consumePress('pause')) screen.back();
      return;
    }
    for (const dir of ['up', 'down', 'left', 'right'] as const) {
      const action = `menu${dir[0].toUpperCase()}${dir.slice(1)}` as 'menuUp' | 'menuDown' | 'menuLeft' | 'menuRight';
      if (!input.consumePress(action)) continue;
      if (dir === 'left' || dir === 'right') {
        const { focused } = this.nav;
        if (focused instanceof HTMLInputElement && focused.type === 'range') {
          if (dir === 'left') focused.stepDown();
          else focused.stepUp();
          focused.dispatchEvent(new Event('input', { bubbles: true }));
          continue;
        }
      }
      if (this.nav.move(dir)) sfx.playUiMove();
    }
    const turn = input.consumePress('menuTabPrev') ? -1 : input.consumePress('menuTabNext') ? 1 : 0;
    if (turn) {
      sfx.ui('tab');
      screen.tab(turn);
    } else if (input.consumePress('menuBack') || input.consumePress('pause')) {
      sfx.ui('back');
      screen.back();
    }
    else if (screen.opaque || this.age > INPUT_GUARD) {
      screen.keys();
      if (this.current === screen && input.consumePress('menuConfirm')) this.nav.confirm();
    }
  }
}
