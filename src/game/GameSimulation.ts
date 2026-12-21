import { W, H, SHAFT_L, SHAFT_R, SHAFT_W, CEIL_SPIKE_H, ZONES, ZONE_LORE } from '../core/Constants';
import { bus } from '../core/EventBus';
import { SeededRNG } from '../core/SeededRNG';
import { fx } from '../core/ParticlePool';
import { cam } from '../rendering/Camera2D';
import { sprites, rrect } from '../rendering/AssetFactory';
import { WebGLPostFX, GpuPointLight, MAX_GPU_LIGHTS } from '../rendering/WebGLPostFX';
import { softSlime, SlimeRenderState } from '../physics/SoftBodySlime';
import { sfx } from '../audio/AudioEngine';
import { input } from '../input/InputManager';
import { slimeware } from '../slimeware/SlimewareSystem';
import { rpg, saveStore } from '../rpg/Progression';
import { storyRewards } from '../rpg/StoryAndRewards';
import { achievements } from '../platform/Achievements';
import {
  getRelicSvg,
  getRelicStatLines,
  getImplantSvg,
  compareImplantStats,
  getChestSvg,
  getBlueprintSvg,
  getGameLogoSvg,
} from '../rendering/MenuArtwork';
import { coach } from '../ui/TutorialCoach';
import type { SimMode } from '../ui/RunFlow';
import {
  Platform,
  WorldProp,
  Lantern,
  Pickup,
  Enemy,
  BossEntity,
  SecretWallRoom,
  FallingIcicle,
  BOSS_ROSTER,
  makePlatform,
  chunkDirector,
} from '../world/ChunkGenerator';
import { PLATFORM_CLEARANCE, findFreeY, maxTilt, railEase } from '../world/PlatformLayout';

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  color: string;
  life: number;
  fromPlayer: boolean;
  kind: 'pellet' | 'smart' | 'graviton' | 'saw' | 'cryo' | 'laser_orb';
  bounces: number;
}

export interface RailBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
}

export class GameSimulation {
  public mode: SimMode = 'title';
  public rng = new SeededRNG();
  public isDailyRun = false;

  public depth = 0;
  public scrollSpeed = 0;
  public score = 0;
  public displayedScore = 0;
  public kills = 0;
  public runShardsEarned = 0;
  public combo = 0;
  public comboTimer = 0;
  public maxCombo = 0;
  public comboMilestoneTier = 0;
  public hitstop = 0;
  public slowMoTimer = 0;
  public time = 0;
  public zoneIdx = 0;

  public nextCheckpointDepth = 230;
  public nextBossRosterIdx = 0;
  private nextEndlessBossDepth = 3600;
  private endlessLoopCount = 0;
  public checkpointPhase: 'lab_intro' | 'none' | 'active_bridge' | 'retracting' = 'none';
  public bridge = { y: 420, targetY: 420, openGap: 0, triggered: true };
  public riskOverloadActive = false;
  private crusherGraceTimer = 3.5;
  public prevBestDepthAtRunStart = 0;
  private passedBestRecordThisRun = false;
  private lastSpawnY = H;

  // Player state (with previous tick coordinates for 120Hz render interpolation!)
  public player = {
    x: W / 2,
    y: 340,
    prevX: W / 2,
    prevY: 340,
    vx: 0,
    vy: 0,
    r: 23,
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
    doubleJumpsLeft: 0,
    dashTimer: 0,
    dashCdTimer: 0,
    dashAngle: 0,
    waveDashWindow: 0,
    invulnTimer: 0,
    meteorSlamActive: false,
    stompLockNoticeCd: 0,
    chronoFieldTimer: 0,
    grappleActive: false,
    grappleX: 0,
    grappleY: 0,
    grappleTimer: 0,
    aimAngle: Math.PI / 2,
    fireCdTimer: 0,
    weaponRecoil: 0,
    flipTimer: 0,
    flipType: 'normal' as 'normal' | 'hurricane',
    flipSpeed: 0,
    spinAngle: 0,
    rollPhase: 0,
    animTime: 0,
    hurtAnim: 0,
    squishX: 1,
    squishY: 1,
    squishVx: 0,
    squishVy: 0,
    dripTimer: 0,
    mouthState: 'happy' as 'happy' | 'grin' | 'o' | 'grit' | 'hurt',
    eyeBlink: 2.0,
    nucleusX: 0,
    nucleusY: 0,
    // Wetware states: Mitosis Clone, Parasite Mech-Hijack, Katamari Scrap Armor, Mirror Shield
    mitosisTimer: 0,
    cloneX: W / 2,
    cloneY: 340,
    cloneVx: 0,
    cloneVy: 0,
    hijackTimer: 0,
    hijackFireCd: 0,
    katamariStacks: 0,
    mirrorShieldCd: 0,
    gemLaserCounter: 0,
    afterimages: [] as { x: number; y: number; color: string; alpha: number }[],
    gooStrands: [] as { ax: number; ay: number; color: string; life: number; maxLife: number }[],
  };

  public platforms: Platform[] = [];
  public enemies: Enemy[] = [];
  public projectiles: Projectile[] = [];
  public beams: RailBeam[] = [];
  public worldProps: WorldProp[] = [];
  public icicles: FallingIcicle[] = [];
  public secrets: SecretWallRoom[] = [];
  public lanterns: Lantern[] = [];
  public pickups: Pickup[] = [];
  public wallDecals: { side: 'L' | 'R'; y: number; h: number; color: string }[] = [];
  public bgMotes: { x: number; y: number; r: number; vy: number; vx: number; a: number }[] = [];
  public activeBoss: BossEntity | null = null;
  private stormAvatarTimer = 0;

  // Offscreen Scene & Shadowed Light Buffers -> Composited on GPU via WebGL2!
  private sceneCanvas: HTMLCanvasElement;
  private sceneCtx: CanvasRenderingContext2D;
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private postFx = new WebGLPostFX();
  private fallbackCtx: CanvasRenderingContext2D | null = null;

  private gpuLights: GpuPointLight[] = [];

  constructor(private displayCanvas: HTMLCanvasElement) {
    this.sceneCanvas = document.createElement('canvas');
    this.sceneCanvas.width = W;
    this.sceneCanvas.height = H;
    this.sceneCtx = this.sceneCanvas.getContext('2d')!;

    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = W / 2;
    this.lightCanvas.height = H / 2;
    this.lightCtx = this.lightCanvas.getContext('2d')!;

    const hasWebGL2 = typeof WebGL2RenderingContext !== 'undefined';
    if (!hasWebGL2 || !this.postFx.init(displayCanvas, this.sceneCanvas, this.lightCanvas)) {
      this.fallbackCtx = displayCanvas.getContext('2d');
    }
    this.initBgMotes();
  }

  private initBgMotes(): void {
    this.bgMotes = [];
    for (let i = 0; i < 95; i++) {
      this.bgMotes.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.9 + Math.random() * 2.6,
        vy: -(14 + Math.random() * 44),
        vx: (Math.random() - 0.5) * 18,
        a: 0.14 + Math.random() * 0.55,
      });
    }
  }

  startRun(seed?: string, daily = false): void {
    this.isDailyRun = daily;
    this.rng = new SeededRNG(daily ? SeededRNG.dailySeedCode() : seed || SeededRNG.randomSeedCode());
    chunkDirector.reset();
    rpg.reset();
    fx.clearAll();

    this.depth = 0;
    this.scrollSpeed = 0;
    this.score = 0;
    this.displayedScore = 0;
    this.kills = 0;
    this.runShardsEarned = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.comboMilestoneTier = 0;
    this.hitstop = 0;
    this.slowMoTimer = 0;
    this.zoneIdx = 0;
    this.nextCheckpointDepth = 240;
    this.nextBossRosterIdx = 0;
    this.nextEndlessBossDepth = 3600;
    this.endlessLoopCount = 0;
    this.riskOverloadActive = false;
    this.crusherGraceTimer = 3.6;
    this.prevBestDepthAtRunStart = saveStore.data.bestDepth;
    this.passedBestRecordThisRun = false;

    // ★ CLEAN ROGUELITE SHAFT-MOUTH START (Zero Menu Clutter — Dive Right In!) ★
    this.checkpointPhase = 'none';
    this.bridge = { y: 460, targetY: 460, openGap: SHAFT_W, triggered: false };
    this.activeBoss = null;
    bus.emit('boss:defeated', undefined);

    const p = this.player;
    const evoTier = storyRewards.computeVisualEvolutionTier();
    p.r = 20 + evoTier * 0.85;
    p.x = W / 2 - 70;
    p.y = 225;
    p.prevX = p.x;
    p.prevY = p.y;
    p.vx = 0;
    p.vy = 0;
    p.onGround = false;
    p.groundPlat = null;
    p.wallStick = 0;
    p.coyoteTimer = 0;
    p.jumpBuffer = 0;
    p.invulnTimer = 1.2;
    p.meteorSlamActive = false;
    p.chronoFieldTimer = 0;
    p.grappleActive = false;
    p.dashTimer = 0;
    p.dashCdTimer = 0;
    p.flipTimer = 0;
    p.mitosisTimer = 0;
    p.hijackTimer = 0;
    p.katamariStacks = 0;
    p.mirrorShieldCd = 0;
    p.squishX = 1;
    p.squishY = 1;
    p.squishVx = 0;
    p.squishVy = 0;
    p.afterimages = [];
    p.gooStrands = [];

    this.platforms = [];
    this.enemies = [];
    this.projectiles = [];
    this.beams = [];
    this.worldProps = [];
    this.icicles = [];
    this.secrets = [];
    this.lanterns = [];
    this.pickups = [];
    this.wallDecals = [];
    if (daily) achievements.unlock('ach_daily');

    const diffId = saveStore.data.difficulty || 'standard';
    // Clean Shaft Mouth Starter Ledge: Safe start ledge + first Wooden Chest + first bounce Spider below!
    const startLedge = makePlatform(this.rng, W / 2 - 190, 270, 380, 'normal', 0, diffId);
    const secondLedge = makePlatform(this.rng, W / 2 - 165, 435, 330, 'normal', 0, diffId);
    this.platforms.push(startLedge, secondLedge);
    this.worldProps.push({
      type: 'chest_wood',
      x: startLedge.x + 285,
      y: startLedge.y - 22,
      plat: startLedge,
      broken: false,
      fuse: 0,
      lit: false,
    });
    const firstSpider = chunkDirector.makeEnemy('spider', secondLedge.x + 165, secondLedge.y - 21, 0, diffId, secondLedge, this.rng);
    firstSpider.hp = 24;
    firstSpider.maxHp = 24;
    this.enemies.push(firstSpider);
    this.pickups.push({ x: secondLedge.x + 75, y: secondLedge.y - 28, kind: 'gold', anim: 0 });
    this.pickups.push({ x: secondLedge.x + 255, y: secondLedge.y - 28, kind: 'gold', anim: 4 });

    let y = 565;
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
        this.icicles
      );
    }
    this.lastSpawnY = y;

    this.mode = 'playing';
    sfx.init();
    sfx.isPlaying = true;
    sfx.zone = 0;
    sfx.safeMode = true;

    sfx.playCrystalBreak(p.x);
    fx.spawnParticles(p.x, p.y, 18, '#38e8ff', 210, 4.2, 420);
    fx.spawnShockwave(p.x, p.y, '#2ef79f', 110);
    sfx.safeMode = false;

    coach.tryTrigger('tut_lab_move_jump');
    bus.emit('hud:dirty', undefined);
  }

  retractBridgeAndDrop(overloadRisk = false): void {
    if (this.checkpointPhase !== 'active_bridge' && this.checkpointPhase !== 'lab_intro') return;
    coach.completeIfActive('tut_outpost_station');
    const wasLab = this.checkpointPhase === 'lab_intro';
    this.riskOverloadActive = overloadRisk;
    this.checkpointPhase = 'retracting';
    sfx.safeMode = false;
    sfx.playBridgeRetract();
    cam.addTrauma(0.6);
    input.rumble(0.7, 0.4, 240);

    fx.spawnText(
      W / 2,
      this.bridge.y - 38,
      wasLab
        ? '⚡ SCHAKT 9 ÖPPNAT — FALLET BÖRJAR! ⚡'
        : overloadRisk
        ? '🔥 OVERLOAD RISK AKTIV: 2X SKÄRVOR! 🔥'
        : 'BRON DRAS UNDAN — DYKER!',
      overloadRisk ? '#ff3358' : '#ffbe3b',
      20
    );

    if (wasLab) {
      // Remove Lab 9 Holo-Dummy when dropping into Shaft 9
      this.enemies = this.enemies.filter((e) => !e.isHoloDummy);
    } else {
      this.nextCheckpointDepth += 310 + Math.floor(this.depth * 0.16);
    }
    bus.emit('hud:dirty', undefined);
  }

  private impulseSquish(sx: number, sy: number): void {
    this.player.squishX = sx;
    this.player.squishY = sy;
    this.player.squishVx = (sx - 1) * 4.2;
    this.player.squishVy = (sy - 1) * 4.2;
    softSlime.impulseAll((sx - sy) * 35);
  }

  private addSurfaceDecal = (plat: Platform, wx: number, color: string, isBlood: boolean): void => {
    if (!plat || !plat.slimeSpots) return;
    const rx = Math.max(8, Math.min(plat.w - 8, wx - plat.x));
    const arr = isBlood ? plat.bloodSpots : plat.slimeSpots;
    if (arr.length > 28) arr.shift();
    if (!isBlood && arr.some((s) => Math.abs(s.rx - rx) < 6)) return;
    arr.push({ rx, w: 8 + Math.random() * 11, drip: 3, maxDrip: 8 + Math.random() * 14, color });
  };

  private addWallDecal(side: 'L' | 'R', y: number, color: string): void {
    if (this.wallDecals.length > 85) this.wallDecals.shift();
    this.wallDecals.push({ side, y, h: 12 + Math.random() * 20, color });
  }

  private addFever(amount: number): void {
    if (rpg.feverTimer > 0) return;
    rpg.fever = Math.min(100, rpg.fever + amount * (rpg.hasSkill('e5') ? 1.65 : 1));
    if (rpg.fever >= 100) {
      achievements.unlock('ach_fever');
      rpg.fever = 100;
      rpg.feverTimer = rpg.hasRelic('rel_quantum') ? 9.2 : 7.4;
      sfx.playFeverFanfare();
      cam.addTrauma(0.7);
      cam.kickZoom(1.08);
      cam.flash('#fde047', 0.28);
      cam.chroma = 1.0;
      input.rumble(0.9, 0.8, 340);
      fx.spawnShockwave(this.player.x, this.player.y, '#fde047', 225);
      fx.spawnText(this.player.x, this.player.y - 46, '⚡ ABYSSAL OVERDRIVE FEVER! 2X ALLT! ⚡', '#fde047', 22);
      // Trigger Mitosis Clone automatically on Fever if Mitosis Wetware equipped!
      if (slimeware.computeStats().wetwareKind === 'mitosis') {
        this.spawnMitosisClone();
      }
      bus.emit('hud:dirty', undefined);
    }
  }

  private spawnMitosisClone(): void {
    const p = this.player;
    const hadClone = p.mitosisTimer > 0;
    p.mitosisTimer = 5.2;
    if (!hadClone) {
      achievements.unlock('ach_mitosis');
      p.cloneX = p.x + (p.facing > 0 ? -42 : 42);
      p.cloneY = p.y - 8;
      p.cloneVx = -p.facing * 210;
      p.cloneVy = -260;
      fx.spawnShockwave(p.x, p.y, '#2ef79f', 110);
      fx.spawnText(p.x, p.y - 38, '🧬 MITOSIS KLON-DELNING!', '#2ef79f', 17);
      sfx.playSquish(1.35, 0.28, p.x);
    }
  }

  private checkComboMilestones(): void {
    const c = this.combo;
    const p = this.player;
    if (c >= 5 && this.comboMilestoneTier < 1) {
      achievements.unlock('ach_combo5');
      this.comboMilestoneTier = 1;
      rpg.gems += 15;
      rpg.addPlasma(35);
      sfx.playComboMilestone(1);
      cam.kickZoom(1.065);
      cam.triggerShockwave(p.x, p.y);
      fx.spawnShockwave(p.x, p.y, '#38e8ff', 145);
      fx.spawnParticles(p.x, p.y, 24, '#38e8ff', 320, 4.5, 220, false, null, Math.PI * 2, true);
      fx.spawnText(p.x, p.y - 52, '★ x5 DOPAMIN-GNISTA! +15 💎 & +35 PLASMA ★', '#38e8ff', 19);
      bus.emit('combat:milestone', { combo: c, label: 'x5', color: '#38e8ff' });
    }
    if (c >= 10 && this.comboMilestoneTier < 2) {
      achievements.unlock('ach_combo10');
      this.comboMilestoneTier = 2;
      this.addFever(40);
      this.runShardsEarned += 3;
      saveStore.addCoreShards(3);
      sfx.playComboMilestone(2);
      cam.kickZoom(1.085);
      cam.chroma = 0.65;
      cam.triggerShockwave(p.x, p.y);
      fx.spawnShockwave(p.x, p.y, '#ffbe3b', 180);
      fx.spawnParticles(p.x, p.y, 32, '#ffbe3b', 360, 5, 240, false, null, Math.PI * 2, true);
      fx.spawnText(p.x, p.y - 54, '★★ x10 BRUTAL! +3 Ω KÄRNSKÄRVOR! ★★', '#ffbe3b', 20);
      bus.emit('combat:milestone', { combo: c, label: 'x10', color: '#ffbe3b' });
    }
    if (c >= 18 && this.comboMilestoneTier < 3) {
      achievements.unlock('ach_combo18');
      this.comboMilestoneTier = 3;
      rpg.hp = Math.min(rpg.maxHp, rpg.hp + 30);
      rpg.sp += 1;
      sfx.playComboMilestone(3);
      cam.kickZoom(1.1);
      cam.chroma = 0.85;
      cam.triggerShockwave(p.x, p.y);
      fx.spawnShockwave(p.x, p.y, '#2ef79f', 210);
      fx.spawnParticles(p.x, p.y, 40, '#2ef79f', 400, 5.4, 240, false, null, Math.PI * 2, true);
      fx.spawnText(p.x, p.y - 56, '★★★ x18 GUDOMLIG! +30 HP & +1 SP! ★★★', '#2ef79f', 21);
      bus.emit('combat:milestone', { combo: c, label: 'x18', color: '#2ef79f' });
    }
    if (c >= 25 && this.comboMilestoneTier < 4) {
      achievements.unlock('ach_combo25');
      this.comboMilestoneTier = 4;
      rpg.lives += 1;
      sfx.playComboMilestone(4);
      sfx.playFeverFanfare();
      cam.flash('#fde047', 0.32);
      cam.kickZoom(1.12);
      cam.chroma = 1.0;
      cam.triggerShockwave(p.x, p.y);
      fx.spawnShockwave(p.x, p.y, '#f0abfc', 260);
      fx.spawnParticles(p.x, p.y, 55, '#fde047', 460, 6, 260, false, null, Math.PI * 2, true);
      fx.spawnText(p.x, p.y - 60, '👑 x25 CYBER-LEGEND! +1 EXTRA LIV! 👑', '#fde047', 23);
      bus.emit('combat:milestone', { combo: c, label: 'x25', color: '#f0abfc' });
    }
    bus.emit('hud:dirty', undefined);
  }

  fixedUpdate(dt: number): void {
    this.time += dt;
    const p = this.player;
    p.prevX = p.x;
    p.prevY = p.y;

    if (this.mode === 'title') {
      this.depth += (32 * dt) / 26;
      for (const m of this.bgMotes) {
        m.y += m.vy * dt;
        if (m.y < -10) m.y = H + 10;
      }
      p.animTime += dt * 16;
      p.x = W / 2 + Math.sin(this.time * 1.25) * 145;
      p.facing = Math.cos(this.time * 1.25) >= 0 ? 1 : -1;
      p.y = 285 + Math.abs(Math.sin(this.time * 3.0)) * -36;
      p.aimAngle = Math.PI * 0.5 + Math.sin(this.time * 2.2) * 0.45;
      softSlime.updateMembrane(dt, this.buildRenderState(p.x, p.y));
      return;
    }

    if (this.mode !== 'playing') return;

    // Rolling score odometer
    if (this.displayedScore < this.score) {
      this.displayedScore += Math.ceil((this.score - this.displayedScore) * Math.min(1, dt * 14));
    }

    const stats = rpg.getStats();
    const sw = stats.sw;

    if (this.hitstop > 0) {
      this.hitstop -= dt;
      cam.update(dt, p.x, p.vy, this.checkpointPhase === 'active_bridge' || this.checkpointPhase === 'lab_intro', sw.overclockPct);
      return;
    }

    // Time Dilation (Chrono Field / Sandevistan Witch-Time!)
    let worldScale = 1.0;
    if (p.chronoFieldTimer > 0) {
      p.chronoFieldTimer = Math.max(0, p.chronoFieldTimer - dt);
      worldScale = sw.hasSandevistan ? 0.24 : 0.34;
    } else if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
      worldScale = 0.38;
    }
    const wDt = dt * worldScale;

    // Sync Audio Engine live states
    sfx.isFever = rpg.feverTimer > 0;
    sfx.hasBoss = !!this.activeBoss;
    sfx.intensity = Math.min(1, (this.depth / 1800) * 0.62 + (this.combo / 8) * 0.38);

    // Bio-Plasma regeneration + Overclock Heat management!
    const airBonus = !p.onGround ? 1.35 : 1.0;
    rpg.addPlasma(14 * sw.plasmaRegenMult * airBonus * dt);
    if (p.mirrorShieldCd > 0) p.mirrorShieldCd = Math.max(0, p.mirrorShieldCd - dt);

    if (sw.overclockPct > 0 && this.checkpointPhase === 'none') {
      // Edgerunner Overclock heats up slowly unless cooled by kills & crystals!
      slimeware.overheat += (4.5 + sw.overclockPct * 12) * dt;
      if (slimeware.overheat >= 100) {
        slimeware.overheat = 45;
        fx.spawnText(p.x, p.y - 36, '⚡ CYBER-OVERHEAT KORTSLUTNING! ⚡', '#f0abfc', 17);
        this.damagePlayer(16, -180, true);
      }
    } else {
      slimeware.coolOverheat(18 * dt);
    }

    // Overdrive Fever decay
    if (rpg.feverTimer > 0) {
      rpg.feverTimer = Math.max(0, rpg.feverTimer - dt);
      rpg.fever = (rpg.feverTimer / (rpg.hasRelic('rel_quantum') ? 9.2 : 7.4)) * 100;
      // Berserk burning aura in Fever!
      if (sw.hasBerserkBurn) {
        for (const e of this.enemies) {
          if (!e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 110) {
            e.hp -= 45 * dt;
            if (e.hp <= 0) this.killEnemy(e, false);
          }
        }
      }
    } else {
      rpg.fever = Math.max(0, rpg.fever - dt * 3.6);
    }

    // Score Extra Life
    if (this.score >= rpg.nextExtraLifeScore) {
      rpg.lives++;
      rpg.nextExtraLifeScore += 4200;
      sfx.playSkillUnlock();
      fx.spawnText(p.x, p.y - 46, '+1 EXTRA LIV (POÄNGBONUS)!', '#ff3358', 19);
      bus.emit('hud:dirty', undefined);
    }

    // Multi-Phase Biome Boss Trigger (+ Endless Abyss Omega Loop every 600m!)
    if (!this.activeBoss && this.checkpointPhase === 'none') {
      if (this.nextBossRosterIdx < BOSS_ROSTER.length && this.depth >= BOSS_ROSTER[this.nextBossRosterIdx].depth) {
        this.spawnBiomeBoss(this.nextBossRosterIdx, 1.0);
        this.nextBossRosterIdx++;
      } else if (this.nextBossRosterIdx >= BOSS_ROSTER.length && this.depth >= this.nextEndlessBossDepth) {
        const loopTier = this.endlessLoopCount % BOSS_ROSTER.length;
        const endlessScale = 1.45 + this.endlessLoopCount * 0.25;
        this.endlessLoopCount++;
        this.nextEndlessBossDepth += 600;
        this.spawnBiomeBoss(loopTier, endlessScale, true);
      }
    }

    // Biome Zone Transitions
    for (let i = ZONES.length - 1; i >= 0; i--) {
      if (this.depth >= ZONES[i].min) {
        if (this.zoneIdx !== i) {
          this.zoneIdx = i;
          sfx.zone = i;
          fx.spawnText(W / 2, 155, `NY SEKTOR: ${ZONES[i].name}`, ZONES[i].accent, 23);
          const lore = ZONE_LORE[i];
          if (lore) {
            bus.emit('comms:show', { speaker: lore[0], avatar: lore[1], text: lore[2], dur: 6.2, tone: lore[3] });
          }
          bus.emit('zone:entered', { index: i, name: ZONES[i].name, accent: ZONES[i].accent });
        }
        break;
      }
    }

    // Depth Regen Skill
    if (rpg.hasSkill('v1') && Math.floor(this.depth / 100) > rpg.lastRegenDepth) {
      rpg.lastRegenDepth = Math.floor(this.depth / 100);
      rpg.hp = Math.min(rpg.maxHp, rpg.hp + 18);
      fx.spawnText(p.x, p.y - 28, '+18 BIO-REGEN HP', '#2ef79f', 14);
      bus.emit('hud:dirty', undefined);
    }

    // Combo decay (Freezes mid-air if Kiroshi Combo-Overclocker equipped!)
    if (this.combo > 0) {
      const freezeAir = sw.hasAirComboFreeze && (!p.onGround || p.grappleActive);
      if (!freezeAir) this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.comboMilestoneTier = 0;
        bus.emit('hud:dirty', undefined);
      }
    }

    // 4x [Blixt] STORM-AVATAR Set-Bonus: Auto sky-lightning while airborne or in Fever!
    if (stats.setStormAvatar && (!p.onGround || rpg.feverTimer > 0)) {
      this.stormAvatarTimer -= dt;
      if (this.stormAvatarTimer <= 0) {
        this.stormAvatarTimer = 1.05;
        this.fireChainLightning(p.x, p.y, stats.weaponDmg * 2.1);
      }
    }
    if (this.depth >= 1000) achievements.unlock('ach_depth1000');

    // Check Best-Depth Record Laser Line Crossing!
    if (
      !this.passedBestRecordThisRun &&
      this.prevBestDepthAtRunStart >= 25 &&
      this.depth >= this.prevBestDepthAtRunStart
    ) {
      this.passedBestRecordThisRun = true;
      this.awardGold(25);
      sfx.playDopamineReward('epic');
      cam.kickZoom(1.06);
      cam.triggerShockwave(p.x, p.y);
      fx.spawnShockwave(p.x, p.y, '#fde047', 190);
      fx.spawnParticles(p.x, p.y, 34, '#fde047', 340, 5, 220, false, null, Math.PI * 2, true);
      fx.spawnText(p.x, p.y - 48, '🚩 NYTT DJUPREKORD! +25 GULD! 🚩', '#fde047', 21);
    }

    this.evaluateActiveContracts();

    // Contextual First-Time Shaft Tutorial Triggers (with Pointing Hand/Arrow!)
    if (this.checkpointPhase === 'none') {
      for (const pr of this.worldProps) {
        if (!pr.broken && pr.y > 70 && pr.y < H - 70 && Math.abs(pr.y - p.y) < 210) {
          if (pr.type === 'chest_wood' && !coach.hasSeen('tut_chest_wood')) {
            if (coach.tryTrigger('tut_chest_wood')) this.slowMoTimer = Math.max(this.slowMoTimer, 0.9);
            break;
          }
          if ((pr.type === 'chest_gold' || pr.type === 'chest_cyber') && !coach.hasSeen('tut_chest_locked')) {
            if (coach.tryTrigger('tut_chest_locked')) this.slowMoTimer = Math.max(this.slowMoTimer, 1.1);
            break;
          }
        }
      }
      if (!coach.hasSeen('tut_key_pickup')) {
        for (const pk of this.pickups) {
          if (pk.kind === 'key' && pk.y > 70 && pk.y < H - 70 && Math.abs(pk.y - p.y) < 220) {
            if (coach.tryTrigger('tut_key_pickup')) this.slowMoTimer = Math.max(this.slowMoTimer, 1.0);
            break;
          }
        }
      }
      if (this.depth >= 85 && !coach.hasSeen('tut_shaft_grapple_slam')) {
        coach.tryTrigger('tut_shaft_grapple_slam');
      }
      if (!coach.hasSeen('tut_shaft_beetle')) {
        for (const e of this.enemies) {
          if (!e.dead && e.type === 'beetle' && e.y > 60 && e.y < H - 40 && Math.abs(e.y - p.y) < 250) {
            if (coach.tryTrigger('tut_shaft_beetle')) this.slowMoTimer = Math.max(this.slowMoTimer, 1.1);
            break;
          }
        }
      }
      if (!coach.hasSeen('tut_shaft_secret')) {
        for (const sc of this.secrets) {
          if (!sc.crackedOpen && sc.y > 60 && sc.y < H - 60 && Math.abs(sc.y - p.y) < 240) {
            if (coach.tryTrigger('tut_shaft_secret')) this.slowMoTimer = Math.max(this.slowMoTimer, 1.1);
            break;
          }
        }
      }
    }

    if (this.crusherGraceTimer > 0) this.crusherGraceTimer -= dt;

    // Scroll Speed & Checkpoint Outpost Bridges (Smooth 6-Biome Ramp 0m -> 3000m+ & 3 Difficulty Modes!)
    const diff = storyRewards.getDifficulty();
    const overloadMult = (this.riskOverloadActive ? 1.38 : 1.0) * diff.scrollSpeedMult;
    const targetBaseSpeed =
      this.crusherGraceTimer > 0
        ? 0
        : (44 + Math.min(280, this.depth * 0.086 + Math.pow(this.depth / 950, 1.48) * 14)) * overloadMult;

    if (this.checkpointPhase === 'lab_intro') {
      sfx.safeMode = true;
      this.scrollSpeed = 0;
    } else if (this.checkpointPhase === 'active_bridge') {
      sfx.safeMode = true;
      this.scrollSpeed = this.bridge.y <= this.bridge.targetY ? 0 : 132;
    } else if (this.activeBoss) {
      // Lock arena scrolling to a slow tactical drift during Multi-Phase Boss Fights!
      sfx.safeMode = false;
      this.scrollSpeed += (26 - this.scrollSpeed) * Math.min(1, dt * 4);
    } else {
      sfx.safeMode = false;
      this.scrollSpeed += (targetBaseSpeed - this.scrollSpeed) * Math.min(1, dt * 3);
    }

    if (this.checkpointPhase === 'none' && !this.activeBoss && this.depth >= this.nextCheckpointDepth) {
      this.triggerCheckpointBridge();
    }

    const targetCamY = H * 0.57;
    const canCatchUp =
      this.checkpointPhase !== 'active_bridge' &&
      this.checkpointPhase !== 'lab_intro' &&
      !this.activeBoss &&
      p.y > targetCamY;
    const catchUpSpeed = canCatchUp ? (p.y - targetCamY) * 7.2 : 0;
    const worldStep = (this.scrollSpeed * worldScale + catchUpSpeed) * dt;

    if (worldStep > 0 && !this.activeBoss) {
      this.depth += worldStep / 26;
      this.score += Math.floor(worldStep * (rpg.feverTimer > 0 ? 0.3 : 0.15));
    }

    // Scroll World Entities
    if (worldStep !== 0) {
      for (const pl of this.platforms) pl.y -= worldStep;
      for (const e of this.enemies) {
        e.y -= worldStep;
        e.baseY -= worldStep;
      }
      for (const pr of this.worldProps) pr.y -= worldStep;
      for (const ic of this.icicles) ic.y -= worldStep;
      for (const sc of this.secrets) sc.y -= worldStep;
      for (const lt of this.lanterns) lt.ay -= worldStep;
      for (const pk of this.pickups) pk.y -= worldStep;
      for (const pj of this.projectiles) pj.y -= worldStep;
      for (const bm of this.beams) {
        bm.y1 -= worldStep;
        bm.y2 -= worldStep;
      }
      for (const wd of this.wallDecals) wd.y -= worldStep;
      for (const st of p.gooStrands) st.ay -= worldStep;
      if (p.grappleActive) p.grappleY -= worldStep;
      if (!p.onGround) p.y -= worldStep;
      if (p.mitosisTimer > 0) p.cloneY -= worldStep;
      fx.scrollAll(worldStep);
    }

    // Bridge Mechanics
    if (this.checkpointPhase === 'active_bridge') {
      this.bridge.y = Math.max(this.bridge.targetY, this.bridge.y - worldStep);
    } else if (this.checkpointPhase === 'retracting') {
      this.bridge.y -= worldStep;
      this.bridge.openGap += 820 * dt;
      if (Math.random() < 42 * dt) {
        const lx = SHAFT_L + Math.max(0, SHAFT_W / 2 - this.bridge.openGap / 2);
        const rx = SHAFT_R - Math.max(0, SHAFT_W / 2 - this.bridge.openGap / 2);
        fx.spawnParticles(lx, this.bridge.y, 2, '#fbbf24', 120, 3, 320);
        fx.spawnParticles(rx, this.bridge.y, 2, '#fbbf24', 120, 3, 320);
      }
      if (this.bridge.openGap >= SHAFT_W + 30 || this.bridge.y < -40) {
        this.checkpointPhase = 'none';
      }
    }

    // Spawn Seeded Chunks seamlessly below viewport!
    this.lastSpawnY -= worldStep;
    if (this.checkpointPhase === 'none') {
      const diffId = saveStore.data.difficulty || 'standard';
      while (this.lastSpawnY < H + 340) {
        this.lastSpawnY = chunkDirector.spawnNextChunk(
          this.rng,
          this.lastSpawnY,
          this.depth,
          diffId,
          this.platforms,
          this.worldProps,
          this.lanterns,
          this.pickups,
          this.enemies,
          this.secrets,
          this.icicles
        );
      }
    }

    this.updateWorldObjects(dt, wDt);
    this.updatePlayerAndCombat(dt, wDt, stats);
    this.updateEnemiesAndBoss(dt, wDt, stats);
    this.updateProjectilesAndPickups(dt, wDt, stats);

    fx.update(dt, this.platforms, this.addSurfaceDecal);
    for (const m of this.bgMotes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt - worldStep * 0.28;
      if (m.y < -10) {
        m.y = H + 10;
        m.x = Math.random() * W;
      }
    }

    softSlime.updateMembrane(dt, this.buildRenderState(p.x, p.y));
    saveStore.recordRunStats(this.depth, this.score, this.maxCombo);
    cam.update(
      dt,
      p.x,
      p.vy,
      this.checkpointPhase === 'active_bridge' || this.checkpointPhase === 'lab_intro',
      sw.overclockPct
    );
  }

  private updateWorldObjects(dt: number, wDt: number): void {
    const p = this.player;
    for (const pl of this.platforms) {
      if (pl.bounceSquish > 0) pl.bounceSquish = Math.max(0, pl.bounceSquish - dt * 5);
      for (const s of pl.slimeSpots) if (s.drip < s.maxDrip) s.drip += dt * 4;
      for (const b of pl.bloodSpots) if (b.drip < b.maxDrip) b.drip += dt * 5;

      // Laser Gate Hazard pulsing on platforms!
      if (pl.hasLaserGate && !pl.broken) {
        pl.laserPhase = (pl.laserPhase || 0) + wDt * 2.6;
        const laserHot = Math.sin(pl.laserPhase) > 0.35;
        if (
          laserHot &&
          p.invulnTimer <= 0 &&
          p.dashTimer <= 0 &&
          p.x > pl.x + 12 &&
          p.x < pl.x + pl.w - 12 &&
          Math.abs(p.y - (pl.y - 26)) < 24
        ) {
          this.damagePlayer(20 * (1 - rpg.getStats().hazardRes), -260);
        }
      }

      if (pl.type === 'moving') {
        const oldX = pl.x;
        const railVx = pl.vx * railEase(pl);
        pl.x += railVx * wDt;
        if (pl.x < pl.railMin) {
          pl.x = pl.railMin;
          pl.vx = Math.abs(pl.vx);
        }
        if (pl.x + pl.w > pl.railMax) {
          pl.x = pl.railMax - pl.w;
          pl.vx = -Math.abs(pl.vx);
        }
        const dx = pl.x - oldX;
        if (p.onGround && p.groundPlat === pl) {
          p.x += dx;
          p.platLiftVx = railVx;
          p.platLiftBuffer = 0.12;
        }
        for (const pr of this.worldProps) if (pr.plat === pl) pr.x += dx;
      } else if (pl.type === 'tipping') {
        if (p.onGround && p.groundPlat === pl) {
          const off = (p.x - (pl.x + pl.w / 2)) / (pl.w / 2);
          pl.angVel += off * 2.1 * dt;
        } else pl.angVel += -pl.angle * 3.4 * dt;
        pl.angVel *= Math.pow(0.87, dt * 60);
        const tilt = maxTilt(pl);
        pl.angle = Math.max(-tilt, Math.min(tilt, pl.angle + pl.angVel * dt));
      } else if (pl.type === 'crumble' && pl.crumbling) {
        pl.crumbleTimer -= dt;
        if (pl.crumbleTimer <= 0) {
          pl.broken = true;
          sfx.playExplosion(pl.x + pl.w / 2, false);
          cam.addTrauma(0.25);
          fx.spawnGibs(pl.x + pl.w / 2, pl.y, 7, '#a8a29e', '#57534e');
        }
      }
    }
    this.platforms = this.platforms.filter((pl) => !pl.broken && pl.y > -120);

    for (const lt of this.lanterns) {
      const lx = lt.ax + Math.sin(lt.angle) * lt.len;
      const ly = lt.ay + Math.cos(lt.angle) * lt.len;
      if (Math.hypot(p.x - lx, p.y - ly) < 44) {
        lt.angVel += p.vx * 0.0085;
        if (Math.abs(p.vx) > 110 && Math.random() < 25 * dt) fx.spawnParticles(lx, ly, 2, lt.color, 75, 2, 200);
      }
      lt.angVel += -Math.sin(lt.angle) * 14 * dt;
      lt.angVel *= Math.pow(0.97, dt * 60);
      lt.angle += lt.angVel * dt;
    }
    this.lanterns = this.lanterns.filter((lt) => lt.ay > -110);

    // World Props (dt-independent steam vents, TNT chains, Street-Autodocs!)
    for (const pr of this.worldProps) {
      if (pr.broken) continue;
      if (pr.plat && pr.plat.broken) {
        pr.broken = true;
        continue;
      }
      if (pr.opened) {
        pr.openAnim = Math.min(15, (pr.openAnim || 0) + dt * 24);
        continue;
      }
      if (pr.type === 'tnt' && pr.lit) {
        pr.fuse -= dt;
        if (Math.random() < 42 * dt) fx.spawnParticles(pr.x, pr.y - 22, 1, '#fde047', 90, 2.5, 160);
        if (pr.fuse <= 0) {
          this.detonateTNT(pr);
          continue;
        }
      }
      if (pr.type === 'vent') {
        if (Math.random() < 24 * dt) {
          fx.spawnSingleDrip(
            pr.x + (Math.random() - 0.5) * 38,
            pr.y - 4,
            (Math.random() - 0.5) * 20,
            -(215 + Math.random() * 140),
            3.5 + Math.random() * 3.5,
            'rgba(186,230,253,0.55)',
            0.62,
            -40,
            false
          );
        }
        if (Math.abs(p.x - pr.x) < 36 && p.y < pr.y && p.y > pr.y - 220) {
          p.vy -= 2200 * dt;
          p.vy = Math.max(p.vy, -480);
        }
        continue;
      }
      if (pr.type === 'autodoc') {
        // Street-Autodoc in shaft: press Interact [Y / E] when close or touch it to heal + open Ripperdoc!
        if (!pr.used && Math.hypot(p.x - pr.x, p.y - pr.y) < p.r + 28) {
          pr.used = true;
          rpg.hp = Math.min(rpg.maxHp, rpg.hp + 30);
          rpg.gems += 18;
          sfx.playRipperSurgery();
          fx.spawnShockwave(pr.x, pr.y, '#2ef79f', 120);
          fx.spawnText(pr.x, pr.y - 34, `🦿 AUTODOC SÄKRAD! +30 HP & +18💎 [${input.glyph('interact')}]`, '#2ef79f', 16);
          bus.emit('hud:dirty', undefined);
        }
        continue;
      }
      if (pr.lockNoticeCd && pr.lockNoticeCd > 0) pr.lockNoticeCd -= dt;
      if (Math.hypot(p.x - pr.x, p.y - pr.y) < p.r + 24) {
        if (pr.type === 'tnt') {
          if (!pr.lit) {
            pr.lit = true;
            pr.fuse = 0.38;
            sfx.playVoiceComms('overseer');
            fx.spawnText(pr.x, pr.y - 26, 'TNT TÄND!', '#f97316', 15);
            if (p.vy > 40) {
              p.vy = -460;
              p.flipTimer = 0.44;
              p.flipSpeed = 14;
            }
          }
        } else {
          this.smashWorldProp(pr);
        }
      }
    }
    this.worldProps = this.worldProps.filter((pr) => !pr.broken && pr.y > -110);

    // Secret Wall Alcoves!
    for (const sc of this.secrets) {
      if (sc.crackedOpen && !sc.used) {
        const sx = sc.side === 'L' ? SHAFT_L + 18 : SHAFT_R - 18;
        if (Math.hypot(p.x - sx, p.y - (sc.y + sc.h * 0.5)) < 48) {
          sc.used = true;
          if (sc.rewardType === 'autodoc') {
            const shards = 6;
            const bonusGold = this.awardGold(16);
            this.runShardsEarned += shards;
            saveStore.addCoreShards(shards);
            rpg.gems += 18;
            rpg.hp = Math.min(rpg.maxHp, rpg.hp + 25);
            sfx.playRipperSurgery();
            fx.spawnShockwave(sx, sc.y + 40, '#2ef79f', 150);
            bus.emit('reward:claim', {
              category: '🦿 HEMLIG SVARTABÖRS-KLINIK!',
              title: 'Kaelens Gömda Kirurg-Valv',
              subtitle: `+${shards} Ω SKÄRVOR • +${bonusGold} 🪙 GULD • +25 HP`,
              svgHtml: getChestSvg('cyber', 96, true),
              accentColor: '#2ef79f',
              tier: 'iconic',
              stats: [
                { tone: 'up', text: `+${shards} Ω Kärnskärvor & +${bonusGold} 🪙 Permanent Guld till Labb 9` },
                { tone: 'up', text: '+18 💎 Run-Kristaller & +25 HP Direktläkning' },
              ],
            });
          } else {
            const rel = rpg.grantRandomRelic();
            sfx.playSkillUnlock();
            cam.triggerShockwave(sx, sc.y + 40);
            fx.spawnShockwave(sx, sc.y + 40, '#c074ff', 150);
            fx.spawnText(sx, sc.y, `🔮 HEMLIGT ALTARE: ${rel ? rel.name.toUpperCase() : '+40 💎'}!`, '#c074ff', 18);
            if (rel) {
              bus.emit('reward:claim', {
                category: '🔮 HEMLIGT ALTARE CLAIMAT',
                title: rel.name,
                subtitle: `SYNERGI-RELIK • [${rel.tags[0]} • ${rel.tags[1]}]`,
                svgHtml: getRelicSvg(rel, 96),
                accentColor: rel.color,
                tier: 'epic',
                stats: getRelicStatLines(rel),
              });
            } else {
              rpg.gems += 40;
            }
          }
          bus.emit('hud:dirty', undefined);
        }
      }
    }
    this.secrets = this.secrets.filter((sc) => sc.y + sc.h > -100);
    this.wallDecals = this.wallDecals.filter((wd) => wd.y > -80);

    // Falling Frost Icicles!
    for (const ic of this.icicles) {
      if (ic.broken) continue;
      if (ic.state === 'hanging') {
        if (Math.abs(p.x - ic.x) < 62 && p.y > ic.y - 30 && p.y < ic.y + 260) {
          ic.state = 'shaking';
          ic.timer = 0.28;
        }
      } else if (ic.state === 'shaking') {
        ic.timer -= wDt;
        if (ic.timer <= 0) {
          ic.state = 'falling';
          ic.vy = 110;
        }
      } else if (ic.state === 'falling') {
        ic.vy = Math.min(760, ic.vy + 1150 * wDt);
        ic.y += ic.vy * wDt;
        if (Math.hypot(p.x - ic.x, p.y - ic.y) < p.r + 14) {
          ic.broken = true;
          this.damagePlayer(18 * (1 - rpg.getStats().hazardRes), 120);
          sfx.playCrystalBreak(ic.x);
          fx.spawnParticles(ic.x, ic.y, 12, '#a5f3fc', 210, 4, 380);
          continue;
        }
        for (const e of this.enemies) {
          if (!e.dead && !e.isHoloDummy && Math.hypot(e.x - ic.x, e.y - ic.y) < e.r + 16) {
            ic.broken = true;
            e.hp -= 85;
            sfx.playCrystalBreak(ic.x);
            fx.spawnParticles(ic.x, ic.y, 14, '#67e8f9', 230, 4, 380);
            if (e.hp <= 0) this.killEnemy(e, true);
            break;
          }
        }
      }
    }
    this.icicles = this.icicles.filter((ic) => !ic.broken && ic.y > -80 && ic.y < H + 220);
  }

  private updatePlayerAndCombat(dt: number, _wDt: number, stats: ReturnType<typeof rpg.getStats>): void {
    const p = this.player;
    const sw = stats.sw;

    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.hurtAnim > 0) p.hurtAnim -= dt;
    if (p.dashCdTimer > 0) p.dashCdTimer -= dt;
    if (p.coyoteTimer > 0) p.coyoteTimer -= dt;
    if (p.jumpBuffer > 0) p.jumpBuffer -= dt;
    if (p.platLiftBuffer > 0) p.platLiftBuffer -= dt;
    if (p.wallStickBuffer > 0) p.wallStickBuffer -= dt;
    if (p.waveDashWindow > 0) p.waveDashWindow -= dt;
    if (p.fireCdTimer > 0) p.fireCdTimer -= dt;
    if (p.weaponRecoil > 0) p.weaponRecoil = Math.max(0, p.weaponRecoil - dt * 7);

    // ★ PARASITE MECH-HIJACK MODE! ★
    if (p.hijackTimer > 0) {
      p.hijackTimer -= dt;
      p.invulnTimer = 0.4;
      p.vx = input.moveX * stats.moveSpeed * 1.35;
      p.vy = input.moveY * 320;
      p.x = Math.max(SHAFT_L + 30, Math.min(SHAFT_R - 30, p.x + p.vx * dt));
      p.y = Math.max(CEIL_SPIKE_H + 40, Math.min(H - 50, p.y + p.vy * dt));
      p.hijackFireCd -= dt;
      if (p.hijackFireCd <= 0) {
        p.hijackFireCd = 0.095;
        this.updateAimAngle();
        this.fireProjectile(p.x, p.y, p.aimAngle, stats.weaponDmg * 1.4, 'pellet', '#ff3358', 820);
        sfx.playCyberWeapon('smart', p.x);
      }
      if (p.hijackTimer <= 0) {
        // Chestburst slow-mo explosion!
        sfx.playExplosion(p.x, true);
        this.slowMoTimer = 0.35;
        cam.addTrauma(0.8);
        cam.chroma = 0.95;
        input.rumble(0.95, 0.7, 260);
        fx.spawnShockwave(p.x, p.y, '#ff3358', 210);
        fx.spawnParticles(p.x, p.y, 38, '#ff3358', 360, 5.5, 420);
        fx.spawnText(p.x, p.y - 40, '💥 PARASITE CHESTBURST! 💥', '#ff3358', 20);
        for (const e of this.enemies) {
          if (!e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 190) {
            e.hp -= 160;
            if (e.hp <= 0) this.killEnemy(e, true);
          }
        }
        p.vy = -stats.jumpVel * 1.1;
      }
      return;
    }

    if (input.consumePress('jump')) {
      p.jumpBuffer = stats.timedWindow;
    }

    const moveX = input.moveX;
    const moveY = input.moveY;
    if (Math.abs(moveX) > 0.1) p.facing = moveX > 0 ? 1 : -1;

    this.updateAimAngle();

    // ★ ACTIVE FORM-WEAVING 1: STICKY GRAPPLE-WHIP [LB / Q / RightClick] ★
    if (input.consumePress('grapple')) {
      this.tryStickyGrapple(stats);
    }
    if (p.grappleActive) {
      p.grappleTimer -= dt;
      const dx = p.grappleX - p.x;
      const dy = p.grappleY - p.y;
      const d = Math.hypot(dx, dy) || 1;
      p.vx += (dx / d) * 2900 * dt + moveX * 650 * dt;
      p.vy += (dy / d) * 2900 * dt;
      if (!input.isHeld('grapple') || p.grappleTimer <= 0 || d < 38) {
        p.grappleActive = false;
        p.vy = Math.min(p.vy, -stats.jumpVel * 0.86);
        p.doubleJumpsLeft = stats.hasDoubleJump ? 1 : 0;
        sfx.playJump(1.25, p.x);
      }
    }

    // ★ ACTIVE FORM-WEAVING 2: CHRONO-PARRY / KATAMARI BURST [RB / F] ★
    if (input.consumePress('chrono')) {
      if (sw.wetwareKind === 'katamari' && p.katamariStacks > 0) {
        achievements.unlock('ach_katamari');
        const count = p.katamariStacks * 3;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2;
          this.fireProjectile(p.x, p.y, a, stats.weaponDmg * 1.6, 'saw', '#fbbf24', 680, 2);
        }
        p.katamariStacks = 0;
        sfx.playExplosion(p.x, false);
        cam.addTrauma(0.5);
        fx.spawnShockwave(p.x, p.y, '#fbbf24', 175);
        fx.spawnText(p.x, p.y - 34, '⚙ SKROT-KATAMARI SPLITTERSTORM!', '#fbbf24', 18);
      } else if (rpg.usePlasma(28)) {
        p.chronoFieldTimer = 2.6;
        sfx.playSkillUnlock();
        cam.kickZoom(1.06);
        cam.chroma = 0.65;
        input.rumble(0.4, 0.8, 160);
        fx.spawnShockwave(p.x, p.y, '#fde047', 165);
        // Chrono-Parry reflects nearby enemy projectiles at 300% damage!
        let parried = 0;
        for (const pj of this.projectiles) {
          if (!pj.fromPlayer && Math.hypot(pj.x - p.x, pj.y - p.y) < 165) {
            pj.fromPlayer = true;
            pj.vx *= -1.8;
            pj.vy *= -1.8;
            pj.dmg = stats.weaponDmg * (rpg.hasRelic('rel_chrono_re') ? 3.5 : 2.2);
            pj.color = '#fde047';
            parried++;
          }
        }
        if (parried > 0) {
          achievements.unlock('ach_parry');
          if (rpg.hasRelic('rel_chrono_re')) rpg.addPlasma(25);
          this.hitstop = 0.055;
          fx.spawnText(p.x, p.y - 44, `⚡ CHRONO-PARRY! (${parried}X REFLEKT!) ⚡`, '#fde047', 20);
        } else {
          fx.spawnText(p.x, p.y - 34, sw.hasSandevistan ? '⚡ SANDEVISTAN WITCH-TIME! ⚡' : '⏱ CHRONO-FÄLT AKTIVT!', '#fde047', 16);
        }
        bus.emit('hud:dirty', undefined);
      }
    }

    // ★ ACTIVE FORM-WEAVING 3: 360° CURVED / BLINK / WAVE VECTOR-DASH [X / LT / SHIFT] ★
    if (input.consumePress('dash') && p.dashCdTimer <= 0 && p.dashTimer <= 0) {
      let dx = moveX;
      let dy = moveY;
      if (Math.hypot(dx, dy) < 0.2) {
        dx = p.facing;
        dy = 0;
      }
      p.dashAngle = Math.atan2(dy, dx);
      p.dashCdTimer = stats.dashCd;
      p.invulnTimer = Math.max(p.invulnTimer, 0.28);
      p.grappleActive = false;

      if (sw.wetwareKind === 'mitosis') this.spawnMitosisClone();
      coach.completeIfActive('tut_lab_dash');

      if (sw.thrusterMode === 'blink') {
        achievements.unlock('ach_blink');
        // Instant Cyberpunk Phase-Blink Teleport across lasers & hazards!
        const dist = stats.dashSpeed * stats.dashDuration * 1.15;
        const oldX = p.x;
        const oldY = p.y;
        p.x = Math.max(SHAFT_L + p.r, Math.min(SHAFT_R - p.r, p.x + Math.cos(p.dashAngle) * dist));
        p.y = Math.max(CEIL_SPIKE_H + p.r + 6, Math.min(H - p.r - 10, p.y + Math.sin(p.dashAngle) * dist));
        p.vx = Math.cos(p.dashAngle) * stats.moveSpeed * 1.25;
        p.vy = Math.sin(p.dashAngle) * 260;
        this.beams.push({ x1: oldX, y1: oldY, x2: p.x, y2: p.y, color: '#c074ff', life: 0.22, maxLife: 0.22 });
        fx.spawnShockwave(p.x, p.y, '#c074ff', 105);
        fx.spawnParticles(p.x, p.y, 18, '#c074ff', 240, 4.5, 120);
        sfx.playDash(p.x, true);
        cam.chroma = 0.55;
        input.rumble(0.5, 0.7, 110);
        // EMP damage along blink!
        for (const e of this.enemies) {
          if (!e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 105) {
            e.hp -= stats.stompDmg * 1.3;
            if (e.hp <= 0) this.killEnemy(e, true);
          }
        }
      } else {
        p.dashTimer = stats.dashDuration;
        p.vx = Math.cos(p.dashAngle) * stats.dashSpeed;
        p.vy = Math.sin(p.dashAngle) * stats.dashSpeed * 0.88;
        if (Math.sin(p.dashAngle) > 0.35) p.waveDashWindow = 0.24; // Ready for Celeste Wave-Dash on touchdown!
        this.impulseSquish(1.46, 0.64);
        sfx.playDash(p.x, false);
        cam.addTrauma(0.22);
        cam.kickDir(-Math.cos(p.dashAngle) * 7, -Math.sin(p.dashAngle) * 5);
        input.rumble(0.35, 0.5, 95);
        fx.spawnParticles(p.x, p.y, 16, '#38e8ff', 200, 4.8, 90);
      }
    }

    // ★ ACTIVE FORM-WEAVING 4: UNLOCKABLE STOMP-DASH DOWN [X / Ctrl / B in mid-air] ★
    if (p.stompLockNoticeCd > 0) p.stompLockNoticeCd -= dt;
    if (!p.onGround && !p.meteorSlamActive && input.consumePress('slam')) {
      if (stats.stompDashTier <= 0) {
        if (p.stompLockNoticeCd <= 0) {
          p.stompLockNoticeCd = 2.0;
          sfx.playArmorClang(p.x);
          fx.spawnText(p.x, p.y - 24, '🔒 LÅS UPP STOMP-DASH I LABB 9!', '#94a3b8', 14);
        }
      } else if (rpg.usePlasma(stats.stompDashTier >= 3 ? 10 : 15)) {
        p.meteorSlamActive = true;
        p.dashTimer = 0;
        p.grappleActive = false;
        p.vy = Math.max(p.vy, 980 + stats.stompDashTier * 65);
        p.vx *= 0.32;
        this.impulseSquish(0.58, 1.54);
        sfx.playStompDiveWhistle(p.x);
        cam.kickDir(0, -4);
        fx.spawnShockwave(p.x, p.y, '#818cf8', 72, 0.22);
        fx.spawnParticles(p.x, p.y, 16, '#818cf8', 210, 4.5, 220);
        bus.emit('hud:dirty', undefined);
      }
    }

    // ★ EMBEDDED 360° CYBER-WEAPON FIRING & RECOIL PROPULSION [RT / LeftClick] ★
    if (input.isHeld('fire') && p.fireCdTimer <= 0) {
      this.fireEquippedCyberWeapon(stats);
    }

    // Horizontal Acceleration & 360° Curved Mid-Dash Steering!
    const onIce = p.onGround && p.groundPlat?.type === 'ice' && !sw.hasIceGrip;
    const onPoison = p.onGround && p.groundPlat?.type === 'poison';
    const onRail = p.onGround && p.groundPlat?.type === 'rail';
    const atApex = !p.onGround && Math.abs(p.vy) < (rpg.hasSkill('k2') ? 68 : 46);
    const maxSpd = stats.moveSpeed * (onPoison ? 0.75 : 1) * (onRail ? 1.38 : 1) * (atApex ? 1.12 : 1);

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      // Twin-Vector Microjets: Curve the dash trajectory mid-flight in 360°!
      if (sw.thrusterMode === 'curve' && Math.hypot(moveX, moveY) > 0.2) {
        const desiredAng = Math.atan2(moveY, moveX);
        let diff = desiredAng - p.dashAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.dashAngle += Math.max(-sw.dashCurveRate * dt, Math.min(sw.dashCurveRate * dt, diff));
        p.vx = Math.cos(p.dashAngle) * stats.dashSpeed;
        p.vy = Math.sin(p.dashAngle) * stats.dashSpeed * 0.92;
      }
      if (rpg.hasRelic('rel_afterburn') && Math.random() < 45 * dt) {
        fx.spawnParticles(p.x, p.y, 2, '#f97316', 90, 5, -40);
      }
      // Smash crates / ignite TNT / open unlocked wooden chests during dash!
      for (const pr of this.worldProps) {
        if (!pr.broken && !pr.opened && Math.hypot(pr.x - p.x, pr.y - p.y) < p.r + 24) {
          if (pr.type === 'tnt' && !pr.lit) {
            pr.lit = true;
            pr.fuse = 0.18;
          } else if (pr.type === 'crate' || pr.type === 'crystal' || pr.type === 'chest_wood') {
            this.smashWorldProp(pr);
          }
        }
      }
    } else if (!p.grappleActive) {
      const aMul = p.onGround ? (onIce ? 0.3 : 1.05) : stats.airControl * (atApex ? 1.24 : 1);
      if (Math.abs(moveX) > 0.08) {
        // Instant air-braking boost when reversing direction!
        const reversing = p.vx !== 0 && Math.sign(moveX) !== Math.sign(p.vx);
        p.vx += moveX * stats.accel * aMul * (reversing ? 1.65 : 1) * dt;
        if (Math.abs(p.vx) > maxSpd) {
          p.vx += (Math.sign(moveX) * maxSpd - p.vx) * Math.min(1, dt * 10);
        }
      } else {
        const drag = p.onGround ? (onIce ? 0.986 : onRail ? 0.95 : 0.7) : 0.935;
        p.vx *= Math.pow(drag, dt * 60);
        if (Math.abs(p.vx) < 6) p.vx = 0;
      }

      // Rail grind sparks!
      if (onRail && Math.abs(p.vx) > 90 && Math.random() < 38 * dt) {
        fx.spawnParticles(p.x, p.y + p.r, 2, '#38e8ff', 140, 2.8, 360);
      }
    }

    if (p.onGround && p.groundPlat?.type === 'tipping' && !sw.hasIceGrip) {
      p.vx += Math.sin(p.groundPlat.angle) * 680 * dt;
    }

    // ★ WEIGHTY SNAPPY PLATFORMER GRAVITY (1820 px/s² Base + Asymmetric Fall + Crisp Variable Jump Cut!) ★
    const jumpHeld = input.isHeld('jump');
    const holdingDown = input.moveY > 0.45;
    let gravMul = atApex ? 0.80 : p.vy > 35 ? 1.48 : 1.0;

    // Crisp Variable Jump Height when releasing Jump early!
    if (!jumpHeld && p.vy < -85 && p.flipTimer <= 0) {
      gravMul = 2.45;
      p.vy *= Math.pow(0.86, dt * 60);
    }

    if (sw.thrusterMode === 'hover' && jumpHeld && p.vy > 35 && !holdingDown) {
      gravMul = 0.24; // Zero-G Hover glide!
      p.vy = Math.min(p.vy, 145);
    } else if (holdingDown && p.vy > -75) {
      gravMul *= 1.52; // Fast-fall through shaft gaps!
    }

    const grav = (p.meteorSlamActive ? 2650 : 1820) * gravMul;
    if (p.wallStick !== 0 && sw.hasIceGrip) {
      p.vy = holdingDown ? 265 : jumpHeld ? -215 : 36;
      if (Math.random() < 36 * dt) {
        fx.spawnParticles(p.wallStick < 0 ? SHAFT_L + 3 : SHAFT_R - 3, p.y, 1, '#34d399', 110, 3.2, 240);
      }
    } else if (p.dashTimer <= 0 && !p.grappleActive) {
      p.vy += grav * dt;
      p.vy = Math.min(p.vy, p.meteorSlamActive ? 1420 : holdingDown ? 1140 : 980);
    }

    // Jump Execution (Ground + Celeste Wave-Dash + Wall Jump + Double Jump!)
    if (p.jumpBuffer > 0) {
      if (p.coyoteTimer > 0 || p.onGround) {
        this.spawnGooStrand(p.x, p.y + p.r, '#2ef79f');
        const isWaveDash = sw.thrusterMode === 'wavedash' && p.waveDashWindow > 0;
        p.vy = -stats.jumpVel * (isWaveDash ? 0.92 : 1.0);
        if (isWaveDash) {
          achievements.unlock('ach_wavedash');
          p.vx = p.facing * stats.moveSpeed * 1.9;
          p.waveDashWindow = 0;
          fx.spawnShockwave(p.x, p.y + p.r, '#ffbe3b', 95);
          fx.spawnText(p.x, p.y - 32, '⚡ WAVE-DASH BOOST! ⚡', '#ffbe3b', 16);
        } else if (p.platLiftBuffer > 0) {
          p.vx += p.platLiftVx * 0.45;
        }
        p.onGround = false;
        p.groundPlat = null;
        p.coyoteTimer = 0;
        p.jumpBuffer = 0;
        p.meteorSlamActive = false;
        this.impulseSquish(0.68, 1.42);
        sfx.playJump(1, p.x);
        fx.spawnParticles(p.x, p.y + p.r, 10, '#2ef79f', 140, 4, 380);
        coach.completeIfActive('tut_lab_move_jump', 'tut_lab_fire_recoil');

        // Static Gel Capacitor Relic: fires chain lightning on jump!
        if (rpg.hasRelic('rel_static')) this.fireChainLightning(p.x, p.y, stats.weaponDmg * 1.5);
      } else if ((p.wallStick !== 0 || p.wallStickBuffer > 0) && sw.hasIceGrip) {
        const wDir = p.wallStick !== 0 ? p.wallStick : p.lastWallDir;
        this.spawnGooStrand(p.x + wDir * p.r, p.y, '#34d399');
        p.vy = -stats.jumpVel * 0.98;
        p.vx = -wDir * stats.moveSpeed * 1.2;
        p.wallStick = 0;
        p.wallStickBuffer = 0;
        p.jumpBuffer = 0;
        p.meteorSlamActive = false;
        this.impulseSquish(0.7, 1.38);
        sfx.playJump(1.18, p.x);
        fx.spawnParticles(p.x, p.y, 12, '#34d399', 165, 4, 320);
      } else if (stats.hasDoubleJump && p.doubleJumpsLeft > 0) {
        p.vy = -stats.jumpVel * 0.95;
        p.doubleJumpsLeft--;
        p.jumpBuffer = 0;
        p.meteorSlamActive = false;
        p.flipTimer = 0.44;
        p.flipType = 'normal';
        p.flipSpeed = 16;
        this.impulseSquish(0.74, 1.34);
        sfx.playJump(1.28, p.x);
        fx.spawnShockwave(p.x, p.y + 10, '#ffbe3b', 56);
      }
    }

    // 3-Substep Physics + 8px Celeste Ledge-Lip Corner Correction
    const steps = 3;
    const subDt = dt / steps;
    let landedPlat: Platform | null = null;
    p.wallStick = 0;

    for (let s = 0; s < steps; s++) {
      const prevY = p.y;
      p.x += p.vx * subDt;
      p.y += p.vy * subDt;

      if (p.x - p.r < SHAFT_L) {
        p.x = SHAFT_L + p.r;
        if (sw.hasIceGrip && moveX < -0.1) {
          p.wallStick = -1;
          p.lastWallDir = -1;
          p.wallStickBuffer = 0.12;
          this.addWallDecal('L', p.y, '#34d399');
        }
        if (p.dashTimer > 0) this.tryCrackSecretWall('L', p.y);
        p.vx = Math.max(0, p.vx * -0.18);
      } else if (p.x + p.r > SHAFT_R) {
        p.x = SHAFT_R - p.r;
        if (sw.hasIceGrip && moveX > 0.1) {
          p.wallStick = 1;
          p.lastWallDir = 1;
          p.wallStickBuffer = 0.12;
          this.addWallDecal('R', p.y, '#34d399');
        }
        if (p.dashTimer > 0) this.tryCrackSecretWall('R', p.y);
        p.vx = Math.min(0, p.vx * -0.18);
      }

      if (p.vy >= 0) {
        const footPrev = prevY + p.r;
        const footCurr = p.y + p.r;

        if (
          this.checkpointPhase === 'lab_intro' ||
          this.checkpointPhase === 'active_bridge' ||
          this.checkpointPhase === 'retracting'
        ) {
          const hg = this.bridge.openGap / 2;
          if ((p.x < W / 2 - hg || p.x > W / 2 + hg) && footPrev <= this.bridge.y + 14 && footCurr >= this.bridge.y) {
            p.y = this.bridge.y - p.r;
            p.vy = 0;
            landedPlat = {
              type: 'bridge',
              x: SHAFT_L,
              y: this.bridge.y,
              w: SHAFT_W,
              h: 28,
              vx: 0,
              railMin: SHAFT_L,
              railMax: SHAFT_R,
              angle: 0,
              angVel: 0,
              crumbleTimer: 0,
              crumbling: false,
              broken: false,
              bounceSquish: 0,
              slimeSpots: [],
              bloodSpots: [],
              icicles: [],
            };
            if (this.checkpointPhase === 'active_bridge' && !this.bridge.triggered) {
              this.bridge.triggered = true;
              rpg.hp = rpg.hasSkill('b5') ? rpg.maxHp : Math.min(rpg.maxHp, rpg.hp + 30);
              this.awardGold(15);
              slimeware.coolOverheat(100);
              sfx.playSkillUnlock();
              cam.kickZoom(1.05);
              input.rumble(0.3, 0.5, 160);
              fx.spawnShockwave(p.x, p.y + 20, '#2ef79f', 165);
              this.saveCheckpointSuspend();
              bus.emit('outpost:arrived', undefined);
              bus.emit('hud:dirty', undefined);
            }
            break;
          }
        }

        for (let i = 0; i < this.platforms.length; i++) {
          const pl = this.platforms[i];
          if (pl.broken) continue;
          if (p.x + p.r * 0.72 + 8 > pl.x && p.x - p.r * 0.72 - 8 < pl.x + pl.w) {
            const relX = p.x - (pl.x + pl.w / 2);
            const surfY = pl.y + (pl.type === 'tipping' ? Math.tan(pl.angle) * relX : 0);
            if (footPrev <= surfY + 15 && footCurr >= surfY) {
              if (p.x < pl.x + 6) p.x = pl.x + 6;
              else if (p.x > pl.x + pl.w - 6) p.x = pl.x + pl.w - 6;

              // ★ UNLOCKABLE TACTICAL STOMP-DASH DOWN [X / CTRL / B]:
              //   Tier 1 shatters 'crumble' & 'ice'; Tier 2+ also shatters 'tipping' hatches + wider shockwave;
              //   Tier 3 refunds Bio-Plasma & bursts out bonus crystals! Solid steel/rock decks never cheese-delete! ★
              if (p.meteorSlamActive && pl.type !== 'bounce') {
                p.meteorSlamActive = false;
                const baseBlast = stats.stompDashTier >= 3 ? 205 : stats.stompDashTier >= 2 ? 175 : 130;
                const blastR = rpg.hasRelic('rel_nitro') ? baseBlast + 55 : baseBlast;
                const stompMul = (rpg.hasSkill('b3') ? 1.9 : 1.25) * (stats.stompDashTier >= 2 ? 1.35 : 1.0);
                for (const e of this.enemies) {
                  if (!e.dead && Math.hypot(e.x - p.x, e.y - surfY) < blastR) {
                    e.flippedTimer = 3.8;
                    e.vy = -190;
                    e.hp -= stats.stompDmg * stompMul;
                    if (e.hp <= 0) this.killEnemy(e, true);
                  }
                }
                for (const pr of this.worldProps) {
                  if (!pr.broken && !pr.opened && Math.hypot(pr.x - p.x, pr.y - surfY) < 95) {
                    if (pr.type === 'crate' || pr.type === 'crystal' || pr.type === 'chest_wood') {
                      this.smashWorldProp(pr);
                    }
                  }
                }

                const canSmashFloor =
                  pl.type === 'crumble' ||
                  pl.type === 'ice' ||
                  (pl.type === 'tipping' && stats.stompDashTier >= 2);

                if (canSmashFloor) {
                  achievements.unlock('ach_meteor');
                  pl.broken = true;
                  sfx.playExplosion(p.x, rpg.hasRelic('rel_nitro'));
                  cam.addTrauma(0.62);
                  cam.kickZoom(1.07);
                  cam.kickDir(0, 10);
                  cam.triggerShockwave(p.x, surfY);
                  input.rumble(0.75, 0.5, 150);
                  this.hitstop = 0.042;
                  this.score += 110;
                  this.addFever(10);
                  fx.spawnSlash(p.x, surfY, '#a5b4fc', 145);
                  fx.spawnParticles(p.x, surfY, 24, '#818cf8', 290, 5.5, 540);
                  fx.spawnGibs(p.x, surfY, 8, '#64748b', '#818cf8');
                  fx.spawnShockwave(p.x, surfY, '#818cf8', blastR);
                  fx.spawnText(p.x, surfY - 14, '☄ STOMP-DASH KROSS!', '#c7d2fe', 16);
                  if (stats.stompDashTier >= 3 || rpg.hasSkill('b3')) {
                    rpg.addPlasma(12);
                    rpg.gems += 3;
                    fx.spawnText(p.x, surfY + 16, '+3 💎', '#38e8ff', 14);
                  }
                  continue;
                } else {
                  // Solid platform: seismic shockwave on top of the deck without breaking the floor!
                  p.y = surfY - p.r;
                  p.vy = 0;
                  landedPlat = pl;
                  this.impulseSquish(1.48, 0.56);
                  sfx.playExplosion(p.x, false);
                  cam.addTrauma(0.45);
                  cam.kickDir(0, 7);
                  input.rumble(0.55, 0.4, 110);
                  fx.spawnShockwave(p.x, surfY, '#818cf8', blastR);
                  fx.spawnParticles(p.x, surfY, 16, '#818cf8', 220, 4.5, 380);
                  fx.spawnText(p.x, surfY - 18, '☄ SEISMISK SMÄLL!', '#c7d2fe', 15);
                  break;
                }
              }

              if (pl.type === 'bounce') {
                p.y = surfY - p.r;
                p.vy = -stats.jumpVel * 1.44;
                p.doubleJumpsLeft = stats.hasDoubleJump ? 1 : 0;
                p.meteorSlamActive = false;
                p.flipTimer = 0.58;
                p.flipType = 'normal';
                p.flipSpeed = 16;
                this.impulseSquish(0.64, 1.46);
                pl.bounceSquish = 1.0;
                sfx.playJump(1.48, p.x);
                cam.kickZoom(1.04);
                cam.kickDir(0, -7);
                input.rumble(0.25, 0.45, 80);
                fx.spawnShockwave(p.x, surfY, '#e879f9', 88);
                fx.spawnParticles(p.x, surfY, 16, '#e879f9', 190, 4.5, 300);
                break;
              }

              p.y = surfY - p.r;
              if (!p.onGround && p.vy > 130) {
                this.impulseSquish(1.4, 0.64);
                sfx.playSquish(0.95, 0.18, p.x);
                this.addSurfaceDecal(pl, p.x, 'rgba(46,247,159,0.88)', false);
                fx.spawnParticles(p.x, surfY, 8, 'rgba(46,247,159,0.88)', 115, 3.8, 360);
                // Hard landing on same platform flips armored Crystal Beetles onto their backs!
                if (p.vy > 480 || saveStore.data.selectedClass === 'obsidian') {
                  for (const e of this.enemies) {
                    if (!e.dead && e.type === 'beetle' && e.plat === pl) {
                      e.flippedTimer = 3.8;
                      e.vy = -180;
                      fx.spawnText(e.x, e.y - 26, 'SKALBAGGE VÄLT!', '#38e8ff', 14);
                    }
                  }
                }
              }
              p.vy = 0;
              p.meteorSlamActive = false;
              landedPlat = pl;
              if (pl.type === 'crumble') pl.crumbling = true;
              break;
            }
          }
        }
      }
    }

    if (landedPlat) {
      p.onGround = true;
      p.groundPlat = landedPlat;
      p.coyoteTimer = rpg.hasSkill('k2') ? 0.2 : 0.125;
      p.doubleJumpsLeft = stats.hasDoubleJump ? 1 : 0;
      p.flipTimer = 0;

      if (Math.abs(p.vx) > 25 && Math.random() < 34 * dt) {
        this.addSurfaceDecal(landedPlat, p.x, 'rgba(46,247,159,0.86)', false);
      }
      if (landedPlat.type === 'lava' && !stats.setSupernovaLava && p.invulnTimer <= 0) {
        this.damagePlayer(26 * (1 - stats.hazardRes), -410);
        fx.spawnParticles(p.x, p.y + p.r, 16, '#f97316', 240, 4.5, 320);
      } else if (landedPlat.type === 'poison') {
        if (saveStore.data.selectedClass === 'myco') {
          rpg.hp = Math.min(rpg.maxHp, rpg.hp + 12 * dt);
        } else if (p.invulnTimer <= 0) {
          this.damagePlayer(14 * (1 - stats.hazardRes), 0);
          fx.spawnParticles(p.x, p.y + p.r, 10, '#84cc16', 155, 4, 240);
        }
      }
    } else {
      p.onGround = false;
      p.groundPlat = null;
    }

    if (p.y - p.r <= CEIL_SPIKE_H - 2 && this.checkpointPhase !== 'lab_intro') {
      const diff = storyRewards.getDifficulty();
      const ceilDmg = Math.round((48 + Math.min(36, Math.floor(this.depth / 130) * 5)) * diff.ceilingDmgMult);
      p.y = CEIL_SPIKE_H + p.r + 10;
      p.vy = Math.max(395, p.vy);
      sfx.playExplosion(p.x, false);
      this.damagePlayer(ceilDmg, 410);
      fx.spawnParticles(p.x, CEIL_SPIKE_H, 32, '#ff2a55', 330, 5.6, 560);
      fx.spawnParticles(p.x, CEIL_SPIKE_H + 6, 14, '#fde047', 280, 3.8, 320, false, Math.PI * 0.5, 1.3, true);
      fx.spawnText(p.x, CEIL_SPIKE_H + 34, `⚠ SÅGKROSSEN! -${ceilDmg} HP!`, '#ff3358', 20);
    }
    if (p.y > H - p.r - 12) p.y = H - p.r - 12;

    // Update Mitosis Cyber-Slime Clone!
    if (p.mitosisTimer > 0) {
      p.mitosisTimer -= dt;
      const targetCloneX = W - p.x; // Mirrors across shaft or flanks Vex!
      p.cloneVx += (targetCloneX - p.cloneX) * 9 * dt;
      p.cloneVx *= Math.pow(0.88, dt * 60);
      p.cloneVy += ((p.y - 10) - p.cloneY) * 11 * dt;
      p.cloneVy *= Math.pow(0.88, dt * 60);
      p.cloneX = Math.max(SHAFT_L + 22, Math.min(SHAFT_R - 22, p.cloneX + p.cloneVx * dt));
      p.cloneY = Math.max(CEIL_SPIKE_H + 30, Math.min(H - 30, p.cloneY + p.cloneVy * dt));
    }

    // Harmonic Spring Squash & Stretch Recovery
    const springK = 215;
    const damp = 14.2;
    p.squishVx += ((1 - p.squishX) * springK - p.squishVx * damp) * dt;
    p.squishVy += ((1 - p.squishY) * springK - p.squishVy * damp) * dt;
    p.squishX = Math.max(0.55, Math.min(1.55, p.squishX + p.squishVx * dt));
    p.squishY = Math.max(0.55, Math.min(1.55, p.squishY + p.squishVy * dt));

    // Sandevistan Rainbow / Overdrive Afterimages
    if (p.dashTimer > 0 || p.flipType === 'hurricane' || rpg.feverTimer > 0 || p.chronoFieldTimer > 0) {
      const rainbow = ['#ff3358', '#ffbe3b', '#2ef79f', '#38e8ff', '#c074ff'][Math.floor(this.time * 28) % 5];
      p.afterimages.push({
        x: p.x,
        y: p.y,
        color: p.chronoFieldTimer > 0 && sw.hasSandevistan ? rainbow : rpg.feverTimer > 0 ? '#fde047' : '#38e8ff',
        alpha: 0.56,
      });
      if (p.afterimages.length > 9) p.afterimages.shift();
    }
    for (let i = p.afterimages.length - 1; i >= 0; i--) {
      p.afterimages[i].alpha -= dt * 2.8;
      if (p.afterimages[i].alpha <= 0) p.afterimages.splice(i, 1);
    }
    for (let i = p.gooStrands.length - 1; i >= 0; i--) {
      p.gooStrands[i].life -= dt;
      if (p.gooStrands[i].life <= 0) p.gooStrands.splice(i, 1);
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }

    // Dripping Bioluminescent Gel
    p.dripTimer -= dt;
    if (p.dripTimer <= 0 && (Math.abs(p.vx) > 45 || !p.onGround)) {
      p.dripTimer = 0.068 + Math.random() * 0.075;
      const c = rpg.feverTimer > 0 ? '#fde047' : p.meteorSlamActive ? '#818cf8' : '#2ef79f';
      fx.spawnSingleDrip(
        p.x + (Math.random() - 0.5) * 20,
        p.y + p.r * 0.72,
        p.vx * 0.16,
        45 + Math.random() * 45,
        2.5 + Math.random() * 2.5,
        c
      );
    }

    p.nucleusX += (-p.vx * 0.015 - p.nucleusX) * Math.min(1, dt * 10);
    p.nucleusY += (-p.vy * 0.012 - p.nucleusY) * Math.min(1, dt * 10);
    p.animTime += dt * 18;
    p.rollPhase += p.vx * dt * 0.085;
    if (p.flipTimer > 0) {
      p.flipTimer -= dt;
      p.spinAngle += p.flipSpeed * dt;
      if (p.flipTimer <= 0) p.flipType = 'normal';
    } else p.spinAngle = 0;

    p.eyeBlink -= dt;
    if (p.eyeBlink < -0.14) p.eyeBlink = 2.2 + Math.random() * 3.0;
    if (p.hurtAnim > 0) p.mouthState = 'hurt';
    else if (p.flipTimer > 0 || this.combo >= 3 || rpg.feverTimer > 0) p.mouthState = 'grin';
    else if (p.vy > 390 || p.y < CEIL_SPIKE_H + 100) p.mouthState = 'o';
    else if (p.meteorSlamActive || Math.abs(p.vx) > 240) p.mouthState = 'grit';
    else p.mouthState = 'happy';
  }

  private updateAimAngle(): void {
    const p = this.player;
    if (input.hasManualAim) {
      p.aimAngle = Math.atan2(input.aimY, input.aimX);
      return;
    }
    // Kiroshi Smart-Lock: automatically tracks the closest threat below or around Vex!
    let bestAng = Math.PI / 2; // Default straight down (Gunboots ready!)
    let bestScore = 440;
    if (this.activeBoss) {
      bestAng = Math.atan2(this.activeBoss.y - p.y, this.activeBoss.x - p.x);
      p.aimAngle = bestAng;
      return;
    }
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      const belowWeight = e.y >= p.y - 30 ? 0.8 : 1.15;
      if (d * belowWeight < bestScore) {
        bestScore = d * belowWeight;
        bestAng = Math.atan2(e.y - p.y, e.x - p.x);
      }
    }
    p.aimAngle = bestAng;
  }

  private tryStickyGrapple(stats: ReturnType<typeof rpg.getStats>): void {
    const p = this.player;
    // 1. If Parasite Hijack Wetware equipped & an enemy/mech is close, HIJACK IT!
    if (stats.sw.wetwareKind === 'parasite') {
      for (const e of this.enemies) {
        if (!e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 190) {
          p.x = e.x;
          p.y = e.y;
          this.killEnemy(e, true);
          p.hijackTimer = 3.4;
          p.hijackFireCd = 0.05;
          achievements.unlock('ach_parasite');
          sfx.playRipperSurgery();
          fx.spawnShockwave(p.x, p.y, '#ff3358', 135);
          fx.spawnText(p.x, p.y - 36, '🔌 PARASITE KROPPSKAPNING!', '#ff3358', 19);
          return;
        }
      }
    }

    // 2. Grapple to closest Lantern or upper platform ledge!
    let bestX = 0;
    let bestY = 0;
    let bestD = 290;
    for (const lt of this.lanterns) {
      const lx = lt.ax + Math.sin(lt.angle) * lt.len;
      const ly = lt.ay + Math.cos(lt.angle) * lt.len;
      const d = Math.hypot(lx - p.x, ly - p.y);
      if (ly < p.y + 40 && d < bestD) {
        bestD = d;
        bestX = lx;
        bestY = ly;
      }
    }
    if (bestD >= 290) {
      for (const pl of this.platforms) {
        if (pl.broken || pl.y > p.y - 25) continue;
        const cx = Math.max(pl.x + 12, Math.min(pl.x + pl.w - 12, p.x + p.facing * 95));
        const d = Math.hypot(cx - p.x, pl.y - p.y);
        if (d < bestD) {
          bestD = d;
          bestX = cx;
          bestY = pl.y;
        }
      }
    }
    if (bestD < 290) {
      p.grappleActive = true;
      p.grappleX = bestX;
      p.grappleY = bestY;
      p.grappleTimer = 0.55;
      p.meteorSlamActive = false;
      sfx.playSquish(1.4, 0.22, p.x);
      input.rumble(0.2, 0.4, 70);
    }
  }

  private fireEquippedCyberWeapon(stats: ReturnType<typeof rpg.getStats>): void {
    const p = this.player;
    const sw = stats.sw;
    const plasmaCost =
      sw.weaponKind === 'pistol'
        ? 3.2
        : sw.weaponKind === 'railgun'
        ? 14
        : sw.weaponKind === 'graviton'
        ? 15
        : 5.5;
    if (!rpg.usePlasma(plasmaCost)) return;

    p.fireCdTimer = stats.fireInterval;
    p.weaponRecoil = 1.0;
    coach.completeIfActive('tut_lab_fire_recoil', 'tut_lab_dash');
    const isCrit = Math.random() < sw.critChance;
    const speedRatio = stats.setMach3Kinetic ? Math.min(0.55, Math.hypot(p.vx, p.vy) / 1400) : 0;
    const dmg = stats.weaponDmg * (1 + speedRatio) * (isCrit ? 1.65 : 1.0);
    const ang = p.aimAngle;

    // ★ PHYSICAL GUNBOOTS RECOIL PROPULSION (Gentle nudge on starter pistol -> strong lift on Shotgun/Railgun!) ★
    if (!p.onGround) {
      const evoBonus = 0.72 + storyRewards.computeVisualEvolutionTier() * 0.12;
      const recoilPush = 195 * sw.recoilLiftMult * stats.recoilBoost * evoBonus;
      p.vx -= Math.cos(ang) * recoilPush * 0.45;
      if (Math.sin(ang) > 0.3) {
        p.vy = Math.min(p.vy - Math.sin(ang) * recoilPush, -210 * sw.recoilLiftMult * evoBonus);
      }
    }

    const origins: [number, number][] = [[p.x, p.y]];
    if (p.mitosisTimer > 0) origins.push([p.cloneX, p.cloneY]);

    sfx.playCyberWeapon(sw.weaponKind, p.x);
    cam.kickDir(-Math.cos(ang) * (sw.weaponKind === 'pistol' ? 1.8 : 3.5), -Math.sin(ang) * (sw.weaponKind === 'pistol' ? 1.8 : 3.5));
    input.rumble(sw.weaponKind === 'pistol' ? 0.1 : 0.18, sw.weaponKind === 'pistol' ? 0.2 : 0.32, 48);
    if (isCrit) {
      fx.spawnParticles(p.x + Math.cos(ang) * 24, p.y + Math.sin(ang) * 24, 6, '#fde047', 280, 3.5, 90, false, ang, 0.5, true);
    }

    for (const [ox, oy] of origins) {
      const mx = ox + Math.cos(ang) * 22;
      const my = oy + Math.sin(ang) * 22;

      if (sw.weaponKind === 'pistol') {
        const pMk = stats.pistolMk;
        const bulletCol = pMk >= 5 ? '#fde047' : pMk >= 3 ? '#38e8ff' : '#e2e8f0';
        const bulletSpd = 670 + (pMk - 1) * 52;
        fx.spawnParticles(mx, my, 4, bulletCol, 170, 2.8, 120, false, ang, 0.38);
        fx.spawnGibs(ox, oy, 1, '#94a3b8', '#cbd5e1');
        if (pMk <= 2) {
          // Humble single-shot starter 9mm Gruvpistol!
          this.fireProjectile(mx, my, ang, dmg, 'pellet', bulletCol, bulletSpd);
        } else if (pMk <= 4) {
          // Upgraded Taktisk Dubbel-Pistol!
          const px = -Math.sin(ang) * 4;
          const py = Math.cos(ang) * 4;
          this.fireProjectile(mx + px, my + py, ang - 0.025, dmg * 0.78, 'pellet', bulletCol, bulletSpd);
          this.fireProjectile(mx - px, my - py, ang + 0.025, dmg * 0.78, 'pellet', bulletCol, bulletSpd);
        } else {
          // MK.5 Guld-Magnum Tri-Burst!
          this.fireProjectile(mx, my, ang, dmg * 0.95, 'pellet', '#fde047', bulletSpd + 60);
          this.fireProjectile(mx, my, ang - 0.07, dmg * 0.65, 'pellet', '#38e8ff', bulletSpd);
          this.fireProjectile(mx, my, ang + 0.07, dmg * 0.65, 'pellet', '#38e8ff', bulletSpd);
        }
      } else if (sw.weaponKind === 'shotgun') {
        fx.spawnParticles(mx, my, 8, '#fb923c', 230, 3.6, 180, false, ang, 0.72);
        // Eject glowing brass shell casing sideways!
        fx.spawnGibs(ox, oy, 1, '#fbbf24', '#f59e0b');
        for (let i = -2; i <= 2; i++) {
          this.fireProjectile(mx, my, ang + i * 0.11, dmg, 'pellet', '#fb923c', 760);
        }
      } else if (sw.weaponKind === 'smart') {
        const count = rpg.hasRelic('rel_quantum') && Math.random() < 0.35 ? 4 : 3;
        for (let i = 0; i < count; i++) {
          this.fireProjectile(mx, my, ang + (i - 1) * 0.22, dmg, 'smart', '#38e8ff', 640);
        }
      } else if (sw.weaponKind === 'railgun') {
        achievements.unlock('ach_railgun');
        const endX = ox + Math.cos(ang) * 950;
        const endY = oy + Math.sin(ang) * 950;
        this.beams.push({ x1: mx, y1: my, x2: endX, y2: endY, color: '#fde047', life: 0.24, maxLife: 0.24 });
        cam.addTrauma(0.38);
        cam.chroma = 0.65;
        this.damageAlongRay(mx, my, endX, endY, dmg);
      } else if (sw.weaponKind === 'monowire') {
        fx.spawnSlash(ox + Math.cos(ang) * 48, oy + Math.sin(ang) * 48, '#ff3358', 135, ang + Math.PI / 2);
        // Slice enemies & erase enemy projectiles in a wide cone!
        for (const e of this.enemies) {
          if (!e.dead && Math.hypot(e.x - ox, e.y - oy) < 145) {
            e.hp -= dmg * 1.25;
            e.hurtTimer = 0.2;
            if (e.hp <= 0) this.killEnemy(e, true);
          }
        }
        if (this.activeBoss && Math.hypot(this.activeBoss.x - ox, this.activeBoss.y - oy) < 165) {
          this.damageBoss(dmg);
        }
        this.projectiles = this.projectiles.filter((pj) => pj.fromPlayer || Math.hypot(pj.x - ox, pj.y - oy) > 145);
      } else if (sw.weaponKind === 'graviton') {
        achievements.unlock('ach_graviton');
        this.fireProjectile(mx, my, ang, dmg, 'graviton', '#c074ff', 440);
      } else if (sw.weaponKind === 'saw') {
        this.fireProjectile(mx, my, ang, dmg, 'saw', '#2ef79f', 620, 2);
      }
    }
    bus.emit('hud:dirty', undefined);
  }

  private fireProjectile(
    x: number,
    y: number,
    ang: number,
    dmg: number,
    kind: Projectile['kind'],
    color: string,
    speed: number,
    bounces = 0,
    fromPlayer = true
  ): void {
    this.projectiles.push({
      x,
      y,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      r: kind === 'graviton' ? 13 : kind === 'cryo' ? 14 : 5.5,
      dmg,
      color,
      life: kind === 'graviton' ? 1.35 : kind === 'cryo' ? 3.2 : 1.1,
      fromPlayer,
      kind,
      bounces,
    });
  }

  private damageAlongRay(x1: number, y1: number, x2: number, y2: number, dmg: number): void {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy || 1;
    const distToSeg = (px: number, py: number) => {
      const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
      return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
    };

    for (const e of this.enemies) {
      if (!e.dead && distToSeg(e.x, e.y) < e.r + 16) {
        e.flippedTimer = 2.0; // Pierces right through Beetle/Mech armor!
        e.hp -= dmg;
        e.hurtTimer = 0.24;
        fx.spawnParticles(e.x, e.y, 10, '#fde047', 220, 4, 300);
        if (e.hp <= 0) this.killEnemy(e, true);
      }
    }
    if (this.activeBoss && distToSeg(this.activeBoss.x, this.activeBoss.y) < this.activeBoss.r + 18) {
      this.damageBoss(dmg);
    }
    for (const pr of this.worldProps) {
      if (!pr.broken && distToSeg(pr.x, pr.y) < 28) {
        if (pr.type === 'tnt') this.detonateTNT(pr);
        else if (pr.type === 'crate' || pr.type === 'crystal') this.smashWorldProp(pr);
      }
    }
    if (x2 <= SHAFT_L + 40) this.tryCrackSecretWall('L', y1 + dy * 0.5);
    if (x2 >= SHAFT_R - 40) this.tryCrackSecretWall('R', y1 + dy * 0.5);
  }

  private fireChainLightning(ox: number, oy: number, dmg: number): void {
    let best: Enemy | null = null;
    let bd = 280;
    for (const e of this.enemies) {
      if (!e.dead) {
        const d = Math.hypot(e.x - ox, e.y - oy);
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
    }
    if (best) {
      this.beams.push({ x1: ox, y1: oy, x2: best.x, y2: best.y, color: '#38e8ff', life: 0.18, maxLife: 0.18 });
      best.hp -= dmg;
      best.hurtTimer = 0.2;
      if (best.hp <= 0) this.killEnemy(best, false);
    }
  }

  private tryCrackSecretWall(side: 'L' | 'R', y: number): void {
    for (const sc of this.secrets) {
      if (!sc.crackedOpen && sc.side === side && y > sc.y - 45 && y < sc.y + sc.h + 45) {
        sc.crackedOpen = true;
        saveStore.data.totalSecretsCracked = (saveStore.data.totalSecretsCracked || 0) + 1;
        saveStore.save();
        achievements.unlock('ach_secret');
        const done = saveStore.tryCompleteContract('c_secret1');
        if (done) rpg.runContractsDone.push(done);
        const wx = side === 'L' ? SHAFT_L : SHAFT_R;
        sfx.playExplosion(wx, false);
        cam.addTrauma(0.5);
        fx.spawnGibs(wx, sc.y + sc.h * 0.5, 12, '#334155', '#38e8ff');
        fx.spawnText(wx + (side === 'L' ? 90 : -90), sc.y + 20, '💥 HEMLIG VÄGG SPRÄNGD! 💥', '#38e8ff', 18);
      }
    }
  }

  private updateEnemiesAndBoss(dt: number, wDt: number, stats: ReturnType<typeof rpg.getStats>): void {
    const p = this.player;
    const sw = stats.sw;
    const jumpHeld = input.isHeld('jump');

    // Orbital Saw-Drone melee shredding!
    const hasOrbitalSaws = sw.weaponKind === 'saw';

    for (const e of this.enemies) {
      e.anim += wDt * 20;
      if (e.hurtTimer > 0) e.hurtTimer -= dt;
      if (e.flippedTimer > 0) e.flippedTimer -= wDt;
      if (e.dead) {
        e.deadTimer -= dt;
        e.y += 180 * dt;
        continue;
      }

      // ★ 11 DISTINCT TACTICAL ENEMY STATE MACHINES (+ LAB 9 HOLO-DUMMY) ★
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy);

      if (e.isHoloDummy) {
        e.y = e.baseY + Math.sin(this.time * 3.5) * 8;
        if (e.hp < 9000) e.hp = 9999;
        if (dist < p.r + e.r && p.vy > 20) {
          p.vy = -stats.jumpVel * 1.12;
          p.flipTimer = 0.62;
          p.flipType = 'hurricane';
          p.flipSpeed = 26;
          rpg.addPlasma(40);
          sfx.playStomp(3, true, e.x);
          fx.spawnSlash(e.x, e.y, '#38e8ff', 130);
          fx.spawnText(e.x, e.y - 34, `HOLO-TEST: ${Math.round(stats.stompDmg * 1.7)} DMG!`, '#38e8ff', 16);
        }
        continue;
      }

      if (e.type === 'bat' || e.type === 'spore') {
        e.x += e.vx * wDt;
        e.y = e.baseY + Math.sin(this.time * (e.type === 'spore' ? 2.4 : 4.8) + e.x * 0.02) * 20;
        if (e.x < SHAFT_L + 28 || e.x > SHAFT_R - 28) e.vx *= -1;
        // Bat diagonal sonic swoop when Vex passes underneath!
        if (e.type === 'bat' && dist < 185 && dy > 20 && e.attackTimer <= 0) {
          e.attackTimer = 2.2;
          e.baseY += 65 * wDt;
          e.vx = Math.sign(dx) * 195;
        }
        e.attackTimer -= wDt;
      } else if (e.type === 'drone') {
        // Magma Saw-Drone: locks red horizontal laser sight for 0.45s, then charges across shaft!
        if (e.telegraphTimer > 0) {
          e.telegraphTimer -= wDt;
          if (e.telegraphTimer <= 0) {
            e.vx = (p.x >= e.x ? 1 : -1) * 420;
            e.stateTimer = 0.75;
          }
        } else if (e.stateTimer > 0) {
          e.stateTimer -= wDt;
          e.x += e.vx * wDt;
          if (e.x < SHAFT_L + 28 || e.x > SHAFT_R - 28) {
            e.vx *= -0.5;
            e.stateTimer = 0;
          }
        } else {
          e.x += e.vx * 0.45 * wDt;
          if (e.x < SHAFT_L + 30 || e.x > SHAFT_R - 30) e.vx *= -1;
          if (Math.abs(dy) < 42 && dist < 380) e.telegraphTimer = 0.48;
        }
      } else if (e.type === 'leech') {
        // Void-Leech: homes toward Vex; latches on to drain Fever unless shaken off by Dash!
        if (e.latched) {
          e.x = p.x + Math.sin(this.time * 18) * 18;
          e.y = p.y + 12;
          rpg.fever = Math.max(0, rpg.fever - 14 * dt);
          if (p.dashTimer > 0 || p.flipTimer > 0) {
            e.latched = false;
            this.killEnemy(e, true);
            continue;
          }
        } else {
          const ang = Math.atan2(dy, dx);
          e.x += Math.cos(ang) * 135 * wDt;
          e.y += Math.sin(ang) * 135 * wDt;
        }
      } else if (e.type === 'prism') {
        // Prism-Sniper: floats & fires fast laser orbs!
        e.x += e.vx * wDt;
        if (e.x < SHAFT_L + 36 || e.x > SHAFT_R - 36) e.vx *= -1;
        e.attackTimer -= wDt;
        if (e.attackTimer <= 0 && dist < 430) {
          e.attackTimer = 2.05;
          const orbDmg = Math.round((25 + Math.min(18, Math.floor(this.depth / 260) * 3)) * storyRewards.getDifficulty().enemyDmgMult);
          this.fireProjectile(e.x, e.y, Math.atan2(dy, dx), orbDmg, 'laser_orb', '#e879f9', 365, 0, false);
        }
      } else if (e.plat && !e.plat.broken) {
        e.y = e.plat.y - 21;
        if (e.type === 'turret') {
          e.vx = dx >= 0 ? 1 : -1;
          e.attackTimer -= wDt;
          if (e.attackTimer <= 0 && dist < 440) {
            e.attackTimer = 2.2;
            const cryoDmg = Math.round((22 + Math.min(16, Math.floor(this.depth / 260) * 3)) * storyRewards.getDifficulty().enemyDmgMult);
            // Shoots STOMPABLE Cryo-Orbs!
            this.fireProjectile(e.x, e.y - 6, dx >= 0 ? 0 : Math.PI, cryoDmg, 'cryo', '#67e8f9', 215, 0, false);
          }
        } else if (e.type === 'mimic') {
          // Pretends to be a crystal vein until Vex gets within 130px!
          if (dist < 135) {
            e.attackTimer = 0.5;
            e.x += Math.sign(dx) * 145 * wDt;
          }
        } else if (e.flippedTimer <= 0) {
          // Spider leap telegraph!
          if (e.type === 'spider' && dist < 135 && Math.abs(dy) < 40 && e.attackTimer <= 0) {
            e.attackTimer = 1.6;
            e.vx = Math.sign(dx) * 210;
          }
          if (e.attackTimer > 0) e.attackTimer -= wDt;
          e.x += e.vx * wDt;
          if (e.x < e.plat.x + 20) {
            e.x = e.plat.x + 20;
            e.vx = Math.abs(e.vx);
          }
          if (e.x > e.plat.x + e.plat.w - 20) {
            e.x = e.plat.x + e.plat.w - 20;
            e.vx = -Math.abs(e.vx);
          }
        }
      } else {
        e.y += 330 * wDt;
      }

      // Orbital Saw-Drone passive shred!
      if (hasOrbitalSaws && dist < p.r + e.r + 24) {
        e.hp -= stats.weaponDmg * 2.4 * dt;
        e.hurtTimer = 0.1;
        if (e.hp <= 0) {
          this.killEnemy(e, false);
          continue;
        }
      }

      // Player <-> Enemy Collision & Tactical Counterplay!
      if (dist < p.r + e.r) {
        if (e.type === 'leech' && !e.latched && p.dashTimer <= 0 && p.vy <= 30) {
          e.latched = true;
          fx.spawnText(p.x, p.y - 28, 'VOID-IGEL! DASHA FÖR ATT LOSSNA!', '#c074ff', 15);
          continue;
        }

        //Parasite Auto-Hijack on Dash into Mech or Drone!
        if (sw.wetwareKind === 'parasite' && p.dashTimer > 0 && (e.type === 'mech' || e.type === 'drone' || e.type === 'beetle')) {
          p.x = e.x;
          p.y = e.y;
          this.killEnemy(e, true);
          p.hijackTimer = 3.4;
          p.hijackFireCd = 0.05;
          achievements.unlock('ach_parasite');
          sfx.playRipperSurgery();
          fx.spawnShockwave(p.x, p.y, '#ff3358', 140);
          fx.spawnText(p.x, p.y - 36, '🔌 MECH KAPAD INIFRÅN!', '#ff3358', 19);
          continue;
        }

        const isRazorCut = sw.hasRazorGel && (p.dashTimer > 0 || Math.hypot(p.vx, p.vy) > 540);
        const isDashKill = p.dashTimer > 0 && (stats.hasPhantomDash || isRazorCut);
        // ★ TRUE SUPER MARIO BROS HEAD-STOMP GEOMETRY (Must land on top hemisphere of enemy's head from above!) ★
        const isMarioHeadStomp = p.vy > 12 && p.y + p.r * 0.38 <= e.y + 6;
        const isStomp = isMarioHeadStomp || p.meteorSlamActive || isDashKill;

        // ★ TACTICAL COUNTERPLAY: ARMORED CRYSTAL BEETLE & RIOT SHIELD MECH ★
        if (
          isStomp &&
          (e.type === 'beetle' || e.elite === 'shielded') &&
          e.flippedTimer <= 0 &&
          !p.meteorSlamActive &&
          !isDashKill &&
          !stats.setPlagueArmorMelt
        ) {
          p.vy = -stats.jumpVel * 0.85;
          sfx.playArmorClang(e.x);
          fx.spawnParticles(e.x, e.y - 14, 10, '#38e8ff', 190, 3.5, 300);
          fx.spawnText(e.x, e.y - 32, '🛡 PANSRAD! ANVÄND METEOR [B] / VAPEN / VÄLT!', '#38e8ff', 14);
          continue;
        }

        if (!isStomp && e.type === 'mech' && Math.sign(p.x - e.x) === Math.sign(e.vx) && !p.meteorSlamActive) {
          sfx.playArmorClang(e.x);
          p.vx = Math.sign(p.x - e.x) * 320;
          fx.spawnText(e.x, e.y - 30, '🛡 SKÖLD! HOPPA ÖVER / SKJUT BAKIFRÅN!', '#38e8ff', 14);
          continue;
        }

        if (isStomp) {
          const timedFlip = p.jumpBuffer > 0 || (jumpHeld && p.vy > 40);
          // Perfect parry on charging Saw-Drone!
          const droneParry = e.type === 'drone' && e.stateTimer > 0 && timedFlip;
          const critMul =
            (timedFlip ? (stats.hasSupernova ? 2.15 : 1.68) : 1.0) *
            (p.meteorSlamActive ? 1.85 : 1.0) *
            (droneParry ? 2.5 : 1.0);

          e.hp -= stats.stompDmg * critMul;
          e.hurtTimer = 0.28;

          saveStore.data.totalFlips = (saveStore.data.totalFlips || 0) + 1;
          this.combo += timedFlip ? 2 : 1;
          this.comboTimer = stats.comboDur;
          if (this.combo > this.maxCombo) this.maxCombo = this.combo;
          this.checkComboMilestones();
          this.addFever(timedFlip ? 18 : 9);
          rpg.addPlasma(timedFlip ? 22 : 11);

          if (sw.wetwareKind === 'mitosis' && timedFlip) this.spawnMitosisClone();
          if (timedFlip && (sw.hasSandevistan || saveStore.data.selectedClass === 'chronozero')) {
            this.slowMoTimer = 0.34;
          }

          // ★ SUPER MARIO BROS HEAD-BOUNCE + FULL 360°/720° ACROBAT FLIPSNURR! ★
          p.y = Math.min(p.y, e.y - e.r - p.r * 0.65);
          p.vy = -(stats.jumpVel * (e.type === 'spore' ? 1.32 : timedFlip ? 1.15 : 0.88));
          p.doubleJumpsLeft = stats.hasDoubleJump ? 1 : 0;
          p.meteorSlamActive = false;
          p.spinAngle = 0;
          if (timedFlip) {
            // Blazing 720° Double-Somersault Corkscrew Flipsnurr!
            p.flipTimer = 0.64;
            p.flipType = 'hurricane';
            p.flipSpeed = (Math.PI * 4) / 0.64;
          } else {
            // Crisp 360° Front-Flip Mario Somersault!
            p.flipTimer = 0.44;
            p.flipType = 'normal';
            p.flipSpeed = (Math.PI * 2) / 0.44;
          }
          p.jumpBuffer = 0;
          this.impulseSquish(1.44, 0.58);
          p.invulnTimer = Math.max(p.invulnTimer, 0.25);

          this.hitstop = timedFlip ? 0.05 : 0.025;
          cam.addTrauma(timedFlip ? 0.48 : 0.22);
          cam.kickZoom(timedFlip ? 1.07 : 1.03);
          cam.kickDir(0, timedFlip ? 9 : 5);
          input.rumble(timedFlip ? 0.65 : 0.3, timedFlip ? 0.8 : 0.4, timedFlip ? 120 : 65);

          // Mario Stomp Star-Burst & Shockwave Ring directly under Vex's feet!
          const footY = e.y - e.r * 0.5;
          fx.spawnParticles(e.x, footY, timedFlip ? 18 : 10, '#fde047', 240, 4.2, 180, false, null, Math.PI * 2, true);
          if (timedFlip) {
            cam.chroma = 0.55;
            fx.spawnSlash(e.x, e.y, '#fde047', 148);
          }
          sfx.playStomp(this.combo, timedFlip, e.x);

          const sprayAng = Math.atan2(e.y - p.y, e.x - p.x);
          fx.spawnParticles(e.x, e.y, timedFlip ? 22 : 12, '#dc2626', 290, 4.8, 540, true, sprayAng, 1.8);
          if (e.plat) this.addSurfaceDecal(e.plat, e.x, 'rgba(200,22,42,0.92)', true);

          if (droneParry) {
            fx.spawnText(e.x, e.y - 42, `⚡ SÅG-DRÖNARE PARERAD! x${this.combo}`, '#fde047', 20);
          } else if (timedFlip) {
            fx.spawnShockwave(e.x, footY, '#ffbe3b', 105);
            fx.spawnText(e.x, e.y - 38, `★ SUPER FLIPSNURR! x${this.combo} ★`, '#ffbe3b', 19);
          } else {
            fx.spawnShockwave(e.x, footY, '#2ef79f', 64);
            fx.spawnText(e.x, e.y - 28, `MARIO-STOMP! x${this.combo}`, '#2ef79f', 15);
          }

          if (stats.hasShockwave) {
            fx.spawnShockwave(e.x, e.y, '#f97316', 155);
            for (const other of this.enemies) {
              if (other !== e && !other.dead && Math.hypot(other.x - e.x, other.y - e.y) < 155) {
                other.flippedTimer = 3.2;
                other.hp -= 44;
                if (other.hp <= 0) this.killEnemy(other, timedFlip);
              }
            }
            for (const pr of this.worldProps) {
              if (!pr.broken && Math.hypot(pr.x - e.x, pr.y - e.y) < 135 && (pr.type === 'crate' || pr.type === 'crystal')) {
                this.smashWorldProp(pr);
              }
            }
          }
          if (e.hp <= 0) this.killEnemy(e, timedFlip);
        } else {
          if (e.elite === 'vampiric') e.hp = Math.min(e.maxHp, e.hp + 25);
          const diff = storyRewards.getDifficulty();
          const heavy = e.type === 'drone' || e.type === 'mech' || e.type === 'beetle' || e.type === 'mimic';
          const depthDmg = Math.min(24, Math.floor(this.depth / 220) * 4);
          const hitDmg = Math.round(((heavy ? 35 : 26) + depthDmg + (e.elite !== 'none' ? 7 : 0)) * diff.enemyDmgMult);
          this.damagePlayer(hitDmg, -245);
          p.vx = (p.x < e.x ? -1 : 1) * 295;
        }
      }
    }
    this.enemies = this.enemies.filter((e) => (!e.dead || e.deadTimer > 0) && e.y > -130 && e.y < H + 380);

    // ★ 6 MULTI-PHASE BIOME BOSSES ★
    if (this.activeBoss) {
      this.updateActiveBoss(dt, wDt, stats);
    }
  }

  private spawnBiomeBoss(rosterIdx: number, endlessScale = 1.0, isEndless = false): void {
    const info = BOSS_ROSTER[rosterIdx];
    const diff = storyRewards.getDifficulty();
    const hp = Math.round(info.hp * diff.enemyHpMult * endlessScale);
    const bossName = isEndless ? `ENDLESS Ω // ${info.name}` : info.name;
    this.activeBoss = {
      tier: rosterIdx,
      name: bossName,
      x: W / 2,
      y: H + 90,
      targetY: H * 0.52,
      vx: 155 + rosterIdx * 24,
      vy: 0,
      r: rosterIdx === 5 ? 56 : 48,
      hp,
      maxHp: hp,
      phase: 1,
      actionState: 'patrol',
      stateTimer: 3.0,
      anim: 0,
      hurtTimer: 0,
      laserAngle: 0,
      acidLevel: 0,
      trueCloneIdx: 1,
      clonePositions: [
        { x: SHAFT_L + 180, y: H * 0.48, alive: false },
        { x: W / 2, y: H * 0.48, alive: true },
        { x: SHAFT_R - 180, y: H * 0.48, alive: false },
      ],
      cryoWebs: [],
    };
    sfx.playExplosion(W / 2, true);
    cam.addTrauma(0.6);
    input.rumble(0.8, 0.6, 320);
    bus.emit('boss:spawn', { name: bossName, hp, maxHp: hp, phase: 1 });
    bus.emit('comms:show', {
      speaker: rosterIdx === 5 ? 'OVERSEER-9 // PROJEKT OMEGA' : 'OVERSEER-9 // BOSS-VARNING',
      avatar: 'AI',
      text:
        rosterIdx === 5
          ? 'JAG ÄR SJÄLVA SCHAKTET, VEX. TAKKROSSEN LOSSNAR — FÖRBERED DIG PÅ TOTAL UTROTNING!'
          : `${info.name} AKTIVERAD! Skjut med Cyber-Vapen och krossa den lysande reaktorkärnan!`,
      dur: 5.8,
      tone: 'overseer',
    });
  }

  private updateActiveBoss(dt: number, wDt: number, stats: ReturnType<typeof rpg.getStats>): void {
    const b = this.activeBoss!;
    const p = this.player;
    b.anim += wDt * 18;
    if (b.hurtTimer > 0) b.hurtTimer -= dt;

    const hpRatio = b.hp / b.maxHp;
    const newPhase = hpRatio <= 0.34 ? 3 : hpRatio <= 0.67 ? 2 : 1;
    if (newPhase !== b.phase) {
      b.phase = newPhase;
      sfx.playFeverFanfare();
      cam.addTrauma(0.65);
      cam.flash('#ff3358', 0.22);
      fx.spawnShockwave(b.x, b.y, '#ff3358', 220);
      fx.spawnText(b.x, b.y - 54, `⚠ FAS ${b.phase} OVERDRIVE! ⚠`, '#ff3358', 21);
      this.spawnArenaPlatform(makePlatform(this.rng, W / 2 - 110, H + 40, 220, 'bounce', this.depth));

      // Dr. Kaelen drops emergency Bio-Heal & TNT support during Final Boss Overseer-9 Omega!
      if (b.tier === 5) {
        this.pickups.push({ x: W / 2, y: p.y - 90, kind: 'heal', anim: 0 });
        rpg.addPlasma(60);
      }
      // Prism-Seraph activates 3 Mirror Bodies on Phase 2 & 3!
      if (b.tier === 4) {
        b.trueCloneIdx = this.rng.int(0, 2);
        b.clonePositions = [
          { x: SHAFT_L + 195, y: H * 0.45, alive: true },
          { x: W / 2, y: H * 0.52, alive: true },
          { x: SHAFT_R - 195, y: H * 0.45, alive: true },
        ];
      }
      bus.emit('boss:update', { hp: b.hp, maxHp: b.maxHp, phase: b.phase });
    }

    b.stateTimer -= wDt;
    const speedMult = 1 + (b.phase - 1) * 0.26;

    // ★ BESPOKE BOSS MECHANIC A: VULCAN-CORE & OVERSEER-9 ROTATING 4-BEAM MAGMA LASER CROSS! ★
    if ((b.tier === 3 && b.phase >= 2) || (b.tier === 5 && b.phase >= 3)) {
      b.laserAngle += (0.85 + b.phase * 0.18) * wDt;
      const beamCount = b.tier === 5 ? 2 : 4;
      for (let i = 0; i < beamCount; i++) {
        const a = b.laserAngle + (i / beamCount) * Math.PI * 2;
        const ex = b.x + Math.cos(a) * 520;
        const ey = b.y + Math.sin(a) * 520;
        // Player laser collision check (blink/dash invuln dodges right through!)
        if (p.invulnTimer <= 0 && p.dashTimer <= 0) {
          const dx = ex - b.x;
          const dy = ey - b.y;
          const t = Math.max(0.15, Math.min(1, ((p.x - b.x) * dx + (p.y - b.y) * dy) / (dx * dx + dy * dy)));
          if (Math.hypot(p.x - (b.x + t * dx), p.y - (b.y + t * dy)) < p.r + 6) {
            this.damagePlayer(20 * (1 - stats.hazardRes), -240);
          }
        }
      }
    }

    // ★ BESPOKE BOSS MECHANIC B: CRYO-MATRIARCH BOUNCY ELASTIC ICE WEBS! ★
    if (b.tier === 1) {
      for (let i = b.cryoWebs.length - 1; i >= 0; i--) {
        const web = b.cryoWebs[i];
        web.y -= this.scrollSpeed * 0.4 * wDt;
        if (p.vy > 0 && p.x > web.x1 && p.x < web.x2 && Math.abs(p.y + p.r - web.y) < 16) {
          p.vy = -stats.jumpVel * 1.48;
          p.doubleJumpsLeft = stats.hasDoubleJump ? 1 : 0;
          p.flipTimer = 0.58;
          p.flipType = 'hurricane';
          p.flipSpeed = 24;
          web.hp--;
          sfx.playJump(1.4, p.x);
          fx.spawnParticles(p.x, web.y, 12, '#a5f3fc', 180, 3.5, 250);
          fx.spawnText(p.x, web.y - 22, '❄ ISNÄTS-STUDS!', '#67e8f9', 15);
          if (web.hp <= 0) b.cryoWebs.splice(i, 1);
        } else if (web.y < -40) {
          b.cryoWebs.splice(i, 1);
        }
      }
    }

    // ★ BESPOKE BOSS MECHANIC C: ALCHEMIST COLOSSUS RISING TOXIC ACID TIDE! ★
    if (b.tier === 2) {
      const targetAcid = b.actionState === 'acid_surge' ? 115 + b.phase * 22 : 34;
      b.acidLevel += (targetAcid - b.acidLevel) * Math.min(1, wDt * 2.5);
      if (p.y + p.r > H - b.acidLevel && p.invulnTimer <= 0 && saveStore.data.selectedClass !== 'myco') {
        this.damagePlayer(18 * (1 - stats.hazardRes), -470);
      } else if (p.y + p.r > H - b.acidLevel && saveStore.data.selectedClass === 'myco') {
        p.vy = -440;
      }
    }

    // ★ BESPOKE BOSS MECHANIC D: PRISM-SERAPH MIRROR CLONES! ★
    if (b.tier === 4 && b.phase >= 2) {
      b.clonePositions.forEach((cl, idx) => {
        if (!cl.alive) return;
        cl.y = H * 0.48 + Math.sin(this.time * 2.4 + idx * 2) * 62;
        if (idx === b.trueCloneIdx) {
          b.x += (cl.x - b.x) * Math.min(1, dt * 6);
          b.y += (cl.y - b.y) * Math.min(1, dt * 6);
        } else if (Math.hypot(p.x - cl.x, p.y - cl.y) < p.r + 42) {
          // Shatter mirror decoy for free bounce & plasma!
          cl.alive = false;
          p.vy = -stats.jumpVel * 1.2;
          rpg.addPlasma(25);
          sfx.playCrystalBreak(cl.x);
          fx.spawnParticles(cl.x, cl.y, 20, '#e879f9', 260, 4.5, 320);
          fx.spawnText(cl.x, cl.y - 30, '💎 SPEGELKLON KROSSAD!', '#e879f9', 16);
        }
      });
    }

    if (b.actionState === 'patrol') {
      if (!(b.tier === 4 && b.phase >= 2)) {
        b.targetY = H * 0.5 + Math.sin(this.time * 2.1) * 78;
        b.y += (b.targetY - b.y) * Math.min(1, dt * 3.5);
        b.x += b.vx * speedMult * wDt;
        if (b.x < SHAFT_L + 80) { b.x = SHAFT_L + 80; b.vx = Math.abs(b.vx); }
        if (b.x > SHAFT_R - 80) { b.x = SHAFT_R - 80; b.vx = -Math.abs(b.vx); }
      }

      if (b.stateTimer <= 0) {
        b.actionState = 'telegraph';
        b.stateTimer = 0.65;
        fx.spawnText(b.x, b.y - 58, '⚠ BOSS-ATTACK LADDAS! ⚠', '#fde047', 16);
      }
    } else if (b.actionState === 'telegraph') {
      if (b.stateTimer <= 0) {
        if (b.tier === 0 || b.tier === 3 || b.tier === 5) {
          b.actionState = 'charge';
          b.vx = (p.x >= b.x ? 1 : -1) * 540 * speedMult;
          b.stateTimer = 1.2;
        } else if (b.tier === 1) {
          // Cryo-Matriarch spins a new Bouncy Cryo-Web + fires Stompable Cryo-Orbs!
          b.actionState = 'laser_sweep';
          b.stateTimer = 0.85;
          if (b.cryoWebs.length < 2) {
            b.cryoWebs.push({ y: b.y + 85, x1: SHAFT_L + 70, x2: SHAFT_R - 70, hp: 3 });
          }
          for (let i = 0; i < 4 + b.phase; i++) {
            const a = (i / (4 + b.phase)) * Math.PI * 2 + this.time;
            this.fireProjectile(b.x, b.y, a, 18, 'cryo', '#67e8f9', 235 * speedMult, 0, false);
          }
          sfx.playCrystalBreak(b.x);
        } else if (b.tier === 2) {
          // Alchemist Colossus triggers Rising Acid Surge + drops floating TNT barrel!
          b.actionState = 'acid_surge';
          b.stateTimer = 2.4;
          const tntPlat = this.spawnArenaPlatform(
            makePlatform(this.rng, W / 2 - 90, H * 0.62, 180, 'normal', this.depth)
          );
          if (tntPlat) {
            this.worldProps.push({ type: 'tnt', x: W / 2, y: tntPlat.y - 22, plat: tntPlat, broken: false, fuse: 0, lit: false });
          }
          fx.spawnText(W / 2, H - 140, '🧪 SYRAVÅG STIGER — HOPPA UPPÅT! 🧪', '#84cc16', 18);
        } else {
          b.actionState = 'laser_sweep';
          b.stateTimer = 0.85;
          const shots = 5 + b.phase * 2;
          for (let i = 0; i < shots; i++) {
            const a = (i / shots) * Math.PI * 2 + this.time;
            this.fireProjectile(b.x, b.y, a, 20, 'laser_orb', '#e879f9', 270 * speedMult, 0, false);
          }
          sfx.playExplosion(b.x, false);
        }
      }
    } else if (b.actionState === 'charge') {
      b.x += b.vx * wDt;
      if (b.x <= SHAFT_L + 70 || b.x >= SHAFT_R - 70) {
        b.x = Math.max(SHAFT_L + 70, Math.min(SHAFT_R - 70, b.x));
        b.actionState = 'stunned';
        b.stateTimer = 1.45;
        sfx.playExplosion(b.x, false);
        cam.addTrauma(0.55);
        fx.spawnText(b.x, b.y - 55, '★ FASTKILAD — KROSSA KÄRNAN! ★', '#2ef79f', 18);
      }
    } else if (b.actionState === 'stunned' || b.actionState === 'laser_sweep' || b.actionState === 'acid_surge') {
      if (b.stateTimer <= 0) {
        b.actionState = 'patrol';
        b.vx = (Math.random() < 0.5 ? -1 : 1) * (160 + b.tier * 22);
        b.stateTimer = Math.max(1.5, 2.9 - b.phase * 0.42);
      }
    }

    if (this.platforms.length < 5) {
      this.spawnArenaPlatform(
        makePlatform(
          this.rng,
          SHAFT_L + this.rng.range(40, SHAFT_W - 220),
          H + 30,
          175,
          this.rng.chance(0.45) ? 'bounce' : 'normal',
          this.depth
        )
      );
    }

    if (Math.hypot(p.x - b.x, p.y - b.y) < p.r + b.r) {
      if ((p.vy > 25 && p.y < b.y + 4) || p.meteorSlamActive || p.dashTimer > 0) {
        const resBonus = b.tier === 4 ? 1.35 : 1.0;
        const stompHit = stats.stompDmg * (rpg.hasSkill('v5') ? 2.1 : 1.45) * (p.meteorSlamActive ? 1.6 : 1.0) * resBonus;
        p.vy = -stats.jumpVel * 1.26;
        p.doubleJumpsLeft = stats.hasDoubleJump ? 1 : 0;
        p.meteorSlamActive = false;
        p.flipTimer = 0.74;
        p.flipType = 'hurricane';
        p.flipSpeed = 28;
        p.invulnTimer = Math.max(p.invulnTimer, 0.42);
        this.impulseSquish(1.44, 0.6);
        this.combo += 2;
        this.comboTimer = stats.comboDur;
        this.checkComboMilestones();
        this.addFever(24);
        rpg.addPlasma(35);
        this.hitstop = 0.058;
        cam.addTrauma(0.65);
        cam.kickZoom(1.1);
        cam.kickDir(0, 12);
        cam.flash('#2ef79f', 0.2);
        cam.chroma = 0.85;
        input.rumble(0.85, 0.7, 160);
        sfx.playStomp(this.combo + 3, true, b.x);
        fx.spawnSlash(b.x, b.y - 25, '#2ef79f', 170);
        fx.spawnShockwave(b.x, b.y - 25, '#2ef79f', 135);
        this.damageBoss(stompHit);
      } else {
        this.damagePlayer(26, -250);
        p.vx = (p.x < b.x ? -1 : 1) * 340;
      }
    }
  }

  private damageBoss(dmg: number): void {
    const b = this.activeBoss;
    if (!b) return;
    b.hp -= dmg;
    b.hurtTimer = 0.28;
    fx.spawnText(b.x + (Math.random() - 0.5) * 40, b.y - 45, `-${Math.round(dmg)}`, '#fde047', 16);
    bus.emit('boss:update', { hp: Math.max(0, b.hp), maxHp: b.maxHp, phase: b.phase });

    if (b.hp <= 0) {
      const bossAchIds = ['ach_boss1', 'ach_boss2', 'ach_boss3', 'ach_boss4', 'ach_boss5', 'ach_omega'];
      if (bossAchIds[b.tier]) achievements.unlock(bossAchIds[b.tier]);
      const wasFinalOmega = b.tier === 5;
      const bx = b.x;
      const by = b.y;
      sfx.playExplosion(bx, true);
      cam.addTrauma(1.0);
      cam.flash('#fde047', 0.36);
      cam.chroma = 1.0;
      cam.triggerShockwave(bx, by);
      input.rumble(1.0, 1.0, 500);
      this.slowMoTimer = 0.65;
      fx.spawnShockwave(bx, by, '#ffbe3b', 280);
      fx.spawnGibs(bx, by, 26, '#64748b', '#f97316');
      fx.spawnParticles(bx, by, 70, '#fde047', 430, 6.5, 420);

      const diff = storyRewards.getDifficulty();
      const shards = Math.round((12 + b.tier * 8) * rpg.getStats().sw.shardRewardMult * diff.shardMult);
      this.runShardsEarned += shards;
      saveStore.addCoreShards(shards);
      saveStore.data.highestBossCleared = Math.max(saveStore.data.highestBossCleared || 0, b.tier + 1);
      saveStore.save();
      rpg.lives += 1;
      rpg.sp += 2;
      rpg.gems += 55;
      this.score += 1800 + b.tier * 600;
      this.gainXP(180 + b.tier * 60);
      this.addFever(65);
      const bossNameKilled = b.name;
      const bossRel = rpg.grantRandomRelic();

      fx.spawnText(bx, by - 32, `👑 BOSS KROSSAD! +1 LIV, +2 SP, +${shards} Ω! 👑`, '#fde047', 21);
      this.activeBoss = null;
      bus.emit('boss:defeated', undefined);

      // Boss death also drops Gold fountain + unlocks a permanent Ripperdoc Blueprint!
      this.spawnGoldCoins(bx, by, 10 + b.tier * 3);
      const bossBp = slimeware.discoverRandomBlueprint();
      if (bossBp) {
        rpg.runBlueprintsFound.push(bossBp.name);
        saveStore.save();
      }
      if (b.tier === 0) {
        const done = saveStore.tryCompleteContract('c_boss1');
        if (done) rpg.runContractsDone.push(done);
      } else if (b.tier === 1) {
        const done = saveStore.tryCompleteContract('c_boss2');
        if (done) rpg.runContractsDone.push(done);
      }

      if (wasFinalOmega && this.endlessLoopCount === 0) {
        saveStore.data.runsPlayed++;
        saveStore.data.victories++;
        if (saveStore.data.activeHeatLevel > 0) achievements.unlock('ach_heat1');
        saveStore.data.maxHeatCleared = Math.max(saveStore.data.maxHeatCleared, saveStore.data.activeHeatLevel + 1);
        saveStore.save();
        this.mode = 'victory';
        bus.emit('screen:changed', { top: 'victory' });
      } else {
        rpg.rollRelicDraftChoices(3);
        if (bossRel) {
          bus.emit('reward:claim', {
            category: `👑 ${bossNameKilled} BESEGRAD!`,
            title: bossRel.name,
            subtitle: `BOSS-LOOT • +1 LIV • +2 SP • +55 💎 • +${shards} Ω`,
            svgHtml: getRelicSvg(bossRel, 96),
            accentColor: '#fde047',
            tier: 'iconic',
            stats: [
              { tone: 'up', text: `+1 Extra Reserv-Liv (❤), +2 DNA Skill Points & +${shards} Ω Kärnskärvor` },
              ...getRelicStatLines(bossRel),
              { tone: 'neutral', text: 'Extra 3-vals Relik-Smedja väntar också hos Ripperdoc [E]!' },
            ],
          });
        }
        bus.emit('comms:show', {
          speaker: 'RIPPER-DOC KAELEN // LABB 9',
          avatar: 'DK',
          text: `Snyggt krom-arbete Vex! +${shards} Kärnskärvor & en ny Synergi-Relik redo i Relik-Smedjan!`,
          dur: 5.5,
          tone: 'kaelen',
        });
      }
      bus.emit('hud:dirty', undefined);
    }
  }

  private updateProjectilesAndPickups(dt: number, wDt: number, stats: ReturnType<typeof rpg.getStats>): void {
    const p = this.player;
    const jumpHeld = input.isHeld('jump');

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pj = this.projectiles[i];
      pj.life -= pj.fromPlayer ? dt : wDt;
      if (pj.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Smart-Needle Kiroshi Homing!
      if (pj.fromPlayer && pj.kind === 'smart') {
        let targetX: number | null = null;
        let targetY: number | null = null;
        let bd = 340;
        if (this.activeBoss) {
          targetX = this.activeBoss.x;
          targetY = this.activeBoss.y;
        } else {
          for (const e of this.enemies) {
            if (!e.dead) {
              const d = Math.hypot(e.x - pj.x, e.y - pj.y);
              if (d < bd) {
                bd = d;
                targetX = e.x;
                targetY = e.y;
              }
            }
          }
        }
        if (targetX !== null && targetY !== null) {
          const desired = Math.atan2(targetY - pj.y, targetX - pj.x);
          const cur = Math.atan2(pj.vy, pj.vx);
          let diff = desired - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const nextA = cur + Math.max(-11 * dt, Math.min(11 * dt, diff));
          const sp = Math.hypot(pj.vx, pj.vy);
          pj.vx = Math.cos(nextA) * sp;
          pj.vy = Math.sin(nextA) * sp;
        }
      }

      // Graviton Black-Hole Vortex Suction!
      if (pj.fromPlayer && pj.kind === 'graviton') {
        pj.vx *= Math.pow(0.94, dt * 60);
        pj.vy *= Math.pow(0.94, dt * 60);
        for (const e of this.enemies) {
          if (!e.dead && Math.hypot(e.x - pj.x, e.y - pj.y) < 190) {
            e.x += (pj.x - e.x) * 4.5 * dt;
            e.y += (pj.y - e.y) * 4.5 * dt;
            e.hp -= pj.dmg * 0.8 * dt;
            if (e.hp <= 0) this.killEnemy(e, false);
          }
        }
        for (const pr of this.worldProps) {
          if (!pr.broken && pr.type === 'tnt' && Math.hypot(pr.x - pj.x, pr.y - pj.y) < 180) {
            pr.x += (pj.x - pr.x) * 4 * dt;
            pr.lit = true;
            pr.fuse = Math.min(pr.fuse || 0.3, 0.3);
          }
        }
      }

      const stepDt = pj.fromPlayer ? dt : wDt;
      pj.x += pj.vx * stepDt;
      pj.y += pj.vy * stepDt;

      // Wall bounce or secret wall crack!
      if (pj.x < SHAFT_L + pj.r || pj.x > SHAFT_R - pj.r) {
        if (pj.fromPlayer) this.tryCrackSecretWall(pj.x < W / 2 ? 'L' : 'R', pj.y);
        if (pj.bounces > 0) {
          pj.bounces--;
          pj.vx *= -1;
          pj.x = Math.max(SHAFT_L + pj.r, Math.min(SHAFT_R - pj.r, pj.x));
        } else {
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      if (pj.fromPlayer) {
        let hit = false;
        for (const e of this.enemies) {
          if (!e.dead && Math.hypot(e.x - pj.x, e.y - pj.y) < e.r + pj.r + 4) {
            // Riot Mech blocks front pellets unless Graviton/Saw/flanked!
            if (e.type === 'mech' && pj.kind === 'pellet' && Math.sign(pj.vx) !== Math.sign(e.vx)) {
              sfx.playArmorClang(e.x);
              fx.spawnParticles(pj.x, pj.y, 6, '#38e8ff', 165, 2.8, 220);
              fx.spawnText(e.x, e.y - 26, '🛡 SKÖLD!', '#38e8ff', 12);
              hit = true;
              break;
            }
            const wasHighDmg = pj.dmg >= stats.weaponDmg * 1.45;
            e.hp -= pj.dmg;
            e.hurtTimer = 0.18;
            if (e.plat) {
              e.x = Math.max(e.plat.x + 18, Math.min(e.plat.x + e.plat.w - 18, e.x + Math.sign(pj.vx) * 3.5));
            } else {
              e.x += Math.sign(pj.vx) * 3.5;
            }
            const hitAng = Math.atan2(pj.vy, pj.vx);
            fx.spawnParticles(pj.x, pj.y, 6, pj.color, 180, 3.1, 250, false, hitAng, 0.9);
            if (e.hp > 0) {
              fx.spawnText(
                e.x + (Math.random() - 0.5) * 14,
                e.y - 24,
                wasHighDmg ? `⚡ -${Math.round(pj.dmg)}!` : `-${Math.round(pj.dmg)}`,
                wasHighDmg ? '#fde047' : '#f8fafc',
                wasHighDmg ? 14 : 12
              );
            }
            if (e.hp <= 0) this.killEnemy(e, false);
            if (pj.kind !== 'graviton' && pj.bounces <= 0) {
              hit = true;
              break;
            } else if (pj.bounces > 0) {
              pj.bounces--;
              pj.vy *= -1;
            }
          }
        }
        if (!hit && this.activeBoss && Math.hypot(this.activeBoss.x - pj.x, this.activeBoss.y - pj.y) < this.activeBoss.r + pj.r) {
          this.damageBoss(pj.dmg);
          if (pj.kind !== 'graviton') hit = true;
        }
        if (!hit) {
          for (const pr of this.worldProps) {
            if (!pr.broken && Math.hypot(pr.x - pj.x, pr.y - pj.y) < 24) {
              if (pr.type === 'tnt' && !pr.lit) {
                pr.lit = true;
                pr.fuse = 0.15;
                hit = true;
                break;
              } else if (pr.type === 'crate' || pr.type === 'crystal' || pr.type === 'chest_wood') {
                this.smashWorldProp(pr);
                hit = true;
                break;
              }
            }
          }
        }
        if (hit) this.projectiles.splice(i, 1);
      } else {
        // Enemy Projectile vs Player — note: Cryo-Orbs are STOMPABLE from above for aerial combos!
        const d = Math.hypot(p.x - pj.x, p.y - pj.y);
        if (d < p.r + pj.r) {
          if (pj.kind === 'cryo' && p.vy > 20 && p.y < pj.y + 8) {
            achievements.unlock('ach_icebounce');
            p.vy = -stats.jumpVel * (jumpHeld ? 1.15 : 0.9);
            p.flipTimer = 0.52;
            p.flipType = 'hurricane';
            p.flipSpeed = 24;
            this.combo++;
            this.comboTimer = stats.comboDur;
            sfx.playCrystalBreak(pj.x);
            fx.spawnParticles(pj.x, pj.y, 12, '#67e8f9', 200, 4, 300);
            fx.spawnText(pj.x, pj.y - 24, `IS-STUDS! x${this.combo}`, '#67e8f9', 16);
            this.projectiles.splice(i, 1);
          } else {
            this.damagePlayer(pj.dmg, -190);
            this.projectiles.splice(i, 1);
          }
        }
      }
    }

    // Pickups (including physical bouncing Gold Coins 🪙, Mine Keys 🗝 & Prism Laser Relic!)
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.anim += dt * 16;
      if (pk.vx !== undefined && pk.vy !== undefined) {
        pk.vy += 680 * dt;
        pk.x = Math.max(SHAFT_L + 16, Math.min(SHAFT_R - 16, pk.x + pk.vx * dt));
        pk.y += pk.vy * dt;
        pk.vx *= Math.pow(0.92, dt * 60);
        if (pk.vy > 180) {
          pk.vx = undefined;
          pk.vy = undefined;
        }
      }
      const dx = p.x - pk.x;
      const dy = p.y - pk.y;
      const d = Math.hypot(dx, dy);
      if (d < stats.magnetRange && d > 1) {
        pk.x += (dx / d) * 520 * dt;
        pk.y += (dy / d) * 520 * dt;
      }
      if (d < p.r + 22) {
        slimeware.coolOverheat(12);
        if (pk.kind === 'gold') {
          const baseGold = 1 + Math.floor(this.depth / 450);
          const earned = this.awardGold(baseGold);
          this.score += 25;
          this.gainXP(4);
          sfx.playGem(pk.x);
          fx.spawnParticles(pk.x, pk.y, 6, '#facc15', 135, 3.4, 220);
          fx.spawnText(pk.x, pk.y - 16, `+${earned} 🪙`, '#fde047', 13);
        } else if (pk.kind === 'key') {
          rpg.keys += 1;
          coach.completeIfActive('tut_key_pickup');
          sfx.playSkillUnlock();
          cam.kickZoom(1.04);
          fx.spawnShockwave(pk.x, pk.y, '#fde047', 95);
          fx.spawnParticles(pk.x, pk.y, 14, '#fde047', 200, 4.0, 180, false, null, Math.PI * 2, true);
          fx.spawnText(pk.x, pk.y - 22, '+1 🗝 GRUVNYCKEL!', '#fde047', 17);
        } else if (pk.kind === 'gem') {
          const amt = Math.max(1, Math.round(1 * stats.gemMult));
          rpg.gems += amt;
          this.score += 30 * (rpg.feverTimer > 0 ? 2 : 1);
          this.gainXP(5);
          this.addFever(5);
          rpg.addPlasma(8);
          sfx.playGem(pk.x);
          fx.spawnParticles(pk.x, pk.y, 7, '#38e8ff', 140, 3.4, 200);
          if (rpg.hasRelic('rel_prism') || stats.setPrismOverlord) {
            p.gemLaserCounter++;
            if (stats.setPrismOverlord) rpg.addPlasma(8);
            if (stats.setPrismOverlord || p.gemLaserCounter % 3 === 0) {
              this.fireChainLightning(p.x, p.y, stats.weaponDmg * 1.8);
            }
          }
        } else if (pk.kind === 'shard') {
          const amt = Math.max(1, Math.round(2 * stats.sw.shardRewardMult));
          this.runShardsEarned += amt;
          saveStore.addCoreShards(amt);
          rpg.gems += 6;
          sfx.playCrystalBreak(pk.x);
          fx.spawnText(pk.x, pk.y - 18, `+${amt} Ω KÄRNSKÄRVA!`, '#c074ff', 16);
        } else if (pk.kind === 'heal') {
          rpg.hp = Math.min(rpg.maxHp, rpg.hp + 28);
          sfx.playSkillUnlock();
          fx.spawnText(pk.x, pk.y - 16, '+28 HP', '#fb7185', 16);
        } else if (pk.kind === 'chrono') {
          p.chronoFieldTimer = 3.2;
          rpg.addPlasma(45);
          sfx.playSkillUnlock();
          fx.spawnText(pk.x, pk.y - 18, '⏱ SANDEVISTAN BOOST!', '#fbbf24', 16);
        } else if (pk.kind === 'shield') {
          p.mirrorShieldCd = 0;
          p.invulnTimer = Math.max(p.invulnTimer, 2.5);
          rpg.addPlasma(40);
          sfx.playSkillUnlock();
          fx.spawnText(pk.x, pk.y - 18, '🛡 BIO-SKÖLD OVERCHARGE!', '#e879f9', 16);
        }
        this.pickups.splice(i, 1);
        bus.emit('hud:dirty', undefined);
      } else if (pk.y < -70) {
        this.pickups.splice(i, 1);
      }
    }
  }

  private killEnemy(e: Enemy, timedFlip: boolean): void {
    if (e.dead) return;
    if (e.isHoloDummy) {
      e.hp = 9999;
      fx.spawnText(e.x, e.y - 26, 'HOLO-MÅL TRÄFFAT!', '#38e8ff', 15);
      return;
    }
    e.dead = true;
    e.deadTimer = 0.55;
    this.kills++;
    if (e.type === 'beetle') achievements.unlock('ach_beetleflip');
    if (e.elite !== 'none') {
      achievements.unlock('ach_elite');
      this.runShardsEarned += 2;
      saveStore.addCoreShards(2);
    }
    saveStore.recordKill(e.type);
    slimeware.coolOverheat(20);

    const stats = rpg.getStats();
    // 4x [Magma] SUPERNOVA Set-Bonus: Every 4th kill erupts in a thermal blast!
    if (stats.setSupernovaLava && this.kills % 4 === 0) {
      fx.spawnShockwave(e.x, e.y, '#f97316', 145);
      for (const other of this.enemies) {
        if (!other.dead && !other.isHoloDummy && Math.hypot(other.x - e.x, other.y - e.y) < 145) {
          other.hp -= stats.weaponDmg * 1.8;
        }
      }
    }
    const mult = (1 + this.combo * 0.45 + (rpg.hasSkill('e3') && timedFlip ? 0.55 : 0)) * (rpg.feverTimer > 0 ? 2 : 1);
    const pts = Math.round(75 * mult);
    this.score += pts;
    rpg.gems += Math.max(1, Math.round((e.type === 'mimic' ? 5 : timedFlip ? 2 : 1) * stats.gemMult));
    this.awardGold(e.type === 'mimic' ? 9 : e.elite !== 'none' ? 5 : timedFlip ? 2 : 1);
    if (e.type === 'mimic' || (e.elite !== 'none' && Math.random() < 0.42)) {
      this.pickups.push({ x: e.x, y: e.y - 12, kind: 'key', anim: 0, vx: (Math.random() - 0.5) * 90, vy: -220 });
    }
    const xpComboMult = 1 + Math.min(1.4, this.combo * 0.14);
    this.gainXP(Math.round(14 * xpComboMult));
    rpg.addPlasma(13);

    if (saveStore.data.selectedClass === 'volt9' && !this.player.onGround) {
      this.player.dashCdTimer *= 0.45;
    }
    if (stats.sw.wetwareKind === 'katamari') {
      this.player.katamariStacks = Math.min(8, this.player.katamariStacks + 1);
    }

    const healAmt =
      (stats.hasBloodthirst ? (timedFlip ? 11 : 5) : 0) +
      (rpg.hasRelic('rel_vamp') && timedFlip ? (rpg.feverTimer > 0 ? 14 : 8) : 0);
    if (healAmt > 0) rpg.hp = Math.min(rpg.maxHp, rpg.hp + healAmt);

    // Acid Crawler / Acid Nova Relic poison explosion!
    if (e.type === 'crawler' || rpg.hasRelic('rel_acid_nova')) {
      fx.spawnShockwave(e.x, e.y, '#84cc16', 110);
      if (rpg.hasRelic('rel_acid_nova')) {
        for (const other of this.enemies) {
          if (!other.dead && Math.hypot(other.x - e.x, other.y - e.y) < 115) {
            other.hp -= 35;
          }
        }
      }
    }

    const gc = e.type === 'beetle' ? '#38e8ff' : e.type === 'crawler' ? '#84cc16' : e.type === 'drone' ? '#f97316' : '#7f1d1d';
    fx.spawnGibs(e.x, e.y, timedFlip ? 11 : 6, gc, '#dc2626');
    fx.spawnParticles(e.x, e.y, 26, '#dc2626', 310, 5.2, 580, true);
    fx.spawnText(e.x, e.y - 12, `+${pts}`, '#fde047', 16);
    bus.emit('hud:dirty', undefined);
  }

  private detonateTNT(prop: WorldProp): void {
    prop.broken = true;
    saveStore.data.totalTntDetonated = (saveStore.data.totalTntDetonated || 0) + 1;
    saveStore.save();
    achievements.unlock('ach_tntchain');
    sfx.playExplosion(prop.x, true);
    cam.addTrauma(0.88);
    cam.kickZoom(1.1);
    cam.flash('#fb923c', 0.28);
    cam.chroma = 0.9;
    cam.triggerShockwave(prop.x, prop.y);
    input.rumble(0.95, 0.75, 240);
    this.hitstop = 0.052;
    fx.spawnShockwave(prop.x, prop.y, '#fb923c', 210);
    fx.spawnShockwave(prop.x, prop.y, '#fef08a', 135);
    fx.spawnSlash(prop.x, prop.y, '#fde047', 180);
    fx.spawnParticles(prop.x, prop.y, 44, '#f97316', 370, 6.5, 420);
    fx.spawnGibs(prop.x, prop.y, 10, '#dc2626', '#1e293b');
    fx.spawnText(prop.x, prop.y - 24, '💥 BOOM! TNT KEDJA!', '#ffbe3b', 20);

    if (prop.x < SHAFT_L + 160) this.tryCrackSecretWall('L', prop.y);
    if (prop.x > SHAFT_R - 160) this.tryCrackSecretWall('R', prop.y);

    for (const e of this.enemies) {
      if (!e.dead && Math.hypot(e.x - prop.x, e.y - prop.y) < 210) {
        this.combo += 1;
        this.comboTimer = rpg.getStats().comboDur;
        this.checkComboMilestones();
        this.addFever(12);
        this.killEnemy(e, true);
      }
    }
    if (this.activeBoss && Math.hypot(this.activeBoss.x - prop.x, this.activeBoss.y - prop.y) < 220) {
      this.damageBoss(135);
    }
    for (const o of this.worldProps) {
      if (o !== prop && !o.broken && Math.hypot(o.x - prop.x, o.y - prop.y) < 195) {
        if (o.type === 'tnt' && !o.lit) {
          o.lit = true;
          o.fuse = 0.14;
        } else if (o.type === 'crate' || o.type === 'crystal') {
          this.smashWorldProp(o);
        }
      }
    }
    const p = this.player;
    if (Math.hypot(p.x - prop.x, p.y - prop.y) < 175) {
      p.vy = -675;
      p.flipTimer = 0.68;
      p.flipType = 'hurricane';
      p.flipSpeed = 25;
      p.invulnTimer = Math.max(p.invulnTimer, 0.4);
    }
  }

  private smashWorldProp(pr: WorldProp): void {
    if (pr.broken || pr.opened) return;
    const stats = rpg.getStats();
    const diff = storyRewards.getDifficulty();
    if (stats.sw.wetwareKind === 'katamari') {
      this.player.katamariStacks = Math.min(8, this.player.katamariStacks + 1);
    }
    if (pr.type === 'crate') {
      pr.broken = true;
      sfx.playWoodBreak(pr.x);
      cam.addTrauma(0.16);
      fx.spawnGibs(pr.x, pr.y, 8, '#b45309', '#78350f');
      const g = Math.max(1, Math.round(2 * stats.gemMult));
      rpg.gems += g;
      this.score += 55;
      this.gainXP(7);
      this.addFever(5);
      rpg.addPlasma(10);
      fx.spawnText(pr.x, pr.y - 16, `+${g} 💎`, '#fde68a', 14);
    } else if (pr.type === 'crystal') {
      pr.broken = true;
      sfx.playCrystalBreak(pr.x);
      cam.addTrauma(0.15);
      fx.spawnParticles(pr.x, pr.y, 16, '#38e8ff', 210, 4.2, 420);
      fx.spawnGibs(pr.x, pr.y, 6, '#ecfeff', '#38e8ff');
      const g = Math.max(2, Math.round(3 * stats.gemMult));
      rpg.gems += g;
      this.score += 75;
      this.gainXP(10);
      this.addFever(8);
      rpg.addPlasma(15);
      slimeware.coolOverheat(16);
      fx.spawnText(pr.x, pr.y - 16, `+${g} 💎`, '#38e8ff', 14);
    } else if (pr.type === 'chest_wood') {
      // ★ ALWAYS SHOW FULL REWARD SCREEN ON EVERY CHEST (INCLUDING WOODEN CHESTS!) ★
      pr.opened = true;
      pr.openAnim = 0;
      rpg.runChestsOpened++;
      saveStore.data.totalChestsOpened = (saveStore.data.totalChestsOpened || 0) + 1;
      coach.completeIfActive('tut_chest_wood');
      sfx.playWoodBreak(pr.x);
      sfx.playGem(pr.x);
      cam.addTrauma(0.22);
      fx.spawnParticles(pr.x, pr.y - 10, 14, '#fde047', 200, 4, 240, false, null, Math.PI * 2, true);
      const bonusGold = this.awardGold(7 + Math.floor(this.depth / 220));
      const bonusGems = Math.max(3, Math.round(3 * stats.gemMult));
      const gotKey = Math.random() < 0.24;
      if (gotKey) rpg.keys += 1;
      rpg.gems += bonusGems;
      rpg.hp = Math.min(rpg.maxHp, rpg.hp + 15);
      rpg.addPlasma(22);
      saveStore.save();
      this.spawnGoldCoins(pr.x, pr.y - 14, 2);
      this.gainXP(16);
      bus.emit('reward:claim', {
        category: '🧰 GRUVANS TRÄKISTA ÖPPNAD!',
        title: gotKey ? 'Träkista med Gruvnyckel!' : 'Gruvarbetarens Guldgömma',
        subtitle: `+${bonusGold} 🪙 GULD • +${bonusGems} 💎 KRISTALLER${gotKey ? ' • +1 🗝 NYCKEL!' : ''}`,
        svgHtml: getChestSvg('wood', 96, true),
        accentColor: '#f59e0b',
        tier: gotKey ? 'epic' : 'standard',
        stats: [
          { tone: 'up', text: `+${bonusGold} 🪙 Permanent Guld till Labb 9` },
          { tone: 'up', text: `+${bonusGems} 💎 Kristaller & +15 HP Läkning` },
          ...(gotKey ? [{ tone: 'up' as const, text: '+1 🗝 Gruvnyckel hittad för Låsta Kistor!' }] : []),
        ],
      });
    } else if (pr.type === 'chest_gold' || pr.type === 'chest_cyber' || pr.type === 'chest_mythic') {
      const reqKeys = pr.type === 'chest_mythic' ? 2 : 1;
      if (rpg.keys < reqKeys) {
        if (!pr.lockNoticeCd || pr.lockNoticeCd <= 0) {
          pr.lockNoticeCd = 1.25;
          sfx.playArmorClang(pr.x);
          fx.spawnText(pr.x, pr.y - 28, `🔒 LÅST KISTA — KRÄVER ${reqKeys} 🗝 NYCKEL!`, '#fde047', 15);
        }
        return;
      }
      rpg.keys -= reqKeys;
      pr.opened = true;
      pr.openAnim = 0;
      rpg.runChestsOpened++;
      rpg.runLockedChestsOpened++;
      saveStore.data.totalChestsOpened = (saveStore.data.totalChestsOpened || 0) + 1;
      saveStore.data.totalLockedChestsOpened = (saveStore.data.totalLockedChestsOpened || 0) + 1;
      coach.completeIfActive('tut_chest_locked');
      cam.kickZoom(1.07);
      cam.triggerShockwave(pr.x, pr.y);
      const waveCol = pr.type === 'chest_mythic' ? '#e879f9' : pr.type === 'chest_cyber' ? '#38e8ff' : '#fde047';
      fx.spawnShockwave(pr.x, pr.y, waveCol, 165);
      this.spawnGoldCoins(pr.x, pr.y - 14, pr.type === 'chest_mythic' ? 5 : 3);
      this.gainXP(pr.type === 'chest_mythic' ? 55 : 32);
      this.addFever(pr.type === 'chest_mythic' ? 35 : 20);

      if (pr.type === 'chest_gold') {
        const bonusGold = this.awardGold(18 + Math.floor(this.depth / 180));
        rpg.hp = Math.min(rpg.maxHp, rpg.hp + 28);
        const rel = rpg.grantRandomRelic();
        bus.emit('reward:claim', {
          category: '🗝 KUNGLIG GULDKISTA UPPLÅST!',
          title: rel ? rel.name : 'Kunglig Guldhög',
          subtitle: `+${bonusGold} 🪙 GULD • +28 HP${rel ? ' • SYNERGI-RELIK!' : ''}`,
          svgHtml: getChestSvg('gold', 96, true),
          accentColor: '#fde047',
          tier: 'epic',
          stats: [
            { tone: 'up', text: `+${bonusGold} 🪙 Permanent Guld till Labb 9 + +28 HP Läkning` },
            ...(rel ? [{ tone: 'up' as const, text: `Relik hittad: ${rel.name}` }, ...getRelicStatLines(rel)] : []),
          ],
        });
      } else if (pr.type === 'chest_mythic') {
        const bp = slimeware.discoverRandomBlueprint();
        const shards = Math.max(8, Math.round(16 * stats.sw.shardRewardMult * diff.shardMult));
        this.runShardsEarned += shards;
        saveStore.addCoreShards(shards);
        const bonusGold = this.awardGold(42);
        const rel = rpg.grantRandomRelic();
        rpg.lives += 1;
        saveStore.save();
        if (bp) rpg.runBlueprintsFound.push(bp.name);
        bus.emit('reward:claim', {
          category: '👑 MYTISK OMEGA-KISTA UPPLÅST!',
          title: bp ? bp.name : rel ? rel.name : 'Mytisk Avgrundsskatt',
          subtitle: `+1 ❤ LIV • +${shards} Ω • +${bonusGold} 🪙${bp ? ' • NY RITNING 📜!' : ''}`,
          svgHtml: getChestSvg('mythic', 96, true),
          accentColor: '#e879f9',
          tier: 'iconic',
          stats: [
            { tone: 'up', text: `+1 Extra Reserv-Liv (❤), +${shards} Ω Skärvor & +${bonusGold} 🪙 Guld!` },
            ...(bp ? [{ tone: 'up' as const, text: `Permanent Ripperdoc-Ritning: ${bp.name}` }] : []),
            ...(rel ? getRelicStatLines(rel) : []),
          ],
        });
      } else {
        // Cyber-Vault Blueprint Chest
        const bp = slimeware.discoverRandomBlueprint();
        const shards = Math.max(5, Math.round(9 * stats.sw.shardRewardMult * diff.shardMult));
        this.runShardsEarned += shards;
        saveStore.addCoreShards(shards);
        const bonusGold = this.awardGold(22);
        saveStore.save();
        if (bp) {
          rpg.runBlueprintsFound.push(bp.name);
          bus.emit('reward:claim', {
            category: '📜 CYBER-KISTA // NY RITNING HITTAD!',
            title: bp.name,
            subtitle: `PERMANENT RITNING TILL LABB 9 • +${shards} Ω • +${bonusGold} 🪙`,
            svgHtml: getImplantSvg(bp, 96),
            accentColor: bp.color,
            tier: 'iconic',
            stats: [
              { tone: 'up', text: `Låste upp ritningen permanent hos Ripperdoc Kaelen i Labb 9!` },
              { tone: 'up', text: `+${shards} Ω Kärnskärvor & +${bonusGold} 🪙 Guld sparade` },
              ...compareImplantStats(bp),
            ],
          });
        } else {
          const rel = rpg.grantRandomRelic();
          bus.emit('reward:claim', {
            category: '💎 CYBER-VALVKISTA UPPLÅST!',
            title: rel ? rel.name : 'Omega Skärv-Valv',
            subtitle: `+${shards + 6} Ω SKÄRVOR • +${bonusGold} 🪙 GULD`,
            svgHtml: getChestSvg('cyber', 96, true),
            accentColor: '#38e8ff',
            tier: 'iconic',
            stats: [
              { tone: 'up', text: `+${shards + 6} Ω Kärnskärvor & +${bonusGold} 🪙 Guld` },
              ...(rel ? getRelicStatLines(rel) : []),
            ],
          });
          this.runShardsEarned += 6;
          saveStore.addCoreShards(6);
        }
      }
    } else if (pr.type === 'relic') {
      pr.broken = true;
      const rel = rpg.grantRandomRelic();
      sfx.playSkillUnlock();
      cam.kickZoom(1.06);
      cam.triggerShockwave(pr.x, pr.y);
      fx.spawnShockwave(pr.x, pr.y, '#fde047', 120);
      rpg.gems += 15;
      this.gainXP(80);
      this.addFever(25);
      fx.spawnText(
        pr.x,
        pr.y - 26,
        rel ? `🔮 SYNERGI-RELIK: ${rel.name.toUpperCase()}!` : 'BIO-RELIK! +30 💎',
        '#fde047',
        17
      );
      if (rel) {
        bus.emit('reward:claim', {
          category: '🔮 RELIK-KAPSEL CLAIMAD',
          title: rel.name,
          subtitle: `SYNERGI-RELIK • [${rel.tags[0]} • ${rel.tags[1]}]`,
          svgHtml: getRelicSvg(rel, 96),
          accentColor: rel.color,
          tier: 'epic',
          stats: getRelicStatLines(rel),
        });
      } else {
        rpg.gems += 15;
      }
    }
    bus.emit('hud:dirty', undefined);
  }

  public awardGold(rawBase: number): number {
    const diff = storyRewards.getDifficulty();
    const goldMult =
      (1 + saveStore.getMetaLevel('meta_gold') * 0.18) *
      (this.riskOverloadActive ? 2.0 : 1.0) *
      diff.goldMult;
    const amt = Math.max(1, Math.round(rawBase * goldMult));
    rpg.runGoldEarned += amt;
    saveStore.addGold(amt);
    return amt;
  }

  private spawnGoldCoins(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.4;
      const spd = 150 + Math.random() * 190;
      this.pickups.push({
        x,
        y,
        kind: 'gold',
        anim: Math.random() * 16,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
      });
    }
  }

  private evaluateActiveContracts(): void {
    const active = saveStore.getActiveContracts();
    for (const c of active) {
      let ok = false;
      if (c.id === 'c_depth80' && this.depth >= 80) ok = true;
      else if (c.id === 'c_kills5' && this.kills >= 5) ok = true;
      else if (c.id === 'c_chest1' && rpg.runChestsOpened >= 1) ok = true;
      else if (c.id === 'c_depth200' && this.depth >= 200) ok = true;
      else if (c.id === 'c_locked1' && rpg.runLockedChestsOpened >= 1) ok = true;
      else if (c.id === 'c_combo5' && this.combo >= 5) ok = true;
      else if (c.id === 'c_depth600' && this.depth >= 600) ok = true;
      else if (c.id === 'c_combo10' && this.combo >= 10) ok = true;
      else if (c.id === 'c_depth1350' && this.depth >= 1350) ok = true;

      if (ok) {
        const done = saveStore.tryCompleteContract(c.id);
        if (done) {
          rpg.runContractsDone.push(done);
          rpg.runGoldEarned += done.rewardGold;
          this.runShardsEarned += done.rewardShards;
          sfx.playSkillUnlock();
          fx.spawnText(
            this.player.x,
            this.player.y - 54,
            `🎯 KONTRAKT KLART: ${done.title.toUpperCase()} (+${done.rewardGold}🪙 +${done.rewardShards}Ω)!`,
            '#2ef79f',
            18
          );
          bus.emit('hud:dirty', undefined);
        }
      }
    }
  }

  private gainXP(amt: number): void {
    const diff = storyRewards.getDifficulty();
    rpg.xp += Math.round(amt * diff.xpMult * (rpg.hasSkill('v4') ? 1.35 : 1) * (rpg.feverTimer > 0 ? 1.25 : 1));
    while (rpg.xp >= rpg.xpNext) {
      rpg.xp -= rpg.xpNext;
      rpg.level++;
      rpg.xpNext = Math.round(rpg.xpNext * 1.46);
      rpg.maxHp += 6;
      rpg.hp = Math.min(rpg.maxHp, rpg.hp + 24);
      sfx.playSkillUnlock();
      cam.kickZoom(1.06);
      fx.spawnShockwave(this.player.x, this.player.y, '#2ef79f', 125);
      fx.spawnText(this.player.x, this.player.y - 40, `★ LEVEL ${rpg.level}! ★`, '#2ef79f', 19);
      // One draft per level. The UI queues them and rolls the cards when each one opens.
      bus.emit('levelup:draft', { level: rpg.level });
    }
    bus.emit('hud:dirty', undefined);
  }

  private triggerCheckpointBridge(): void {
    this.checkpointPhase = 'active_bridge';
    this.riskOverloadActive = false;
    // Dock the bridge below the last platform the player can already see, then clear what was
    // generated further down so nothing sticks through the deck.
    let above = H - 60;
    for (const pl of this.platforms) if (pl.y <= H + 60) above = Math.max(above, pl.y);
    const deckY = above + PLATFORM_CLEARANCE + 24;
    this.bridge = { y: deckY, targetY: H * 0.67, openGap: 0, triggered: false };
    this.clearWorldBelow(deckY - 70);
    this.lastSpawnY = deckY + 130;
    this.enemies = this.enemies.filter((e) => e.y < H * 0.46);
    fx.spawnText(W / 2, H * 0.46, '🏕 SÄKER UTPOST-BRO FÄLLS UT!', '#2ef79f', 22);
    bus.emit('comms:show', {
      speaker: 'DR. KAELEN // UTPOST-STATION',
      avatar: 'DK',
      text: 'Landa på utpost-bron för att rusta upp med Läkning, Gruvnycklar & Reliker innan du dyker vidare!',
      dur: 4.5,
      tone: 'kaelen',
    });
    bus.emit('hud:dirty', undefined);
  }

  private clearWorldBelow(y: number): void {
    this.platforms = this.platforms.filter((o) => o.y < y);
    this.worldProps = this.worldProps.filter((o) => o.y < y && (!o.plat || o.plat.y < y));
    this.enemies = this.enemies.filter((o) => o.y < y);
    this.pickups = this.pickups.filter((o) => o.y < y);
    this.icicles = this.icicles.filter((o) => o.y < y);
    this.lanterns = this.lanterns.filter((o) => o.ay + o.len < y);
    this.secrets = this.secrets.filter((o) => o.y + o.h < y);
  }

  /** Adds a platform mid-fight at the nearest free height. Returns null if there is no room. */
  private spawnArenaPlatform(pl: Platform): Platform | null {
    const y = findFreeY(this.platforms, pl);
    if (y === null) return null;
    pl.y = y;
    this.platforms.push(pl);
    return pl;
  }

  damagePlayer(rawAmount: number, knockY = 0, bypassMirror = false): void {
    const p = this.player;
    if (p.invulnTimer > 0 || this.mode !== 'playing') return;
    const stats = rpg.getStats();

    // Katamari Scrap-Armor absorbs 1 hit per 3 stacks!
    if (!bypassMirror && p.katamariStacks >= 3) {
      p.katamariStacks -= 3;
      p.invulnTimer = 0.9;
      sfx.playArmorClang(p.x);
      fx.spawnShockwave(p.x, p.y, '#fbbf24', 120);
      fx.spawnText(p.x, p.y - 30, '⚙ SKROTPANSAR ABSORBERADE TRÄFF!', '#fbbf24', 16);
      return;
    }

    // Reactive Mirror-Chrome Implant reflects hit every 12s!
    if (!bypassMirror && stats.sw.hasMirrorShield && p.mirrorShieldCd <= 0) {
      p.mirrorShieldCd = 12.0;
      p.invulnTimer = 1.15;
      if (knockY !== 0) p.vy = knockY;
      sfx.playExplosion(p.x, false);
      cam.addTrauma(0.5);
      cam.flash('#e879f9', 0.22);
      cam.chroma = 0.7;
      fx.spawnShockwave(p.x, p.y, '#e879f9', 170);
      fx.spawnText(p.x, p.y - 30, '🛡 SPEGEL-KROM REFLEKTERADE!', '#e879f9', 17);
      for (const e of this.enemies) {
        if (!e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 170) {
          e.hp -= 85;
          if (e.hp <= 0) this.killEnemy(e, true);
        }
      }
      return;
    }

    const amount = rawAmount * stats.sw.damageTakenMult;
    rpg.hp -= amount;
    p.invulnTimer = 1.05;
    // 4x [Krono] TIME-LORD Set-Bonus: Taking damage triggers 1.4s free Witch-Time!
    if (stats.setTimeLord) {
      p.chronoFieldTimer = Math.max(p.chronoFieldTimer, 1.4);
    }
    p.hurtAnim = 0.48;
    cam.addTrauma(0.68);
    cam.flash('#ff2a55', 0.28);
    cam.chroma = 1.0;
    input.rumble(0.85, 0.6, 210);
    this.hitstop = 0.056;
    this.combo = 0;
    this.comboMilestoneTier = 0;
    sfx.playHurt();
    this.impulseSquish(1.42, 0.62);
    fx.spawnParticles(p.x, p.y, 20, '#ff3358', 260, 5, 520, true);
    fx.spawnParticles(p.x, p.y, 14, '#2ef79f', 190, 4.2, 480, true);
    fx.spawnText(p.x, p.y - 26, `-${Math.round(amount)} HP`, '#ff3358', 17);
    if (knockY !== 0) p.vy = knockY;

    if (rpg.hp <= 0) {
      rpg.lives--;
      if (rpg.lives > 0) {
        rpg.hp = rpg.maxHp;
        slimeware.overheat = 0;
        p.invulnTimer = 2.2;
        p.y = Math.max(195, Math.min(H * 0.48, p.y));
        p.vy = -310;
        fx.spawnShockwave(p.x, p.y, '#ff3358', 140);
        fx.spawnText(p.x, p.y - 44, `RESERV-KÄRNA AKTIVERAD! (${rpg.lives} KVAR)`, '#ffbe3b', 20);
      } else {
        rpg.hp = 0;
        this.mode = 'gameover';
        sfx.isPlaying = false;
        achievements.clearSuspendedRun();
        saveStore.data.runsPlayed++;
        saveStore.recordRunStats(this.depth, this.score, this.maxCombo);
        saveStore.save();
        bus.emit('screen:changed', { top: 'gameover' });
      }
    }
    bus.emit('hud:dirty', undefined);
  }

  saveCheckpointSuspend(): void {
    achievements.saveSuspendedRun({
      seed: this.rng.seedString,
      depth: this.depth,
      score: this.score,
      kills: this.kills,
      zoneIdx: this.zoneIdx,
      nextCheckpointDepth: this.nextCheckpointDepth,
      nextBossRosterIdx: this.nextBossRosterIdx,
      level: rpg.level,
      xp: rpg.xp,
      xpNext: rpg.xpNext,
      sp: rpg.sp,
      gems: rpg.gems,
      lives: rpg.lives,
      hp: rpg.hp,
      maxHp: rpg.maxHp,
      unlockedSkills: [...rpg.unlockedSkills],
      relics: [...rpg.relics],
      equippedSlimeware: { ...slimeware.equipped },
      slimewareLevels: { ...slimeware.levels },
    });
  }

  resumeSuspendedRun(): boolean {
    const snap = achievements.loadSuspendedRun();
    if (!snap) return false;
    this.startRun(snap.seed, false);
    // startRun() built the shaft mouth. An outpost deck replaces it.
    this.platforms = [];
    this.worldProps = [];
    this.enemies = [];
    this.pickups = [];
    this.lanterns = [];
    this.icicles = [];
    this.secrets = [];
    this.depth = snap.depth;
    this.score = snap.score;
    this.displayedScore = snap.score;
    this.kills = snap.kills;
    this.zoneIdx = snap.zoneIdx;
    this.nextCheckpointDepth = snap.nextCheckpointDepth;
    this.nextBossRosterIdx = snap.nextBossRosterIdx;
    this.checkpointPhase = 'active_bridge';
    this.bridge = { y: H * 0.67, targetY: H * 0.67, openGap: 0, triggered: true };
    this.lastSpawnY = this.bridge.y + 130;
    this.player.x = W / 2;
    this.player.y = this.bridge.y - this.player.r;
    this.player.prevX = this.player.x;
    this.player.prevY = this.player.y;

    rpg.level = snap.level;
    rpg.xp = snap.xp;
    rpg.xpNext = snap.xpNext;
    rpg.sp = snap.sp;
    rpg.gems = snap.gems;
    rpg.lives = snap.lives;
    rpg.hp = snap.hp;
    rpg.maxHp = snap.maxHp;
    rpg.unlockedSkills = new Set(snap.unlockedSkills);
    rpg.relics = [...snap.relics];
    Object.assign(slimeware.equipped, snap.equippedSlimeware);
    Object.values(snap.equippedSlimeware).forEach((id) => slimeware.unlocked.add(id));
    slimeware.levels = { ...snap.slimewareLevels };

    sfx.zone = this.zoneIdx;
    bus.emit('outpost:arrived', undefined);
    bus.emit('hud:dirty', undefined);
    return true;
  }

  private spawnGooStrand(ax: number, ay: number, color: string): void {
    if (this.player.gooStrands.length > 6) this.player.gooStrands.shift();
    this.player.gooStrands.push({ ax, ay, color, life: 0.28, maxLife: 0.28 });
  }

  private buildRenderState(rx: number, ry: number): SlimeRenderState {
    const p = this.player;
    let bestE: Enemy | null = null;
    let bd = 230;
    for (const e of this.enemies) {
      if (!e.dead) {
        const d = Math.hypot(e.x - rx, e.y - ry);
        if (d < bd) {
          bd = d;
          bestE = e;
        }
      }
    }
    return {
      x: rx,
      y: ry,
      vx: p.vx,
      vy: p.vy,
      r: p.r,
      facing: p.facing,
      squishX: p.squishX,
      squishY: p.squishY,
      spinAngle: p.spinAngle,
      flipTimer: p.flipTimer,
      flipType: p.flipType,
      evolutionTier: storyRewards.computeVisualEvolutionTier(),
      pistolMk: rpg.getStats().pistolMk,
      skillGlow: rpg.feverTimer > 0 ? 1.0 : this.combo >= 4 ? Math.min(1.0, (this.combo - 3) / 12) : 0,
      wallStick: p.wallStick,
      onGround: p.onGround,
      hurtAnim: p.hurtAnim,
      invulnTimer: p.invulnTimer,
      aimAngle: p.aimAngle,
      weaponRecoil: p.weaponRecoil,
      dashTimer: p.dashTimer,
      meteorSlamActive: p.meteorSlamActive,
      chronoFieldTimer: p.chronoFieldTimer,
      feverActive: rpg.feverTimer > 0,
      combo: this.combo,
      eyeBlink: p.eyeBlink,
      mouthState: p.mouthState,
      nucleusX: p.nucleusX,
      nucleusY: p.nucleusY,
      grappleActive: p.grappleActive,
      grappleX: p.grappleX,
      grappleY: p.grappleY,
      katamariStacks: p.katamariStacks,
      mirrorShieldReady: p.mirrorShieldCd <= 0,
      nearestEnemyX: bestE ? bestE.x : null,
      nearestEnemyY: bestE ? bestE.y : null,
    };
  }

  // ================= AAA MULTI-PASS RENDERER (SCENE + SHADOWED LIGHTS + WEBGL2 BLOOM/SHADERS) =================
  render(alpha: number): void {
    const ctx = this.sceneCtx;
    const zone = ZONES[this.zoneIdx];
    const p = this.player;
    const sw = slimeware.computeStats();

    // 120Hz Smooth Render Alpha Interpolation!
    const rx = this.mode === 'playing' ? p.prevX + (p.x - p.prevX) * alpha : p.x;
    const ry = this.mode === 'playing' ? p.prevY + (p.y - p.prevY) * alpha : p.y;

    ctx.save();
    ctx.fillStyle = zone.bgTop;
    ctx.fillRect(0, 0, W, H);

    ctx.translate(W / 2 + cam.shakeX, H / 2 + cam.shakeY);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.rotate(cam.rot);
    ctx.translate(-W / 2 + cam.offX, -H / 2 + cam.offY);

    const bg = ctx.createLinearGradient(0, -80, 0, H + 80);
    bg.addColorStop(0, zone.bgTop);
    bg.addColorStop(1, zone.bgBot);
    ctx.fillStyle = bg;
    ctx.fillRect(-90, -90, W + 180, H + 180);

    // ★ LAYER 1 (FAR CAVERN VISTA 0.16x PARALLAX): Giant Subterranean Cathedral Arches & Glowing Biome Falls! ★
    const vistaOff = (this.depth * 4.2) % 360;
    for (let y = -vistaOff - 360; y < H + 360; y += 360) {
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(SHAFT_L + 170, y, 54, 360);
      ctx.fillRect(SHAFT_R - 224, y, 54, 360);
      ctx.beginPath();
      ctx.arc(W / 2, y + 180, 270, Math.PI, Math.PI * 2);
      ctx.lineWidth = 24;
      ctx.strokeStyle = 'rgba(0,0,0,0.30)';
      ctx.stroke();

      // Distant Biome Waterfall / Magma Fall / Crystal Spire!
      const fallCol =
        this.zoneIdx === 3
          ? 'rgba(249,115,22,0.13)'
          : this.zoneIdx === 2
          ? 'rgba(132,204,22,0.11)'
          : this.zoneIdx === 1
          ? 'rgba(103,232,249,0.12)'
          : 'rgba(56,232,255,0.08)';
      ctx.fillStyle = fallCol;
      ctx.fillRect(W / 2 - 22, y, 44, 360);
    }

    // ★ LAYER 2 (MID INDUSTRIAL SCAFFOLDING 0.36x PARALLAX): Rotating Giant Mine Gearwheels & Steel Trusses! ★
    const farOff = (this.depth * 9.5) % 240;
    for (let y = -farOff - 240; y < H + 260; y += 240) {
      ctx.fillStyle = 'rgba(5, 10, 18, 0.52)';
      ctx.fillRect(SHAFT_L + 82, y, 36, 240);
      ctx.fillRect(SHAFT_R - 118, y, 36, 240);
      ctx.fillRect(SHAFT_L, y + 100, SHAFT_W, 26);

      // Rotating Giant Industrial Gearwheel in Background
      const gx = y % 480 === 0 ? SHAFT_L + 150 : SHAFT_R - 150;
      ctx.save();
      ctx.translate(gx, y + 113);
      ctx.rotate(this.time * 0.45 * (gx < W / 2 ? 1 : -1));
      ctx.strokeStyle = 'rgba(148,163,184,0.12)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.stroke();
      for (let t = 0; t < 8; t++) {
        const ta = (t / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ta) * 38, Math.sin(ta) * 38);
        ctx.lineTo(Math.cos(ta) * 53, Math.sin(ta) * 53);
        ctx.stroke();
      }
      ctx.restore();

      ctx.strokeStyle = 'rgba(0,0,0,0.38)';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(SHAFT_L + 118, y + 124);
      ctx.lineTo(SHAFT_L + 190, y + 192);
      ctx.moveTo(SHAFT_R - 118, y + 124);
      ctx.lineTo(SHAFT_R - 190, y + 192);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(56,232,255,0.10)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(SHAFT_L + 260, y);
      ctx.lineTo(SHAFT_L + 260, y + 190);
      ctx.moveTo(SHAFT_R - 260, y + 30);
      ctx.lineTo(SHAFT_R - 260, y + 220);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // ★ LAYER 3: DIEGETIC SHAFT DEPTH STENCILS PAINTED ON THE CAVERN WALL EVERY 50 METERS ★
    const baseMeter = Math.floor(this.depth / 50) * 50;
    for (let dm = baseMeter - 50; dm <= baseMeter + 100; dm += 50) {
      if (dm <= 0) continue;
      const stencilY = ry + (dm - this.depth) * 26;
      if (stencilY > 40 && stencilY < H + 30) {
        ctx.save();
        ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.font = '950 22px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`— ${dm} M —`, W / 2, stencilY);
        ctx.restore();
      }
    }

    for (const m of this.bgMotes) {
      ctx.fillStyle = rpg.feverTimer > 0 ? '#fde047' : zone.accent;
      ctx.globalAlpha = m.a;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Swinging Grapple Lanterns
    for (const lt of this.lanterns) {
      const lx = lt.ax + Math.sin(lt.angle) * lt.len;
      const ly = lt.ay + Math.cos(lt.angle) * lt.len;
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(lt.ax, lt.ay);
      ctx.lineTo(lx, ly);
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(lx - 7, ly - 10, 14, 18);
      ctx.fillStyle = lt.color;
      ctx.fillRect(lx - 4.5, ly - 6, 9, 10);
    }

    const curStompTier = rpg.getStats().stompDashTier;
    for (const pl of this.platforms) {
      this.drawPlatformAAA(ctx, pl);
      // ★ STOMP-DASH BREAKABLE FLOOR VISUAL AFFORDANCE WHEN AIRBORNE ABOVE SMASHABLE DECKS! ★
      if (
        !pl.broken &&
        !p.onGround &&
        curStompTier >= 1 &&
        (pl.type === 'crumble' || pl.type === 'ice' || (pl.type === 'tipping' && curStompTier >= 2)) &&
        pl.y > ry + 12 &&
        pl.y - ry < 225 &&
        rx > pl.x - 24 &&
        rx < pl.x + pl.w + 24
      ) {
        ctx.save();
        const pulse = 0.55 + 0.45 * Math.sin(this.time * 14);
        ctx.strokeStyle = `rgba(165, 180, 252, ${(0.72 * pulse).toFixed(2)})`;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 5]);
        ctx.strokeRect(pl.x - 2, pl.y - 3, pl.w + 4, pl.h + 6);
        ctx.setLineDash([]);
        ctx.fillStyle = `rgba(199, 210, 254, ${(0.88 * pulse).toFixed(2)})`;
        ctx.font = '950 9.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('☄ STOMP-KROSS', pl.x + pl.w * 0.5, pl.y - 6);
        ctx.restore();
      }
    }

    // Falling Frost Icicles
    for (const ic of this.icicles) {
      ctx.save();
      const jx = ic.state === 'shaking' ? (Math.random() - 0.5) * 5 : 0;
      ctx.translate(ic.x + jx, ic.y);
      ctx.fillStyle = '#a5f3fc';
      ctx.beginPath();
      ctx.moveTo(-8, -14);
      ctx.lineTo(8, -14);
      ctx.lineTo(0, 20);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    for (const pr of this.worldProps) {
      ctx.save();
      ctx.translate(pr.x, pr.y);
      if (pr.type === 'tnt' && pr.lit) {
        const fl = Math.floor(this.time * 24) % 2 === 0;
        ctx.scale(fl ? 1.15 : 1.0, fl ? 1.15 : 1.0);
      }
      if (pr.type.startsWith('chest_')) {
        // Render 16-Frame Animated Treasure Chest Sprite Sheet (Idle Shimmer OR Hinged Lid Opening!)
        const tierIdx =
          pr.type === 'chest_mythic' ? 3 : pr.type === 'chest_cyber' ? 2 : pr.type === 'chest_gold' ? 1 : 0;
        const row = tierIdx * 2 + (pr.opened ? 1 : 0);
        const frame = pr.opened ? pr.openAnim || 15 : this.time * 14 + pr.x * 0.05;
        sprites.drawFrame(ctx, 'chests', row, frame, 0, -5, 66, 62);
        if (!pr.opened && (pr.type === 'chest_gold' || pr.type === 'chest_cyber' || pr.type === 'chest_mythic')) {
          const reqK = pr.type === 'chest_mythic' ? 2 : 1;
          const hasK = rpg.keys >= reqK;
          ctx.font = '950 10.5px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = hasK ? '#2ef79f' : '#fde047';
          ctx.fillText(hasK ? '🗝 ÖPPNA!' : `🔒 ${reqK} 🗝`, 0, -30 + Math.sin(this.time * 6) * 2.5);
        }
      } else if (
        pr.type === 'tnt' ||
        pr.type === 'crystal' ||
        pr.type === 'relic' ||
        pr.type === 'vent' ||
        pr.type === 'autodoc'
      ) {
        const pRow =
          pr.type === 'tnt' ? 0 : pr.type === 'crystal' ? 1 : pr.type === 'relic' ? 2 : pr.type === 'vent' ? 3 : 4;
        sprites.drawFrame(ctx, 'propsAnim', pRow, this.time * 14 + pr.x * 0.06, 0, pr.type === 'vent' ? -6 : -4, 58, 58);
      } else {
        const img = sprites.props[pr.type];
        if (img) ctx.drawImage(img, -img.width / 2, -img.height / 2);
      }
      ctx.restore();
    }

    // Physical Best-Depth Record Laser Banner in the Shaft!
    if (this.prevBestDepthAtRunStart >= 25 && !this.passedBestRecordThisRun) {
      const diffMeters = this.prevBestDepthAtRunStart - this.depth;
      const recY = ry + diffMeters * 26;
      if (recY > 40 && recY < H + 40) {
        ctx.save();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(SHAFT_L, recY);
        ctx.lineTo(SHAFT_R, recY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        rrect(ctx, SHAFT_L + 16, recY - 22, 195, 20, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.font = '950 11px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`🚩 DITT REKORD: ${this.prevBestDepthAtRunStart} m`, SHAFT_L + 24, recY - 8);
        ctx.restore();
      }
    }

    if (
      this.checkpointPhase === 'lab_intro' ||
      this.checkpointPhase === 'active_bridge' ||
      this.checkpointPhase === 'retracting'
    ) {
      this.drawCheckpointBridgeAAA(ctx);
    }

    for (const pk of this.pickups) {
      const row =
        pk.kind === 'gem'
          ? 0
          : pk.kind === 'heal'
          ? 1
          : pk.kind === 'chrono'
          ? 5
          : pk.kind === 'shield'
          ? 6
          : pk.kind === 'shard'
          ? 7
          : pk.kind === 'gold'
          ? 8
          : pk.kind === 'key'
          ? 9
          : 3;
      const sz = pk.kind === 'key' ? 48 : pk.kind === 'gold' ? 38 : 44;
      sprites.drawFrame(ctx, 'pickups', row, pk.anim, pk.x, pk.y + Math.sin(this.time * 4.5 + pk.x) * 4, sz, sz);
    }

    // Enemies + Drone Laser Sights + Hurricane Target Rings!
    for (const e of this.enemies) {
      if (e.type === 'drone' && e.telegraphTimer > 0 && !e.dead) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 51, 88, 0.78)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(SHAFT_L, e.y);
        ctx.lineTo(SHAFT_R, e.y);
        ctx.stroke();
        ctx.restore();
      }
      let row = e.dead ? 3 : e.hurtTimer > 0 ? 2 : e.attackTimer > 0 || e.telegraphTimer > 0 ? 1 : 0;
      if (e.type === 'beetle') row = e.dead ? 3 : e.hurtTimer > 0 ? 2 : e.flippedTimer > 0 ? 1 : 0;

      // Elite Affix Aura or Lab 9 Holo-Dummy Hologram!
      if (!e.dead && (e.elite !== 'none' || e.isHoloDummy)) {
        ctx.save();
        ctx.strokeStyle = e.isHoloDummy
          ? '#38e8ff'
          : e.elite === 'overclocked'
          ? '#fde047'
          : e.elite === 'vampiric'
          ? '#ff3358'
          : '#c074ff';
        ctx.lineWidth = 2.4;
        ctx.setLineDash(e.isHoloDummy ? [4, 4] : []);
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r + 9 + Math.sin(this.time * 12) * 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      sprites.drawFrame(ctx, e.type, row, e.anim, e.x, e.y, 72, 72, e.vx < 0, e.dead ? 0 : e.vx * 0.0009);

      if (!e.dead && p.vy > 55 && ry < e.y && Math.abs(rx - e.x) < 70 && e.y - ry < 142) {
        const prox = 1 - Math.min(1, (e.y - ry) / 142);
        const armoredSpikes = (e.type === 'beetle' || e.elite === 'shielded') && e.flippedTimer <= 0 && !p.meteorSlamActive;
        const vulnerableBelly = e.type === 'beetle' && e.flippedTimer > 0;
        ctx.save();
        ctx.strokeStyle = armoredSpikes
          ? '#ff3358'
          : vulnerableBelly
          ? '#2ef79f'
          : prox > 0.62
          ? '#ffbe3b'
          : 'rgba(56,232,255,0.72)';
        ctx.lineWidth = prox > 0.62 || armoredSpikes ? 3.4 : 2;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 46 - prox * 19, 0, Math.PI * 2);
        ctx.stroke();
        if (armoredSpikes || vulnerableBelly) {
          ctx.font = '950 9.5px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = armoredSpikes ? '#fda4af' : '#6ee7b7';
          ctx.fillText(armoredSpikes ? '🛡 PANSAR!' : '★ KROSSA!', e.x, e.y - 38);
        }
        ctx.restore();
      }
      if (!e.dead && e.hp < e.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(e.x - 20, e.y - 36, 40, 5);
        ctx.fillStyle = '#ff3358';
        ctx.fillRect(e.x - 20, e.y - 36, 40 * Math.max(0, e.hp / e.maxHp), 5);
      }
    }

    // Multi-Phase Biome Boss (+ Cryo-Webs, Acid Tide, Rotating Magma Laser Cross & Prism Mirror Clones!)
    if (this.activeBoss) {
      const b = this.activeBoss;

      // 1. Cryo-Matriarch Bouncy Elastic Ice Webs
      for (const web of b.cryoWebs) {
        ctx.save();
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 4;
        ctx.shadowColor = '#67e8f9';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(web.x1, web.y);
        ctx.quadraticCurveTo(W / 2, web.y + Math.sin(this.time * 12) * 6, web.x2, web.y);
        ctx.stroke();
        ctx.restore();
      }

      // 2. Vulcan-Core / Overseer-9 Rotating Magma Laser Cross
      if ((b.tier === 3 && b.phase >= 2) || (b.tier === 5 && b.phase >= 3)) {
        const beamCount = b.tier === 5 ? 2 : 4;
        ctx.save();
        for (let i = 0; i < beamCount; i++) {
          const a = b.laserAngle + (i / beamCount) * Math.PI * 2;
          ctx.strokeStyle = 'rgba(255, 51, 88, 0.82)';
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(b.x, b.y);
          ctx.lineTo(b.x + Math.cos(a) * 540, b.y + Math.sin(a) * 540);
          ctx.stroke();
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 3.5;
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. Prism-Seraph Mirror Clones
      if (b.tier === 4 && b.phase >= 2) {
        b.clonePositions.forEach((cl, idx) => {
          if (!cl.alive || idx === b.trueCloneIdx) return;
          ctx.save();
          ctx.globalAlpha = 0.48;
          sprites.drawFrame(ctx, 'boss', b.tier, b.anim, cl.x, cl.y, 152, 152, b.vx < 0);
          ctx.restore();
        });
      }

      sprites.drawFrame(
        ctx,
        'boss',
        b.tier,
        b.anim,
        b.x,
        b.y,
        b.tier === 5 ? 176 : 156,
        b.tier === 5 ? 176 : 156,
        b.vx < 0,
        b.vx * 0.0007
      );
      ctx.save();
      ctx.strokeStyle = b.actionState === 'stunned' ? '#fde047' : '#2ef79f';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(b.x, b.y - 34, 18 + Math.sin(this.time * 11) * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 4. Alchemist Colossus Rising Toxic Acid Tide
      if (b.tier === 2 && b.acidLevel > 5) {
        ctx.save();
        const ag = ctx.createLinearGradient(0, H - b.acidLevel, 0, H);
        ag.addColorStop(0, 'rgba(190, 242, 100, 0.78)');
        ag.addColorStop(0.3, 'rgba(101, 163, 13, 0.85)');
        ag.addColorStop(1, 'rgba(20, 83, 45, 0.94)');
        ctx.fillStyle = ag;
        ctx.fillRect(SHAFT_L, H - b.acidLevel, SHAFT_W, b.acidLevel + 20);
        ctx.restore();
      }
    }

    // Railgun / Blink / Chain-Lightning Beams
    for (const bm of this.beams) {
      const prog = bm.life / bm.maxLife;
      ctx.save();
      ctx.globalAlpha = prog;
      ctx.strokeStyle = bm.color;
      ctx.lineWidth = 14 * prog;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5 * prog;
      ctx.stroke();
      ctx.restore();
    }

    // Bespoke Weapon Projectiles (Spinning 16-Frame Saws, Homing Needles, Tracer Bullets & Stompable Cryo-Orbs!)
    for (const pj of this.projectiles) {
      ctx.save();
      ctx.translate(pj.x, pj.y);
      if (pj.kind === 'graviton') {
        ctx.fillStyle = '#090214';
        ctx.beginPath();
        ctx.arc(0, 0, pj.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#c074ff';
        ctx.lineWidth = 3;
        ctx.stroke();
      } else if (pj.kind === 'saw') {
        sprites.drawFrame(ctx, 'saw', 0, this.time * 42 + pj.x * 0.1, 0, 0, 26, 26);
      } else if (pj.kind === 'smart') {
        ctx.rotate(Math.atan2(pj.vy, pj.vx));
        ctx.strokeStyle = 'rgba(56, 232, 255, 0.55)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(0, 0);
        ctx.stroke();
        ctx.fillStyle = '#ecfeff';
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(-4, -3.5);
        ctx.lineTo(-4, 3.5);
        ctx.closePath();
        ctx.fill();
      } else if (pj.kind === 'pellet' && pj.fromPlayer) {
        ctx.rotate(Math.atan2(pj.vy, pj.vx));
        ctx.strokeStyle = pj.color;
        ctx.lineWidth = 3.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-13, 0);
        ctx.lineTo(3, 0);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(3, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (pj.kind === 'cryo') {
        ctx.fillStyle = '#083344';
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, pj.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ecfeff';
        ctx.beginPath();
        ctx.arc(-3, -3, pj.r * 0.35, 0, Math.PI * 2);
        ctx.fill();
        // Subtle top bounce chevron showing Cryo-Orbs are Mario-stompable!
        ctx.strokeStyle = '#a5f3fc';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-5, -pj.r - 3);
        ctx.lineTo(0, -pj.r - 7);
        ctx.lineTo(5, -pj.r - 3);
        ctx.stroke();
      } else {
        ctx.fillStyle = pj.color;
        ctx.beginPath();
        ctx.arc(0, 0, pj.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(0, 0, pj.r * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Goo Strands & Afterimages
    for (const st of p.gooStrands) {
      ctx.save();
      ctx.globalAlpha = st.life / st.maxLife;
      ctx.strokeStyle = st.color;
      ctx.lineWidth = 5.5 * (st.life / st.maxLife);
      ctx.beginPath();
      ctx.moveTo(rx, ry + 8);
      ctx.quadraticCurveTo((rx + st.ax) / 2, (ry + st.ay) / 2 + 12, st.ax, st.ay);
      ctx.stroke();
      ctx.restore();
    }
    for (const ai of p.afterimages) {
      ctx.save();
      ctx.globalAlpha = ai.alpha * 0.45;
      ctx.fillStyle = ai.color;
      ctx.beginPath();
      ctx.arc(ai.x, ai.y, p.r * 0.92, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw Mitosis Cyber-Clone + Main Translucent XPBD Soft-Body Vex (or Parasite Hijacked Mech!)
    const rState = this.buildRenderState(rx, ry);
    if (p.mitosisTimer > 0) {
      softSlime.drawSlimeBody(ctx, { ...rState, x: p.cloneX, y: p.cloneY }, sw, this.time, true);
    }
    if (p.hijackTimer > 0) {
      sprites.drawFrame(ctx, 'mech', 1, this.time * 24, rx, ry, 92, 92, p.facing < 0);
      ctx.save();
      ctx.strokeStyle = '#ff3358';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(rx, ry, 36 + Math.sin(this.time * 25) * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else {
      softSlime.drawSlimeBody(ctx, rState, sw, this.time, false);
    }

    // Zero-GC Particles, Gibs, Impact Slashes & Shockwaves
    fx.renderWorld(ctx);

    this.drawShaftWallsAndSecretsAAA(ctx);
    if (this.checkpointPhase !== 'lab_intro') {
      this.drawCeilingSpikesAAA(ctx, ry);
    }

    fx.renderTexts(ctx);
    this.drawTutorialWorldHints(ctx);
    ctx.restore();

    // Live Cyberpunk Kiroshi Crosshair Reticle (Mouse & Twin-Stick Right-Stick Aiming!)
    this.drawKiroshiAimReticle(ctx, rx, ry);

    // Speedlines & Screen Flash on Scene Buffer
    if (p.vy > 560 || p.dashTimer > 0 || rpg.feverTimer > 0) {
      ctx.save();
      ctx.strokeStyle = rpg.feverTimer > 0 ? 'rgba(253,224,71,0.18)' : 'rgba(200,245,255,0.14)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 15; i++) {
        const sx = SHAFT_L + ((i * 97 + Math.floor(this.time * 420)) % SHAFT_W);
        const sy = (i * 73 + this.time * 1150) % H;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy + 60);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (cam.flashAlpha > 0) {
      ctx.fillStyle = cam.flashColor;
      ctx.globalAlpha = cam.flashAlpha;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }

    // Low-HP Tactical Heartbeat Edge Pulse (<30% HP) — keeps center 100% clear!
    if (this.mode === 'playing' && rpg.hp > 0 && rpg.hp / rpg.maxHp < 0.3) {
      const beat = 0.5 + 0.5 * Math.sin(this.time * 9.5);
      const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.36, W / 2, H / 2, W * 0.62);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, `rgba(225, 29, 72, ${(0.12 + 0.14 * beat).toFixed(3)})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);
    }

    // PASS 2: 2D PLATFORM SHADOW PENUMBRA MAP + 16 DYNAMIC 3D NORMAL-MAPPED POINT LIGHTS!
    this.renderShadowedLightingPass(rx, ry);

    // PASS 3: PIXI.JS v8 CUSTOM DEFERRED NORMAL-MAP & POINT-LIGHT GPU COMPOSITOR!
    if (this.postFx.enabled) {
      this.postFx.present(
        this.gpuLights,
        rx + cam.offX + cam.shakeX,
        ry + cam.offY + cam.shakeY,
        p.r,
        this.time,
        cam.chroma,
        cam.glitch,
        this.zoneIdx,
        rpg.feverTimer > 0,
        p.chronoFieldTimer > 0,
        cam.waveUvX,
        cam.waveUvY,
        cam.waveProg
      );
    } else if (!this.postFx.initializing) {
      if (!this.fallbackCtx) this.fallbackCtx = this.displayCanvas.getContext('2d');
      this.fallbackCtx?.drawImage(this.sceneCanvas, 0, 0);
    }
  }

  private renderShadowedLightingPass(rx: number, ry: number): void {
    const lctx = this.lightCtx;
    const lw = this.lightCanvas.width;
    const lh = this.lightCanvas.height;

    // 1. Build Pure 2D Shadow Visibility Mask in Alpha Channel (1.0 = lit, 0.42 = platform shadow umbra)
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, lw, lh);
    lctx.fillStyle = 'rgba(255, 255, 255, 1.0)';
    lctx.fillRect(0, 0, lw, lh);

    lctx.globalCompositeOperation = 'destination-out';
    lctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    for (const pl of this.platforms) {
      if (pl.y <= ry + 10 || pl.y - ry > 320 || pl.type === 'lava') continue;
      const x1 = pl.x * 0.5;
      const x2 = (pl.x + pl.w) * 0.5;
      const py = (pl.y + pl.h) * 0.5;
      const dx1 = (x1 - rx * 0.5) * 0.72;
      const dx2 = (x2 - rx * 0.5) * 0.72;
      lctx.beginPath();
      lctx.moveTo(x1, py);
      lctx.lineTo(x2, py);
      lctx.lineTo(x2 + dx2, py + 85);
      lctx.lineTo(x1 + dx1, py + 85);
      lctx.closePath();
      lctx.fill();
    }
    lctx.globalCompositeOperation = 'source-over';

    // 2. Collect up to 16 Real-Time 3D Normal-Mapped Point Lights for PixiJS GLSL Shader!
    this.gpuLights.length = 0;
    const pushLight = (
      wx: number,
      wy: number,
      z: number,
      radius: number,
      r: number,
      g: number,
      b: number,
      intensity: number,
      isPlayerLight = false
    ) => {
      if (this.gpuLights.length >= MAX_GPU_LIGHTS) return;
      if (wy < -radius || wy > H + radius) return;
      this.gpuLights.push({
        x: wx + cam.offX + cam.shakeX,
        y: wy + cam.offY + cam.shakeY,
        z,
        radius,
        r,
        g,
        b,
        intensity,
        isPlayerLight,
      });
    };

    // Light 0: Vex's Bioluminescent Light (0 self-glow normally; scales world radius & power when playing at high combo/fever!)
    const skillGlow = rpg.feverTimer > 0 ? 1.0 : this.combo >= 4 ? Math.min(1.0, (this.combo - 3) / 12) : 0;
    if (rpg.feverTimer > 0) {
      pushLight(rx, ry, 80, 365, 1.0, 0.85, 0.25, 1.15, true);
    } else if (this.player.meteorSlamActive) {
      pushLight(rx, ry, 72, 270, 0.55, 0.58, 1.0, 0.92, true);
    } else if (skillGlow > 0.05) {
      pushLight(rx, ry, 76, 240 + skillGlow * 125, 0.18 + skillGlow * 0.45, 0.95, 0.68 + skillGlow * 0.25, 0.72 + skillGlow * 0.42, true);
    } else {
      pushLight(rx, ry, 70, 225, 0.16, 0.9, 0.62, 0.65, true);
    }

    // Ceiling Crusher Rotating Red Alarm Beacons!
    if (this.checkpointPhase !== 'lab_intro') {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 12);
      pushLight(SHAFT_L + 160, 34, 65, 210, 1.0, 0.14, 0.28, 0.55 + pulse * 0.55);
      pushLight(SHAFT_R - 160, 34, 65, 210, 1.0, 0.14, 0.28, 0.55 + (1 - pulse) * 0.55);
    }

    // Active Boss Reactor Core Light
    if (this.activeBoss) {
      pushLight(this.activeBoss.x, this.activeBoss.y - 26, 95, 280, 0.2, 1.0, 0.68, 1.05);
    }

    // Railgun / Lightning Beams
    for (const bm of this.beams) {
      pushLight((bm.x1 + bm.x2) * 0.5, (bm.y1 + bm.y2) * 0.5, 65, 240, 1.0, 0.92, 0.35, 1.15);
    }

    // Swinging Plasma Lanterns
    for (const lt of this.lanterns) {
      const lx = lt.ax + Math.sin(lt.angle) * lt.len;
      const ly = lt.ay + Math.cos(lt.angle) * lt.len;
      if (lt.color === '#38e8ff' || lt.color === '#67e8f9') {
        pushLight(lx, ly, 68, 220, 0.25, 0.9, 1.0, 0.88);
      } else if (lt.color === '#2ef79f') {
        pushLight(lx, ly, 68, 220, 0.2, 0.98, 0.62, 0.88);
      } else {
        pushLight(lx, ly, 68, 225, 1.0, 0.68, 0.22, 0.92);
      }
    }

    // Glowing Treasure Chests, Crystals, Lit TNT & Autodocs!
    for (const pr of this.worldProps) {
      if (pr.type === 'chest_mythic') pushLight(pr.x, pr.y - 10, 62, 190, 0.92, 0.45, 1.0, 0.95);
      else if (pr.type === 'chest_cyber') pushLight(pr.x, pr.y - 8, 60, 175, 0.22, 0.9, 1.0, 0.85);
      else if (pr.type === 'chest_gold') pushLight(pr.x, pr.y - 8, 60, 170, 1.0, 0.85, 0.22, 0.85);
      else if (pr.type === 'tnt' && pr.lit) pushLight(pr.x, pr.y - 10, 64, 195, 1.0, 0.38, 0.12, 1.1);
      else if (pr.type === 'crystal') pushLight(pr.x, pr.y, 55, 145, 0.22, 0.9, 1.0, 0.72);
      else if (pr.type === 'autodoc') pushLight(pr.x, pr.y, 60, 170, 0.18, 0.97, 0.62, 0.82);
    }

    // Elemental Platforms (Magma, Bounce, Acid)
    for (const pl of this.platforms) {
      if (this.gpuLights.length >= MAX_GPU_LIGHTS) break;
      if (pl.type === 'lava') pushLight(pl.x + pl.w * 0.5, pl.y, 58, 185, 1.0, 0.42, 0.1, 0.85);
      else if (pl.type === 'bounce') pushLight(pl.x + pl.w * 0.5, pl.y, 55, 150, 0.92, 0.45, 0.98, 0.72);
      else if (pl.type === 'poison') pushLight(pl.x + pl.w * 0.5, pl.y, 52, 140, 0.55, 0.9, 0.15, 0.62);
    }
  }

  private drawPlatformAAA(ctx: CanvasRenderingContext2D, pl: Platform): void {
    ctx.save();
    if (pl.type === 'moving') {
      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(pl.railMin, pl.y + pl.h / 2);
      ctx.lineTo(pl.railMax, pl.y + pl.h / 2);
      ctx.stroke();
    }
    const cx = pl.x + pl.w / 2;
    const cy = pl.y + pl.h / 2;
    ctx.translate(cx, cy);
    if (pl.angle !== 0) ctx.rotate(pl.angle);
    if (pl.type === 'crumble' && pl.crumbling) ctx.translate((Math.random() - 0.5) * 5, 0);
    if (pl.bounceSquish > 0) ctx.scale(1 + pl.bounceSquish * 0.16, 1 - pl.bounceSquish * 0.28);

    const hw = pl.w / 2;
    const hh = pl.h / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    rrect(ctx, -hw + 2, -hh + 7, pl.w, pl.h, 6);
    ctx.fill();

    if (pl.type === 'rail') {
      // Cyberpunk Magnetic Grind-Rail!
      const gr = ctx.createLinearGradient(0, -hh, 0, hh);
      gr.addColorStop(0, '#ecfeff');
      gr.addColorStop(0.35, '#0284c7');
      gr.addColorStop(1, '#0f172a');
      ctx.fillStyle = gr;
      rrect(ctx, -hw, -hh, pl.w, pl.h * 0.75, 4);
      ctx.fill();
      ctx.strokeStyle = '#38e8ff';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Animated chevrons showing speed boost!
      ctx.fillStyle = '#fde047';
      const shift = Math.floor(this.time * 90) % 28;
      for (let x = -hw + 12 + shift; x < hw - 12; x += 28) {
        ctx.fillRect(x, -4, 8, 3);
      }
    } else if (pl.type === 'lava' || pl.type === 'poison' || pl.type === 'normal') {
      ctx.save();
      rrect(ctx, -hw, -hh, pl.w, pl.h, 6);
      ctx.clip();
      const rowY = pl.type === 'lava' ? 0 : pl.type === 'poison' ? 24 : 48;
      const scroll = pl.type === 'normal' ? 0 : Math.floor(this.time * 44) % 256;
      ctx.drawImage(sprites.sheets.envFx.canvas, 0, rowY, 256, 24, -hw - scroll, -hh, 256, pl.h);
      ctx.drawImage(sprites.sheets.envFx.canvas, 0, rowY, 256, 24, -hw - scroll + 256, -hh, 256, pl.h);
      ctx.restore();
      ctx.strokeStyle = pl.type === 'lava' ? '#fde047' : pl.type === 'poison' ? '#d9f99d' : '#94a3b8';
      ctx.lineWidth = 1.8;
      rrect(ctx, -hw, -hh, pl.w, pl.h, 6);
      ctx.stroke();
    } else {
      const gr = ctx.createLinearGradient(0, -hh, 0, hh);
      if (pl.type === 'ice') {
        gr.addColorStop(0, '#ecfeff');
        gr.addColorStop(0.35, '#22d3ee');
        gr.addColorStop(1, '#155e75');
      } else if (pl.type === 'tipping') {
        gr.addColorStop(0, '#fde68a');
        gr.addColorStop(0.35, '#d97706');
        gr.addColorStop(1, '#451a03');
      } else if (pl.type === 'moving') {
        gr.addColorStop(0, '#bfdbfe');
        gr.addColorStop(0.35, '#2563eb');
        gr.addColorStop(1, '#1e1b4b');
      } else if (pl.type === 'crumble') {
        gr.addColorStop(0, '#d6d3d1');
        gr.addColorStop(0.45, '#78716c');
        gr.addColorStop(1, '#292524');
      } else {
        gr.addColorStop(0, '#f5d0fe');
        gr.addColorStop(0.4, '#c026d3');
        gr.addColorStop(1, '#4a044e');
      }
      ctx.fillStyle = gr;
      rrect(ctx, -hw, -hh, pl.w, pl.h, pl.type === 'bounce' ? 12 : 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.5;
      rrect(ctx, -hw, -hh, pl.w, pl.h, pl.type === 'bounce' ? 12 : 6);
      ctx.stroke();

      if (pl.type === 'crumble') {
        // Prominent fracture cracks so players know this platform is fragile & smashable!
        ctx.strokeStyle = pl.crumbling ? '#fb923c' : '#1c1917';
        ctx.lineWidth = 2;
        for (let cx2 = -hw + 24; cx2 < hw - 20; cx2 += 42) {
          ctx.beginPath();
          ctx.moveTo(cx2, -hh + 1);
          ctx.lineTo(cx2 - 7, 0);
          ctx.lineTo(cx2 + 5, hh - 1);
          ctx.stroke();
        }
      }

      if (pl.type === 'ice') {
        ctx.fillStyle = 'rgba(165,243,252,0.82)';
        for (const ic of pl.icicles) {
          ctx.beginPath();
          ctx.moveTo(-hw + ic.rx - 4, hh);
          ctx.lineTo(-hw + ic.rx, hh + ic.h);
          ctx.lineTo(-hw + ic.rx + 4, hh);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // Pulsing Laser Gate Emitter above platform!
    if (pl.hasLaserGate) {
      const hot = Math.sin(pl.laserPhase || 0) > 0.35;
      ctx.fillStyle = '#334155';
      ctx.fillRect(-hw + 4, -hh - 36, 8, 36);
      ctx.fillRect(hw - 12, -hh - 36, 8, 36);
      ctx.strokeStyle = hot ? '#ff3358' : 'rgba(255,51,88,0.22)';
      ctx.lineWidth = hot ? 5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(-hw + 12, -hh - 26);
      ctx.lineTo(hw - 12, -hh - 26);
      ctx.stroke();
    }

    for (const s of pl.slimeSpots) {
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.ellipse(-hw + s.rx, -hh + 1.8, s.w / 2, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-hw + s.rx - 1.6, -hh + 1, 3.2, s.drip);
    }
    for (const b of pl.bloodSpots) {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.ellipse(-hw + b.rx, -hh + 1.8, b.w / 2, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-hw + b.rx - 1.4, -hh + 1, 2.8, b.drip);
    }
    ctx.restore();
  }

  private drawCheckpointBridgeAAA(ctx: CanvasRenderingContext2D): void {
    const by = this.bridge.y;
    const hg = this.bridge.openGap / 2;
    const lw = Math.max(0, SHAFT_W / 2 - hg);
    const rx = W / 2 + hg;
    const drawLeaf = (x: number, w: number) => {
      if (w <= 2) return;
      const gr = ctx.createLinearGradient(0, by, 0, by + 30);
      gr.addColorStop(0, '#6ee7b7');
      gr.addColorStop(0.2, '#0f766e');
      gr.addColorStop(1, '#042f2e');
      ctx.fillStyle = gr;
      ctx.fillRect(x, by, w, 28);
      ctx.strokeStyle = '#99f6e4';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, by, w, 28);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      for (let sx = x + 12; sx < x + w - 14; sx += 28) ctx.fillRect(sx, by + 8, 13, 12);
    };
    drawLeaf(SHAFT_L, lw);
    drawLeaf(rx, lw);

    if (this.checkpointPhase === 'active_bridge' || this.checkpointPhase === 'lab_intro') {
      const gKey = input.glyph('interact');
      const dKey = input.glyph('retractBridge');
      ctx.save();
      if (this.checkpointPhase === 'lab_intro') {
        // Station 1: Left Wing — Holographic Gene-Mirror & Holo-Range Label
        ctx.fillStyle = 'rgba(192, 116, 255, 0.12)';
        rrect(ctx, SHAFT_L + 35, by - 88, 128, 88, 8);
        ctx.fill();
        ctx.strokeStyle = '#c074ff';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = '#e9d5ff';
        ctx.font = '950 10.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🧬 GEN-ARKIV & TROFÉER', SHAFT_L + 99, by - 56);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '800 9.5px sans-serif';
        ctx.fillText('HOLO-MÅL OVANFÖR ▲', SHAFT_L + 99, by - 36);
        ctx.fillStyle = '#ffbe3b';
        ctx.fillText(`HEAT PROTOKOLL: ${saveStore.data.activeHeatLevel}`, SHAFT_L + 99, by - 16);

        // Station 2: Shattered Cryo-Tank 09!
        ctx.fillStyle = 'rgba(56, 232, 255, 0.09)';
        rrect(ctx, W / 2 - 148, by - 142, 94, 142, 10);
        ctx.fill();
        ctx.strokeStyle = 'rgba(56, 232, 255, 0.48)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#7dd3fc';
        ctx.font = '950 11px sans-serif';
        ctx.fillText('KRYO-TANK 09', W / 2 - 101, by - 149);

        // Station 3: Pulsing Shaft 09 Drop Hatch Chevrons!
        ctx.fillStyle = 'rgba(255, 190, 59, 0.85)';
        ctx.font = '950 11px sans-serif';
        ctx.fillText(`▼ STÖRTLUCKA SCHAKT 09 [${dKey}] ▼`, W / 2, by + 46);
      }

      // Dr. Kaelen's Ripperdoc Chair Hologram!
      ctx.fillStyle = 'rgba(46,247,159,0.14)';
      rrect(ctx, W / 2 + 40, by - 78, 145, 78, 8);
      ctx.fill();
      ctx.strokeStyle = '#2ef79f';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#2ef79f';
      ctx.font = '950 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`🦿 RIPPERDOC [${gKey}]`, W / 2 + 112, by - 48);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '800 10px sans-serif';
      ctx.fillText('CYBERWARE • VAPEN • DNA', W / 2 + 112, by - 30);
      ctx.fillStyle = '#ffbe3b';
      ctx.fillText(`ÖPPNA LUCKAN [${dKey}]`, W / 2 + 112, by - 12);
      ctx.restore();
    }
  }

  private drawTutorialWorldHints(ctx: CanvasRenderingContext2D): void {
    if (this.mode !== 'playing' || !coach.activeStep) return;
    const step = coach.activeStep;
    const bob = Math.sin(this.time * 9) * 7;

    const drawHandAndArrow = (tx: number, ty: number, label: string, col: string) => {
      ctx.save();
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(tx, ty, 34 + Math.sin(this.time * 10) * 3.5, 0, Math.PI * 2);
      ctx.stroke();

      // Glowing Bouncing Arrow + Pointing Hand directly above target!
      const ay = ty - 42 + bob;
      ctx.beginPath();
      ctx.moveTo(tx, ay + 10);
      ctx.lineTo(tx - 9, ay - 2);
      ctx.lineTo(tx + 9, ay - 2);
      ctx.closePath();
      ctx.fill();

      ctx.font = '950 12px sans-serif';
      ctx.textAlign = 'center';
      const py = ay - 16;
      ctx.fillStyle = 'rgba(4, 9, 20, 0.94)';
      const tw = ctx.measureText(`👇 ${label}`).width + 20;
      rrect(ctx, tx - tw / 2, py - 15, tw, 23, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`👇 ${label}`, tx, py);
      ctx.restore();
    };

    if (step === 'tut_lab_move_jump' || step === 'tut_lab_fire_recoil') {
      const targetEnemy = this.enemies.find((e) => !e.dead && e.y > 40 && e.y < H - 40);
      if (targetEnemy) {
        drawHandAndArrow(
          targetEnemy.x,
          targetEnemy.y,
          step === 'tut_lab_move_jump' ? `HOPPA PÅ MIG [${input.glyph('jump')}]` : `SKJUT [${input.glyph('fire')}]`,
          step === 'tut_lab_move_jump' ? '#2ef79f' : '#fb923c'
        );
      }
    } else if (step === 'tut_chest_wood') {
      const ch = this.worldProps.find((p) => !p.broken && p.type === 'chest_wood' && p.y > 40 && p.y < H - 40);
      if (ch) drawHandAndArrow(ch.x, ch.y, 'ÖPPNA TRÄKISTAN (+GULD 🪙)', '#fde047');
    } else if (step === 'tut_key_pickup') {
      const ky = this.pickups.find((k) => k.kind === 'key' && k.y > 40 && k.y < H - 40);
      if (ky) drawHandAndArrow(ky.x, ky.y, 'TA GRUVNYCKELN 🗝!', '#fde047');
    } else if (step === 'tut_chest_locked') {
      const lch = this.worldProps.find(
        (p) => !p.broken && (p.type === 'chest_gold' || p.type === 'chest_cyber') && p.y > 40 && p.y < H - 40
      );
      if (lch) {
        drawHandAndArrow(
          lch.x,
          lch.y,
          rpg.keys > 0 ? 'ÖPPNA LÅST KISTA NU!' : 'KRÄVER 1 🗝 NYCKEL',
          lch.type === 'chest_cyber' ? '#38e8ff' : '#fde047'
        );
      }
    } else if (step === 'tut_shaft_beetle') {
      const bt = this.enemies.find((e) => !e.dead && e.type === 'beetle' && e.y > 60 && e.y < H - 40);
      if (bt) drawHandAndArrow(bt.x, bt.y, `PANSRAD! VÄLT MED [${input.glyph('slam')}]`, '#ffbe3b');
    } else if (step === 'tut_shaft_secret') {
      const sc = this.secrets.find((s) => !s.crackedOpen && s.y > 60 && s.y < H - 40);
      if (sc) {
        const sx = sc.side === 'L' ? SHAFT_L + 16 : SHAFT_R - 16;
        drawHandAndArrow(sx, sc.y + sc.h * 0.5, `HEMLIG VÄGG! DASHA [${input.glyph('dash')}]`, '#2ef79f');
      }
    }
  }

  private drawKiroshiAimReticle(ctx: CanvasRenderingContext2D, rx: number, ry: number): void {
    if (this.mode !== 'playing') return;
    const isMouse = input.device === 'kb' && input.mouseActive;
    const isStickAim = input.device !== 'kb' && input.hasManualAim;
    if (!isMouse && !isStickAim) return;

    const cx = isMouse ? input.mouseCanvasX : rx + Math.cos(this.player.aimAngle) * 125;
    const cy = isMouse ? input.mouseCanvasY : ry + Math.sin(this.player.aimAngle) * 125;
    const bloom = 11 + this.player.weaponRecoil * 9;
    const plasmaPct = Math.max(0, Math.min(1, rpg.plasma / rpg.maxPlasma));

    ctx.save();
    ctx.translate(cx, cy);

    // Bio-Plasma circular gauge arc around crosshair!
    ctx.strokeStyle = 'rgba(56, 232, 255, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, bloom + 5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = rpg.feverTimer > 0 ? '#fde047' : '#2ef79f';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, bloom + 5, -Math.PI / 2, -Math.PI / 2 + plasmaPct * Math.PI * 2);
    ctx.stroke();

    // 4 Rotating Kiroshi Tactical Ticks
    ctx.rotate(this.time * 1.4);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (bloom - 3), Math.sin(a) * (bloom - 3));
      ctx.lineTo(Math.cos(a) * (bloom + 3), Math.sin(a) * (bloom + 3));
      ctx.stroke();
    }

    ctx.fillStyle = '#ff3358';
    ctx.beginPath();
    ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawShaftWallsAndSecretsAAA(ctx: CanvasRenderingContext2D): void {
    const tile = sprites.wallTiles[this.zoneIdx % sprites.wallTiles.length];
    const off = (this.depth * 26) % 256;
    for (let y = -off - 256; y < H + 256; y += 256) {
      ctx.drawImage(tile, -30, y);
      ctx.save();
      ctx.translate(W + 30, y);
      ctx.scale(-1, 1);
      ctx.drawImage(tile, 0, 0);
      ctx.restore();
    }

    // Glowing Secret Fissures / Cracked Black-Market Alcoves!
    for (const sc of this.secrets) {
      const wx = sc.side === 'L' ? 6 : SHAFT_R - 4;
      ctx.save();
      if (!sc.crackedOpen) {
        ctx.strokeStyle = '#2ef79f';
        ctx.shadowColor = '#2ef79f';
        ctx.shadowBlur = 12;
        ctx.lineWidth = 3;
        const fxX = sc.side === 'L' ? SHAFT_L - 4 : SHAFT_R + 4;
        ctx.beginPath();
        ctx.moveTo(fxX, sc.y + 10);
        ctx.lineTo(fxX + (sc.side === 'L' ? -14 : 14), sc.y + 38);
        ctx.lineTo(fxX - 3, sc.y + 62);
        ctx.lineTo(fxX + (sc.side === 'L' ? -10 : 10), sc.y + 82);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#050811';
        rrect(ctx, wx, sc.y, 68, sc.h, 8);
        ctx.fill();
        ctx.strokeStyle = sc.rewardType === 'autodoc' ? '#2ef79f' : '#c074ff';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        if (!sc.used) {
          const img = sprites.props[sc.rewardType === 'autodoc' ? 'autodoc' : 'altar'];
          if (img) ctx.drawImage(img, wx + 10, sc.y + 16);
        }
      }
      ctx.restore();
    }

    for (const wd of this.wallDecals) {
      ctx.fillStyle = wd.color;
      ctx.fillRect(wd.side === 'L' ? SHAFT_L : SHAFT_R - 6, wd.y, 6, wd.h);
    }
  }

  private drawCeilingSpikesAAA(ctx: CanvasRenderingContext2D, ry: number): void {
    const danger = Math.max(0, 1 - (ry - CEIL_SPIKE_H) / 165);
    if (danger > 0) {
      const pulse = 0.72 + Math.sin(this.time * 17) * 0.28;
      const dg = ctx.createLinearGradient(0, 0, 0, 210);
      dg.addColorStop(0, `rgba(255,25,65,${danger * 0.52 * pulse})`);
      dg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = dg;
      ctx.fillRect(SHAFT_L, -40, SHAFT_W, 250);
      if (danger > 0.38) {
        ctx.save();
        ctx.font = '950 11.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = `rgba(254, 202, 202, ${(0.65 + 0.35 * pulse).toFixed(2)})`;
        ctx.fillText('⚠ VARNING: SÅGKROSSEN NÄRA — DYK NEDÅT! ⚠', W / 2, CEIL_SPIKE_H + 22);
        ctx.restore();
      }
    }

    const pump = Math.sin(this.time * 8.5) * 3.5;

    // 1. Spinning 16-Frame Industrial Circular Buzzsaws Mounted Under the Crusher Beam!
    const sawFrame = this.time * 32;
    for (let sx = SHAFT_L + 46; sx < SHAFT_R - 20; sx += 96) {
      sprites.drawFrame(ctx, 'saw', 0, sawFrame + sx * 0.1, sx, 28 + pump, 56, 56);
    }

    // 2. Heavy Armored Hydraulic Crusher Gantry + Diagonal Caution Stripes
    const bg = ctx.createLinearGradient(0, -45, 0, 26);
    bg.addColorStop(0, '#05080f');
    bg.addColorStop(0.55, '#1e293b');
    bg.addColorStop(1, '#475569');
    ctx.fillStyle = bg;
    ctx.fillRect(-70, -45, W + 140, 71);

    ctx.fillStyle = '#f59e0b';
    for (let x = SHAFT_L; x < SHAFT_R; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 6);
      ctx.lineTo(x + 16, 6);
      ctx.lineTo(x + 8, 20);
      ctx.lineTo(x - 8, 20);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Secondary Crusher Fang Teeth Between Saws
    const spikeW = 32;
    for (let x = SHAFT_L; x < SHAFT_R; x += spikeW) {
      if ((x - SHAFT_L) % 96 > 16 && (x - SHAFT_L) % 96 < 68) continue;
      const sg = ctx.createLinearGradient(x, 22, x, CEIL_SPIKE_H + pump);
      sg.addColorStop(0, '#475569');
      sg.addColorStop(0.6, '#cbd5e1');
      sg.addColorStop(1, '#991b1b');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(x, 22);
      ctx.lineTo(x + spikeW / 2, CEIL_SPIKE_H + pump);
      ctx.lineTo(x + spikeW, 22);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#090d14';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }
}
