import { Assistance } from './Assistance';
import { lineInk, lineTier } from '../rpg/LineLook';
import { slimeware } from '../slimeware/SlimewareSystem';
import { wakeRecipe } from './dive/Recipes';
import { freshRings } from './dive/Rings';
import { freshPower } from './dive/Powers';
import { freshTraits } from './dive/Traits';
import { dealCards } from './dive/Cards';
import { freshTrinkets } from './dive/Trinkets';
import { freshOddities, lazy, tickOddities } from './dive/Oddities';
import { work } from '../rpg/Contract';
import { calmDown, temper } from './dive/Temper';
import { MINER_AT } from '../story/Miners';
import { hangLamps } from './dive/Lamps';
import { allOut } from '../rpg/Body';
import { updateDemo } from './Demo';
import { callStreet } from './side/Street';
import { updateMoments } from './Moments';
import { leaveSchool, type School, updateSchool } from './school/School';
import { GhostTrain } from './dive/GhostTrain';
import { meritSources, type Merits } from '../rpg/Profile';
import { updatePearls, updateSharks, updateSnaps } from './dive/PairEffects';
import { recordPhoto } from '../rpg/EyeAlbum';
import { stuntGrowth } from '../rpg/Growth';
import { perfectWindow } from './Swing';
import { nearestIncoming, PARRY_COST, PARRY_RANGE } from './Parry';
import { projectLedges } from '../race/Ledges';
import { inSight } from '../race/Rivals';
import { LooseEye } from './dive/LooseEye';
import { Chains } from './dive/Chains';
import { Hardware } from './dive/Hardware';
import { Mutations } from './dive/Mutations';
import type { Sprint } from '../race/Online';
import { stepSprint } from '../race/Play';
import { combinations, type Wheel, type Farewell } from './dive/Combinations';
import { sfx } from '../audio/AudioEngine';
import { H, SHAFT_L, SHAFT_R, SHAFT_W, W } from '../core/Constants';
import { bus } from '../core/EventBus';
import { fx } from '../core/ParticlePool';
import { slime } from '../core/SlimeDrops';
import { CeilingContact } from '../physics/CeilingContact';
import { SeededRNG } from '../core/SeededRNG';
import { SlimeRenderState, softSlime } from '../physics/SoftBodySlime';
import { achievements } from '../platform/Achievements';
import { cam } from '../rendering/Camera2D';
import type { WallSpot } from '../rendering/goo/Stains';
import type { Mood } from '../rendering/vex/Face';
import { vexRadius } from '../rendering/vex/gel';
import type { Stop } from '../rpg/Lift';
import { rpg } from '../rpg/Progression';
import { saveStore } from '../rpg/SaveStore';
import { storyRewards } from '../rpg/StoryAndRewards';
import type { SimMode } from '../ui/RunFlow';
import { chunkDirector, makePlatform } from '../world/ChunkGenerator';
import { onPatch } from '../world/Ground';
import { dropDanger, LandingHands } from './Landing';
import { lessonPace, mustLand } from './dive/Falls';
import type { StanceId } from '../rendering/vex/Stances';
import { type Burst, updateBurst } from './dive/Burst';
import { updateHeartbeat } from './dive/Heartbeat';
import { newChase, updateGripen } from './dive/Gripen';
import type { BossEntity, Enemy, FallingIcicle, Gear, Lantern, Pickup, Platform, SecretWallRoom, WorldProp } from '../world/Entities';
import { TrickDirector } from './Tricks';
import { Arena, updateArena } from './boss/Arena';
import { emptyRooms, storyDepth, updateRooms } from './rooms/Rooms';
import { can, knows } from '../rpg/Mastery';
import { dropCart, updatePlug } from './cart/Plug';
import { EmblemWatch } from './EmblemWatch';
import { type Cart, gripOf, updateCart } from './cart/Cart';
import { type Limb, touched, updateLimbs } from './dive/Limbs';
import { Script } from './Script';
import { goHome, type Home, leaveHome, updateHome } from './home/Home';
import { closeTunnel, updatePassage, updateTunnel } from './side/Run';
import type { Passage, Tunnel } from './side/Tunnel';
import { resumeSuspendedRun, retractBridgeAndDrop, rideDown } from './dive/Checkpoints';
import { abandonRun } from './dive/Damage';
import { updateQuakes, updateEnemiesAndBoss } from './dive/Enemies';
import { updateGears } from './dive/Gears';
import { enterZones, meetBosses, passRecord } from './dive/Milestones';
import { updatePlayer } from './dive/Player';
import type { Belly, Spat } from './dive/Swallow';
import { fetchTruant } from './school/Truant';
import { FreeFall } from './FreeFall';
import type { GooBall } from './dive/GooBall';
import type { Half } from './dive/Split';
import { updateProjectilesAndPickups } from './dive/Projectiles';
import { updateWorldObjects } from './dive/Props';
import { evaluateActiveContracts } from './dive/Rewards';
import { Ending, LumpHere, lumpAhead, sweepLump } from './dive/Lump';
import { bringNova } from './dive/Rewards';
import { resetSlime, spill, updateSlime } from './dive/Slime';
import { scrollWorld } from './dive/Scroll';
import { showTips } from './dive/Tips';
import type { Projectile, RailBeam, Stats } from './dive/Types';
import { burnAndRecharge, callStorm, coolCombo, healWithDepth, lookAfter } from './dive/Vitals';

export class GameSimulation {
  mode: SimMode = 'title';
  rng = new SeededRNG();
  race: Sprint | null = null;
  assistance = new Assistance();
  isDailyRun = false;
  /** Only the story owns the single resumable bridge. */
  get usesStoryStop(): boolean {
    return !this.isDailyRun && !this.race && !this.fall && !this.school && !this.home;
  }
  tank = stuntGrowth(false);

  get parryRadius(): number {
    return PARRY_RANGE + this.tank.parryBonus;
  }

  mail = '';
  chains = new Chains();
  gear = new Hardware();
  sidearm = '';
  private swappedAt = -1;

  loadHolster(): void {
    this.sidearm = '';
    this.swappedAt = -1;
    if (this.race || this.isDailyRun || this.fall || saveStore.data.bestDepth < 600 || saveStore.getBuildingLevel('forge') < 2) return;
    const valid = (id: string) => {
      if (!slimeware.unlocked.has(id) || id === slimeware.equipped.weapon) return false;
      const gun = slimeware.getImplant(id);
      return gun.id === id && gun.slot === 'weapon' && slimeware.canEquip(gun);
    };
    const previous = saveStore.data.sidearm;
    this.sidearm = previous && valid(previous) ? previous : [...slimeware.unlocked].reverse().find(valid) ?? '';
  }

  swapGun(): boolean {
    const id = this.sidearm;
    if (!id || this.mode !== 'playing' || this.home || this.school || this.race || this.fall || this.isDailyRun ||
        this.passage || this.player.ring > 0 || this.time - this.swappedAt < .45 || !slimeware.unlocked.has(id)) return false;
    const gun = slimeware.getImplant(id);
    if (gun.id !== id || gun.slot !== 'weapon' || !slimeware.canEquip(gun) || id === slimeware.equipped.weapon) return false;
    this.sidearm = saveStore.data.sidearm = slimeware.equipped.weapon;
    slimeware.equipped.weapon = id;
    this.swappedAt = this.time;
    // Keep heat, plasma, spent charges and the longer of both recovery periods.
    this.player.fireCdTimer = Math.max(.18, this.player.fireCdTimer);
    this.stats = rpg.getStats();
    wakeRecipe(this);
    bus.emit('hud:dirty', undefined);
    sfx.playUiMove();
    return true;
  }
  mutations = new Mutations();
  wheel: Wheel | null = null;
  farewell: Farewell | null = null;
  looseHeart: {x:number; y:number; vx:number; vy:number; age:number} | null = null;
  depth = 0;
  /** Where this dive began: the top, or a stop of the lift. */
  startDepth = 0;
  /** The lump from an earlier dive, as long as it can still be reached. */
  lump: LumpHere | null = null;
  /** How the dive ended, once it has. */
  ending: Ending | null = null;
  scrollSpeed = 0;
  score = 0;
  displayedScore = 0;
  kills = 0;
  meritStart?: Merits;
  train = new GhostTrain();
  stuntLog:import('./dive/Stunts').StuntLog = {};
  runShardsEarned = 0;
  combo = 0;
  comboTimer = 0;
  maxCombo = 0;
  /** What hurt Vex last. */
  lastHurt = '';
  finalLook?: import('../rpg/LastLooks').LookResult;
  /** What the latest hit would have looked like, had it been the last. */
  lastEnd?: import('../rpg/Ends').EndId;
  finalEnd?: import('../rpg/Ends').EndResult;
  /** The dive ended because the demo did. */
  demoOver = false;
  /** Long falls this dive that ended in a roll. */
  landings = 0;
  comboMilestoneTier = 0;
  hitstop = 0;
  /** How far the world moved up in the latest step, and how long that step was for everything but Vex. */
  scrolled = 0;
  stepTime = 0;
  /** Pixels the world has moved up since the shaft mouth. Unlike depth it also counts boss fights. */
  travel = 0;
  /** The piece of One that lies somewhere near, and how deep Vex has to be for the next. */
  /** The other half of Vex, while there is one, and how many have died this dive. */
  half: Half | null = null;
  /** Somebody he has swallowed, and somebody on the way out again. */
  belly: Belly | null = null;
  goo: GooBall | null = null;
  /** What the last trick was worth in metal: bronze, silver, gold. */
  medal: { grade: 0 | 1 | 2; at: number } | null = null;
  /** The school has been here in this dive. */
  fetched = false;
  spat: Spat | null = null;
  splits = 0;
  limb: Limb | null = null;
  limbFrom = 0;
  /** What is being said over the radio. */
  readonly script = new Script();
  slowMoTimer = 0;
  time = 0;
  zoneIdx = 0;

  nextCheckpointDepth = 230;
  nextBossRosterIdx = 0;
  nextEndlessBossDepth = 3600;
  endlessLoopCount = 0;
  checkpointPhase: 'lab_intro' | 'none' | 'active_bridge' | 'retracting' = 'none';
  bridge = { y: 420, targetY: 420, openGap: 0, triggered: true };
  riskOverloadActive = false;
  crusherGraceTimer = 3.5;
  prevBestDepthAtRunStart = 0;
  passedBestRecordThisRun = false;
  lastSpawnY = H;

  // Player state (with previous tick coordinates for 120Hz render interpolation!)
  player = {
    x: W / 2,
    y: 340,
    prevX: W / 2,
    prevY: 340,
    // Where Vex is drawn compared to where the rules put Vex. Fades out by itself.
    slipX: 0,
    slipY: 0,
    vx: 0,
    vy: 0,
    r: vexRadius(0),
    facing: 1,
    onGround: false,
    groundPlat: null as Platform | null,
    platLiftVx: 0,
    platLiftBuffer: 0,
    wallStick: 0,
    wallStickBuffer: 0,
    lastWallDir: 0,
    coyoteTimer: 0,
    jumpBuffer: 0,
    /** Seconds until the verdict over a landing falls, and what it is about: how far, where, and how. */
    judge: 0,
    judged: 0,
    judgedAt: 0,
    judgedSlam: false,
    judgedDown: false,
    judgedMoss: false,
    /** The acting after a landing, 0..1 through it, the way it faces and which faces go with it. */
    stance: null as StanceId | null,
    stanceT: 0,
    stanceDir: 1,
    stanceFace: 0,
    /** px Vex has fallen since something last caught the fall. */
    drop: 0,
    /** A landing on time that goes straight up again: how good it was, or 0. */
    spring: 0,
    /** Seconds left of shooting all around, and how that goes. */
    ring: 0,
    ringTime: 0,
    ringTurns: 1,
    ringFrom: 0,
    ringShots: 0,
    ringDamage: 1,
    /** Lines thrown since the last landing or bounce, and how many of them followed straight on another. */
    throws: 0,
    snaps: 0,
    /** When it may be said again that there is no line left. */
    sulk: 0,
    /** Seconds left as a puddle, and until the next one. */
    puddle: 0,
    puddleCd: 0,
    /** Seconds until the aim can be whirled again. */
    whirlCd: 0,
    /** Somebody else decides where Vex walks: -1 or 1. */
    led: 0,
    /** Seconds left flat on the ground after a crash. */
    stun: 0,
    /** Standing or swimming in water. */
    wet: false,
    airLeft: 0,
    dashTimer: 0,
    dashCdTimer: 0,
    dashAngle: 0,
    waveDashWindow: 0,
    invulnTimer: 0,
    meteorSlamActive: false,
    chronoFieldTimer: 0,
    grappleActive: false,
    grappleX: 0,
    grappleY: 0,
    grappleTimer: 0,
    lineLength: 0,
    lineTarget: 0,
    swingDir: 0,
    /** The ledge the line holds on to, and where on it. */
    anchorTo: null as Platform | null,
    anchorOff: 0,
    /** Radians swung the same way without turning around. */
    swept: 0,
    /** Seconds left before the same place can be thrown at again. */
    lineRest: 0,
    cast: 0,
    castX: 0,
    castY: 0,
    edge: 0,
    lean: 0,
    leanRun: 0,
    drip: 0,
    bounce: 0,
    press: 0,
    tips: 0,
    /** Seconds left of flying after a throw, and how many moves are left in it. */
    flung: 0,
    flungMoves: 0,
    /** Pushes in time with the swing since the line was thrown, and how far the last throw has carried him. */
    pumps: 0,
    flown: 0,
    /** On the way up from an ordinary hop, which a ledge above stops. */
    hop: false,
    /** Seconds left hanging by the hands under a ledge, and which one. */
    cling: 0,
    /** Seconds the shield has been held, and until he can be in duplicate again. */
    gooCd: 0,
    splitHold: 0,
    splitCd: 0,
    /** Seconds left in which nobody has heard him let go of the ceiling. */
    ambush: 0,
    clingTo: null as Platform | null,
    aimAngle: Math.PI / 2,
    /** A stick, a mouse or a target points the weapon, so the eyes follow it. */
    aiming: false,
    fireCdTimer: 0,
    weaponRecoil: 0,
    flipTimer: 0,
    rollPhase: 0,
    animTime: 0,
    hurtAnim: 0,
    squishX: 1,
    squishY: 1,
    squishVx: 0,
    squishVy: 0,
    dripTimer: 0,
    mood: null as Mood | null,
    moodTimer: 0,
    /** Just touched a wall in the air: which side, and for how much longer a kick counts. */
    wallTouch: 0,
    wallTouchTimer: 0,
    wallSlap: 0,
    slapAt: -1,
    /** Kicks off a wall since the ground. */
    kicks: 0,
    /** Hops in time, one right after the other, and when Vex last touched down. */
    steps: 0,
    landedAt: 0,
    /** Seconds a long jump still carries. */
    leap: 0,
    /** Speed to bounce up with once the ground has been dealt with, or 0. */
    rebound: 0,
    /** Floating down like a feather. */
    gliding: false,
    /** How far the skin is out, 0 to 1, how long it has waited, how it leans, and whether there is speed to turn into height. */
    sail: 0,
    sailWait: 0,
    sailTilt: 0,
    sailing: false,
    /** Airbags left. */
    bags: 0,
    /** The enemy the line is pulling Vex to, and for how much longer it tries. */
    hooked: null as Enemy | null,
    hookTimer: 0,
    /** Seconds since the last hit, and until the reflexes work again. */
    sinceHurt: 0,
    reflexCd: 0,
    nucleusX: 0,
    nucleusY: 0,
    // Wetware states: Mitosis Clone, Parasite Mech-Hijack, Katamari Scrap Armor, Mirror Shield
    mitosisTimer: 0,
    /** It is Nova who shoots along, and not a copy of Vex. */
    nova: false,
    cloneX: W / 2,
    cloneY: 340,
    cloneVx: 0,
    cloneVy: 0,
    hijackTimer: 0,
    hijackFireCd: 0,
    katamariStacks: 0,
    mirrorShieldCd: 0,
    gemLaserCounter: 0,
  };

  readonly tricks = new TrickDirector();
  /** When the sticks did what on the way down. */
  readonly hands = new LandingHands();
  /** Where Vex is about to come down: the ledge, in how many seconds, and how many times too far it is. */
  readonly ahead = { floor: null as Platform | null, left: Infinity, height: 0 };
  /** How fast time goes while the first long falls are practised. */
  lesson = 1;
  /** Last confirmed successes, even when the action finishes between HUD updates. */
  perfectSwingAt = -Infinity;
  reflectedAt = -Infinity;
  fallCue: 'ready'|'up'|'down' = 'ready';
  /** Long falls in a row that hurt. */
  botched = 0;

  platforms: Platform[] = [];
  enemies: Enemy[] = [];
  projectiles: Projectile[] = [];

  get hasScrapVolley(): boolean {
    return this.stats.sw.wetwareKind === 'katamari' && this.player.katamariStacks > 0;
  }

  get parryCharge(): number {
    return rpg.feverTimer > 0 || this.hasScrapVolley || this.time < this.mutations.freeParryUntil ? 1 : rpg.plasma / PARRY_COST;
  }

  get bankReady(): boolean {
    const p = this.player;
    return this.time <= this.tricks.flight.bankUntil && !p.onGround && !p.grappleActive && !p.hooked
      && !this.home && !this.race && !this.isDailyRun && this.checkpointPhase !== 'lab_intro';
  }

  get parryTarget(): Projectile | undefined {
    if (!this.projectiles.length || this.race || this.mode !== 'playing' || this.checkpointPhase === 'active_bridge'
        || this.player.hijackTimer > 0 || this.hasScrapVolley || this.parryCharge < 1) return;
    return nearestIncoming(this.projectiles, this.player.x, this.player.y, this.parryRadius);
  }

  beams: RailBeam[] = [];
  worldProps: WorldProp[] = [];
  icicles: FallingIcicle[] = [];
  gears: Gear[] = [];
  secrets: SecretWallRoom[] = [];
  lanterns: Lantern[] = [];
  pickups: Pickup[] = [];
  wallDecals: WallSpot[] = [];
  activeBoss: BossEntity | null = null;
  /** A beaten boss that is falling apart. It hurts nobody. */
  wreck: BossEntity | null = null;
  /** The floor bosses are fought on, from the moment it is on its way up until it breaks. */
  arena: Arena | null = null;
  /** Forks, vaults and merchants on the way down. */
  rooms = emptyRooms();
  /** The claw with the other pod, and when it turns up next. */
  gripen = newChase();
  looseEye: LooseEye | null = null;
  eyeResult?: ReturnType<typeof recordPhoto> & { until: number };
  /** Vex has just burst for the last time in this dive. */
  burst: Burst | null = null;
  /** How he came apart the last time, for the picture afterwards. */
  fate: { id: import('./dive/Demise').Fate; line: number } | null = null;
  /** The tunnel Vex is in, while the shaft waits. */
  side: Tunnel | null = null;
  /** Metres where the door the story waits for turns up next. */
  storyAt = Infinity;
  /** Randen, at the top of the shaft, while Vex is there. */
  home: Home | null = null;
  /** The gym in One's memory, while something is being learnt. */
  school: School | null = null;
  /** On the ore line. */
  cart: Cart | null = null;
  /** On the way through a door. */
  passage: Passage | null = null;
  stormAvatarTimer = 0;

  constructor() {
    // A drop that hung from Vex lets go and is on its own from there.
    softSlime.jelly.shed = (x, y, vx, vy, r) => {
      const p = this.player;
      if (this.mode === 'playing') slime.spawn(p.x + x, p.y + y, p.vx * 0.5 + vx * 0.4, p.vy * 0.5 + vy * 0.4, r);
    };
  }

  /** The endless fall, when that is what this is. It is like a daily dive, but never the same twice. */
  fall: FreeFall | null = null;

  /** The longest flight off the rope in this dive, in metres. */
  farthest = 0;
  /** How deep the next question about a lamp is asked. */
  nextLampAt: number = MINER_AT.first;

  startRun(seed?: string, daily = false, fall = false): void {
    this.fall = fall ? new FreeFall() : null;
    this.meritStart = daily ? undefined : meritSources();
    this.assistance = new Assistance();
    this.isDailyRun = daily;
    this.rng = new SeededRNG(daily && !fall ? SeededRNG.dailySeedCode() : seed || SeededRNG.randomSeedCode());
    chunkDirector.reset();
    chunkDirector.guests = !this.race;
    // A race, a free fall and the dive of the day are the same for everybody.
    work.on = !this.race && !daily && !fall;
    this.nextLampAt = MINER_AT.first;
    calmDown();
    freshOddities();
    freshTrinkets();
    freshTraits();
    freshPower();
    freshRings();
    rpg.reset(daily);
    dealCards(this);
    this.stats = rpg.getStats();
    wakeRecipe(this);
    this.tank = stuntGrowth(!daily && !this.race);
    fx.clearAll();
    resetSlime();

    this.mail = '';
    this.chains = new Chains();
    this.gear = new Hardware();
    this.loadHolster();
    this.mutations = new Mutations();
    this.farewell = null;
    this.wheel = this.looseHeart = null;
    this.depth = 0;
    this.startDepth = 0;
    this.lump = daily || this.race ? null : lumpAhead(0);
    this.ending = null;
    this.travel = 0;
    this.scrollSpeed = 0;
    this.score = 0;
    this.displayedScore = 0;
    this.kills = 0;
    this.train = new GhostTrain();
    this.stuntLog = {};
    this.runShardsEarned = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.landings = 0;
    this.lastHurt = '';
    this.finalLook = undefined;
    this.finalEnd = undefined;
    this.lastEnd = undefined;
    this.demoOver = false;
    this.comboMilestoneTier = 0;
    this.hitstop = 0;
    this.slowMoTimer = 0;
    this.zoneIdx = 0;
    this.nextCheckpointDepth = 240;
    this.nextBossRosterIdx = 0;
    this.nextEndlessBossDepth = 3600;
    this.endlessLoopCount = 0;
    this.riskOverloadActive = false;
    dropCart(this);
    this.limb = null;
    this.limbFrom = 0;
    this.script.reset();
    this.crusherGraceTimer = 3.6;
    this.prevBestDepthAtRunStart = saveStore.data.bestDepth;
    this.passedBestRecordThisRun = false;

    // A dive starts at the mouth of the shaft.
    this.checkpointPhase = 'none';
    this.bridge = { y: 460, targetY: 460, openGap: SHAFT_W, triggered: false };
    this.activeBoss = null;
    this.wreck = null;
    this.arena = null;
    closeTunnel(this);
    leaveHome(this);
    this.rooms = emptyRooms();
    this.gripen = newChase();
    this.burst = null;
    this.looseEye = null;
    this.eyeResult = undefined;
    // Everyone gets the same shaft on the day's dive, so the story has to wait.
    this.storyAt = daily ? Infinity : storyDepth(0);
    bus.emit('boss:defeated', undefined);

    const p = this.player;
    const evoTier = storyRewards.computeVisualEvolutionTier();
    p.r = vexRadius(evoTier);
    p.x = W / 2 - 70;
    p.y = 225;
    p.prevX = p.x;
    p.prevY = p.y;
    p.slipX = 0;
    p.slipY = 0;
    p.edge = p.lean = p.leanRun = p.drip = p.bounce = 0;
    p.vx = 0;
    p.vy = 0;
    p.onGround = false;
    p.groundPlat = null;
    p.wallStick = 0;
    p.coyoteTimer = 0;
    p.jumpBuffer = 0;
    p.judge = p.stanceT = 0;
    p.stance = null;
    this.hands.clear();
    this.lesson = 1;
    this.perfectSwingAt = this.reflectedAt = -Infinity;
    this.fallCue='ready';
    this.ahead.height=0;
    this.ahead.left=Infinity;
    this.ahead.floor=null;
    this.botched = 0;
    p.drop = 0;
    p.stun = 0;
    p.wet = false;
    p.invulnTimer = 1.2;
    p.meteorSlamActive = false;
    p.chronoFieldTimer = 0;
    p.splitCd = p.splitHold = p.gooCd = 0;
    this.half = null;
    this.belly = this.spat = null;
    this.goo = null;
    this.medal = null;
    this.fetched = false;
    this.splits = 0;
    p.grappleActive = false;
    p.anchorTo = null;
    p.lineRest = 0;
    p.flung = 0;
    p.pumps = 0;
    p.flown = 0;
    this.farthest = 0;
    p.hop = false;
    p.cling = 0;
    p.clingTo = null;
    p.dashTimer = 0;
    p.dashCdTimer = 0;
    p.flipTimer = 0;
    p.mitosisTimer = 0;
    p.nova = false;
    p.hijackTimer = 0;
    p.katamariStacks = 0;
    p.mirrorShieldCd = 0;
    p.squishX = 1;
    p.squishY = 1;
    p.squishVx = 0;
    p.squishVy = 0;
    p.mood = null;
    p.wallTouchTimer = 0;
    p.wallSlap = 0;
    p.kicks = 0;
    p.steps = 0;
    p.leap = 0;
    p.rebound = 0;
    p.bags = Math.min(1, saveStore.getMetaLevel('fall_bag'));
    p.hooked = null;
    p.sinceHurt = 0;
    p.reflexCd = 0;
    this.tricks.reset();

    this.platforms = [];
    this.enemies = [];
    this.projectiles = [];
    this.beams = [];
    this.worldProps = [];
    this.icicles = [];
    this.gears = [];
    this.secrets = [];
    this.lanterns = [];
    this.pickups = [];
    this.wallDecals = [];
    if (this.race) {

      this.stats = rpg.getStats();
      const {x,y}=this.race.state;
      p.groundPlat=projectLedges(this.race.state,this.platforms);
      Object.assign(p,{x,y,prevX:x,prevY:y,r:22,onGround:true});
      this.prevBestDepthAtRunStart = this.race.best;
      this.passedBestRecordThisRun = false;
      this.mode = 'playing';
      rpg.maxHp = rpg.hp = 3;
      sfx.isPlaying = true; sfx.hasBoss = sfx.safeMode = false;
      sfx.playJump();
      return;
    }
    if (daily && !fall) achievements.unlock('ach_daily');
    this.watch.begin(this);

    const diffId = saveStore.data.difficulty || 'standard';
    // The mouth of the shaft: three rows that show how a dive works. Whoever runs off the first ledge is
    // caught by the ledges along the walls, and the hole between those leads on to a third one.
    const startLedge = makePlatform(this.rng, W / 2 - 190, 270, 380, 'normal', 0, diffId);
    if (!daily && !this.race && (!saveStore.data.eyePhotos?.length || saveStore.data.replayEye)) {
      this.looseEye = new LooseEye(p,startLedge.y);
    }
    const side = W / 2 - SHAFT_L - 74;
    const left = makePlatform(this.rng, SHAFT_L, 435, side, 'normal', 0, diffId);
    const right = makePlatform(this.rng, SHAFT_R - side, 435, side, 'normal', 0, diffId);
    this.platforms.push(startLedge, left, right, makePlatform(this.rng, W / 2 - 135, 590, 270, 'normal', 0, diffId));
    this.worldProps.push({
      type: 'chest_wood',
      x: startLedge.x + 285,
      y: startLedge.y - 22,
      plat: startLedge,
      broken: false,
      fuse: 0,
      lit: false,
    });
    for (const l of [left, right]) this.pickups.push({ x: l.x + l.w / 2, y: l.y - 28, kind: 'gold', anim: l === left ? 0 : 4 });

    let y = 718;
    while (y < H + 360) {
      y = chunkDirector.spawnNextChunk(
        this.rng,
        y,
        0,
        diffId,
        this.platforms,
        this.worldProps,
        this.lanterns,
        this.pickups,
        this.enemies,
        this.secrets,
        this.icicles,
        this.gears
      );
    }
    this.lastSpawnY = y;

    this.mode = 'playing';
    if (rpg.brings('pods')) bringNova(this);
    if (rpg.brings('genelab')) bus.emit('levelup:draft', { level: 0 });
    sfx.init();
    sfx.isPlaying = true;
    sfx.zone = 0;
    sfx.safeMode = true;

    sfx.playCrystalBreak(p.x);
    fx.spawnParticles(p.x, p.y, 18, '#38e8ff', 210, 4.2, 420);
    fx.spawnShockwave(p.x, p.y, '#2ef79f', 110);
    sfx.safeMode = false;

    bus.emit('hud:dirty', undefined);
  }

  /** One step of 1/120 s. Everything that happens in a dive happens in this order. */
  readonly watch = new EmblemWatch();

  fixedUpdate(dt: number): void {
    this.time += dt;
    const p = this.player;
    p.prevX = p.x;
    p.prevY = p.y;
    if (this.home) this.watch.home(this, dt);
    else if (this.mode === 'playing') this.watch.update(this, dt);

    if (this.home) return updateHome(this, dt, this.home);
    if (this.school && this.mode === 'playing') return updateSchool(this, dt, this.school);
    if (this.cart && this.mode === 'playing') return updateCart(this, dt, this.cart);
    if (this.mode === 'title') return this.idleOnTitle(dt);
    if (this.mode === 'gameover') return updateBurst(this, dt);
    if (this.mode !== 'playing') return;
    if (this.race) {

      stepSprint(this,dt);
      fx.update(dt,this.platforms,spill);
      softSlime.updateMembrane(dt,this.slimeStateAt(p.x,p.y));
      updateSlime(this,dt);
      cam.update(dt,p.x,p.vy,false,0);
      return;
    }
    dt *= lessonPace(this, dt);

    if (this.displayedScore < this.score) {
      this.displayedScore += Math.ceil((this.score - this.displayedScore) * Math.min(1, dt * 14));
    }
    rpg.allOut = allOut(this);
    const stats = (this.stats = rpg.getStats());
    const { sw } = stats;
    const resting = this.checkpointPhase === 'active_bridge' || this.checkpointPhase === 'lab_intro';

    if (this.hitstop > 0 || touched(this)) {
      this.hitstop -= dt;
      this.scrolled = 0;
      this.stepTime = 0;
      cam.update(dt, p.x, p.vy, resting, sw.overclockPct);
      return;
    }
    if (updatePassage(this, dt)) {
      this.scrolled = 0;
      this.stepTime = 0;
      cam.update(dt, p.x, 0, resting, sw.overclockPct);
      return;
    }
    const worldScale = this.timeScale(dt, sw.hasSandevistan);
    const wDt = dt * worldScale;
    this.stepTime = wDt;

    sfx.isFever = rpg.feverTimer > 0;
    sfx.hasBoss = !!this.arena && this.arena.stage !== 'break';
    sfx.intensity = Math.min(1, (this.depth / 1800) * 0.62 + (this.combo / 8) * 0.38);

    burnAndRecharge(this, dt, sw);
    meetBosses(this);
    enterZones(this);
    healWithDepth(this);
    lookAfter(this, dt, stats);
    coolCombo(this, dt, sw);
    callStorm(this, dt, stats);
    passRecord(this);
    evaluateActiveContracts(this);
    showTips(this);
    fetchTruant(this);

    scrollWorld(this, dt, worldScale);
    updateWorldObjects(this, dt, wDt);
    updateRooms(this, dt);
    updateHeartbeat(this, dt);
    updateGears(this, wDt);
    updateArena(this, dt, wDt);
    this.gear.tickUrn(dt,this);
    this.chains.update(this,wDt);
    if (this.mutations.quakes.length) updateQuakes(this, dt);
    combinations(this, wDt);
    this.train.update(this,wDt);
    if (this.mutations.snaps.length) updateSnaps(this, dt);
    if (this.mutations.sharks.length) updateSharks(this, wDt);
    if (this.mutations.pearls.length) updatePearls(this, wDt);
    const startX=p.x, startY=p.y;
    updatePlayer(this, dt, stats);
    if(this.lump?.dashing) sweepLump(this,startX,startY);
    if (this.looseEye) this.updateEye(dt);
    updateTunnel(this, dt);
    this.script.tick(dt);
    updateLimbs(this, dt);
    updateMoments(this, dt);
    updatePlug(this);
    updateDemo(this);
    hangLamps(this);
    temper(this);
    tickOddities(this, dt);
    callStreet(this);
    updateGripen(this, dt, wDt);
    updateEnemiesAndBoss(this, dt, wDt, stats);
    updateProjectilesAndPickups(this, dt, wDt, stats);

    fx.update(dt, this.platforms, spill);
    softSlime.updateMembrane(dt, this.slimeStateAt(p.x + p.slipX, p.y + p.slipY));
    updateSlime(this, dt);
    if (this.fall) this.fall.update(this, dt);
    else saveStore.recordRunStats(this.depth, this.score, this.maxCombo);
    cam.update(dt, p.x, p.vy, this.checkpointPhase === 'active_bridge' || this.checkpointPhase === 'lab_intro', sw.overclockPct);
  }

  /** True from the moment a boss arrives until its wreck has blown up. */
  get facingBoss(): boolean {
    return !!this.activeBoss || !!this.wreck;
  }

  /** Stops everything for a moment so a hit is felt. The longest one asked for wins. */
  freeze(seconds: number): void {
    this.hitstop = Math.max(this.hitstop, seconds);
  }

  /** Slower than 1 while a parry or a big moment stretches time for everything but Vex. */
  private timeScale(dt: number, strongChrono: boolean): number {
    const p = this.player;
    if (p.chronoFieldTimer > 0) {
      p.chronoFieldTimer = Math.max(0, p.chronoFieldTimer - dt);
      return strongChrono ? 0.24 : 0.34;
    }
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dt * lazy());
      return 0.38;
    }
    return 1;
  }

  private idleOnTitle(dt: number): void {
    const p = this.player;
    this.depth += (32 * dt) / 26;
    this.travel += 32 * dt;
    p.animTime += dt * 16;
    p.x = W / 2 + Math.sin(this.time * 1.25) * 145;
    p.facing = Math.cos(this.time * 1.25) >= 0 ? 1 : -1;
    p.y = 285 + Math.abs(Math.sin(this.time * 3.0)) * -36;
    p.aimAngle = Math.PI * 0.5 + Math.sin(this.time * 2.2) * 0.45;
    softSlime.updateMembrane(dt, this.slimeStateAt(p.x, p.y));
  }

  /** Back up to the village, out of the tank where Vex grows. */
  goHome(): void {
    goHome(this);
  }
  leaveHome(): void {
    leaveSchool(this);
    if (!this.home) return;
    closeTunnel(this);
    leaveHome(this);
  }

  /** The player chose to go on from an outpost. */
  retractBridgeAndDrop(overloadRisk = false): void {
    retractBridgeAndDrop(this, overloadRisk);
  }

  abandonRun(): void {
    abandonRun(this);
  }

  rideDown(stop: Stop): void {
    rideDown(this, stop);
  }

  resumeSuspendedRun(): boolean {
    return resumeSuspendedRun(this);
  }

  /** How strongly Vex glows from playing well, 0..1. */
  skillGlow(): number {
    if (rpg.feverTimer > 0) return 1;
    return this.combo >= 4 ? Math.min(1, (this.combo - 3) / 12) : 0;
  }

  /** Player stats as of the latest tick. Computing them walks every upgrade, so share the result. */
  stats: Stats = rpg.getStats();
  evolution = { tier: 0, at: -1 };
  private readonly ceiling = new CeilingContact();
  slimeState = {} as SlimeRenderState;

  private updateEye(dt:number) {
    const eye=this.looseEye!, p=this.player;
    if(this.burst || this.side || this.home){ this.looseEye=null;return; }
    const cue=eye.update(p,dt,this.scrolled);
    if(!cue)return;
    switch(cue) {
      case 'bounce': sfx.playSquish(1.7,.07,eye.x); return;
      case 'gulp': sfx.playSquish(.61,.24,p.x); return;
      case 'spit': sfx.playTear(p.x); return;
    }
    this.eyeResult = { ...recordPhoto(saveStore.data, cue), until: this.time + 1.8 };
    saveStore.save();
    p.mood=cue==='catch'?'smug':cue==='swallow'?'sick':'phew';
    p.moodTimer=1.05;
    sfx.playSquish(1.45,.16,p.x);
    fx.spawnParticles(p.x+8,p.y-6,9,'#94ffe9',105,3,240);
    this.looseEye=null;
  }

  /**
   * What the soft body needs to know about Vex. Runs 120 times a second plus once per frame, so it
   * refills the same object instead of making a new one.
   */
  slimeStateAt(rx: number, ry: number): SlimeRenderState {
    const p = this.player;
    let bestE: Enemy | null = null;
    let bd = 230 * 230;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.x - rx;
      const dy = e.y - ry;
      const d = dx * dx + dy * dy;
      if (d < bd) {
        bd = d;
        bestE = e;
      }
    }
    const s = this.slimeState;
    s.x = rx;
    s.y = ry;
    s.vx = p.vx;
    s.vy = p.vy;
    s.r = p.r;
    // Shooting one way while running the other, the face goes with the weapon.
    s.facing = p.aiming && Math.abs(Math.cos(p.aimAngle)) > 0.2 ? Math.sign(Math.cos(p.aimAngle)) : p.facing;
    s.squishX = p.squishX;
    s.squishY = p.squishY;
    s.trick = this.tricks.current;
    s.trickT = this.tricks.progress;
    s.trickDir = this.tricks.dir;
    s.stance = p.stance;
    s.stanceT = p.stanceT;
    s.farewell = this.farewell?.age;
    s.cloneGrudge = !p.nova && p.mitosisTimer>0 && this.chains.muteUntil>this.time ?
      1-(this.chains.muteUntil-this.time) : undefined;
    s.stanceDir = p.stanceDir;
    // Only while it is about the ground: reaching up, or down for the catch.
    s.reaching = p.judge > 0 || (!p.onGround && mustLand(this) && this.hands.up < 1) ? (this.hands.done || p.judge > 0 ? 2 : 1) : 0;
    s.flow = this.tricks.flow / 100;
    // The look only changes between dives, so twice a second is plenty.
    if (Math.abs(this.time - this.evolution.at) > 0.5) {
      this.evolution.tier = storyRewards.computeVisualEvolutionTier();
      this.evolution.at = this.time;
      s.lineTier = lineTier();
      s.lineInk = lineInk();
    }
    s.evolutionTier = this.evolution.tier;
    s.pistolMk = this.stats.pistolMk;
    s.skillGlow = this.skillGlow();
    s.wallStick = p.wallStick;
    s.onGround = p.onGround;
    s.hurtAnim = p.hurtAnim;
    s.cast = p.grappleActive ? 0 : p.cast;
    s.castX = p.castX;
    s.castY = p.castY;
    s.lean = p.onGround ? p.lean * p.facing : 0;
    s.invulnTimer = p.invulnTimer;
    s.aimAngle = p.aimAngle;
    s.weaponRecoil = p.weaponRecoil;
    s.bare = this.school ? !knows('shoot') && this.school.lesson.id !== 'shoot' : !can(this, 'shoot');
    s.dashTimer = p.dashTimer;
    s.meteorSlamActive = p.meteorSlamActive;
    s.chronoFieldTimer = p.chronoFieldTimer;
    s.feverActive = rpg.feverTimer > 0;
    s.combo = this.combo;
    s.mood = p.mood;
    s.looseEye = this.looseEye;
    s.hp = rpg.hp / rpg.maxHp;
    s.firing = p.weaponRecoil > 0.05 || p.fireCdTimer > 0;
    s.sick = p.onGround && !!p.groundPlat && (p.groundPlat.type === 'poison' || (p.groundPlat.patch?.kind === 'poison' && onPatch(p.groundPlat, p.x))) && s.species !== 'myco';
    s.wet = p.wet;
    // His own lines come out of his own mouth, also in the middle of a jump.
    s.speech = this.script.who === 'vex' ? sfx.lips() : null;
    s.holds = this.cart ? gripOf(this.cart) : undefined;
    s.ringing = p.ring > 0;
    s.cold = p.onGround && p.groundPlat?.type === 'ice';
    s.nucleusX = p.nucleusX;
    s.nucleusY = p.nucleusY;
    // The hook is a line too, with an enemy at the other end.
    s.grappleActive = p.grappleActive || !!p.hooked;
    s.perfectWindow = p.grappleActive && !p.hooked && perfectWindow(p, this.stats.perks.ease);
    s.grappleX = p.hooked ? p.hooked.x : p.grappleX;
    s.grappleY = p.hooked ? p.hooked.y - p.hooked.r * 0.5 : p.grappleY;
    s.katamariStacks = p.katamariStacks;
    s.missingBlade=!!this.chains.blade;
    s.mirrorShieldReady = p.mirrorShieldCd <= 0;
    s.nearestEnemyX = bestE ? bestE.x : null;
    s.nearestEnemyY = bestE ? bestE.y : null;
    if (this.race?.target && inSight(this.race.target.metres-this.depth)) {
      s.nearestEnemyX = 64;
      s.nearestEnemyY = this.race.target.metres*26+296-this.race.state.cam;
    }
    s.species = saveStore.data.selectedClass;
    s.skin = saveStore.data.skin;
    s.aiming = p.aiming;
    s.inShaft = true;
    s.ceiling = p.cling > 0 && p.clingTo
      ? this.ceiling.sample(p.clingTo, rx, ry, p.vx, p.cling) : undefined;
    s.fear = p.onGround ? 0 : dropDanger(p.drop, this.stats.perks.fallReach);
    s.touching = p.wallTouchTimer > 0 && !p.onGround ? p.wallTouch : 0;
    const age = this.time - p.slapAt;
    s.wallSlap = age >= 0 && age < .42 && !p.onGround && !this.home ? p.wallSlap : 0;
    s.slapAge = age;
    s.flying = p.flung > 0;
    const floor = p.onGround ? p.groundPlat : null;
    s.floorL = floor ? floor.x : undefined;
    s.floorR = floor ? floor.x + floor.w : undefined;
    return s;
  }
}
