import { W, H, SHAFT_L, SHAFT_R, SHAFT_W, CEIL_SPIKE_H, ZONES, ZONE_LORE } from '../core/Constants';
import { bus } from '../core/EventBus';
import { SeededRNG } from '../core/SeededRNG';
import { fx } from '../core/ParticlePool';
import { cam } from '../rendering/Camera2D';
import { sprites, rrect } from '../rendering/AssetFactory';
import { WebGLPostFX, GpuPointLight, MAX_GPU_LIGHTS } from '../rendering/WebGLPostFX';
import { softSlime, SlimeRenderState } from '../physics/SoftBodySlime';
import type { Mood } from '../rendering/vex/Face';
import { TIER_COLORS } from '../rendering/vex/shared';
import { letGo, stepSwing, SWING_SECONDS, throwLine } from './Swing';
import { TrickDirector, TrickResult, TrickTrigger } from './Tricks';
import { sfx } from '../audio/AudioEngine';
import { input } from '../input/InputManager';
import { slimeware } from '../slimeware/SlimewareSystem';
import { rpg, saveStore } from '../rpg/Progression';
import { storyRewards } from '../rpg/StoryAndRewards';
import { achievements } from '../platform/Achievements';
import {
  announceBossLoot,
  announceCyberChest,
  announceGoldChest,
  announceMythicChest,
  announceRelic,
  announceSecretClinic,
  announceWoodChest,
} from './RunRewards';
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

/**
 * Drops what has left the shaft without making a new list. These run every tick, and a fresh
 * array 120 times a second is garbage the browser has to stop and clean up.
 */
function prune<T>(list: T[], stays: (item: T) => boolean): void {
  let n = 0;
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    if (stays(item)) list[n++] = item;
  }
  list.length = n;
}
const platformStays = (o: Platform) => !o.broken && o.y > -120;
const lanternStays = (o: { ay: number }) => o.ay > -110;
const propStays = (o: WorldProp) => !o.broken && o.y > -110;
const secretStays = (o: { y: number; h: number }) => o.y + o.h > -100;
const decalStays = (o: { y: number }) => o.y > -80;
const icicleStays = (o: { broken?: boolean; y: number }) => !o.broken && o.y > -80 && o.y < H + 220;
const enemyStays = (o: Enemy) => (!o.dead || o.deadTimer > 0) && o.y > -130 && o.y < H + 380;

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
  public passedBestRecordThisRun = false;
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
    lineLength: 0,
    lineTarget: 0,
    swingDir: 0,
    aimAngle: Math.PI / 2,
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
    wallKicked: false,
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
    gooStrands: [] as { ax: number; ay: number; color: string; life: number; maxLife: number }[],
  };

  readonly tricks = new TrickDirector();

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
  public activeBoss: BossEntity | null = null;
  private stormAvatarTimer = 0;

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
    p.mood = null;
    p.wallTouchTimer = 0;
    p.wallKicked = false;
    this.tricks.reset();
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
        ? 'Schakt 9 är öppet'
        : overloadRisk
        ? 'Riskdyk: dubbelt guld'
        : 'Bron dras undan',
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
      fx.spawnText(this.player.x, this.player.y - 46, 'Overdrive', '#fde047', 22);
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
      fx.spawnText(p.x, p.y - 38, 'Kloner', '#2ef79f', 17);
      sfx.playSquish(1.35, 0.28, p.x);
    }
  }

  private checkComboMilestones(): void {
    const c = this.combo;
    const p = this.player;
    if (c >= 5 && this.comboMilestoneTier < 1) {
      achievements.unlock('ach_combo5');
      this.comboMilestoneTier = 1;
      this.feel('triumph', 0.9);
      rpg.gems += 15;
      rpg.addPlasma(35);
      sfx.playComboMilestone(1);
      cam.kickZoom(1.065);
      cam.triggerShockwave(p.x, p.y);
      fx.spawnShockwave(p.x, p.y, '#38e8ff', 145);
      fx.spawnParticles(p.x, p.y, 24, '#38e8ff', 320, 4.5, 220, false, null, Math.PI * 2, true);
      fx.spawnText(p.x, p.y - 52, 'x5: +15 kristaller', '#38e8ff', 19);
      bus.emit('combat:milestone', { combo: c, label: 'x5', color: '#38e8ff' });
    }
    if (c >= 10 && this.comboMilestoneTier < 2) {
      achievements.unlock('ach_combo10');
      this.comboMilestoneTier = 2;
      this.feel('triumph', 0.9);
      this.addFever(40);
      this.runShardsEarned += 3;
      saveStore.addCoreShards(3);
      sfx.playComboMilestone(2);
      cam.kickZoom(1.085);
      cam.chroma = 0.65;
      cam.triggerShockwave(p.x, p.y);
      fx.spawnShockwave(p.x, p.y, '#ffbe3b', 180);
      fx.spawnParticles(p.x, p.y, 32, '#ffbe3b', 360, 5, 240, false, null, Math.PI * 2, true);
      fx.spawnText(p.x, p.y - 54, 'x10: +3 skärvor', '#ffbe3b', 20);
      bus.emit('combat:milestone', { combo: c, label: 'x10', color: '#ffbe3b' });
    }
    if (c >= 18 && this.comboMilestoneTier < 3) {
      achievements.unlock('ach_combo18');
      this.comboMilestoneTier = 3;
      this.feel('triumph', 0.9);
      rpg.hp = Math.min(rpg.maxHp, rpg.hp + 30);
      rpg.sp += 1;
      sfx.playComboMilestone(3);
      cam.kickZoom(1.1);
      cam.chroma = 0.85;
      cam.triggerShockwave(p.x, p.y);
      fx.spawnShockwave(p.x, p.y, '#2ef79f', 210);
      fx.spawnParticles(p.x, p.y, 40, '#2ef79f', 400, 5.4, 240, false, null, Math.PI * 2, true);
      fx.spawnText(p.x, p.y - 56, 'x18: +30 HP', '#2ef79f', 21);
      bus.emit('combat:milestone', { combo: c, label: 'x18', color: '#2ef79f' });
    }
    if (c >= 25 && this.comboMilestoneTier < 4) {
      achievements.unlock('ach_combo25');
      this.comboMilestoneTier = 4;
      this.feel('triumph', 0.9);
      rpg.lives += 1;
      sfx.playComboMilestone(4);
      sfx.playFeverFanfare();
      cam.flash('#fde047', 0.32);
      cam.kickZoom(1.12);
      cam.chroma = 1.0;
      cam.triggerShockwave(p.x, p.y);
      fx.spawnShockwave(p.x, p.y, '#f0abfc', 260);
      fx.spawnParticles(p.x, p.y, 55, '#fde047', 460, 6, 260, false, null, Math.PI * 2, true);
      fx.spawnText(p.x, p.y - 60, 'x25: +1 liv', '#fde047', 23);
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
      p.animTime += dt * 16;
      p.x = W / 2 + Math.sin(this.time * 1.25) * 145;
      p.facing = Math.cos(this.time * 1.25) >= 0 ? 1 : -1;
      p.y = 285 + Math.abs(Math.sin(this.time * 3.0)) * -36;
      p.aimAngle = Math.PI * 0.5 + Math.sin(this.time * 2.2) * 0.45;
      softSlime.updateMembrane(dt, this.slimeStateAt(p.x, p.y));
      return;
    }

    if (this.mode !== 'playing') return;

    // Rolling score odometer
    if (this.displayedScore < this.score) {
      this.displayedScore += Math.ceil((this.score - this.displayedScore) * Math.min(1, dt * 14));
    }

    const stats = (this.stats = rpg.getStats());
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
        fx.spawnText(p.x, p.y - 36, 'Kortslutning', '#f0abfc', 17);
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
      fx.spawnText(p.x, p.y - 46, '+1 liv', '#ff3358', 19);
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
          fx.spawnText(W / 2, 155, ZONES[i].name, ZONES[i].accent, 23);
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
      fx.spawnText(p.x, p.y - 28, '+18 HP', '#2ef79f', 14);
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
      this.feel('stars', 1.4);
      this.awardGold(25);
      sfx.playDopamineReward('epic');
      cam.kickZoom(1.06);
      cam.triggerShockwave(p.x, p.y);
      fx.spawnShockwave(p.x, p.y, '#fde047', 190);
      fx.spawnParticles(p.x, p.y, 34, '#fde047', 340, 5, 220, false, null, Math.PI * 2, true);
      fx.spawnText(p.x, p.y - 48, 'Nytt djuprekord: +25 guld', '#fde047', 21);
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
    softSlime.updateMembrane(dt, this.slimeStateAt(p.x, p.y));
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
    prune(this.platforms, platformStays);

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
    prune(this.lanterns, lanternStays);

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
          fx.spawnText(pr.x, pr.y - 34, 'Autodoc: +30 HP, +18 kristaller', '#2ef79f', 16);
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
            fx.spawnText(pr.x, pr.y - 26, 'Tänd', '#f97316', 15);
            if (p.vy > 40) {
              p.vy = -460;
              this.trick('bounce');
            }
          }
        } else {
          this.smashWorldProp(pr);
        }
      }
    }
    prune(this.worldProps, propStays);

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
            announceSecretClinic({ shards, gold: bonusGold, gems: 18, hp: 25 });
          } else {
            const rel = rpg.grantRandomRelic();
            sfx.playSkillUnlock();
            cam.triggerShockwave(sx, sc.y + 40);
            fx.spawnShockwave(sx, sc.y + 40, '#c074ff', 150);
            if (!rel) fx.spawnText(sx, sc.y, '+40 kristaller', '#c074ff', 18);
            if (rel) {
              announceRelic(rel, 'Hemligt altare');
            } else {
              rpg.gems += 40;
            }
          }
          bus.emit('hud:dirty', undefined);
        }
      }
    }
    prune(this.secrets, secretStays);
    prune(this.wallDecals, decalStays);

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
    prune(this.icicles, icicleStays);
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
        fx.spawnText(p.x, p.y - 40, 'Utbrytning', '#ff3358', 20);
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
    if (p.grappleActive) this.swing(dt, stats, moveX);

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
        fx.spawnText(p.x, p.y - 34, 'Splitterstorm', '#fbbf24', 18);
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
          this.feel('cool', 0.9);
          fx.spawnText(p.x, p.y - 44, parried > 1 ? `Parerat x${parried}` : 'Parerat', '#fde047', 20);
        } else {
          fx.spawnText(p.x, p.y - 34, 'Tiden saktar in', '#fde047', 16);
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
        this.trick('dash');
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
          fx.spawnText(p.x, p.y - 24, 'Lås upp stomp-dash i basen', '#94a3b8', 14);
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
          fx.spawnText(p.x, p.y - 32, 'Wave-dash', '#ffbe3b', 16);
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
      } else if (
        ((p.wallStick !== 0 || p.wallStickBuffer > 0) && sw.hasIceGrip) ||
        // In good flow Vex can kick off a wall without the implant, once per time in the air.
        (this.tricks.tier >= 1 && p.wallTouchTimer > 0 && !p.wallKicked)
      ) {
        const wDir = p.wallStick !== 0 ? p.wallStick : p.wallTouchTimer > 0 ? p.wallTouch : p.lastWallDir;
        p.wallKicked = true;
        p.wallTouchTimer = 0;
        this.spawnGooStrand(p.x + wDir * p.r, p.y, '#34d399');
        p.vy = -stats.jumpVel * 0.98;
        p.vx = -wDir * stats.moveSpeed * 1.2;
        p.wallStick = 0;
        p.wallStickBuffer = 0;
        p.jumpBuffer = 0;
        p.meteorSlamActive = false;
        this.impulseSquish(0.7, 1.38);
        p.facing = -wDir;
        this.trick('wall');
        sfx.playJump(1.18, p.x);
        fx.spawnParticles(p.x, p.y, 12, '#34d399', 165, 4, 320);
      } else if (stats.hasDoubleJump && p.doubleJumpsLeft > 0) {
        p.vy = -stats.jumpVel * 0.95;
        p.doubleJumpsLeft--;
        p.jumpBuffer = 0;
        p.meteorSlamActive = false;
        this.trick('double');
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
        p.wallTouch = -1;
        p.wallTouchTimer = 0.16;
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
        p.wallTouch = 1;
        p.wallTouchTimer = 0.16;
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
                  fx.spawnText(p.x, surfY - 14, 'Kross', '#c7d2fe', 16);
                  if (stats.stompDashTier >= 3 || rpg.hasSkill('b3')) {
                    rpg.addPlasma(12);
                    rpg.gems += 3;
                    fx.spawnText(p.x, surfY + 16, '+3', '#38e8ff', 14);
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
                  fx.spawnText(p.x, surfY - 18, 'Chockvåg', '#c7d2fe', 15);
                  break;
                }
              }

              if (pl.type === 'bounce') {
                p.y = surfY - p.r;
                p.vy = -stats.jumpVel * 1.44;
                p.doubleJumpsLeft = stats.hasDoubleJump ? 1 : 0;
                p.meteorSlamActive = false;
                this.trick('bounce');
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
                this.tricks.land();
                // Coming in fast and sideways, Vex rolls and keeps the speed.
                const rolls = p.vy > 300 && Math.abs(p.vx) > 200 && this.trick('roll') !== null;
                if (rolls) p.vx *= 1.12;
                else if (p.vy > 620 && !p.mood) this.feel('strain', 0.24);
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
                      fx.spawnText(e.x, e.y - 26, 'Vält', '#38e8ff', 14);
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
      p.wallKicked = false;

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
      // Right after a hit Vex is safe for a moment, so do not print damage that never happened.
      const hurts = p.invulnTimer <= 0;
      if (hurts) sfx.playExplosion(p.x, false);
      this.damagePlayer(ceilDmg, 410);
      fx.spawnParticles(p.x, CEIL_SPIKE_H, 32, '#ff2a55', 330, 5.6, 560);
      fx.spawnParticles(p.x, CEIL_SPIKE_H + 6, 14, '#fde047', 280, 3.8, 320, false, Math.PI * 0.5, 1.3, true);
      if (hurts) fx.spawnText(p.x, CEIL_SPIKE_H + 34, 'Sågtaket', '#ff3358', 20);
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
    p.flipTimer = Math.max(0, p.flipTimer - dt);
    p.wallTouchTimer = Math.max(0, p.wallTouchTimer - dt);
    if (p.mood && (p.moodTimer -= dt) <= 0) p.mood = null;
    this.tricks.warm(this.combo);
    this.tricks.update(dt, p.onGround);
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

  /** Something happened that a move fits. Picks one, pays for it and shows its name. */
  private trick(trigger: TrickTrigger, perfect = false): TrickResult | null {
    const p = this.player;
    const res = this.tricks.start(trigger, Math.abs(p.vx) > 40 ? p.vx : p.facing, perfect);
    if (!res) return null;
    const { trick } = res;
    p.flipTimer = trick.time;
    saveStore.recordTrick(trick.id);
    this.score += res.points * (rpg.feverTimer > 0 ? 2 : 1);
    sfx.playTrick(trick.tier, perfect, p.x);
    // A stomp already says what happened where the enemy was.
    if ((trick.tier > 0 || perfect) && trigger !== 'stomp' && trigger !== 'perfect' && trigger !== 'dash') {
      // Below: Vex is on the way up and would cover it.
      fx.spawnText(p.x, p.y + 52, perfect ? `Perfekt ${trick.name.toLowerCase()}` : trick.name, TIER_COLORS[trick.tier], 14 + trick.tier * 2);
    }
    // Good movement keeps a chain alive, but never starts one.
    if (this.combo > 0) this.comboTimer = Math.min(this.stats.comboDur, this.comboTimer + 0.5 + trick.tier * 0.25);
    if (trick.tier === 3) cam.kickZoom(1.03);
    return res;
  }

  /** Shows a feeling on Vex's face for a while. */
  private feel(mood: Mood, seconds: number): void {
    this.player.mood = mood;
    this.player.moodTimer = seconds;
  }

  private swing(dt: number, stats: ReturnType<typeof rpg.getStats>, push: number): void {
    const p = this.player;
    p.grappleTimer -= dt;
    const along = stepSwing(p, dt, push);
    const out = Math.abs(p.x - p.grappleX) > Math.abs(p.y - p.grappleY) * 0.5;
    // Turning around far out on the arc is time for a twirl.
    if (p.swingDir !== 0 && Math.sign(along) !== p.swingDir && out && p.y > p.grappleY) this.trick('swing');
    if (Math.abs(along) > 40) p.swingDir = Math.sign(along);

    const age = SWING_SECONDS - p.grappleTimer;
    const jump = p.jumpBuffer > 0;
    const landed = p.onGround && age > 0.3;
    if (!jump && !landed && input.isHeld('grapple') && p.grappleTimer > 0 && p.grappleY > CEIL_SPIKE_H + 14) return;

    p.grappleActive = false;
    p.jumpBuffer = 0;
    p.wallKicked = false;
    p.doubleJumpsLeft = stats.hasDoubleJump ? 1 : 0;
    const perfect = letGo(p, stats.jumpVel, stats.moveSpeed);
    p.onGround = false;
    p.coyoteTimer = 0;
    this.impulseSquish(0.7, 1.4);
    sfx.playJump(perfect ? 1.45 : 1.25, p.x);
    const res = age > 0.16 || perfect ? this.trick('release', perfect) : null;
    if (!perfect || !res) return;
    fx.spawnShockwave(p.x, p.y, TIER_COLORS[res.trick.tier], 88);
    this.feel('stars', 0.5);
    input.rumble(0.3, 0.6, 90);
    // The same throw over and over does not build a chain.
    if (this.combo > 0 && res.variety >= 1) {
      this.combo++;
      this.checkComboMilestones();
    }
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
          fx.spawnText(p.x, p.y - 36, 'Kapad', '#ff3358', 19);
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
      throwLine(p, bestX, bestY);
      p.grappleTimer = SWING_SECONDS;
      p.swingDir = 0;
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
        saveStore.saveSoon();
        achievements.unlock('ach_secret');
        const done = saveStore.tryCompleteContract('c_secret1');
        if (done) rpg.runContractsDone.push(done);
        const wx = side === 'L' ? SHAFT_L : SHAFT_R;
        sfx.playExplosion(wx, false);
        cam.addTrauma(0.5);
        fx.spawnGibs(wx, sc.y + sc.h * 0.5, 12, '#334155', '#38e8ff');
        fx.spawnText(wx + (side === 'L' ? 90 : -90), sc.y + 20, 'Lönnrum', '#38e8ff', 18);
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
          this.trick('perfect', true);
          rpg.addPlasma(40);
          sfx.playStomp(3, true, e.x);
          fx.spawnSlash(e.x, e.y, '#38e8ff', 130);
          fx.spawnText(e.x, e.y - 34, `${Math.round(stats.stompDmg * 1.7)} skada`, '#38e8ff', 16);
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
          fx.spawnText(p.x, p.y - 28, 'Dasha för att lossna', '#c074ff', 15);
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
          fx.spawnText(p.x, p.y - 36, 'Kapad', '#ff3358', 19);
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
          fx.spawnText(e.x, e.y - 32, 'Pansar: skjut eller vält den', '#38e8ff', 14);
          continue;
        }

        if (!isStomp && e.type === 'mech' && Math.sign(p.x - e.x) === Math.sign(e.vx) && !p.meteorSlamActive) {
          sfx.playArmorClang(e.x);
          p.vx = Math.sign(p.x - e.x) * 320;
          fx.spawnText(e.x, e.y - 30, 'Sköld: ta den bakifrån', '#38e8ff', 14);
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

          p.y = Math.min(p.y, e.y - e.r - p.r * 0.65);
          p.vy = -(stats.jumpVel * (e.type === 'spore' ? 1.32 : timedFlip ? 1.15 : 0.88));
          p.doubleJumpsLeft = stats.hasDoubleJump ? 1 : 0;
          p.meteorSlamActive = false;
          p.wallKicked = false;
          const move = this.trick(timedFlip ? 'perfect' : 'stomp', timedFlip);
          this.feel(timedFlip ? 'stars' : 'fierce', timedFlip ? 0.55 : 0.3);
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
            fx.spawnText(e.x, e.y - 42, `Parerat x${this.combo}`, '#fde047', 20);
          } else if (timedFlip) {
            fx.spawnShockwave(e.x, footY, '#ffbe3b', 105);
            fx.spawnText(e.x, e.y - 38, `${move ? move.trick.name : 'Perfekt'} x${this.combo}`, '#ffbe3b', 19);
          } else {
            fx.spawnShockwave(e.x, footY, '#2ef79f', 64);
            fx.spawnText(e.x, e.y - 28, `${move && move.trick.tier > 0 ? move.trick.name : 'Studs'} x${this.combo}`, '#2ef79f', 15);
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
    prune(this.enemies, enemyStays);

    // ★ 6 MULTI-PHASE BIOME BOSSES ★
    if (this.activeBoss) {
      this.updateActiveBoss(dt, wDt, stats);
    }
  }

  private spawnBiomeBoss(rosterIdx: number, endlessScale = 1.0, isEndless = false): void {
    const info = BOSS_ROSTER[rosterIdx];
    const diff = storyRewards.getDifficulty();
    const hp = Math.round(info.hp * diff.enemyHpMult * endlessScale);
    const bossName = isEndless ? `${info.name}, uppväckt` : info.name;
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
      speaker: 'Overseer-9',
      avatar: 'AI',
      text:
        rosterIdx === 5
          ? 'Jag är själva schaktet, Vex. Nu släpper jag taket.'
          : `${info.name} är vaken. Ta sikte på den lysande kärnan om du törs.`,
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
      fx.spawnText(b.x, b.y - 54, `Fas ${b.phase}`, '#ff3358', 21);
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
          this.trick('bounce');
          web.hp--;
          sfx.playJump(1.4, p.x);
          fx.spawnParticles(p.x, web.y, 12, '#a5f3fc', 180, 3.5, 250);
          fx.spawnText(p.x, web.y - 22, 'Isstuds', '#67e8f9', 15);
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
          fx.spawnText(cl.x, cl.y - 30, 'Klon krossad', '#e879f9', 16);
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
        fx.spawnText(b.x, b.y - 58, 'Laddar', '#fde047', 16);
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
          fx.spawnText(W / 2, H - 140, 'Syran stiger, håll dig högt', '#84cc16', 18);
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
        fx.spawnText(b.x, b.y - 55, 'Fastkilad: slå mot kärnan', '#2ef79f', 18);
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
        this.trick('perfect', true);
        this.feel('fierce', 0.5);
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
    fx.spawnText(b.x + (Math.random() - 0.5) * 40, b.y - 45, `${Math.round(dmg)}`, '#ffcb52', 17);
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

      fx.spawnText(bx, by - 32, `${bossNameKilled} besegrad`, '#fde047', 21);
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
        if (bossRel) announceBossLoot(bossNameKilled, bossRel, shards, bossBp);
        bus.emit('comms:show', {
          speaker: 'Dr Kaelen',
          avatar: 'DK',
          text: `Snyggt, Vex! Vid nästa utpost väntar en relik till.`,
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
              fx.spawnText(e.x, e.y - 26, 'Sköld', '#38e8ff', 12);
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
                `${Math.round(pj.dmg)}`,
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
            this.trick('bounce');
            this.combo++;
            this.comboTimer = stats.comboDur;
            sfx.playCrystalBreak(pj.x);
            fx.spawnParticles(pj.x, pj.y, 12, '#67e8f9', 200, 4, 300);
            fx.spawnText(pj.x, pj.y - 24, `Isstuds x${this.combo}`, '#67e8f9', 16);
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
          fx.spawnText(pk.x, pk.y - 16, `+${earned}`, '#fde047', 13);
        } else if (pk.kind === 'key') {
          rpg.keys += 1;
          coach.completeIfActive('tut_key_pickup');
          sfx.playSkillUnlock();
          cam.kickZoom(1.04);
          fx.spawnShockwave(pk.x, pk.y, '#fde047', 95);
          fx.spawnParticles(pk.x, pk.y, 14, '#fde047', 200, 4.0, 180, false, null, Math.PI * 2, true);
          fx.spawnText(pk.x, pk.y - 22, '+1 nyckel', '#fde047', 17);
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
          fx.spawnText(pk.x, pk.y - 18, amt > 1 ? `+${amt} skärvor` : '+1 skärva', '#c074ff', 16);
        } else if (pk.kind === 'heal') {
          rpg.hp = Math.min(rpg.maxHp, rpg.hp + 28);
          sfx.playSkillUnlock();
          fx.spawnText(pk.x, pk.y - 16, '+28 HP', '#fb7185', 16);
        } else if (pk.kind === 'chrono') {
          p.chronoFieldTimer = 3.2;
          rpg.addPlasma(45);
          sfx.playSkillUnlock();
          fx.spawnText(pk.x, pk.y - 18, 'Slowmotion', '#fbbf24', 16);
        } else if (pk.kind === 'shield') {
          p.mirrorShieldCd = 0;
          p.invulnTimer = Math.max(p.invulnTimer, 2.5);
          rpg.addPlasma(40);
          sfx.playSkillUnlock();
          fx.spawnText(pk.x, pk.y - 18, 'Sköld laddad', '#e879f9', 16);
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
      fx.spawnText(e.x, e.y - 26, 'Träff', '#38e8ff', 15);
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
    saveStore.saveSoon();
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
    fx.spawnText(prop.x, prop.y - 24, 'Kedjeexplosion', '#ffbe3b', 20);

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
      this.trick('bounce');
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
      fx.spawnText(pr.x, pr.y - 16, `+${g}`, '#fde68a', 14);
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
      fx.spawnText(pr.x, pr.y - 16, `+${g}`, '#38e8ff', 14);
    } else if (pr.type === 'chest_wood') {
      // ★ ALWAYS SHOW FULL REWARD SCREEN ON EVERY CHEST (INCLUDING WOODEN CHESTS!) ★
      pr.opened = true;
      this.feel('joy', 0.9);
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
      announceWoodChest({ gold: bonusGold, gems: bonusGems, hp: 15, key: gotKey });
    } else if (pr.type === 'chest_gold' || pr.type === 'chest_cyber' || pr.type === 'chest_mythic') {
      const reqKeys = pr.type === 'chest_mythic' ? 2 : 1;
      if (rpg.keys < reqKeys) {
        if (!pr.lockNoticeCd || pr.lockNoticeCd <= 0) {
          pr.lockNoticeCd = 1.25;
          sfx.playArmorClang(pr.x);
          fx.spawnText(pr.x, pr.y - 28, reqKeys > 1 ? `Låst: kräver ${reqKeys} nycklar` : 'Låst: kräver en nyckel', '#ffcb52', 16);
        }
        return;
      }
      rpg.keys -= reqKeys;
      pr.opened = true;
      this.feel('joy', 0.9);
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
        announceGoldChest({ gold: bonusGold, hp: 28, relic: rel });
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
        announceMythicChest({ gold: bonusGold, shards, blueprint: bp, relic: rel });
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
          announceCyberChest({ gold: bonusGold, shards, blueprint: bp, relic: null });
        } else {
          const rel = rpg.grantRandomRelic();
          announceCyberChest({ gold: bonusGold, shards: shards + 6, blueprint: null, relic: rel });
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
      if (!rel) fx.spawnText(pr.x, pr.y - 26, '+30 kristaller', '#fde047', 17);
      if (rel) {
        announceRelic(rel, 'Relikkapsel');
      } else {
        rpg.gems += 15;
      }
    }
    bus.emit('hud:dirty', undefined);
  }

  public awardGold(rawBase: number): number {
    const diff = storyRewards.getDifficulty();
    const goldMult =
      (1 + saveStore.getMetaLevel('meta_gold') * 0.18 + saveStore.getBuildingBonus('refinery') / 100) *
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
            `Kontrakt klart: ${done.title}`,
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
    const mast = 1 + saveStore.getBuildingBonus('mast') / 100;
    rpg.xp += Math.round(amt * mast * diff.xpMult * (rpg.hasSkill('v4') ? 1.35 : 1) * (rpg.feverTimer > 0 ? 1.25 : 1));
    while (rpg.xp >= rpg.xpNext) {
      rpg.xp -= rpg.xpNext;
      rpg.level++;
      rpg.xpNext = Math.round(rpg.xpNext * 1.46);
      rpg.maxHp += 6;
      rpg.hp = Math.min(rpg.maxHp, rpg.hp + 24);
      sfx.playSkillUnlock();
      cam.kickZoom(1.06);
      fx.spawnShockwave(this.player.x, this.player.y, '#2ef79f', 125);
      fx.spawnText(this.player.x, this.player.y - 40, `Nivå ${rpg.level}`, '#2ef79f', 19);
      // One draft per level. The UI queues them and rolls the cards when each one opens.
      this.feel('triumph', 1.1);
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
    fx.spawnText(W / 2, H * 0.46, 'Utpostens bro fälls ut', '#2ef79f', 22);
    bus.emit('comms:show', {
      speaker: 'Dr Kaelen',
      avatar: 'DK',
      text: 'Landa på bron. Där finns läkning, nycklar och reliker.',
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
      fx.spawnText(p.x, p.y - 30, 'Skrotet tog smällen', '#fbbf24', 16);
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
      fx.spawnText(p.x, p.y - 30, 'Reflekterat', '#e879f9', 17);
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
    this.tricks.hurt();
    this.feel('dizzy', 1.35);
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
    fx.spawnText(p.x, p.y - 26, `−${Math.round(amount)}`, '#ff3358', 17);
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
        fx.spawnText(p.x, p.y - 44, rpg.lives === 1 ? 'Reservkärna: 1 liv kvar' : `Reservkärna: ${rpg.lives} liv kvar`, '#ffbe3b', 20);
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

  /** Leave from the pause menu. A save from the last outpost, if there is one, can still be resumed. */
  abandonRun(): void {
    if (!achievements.loadSuspendedRun()) saveStore.data.runsPlayed++;
    saveStore.recordRunStats(this.depth, this.score, this.maxCombo);
    saveStore.save();
    sfx.isPlaying = false;
    this.mode = 'title';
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

  /** How strongly Vex glows from playing well, 0..1. */
  skillGlow(): number {
    if (rpg.feverTimer > 0) return 1;
    return this.combo >= 4 ? Math.min(1, (this.combo - 3) / 12) : 0;
  }

  /** Player stats as of the latest tick. Computing them walks every upgrade, so share the result. */
  stats: ReturnType<typeof rpg.getStats> = rpg.getStats();
  private evolution = { tier: 0, at: -1 };
  private slimeState = {} as SlimeRenderState;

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
    s.facing = p.facing;
    s.squishX = p.squishX;
    s.squishY = p.squishY;
    s.trick = this.tricks.current;
    s.trickT = this.tricks.progress;
    s.trickDir = this.tricks.dir;
    s.flow = this.tricks.flow / 100;
    // The look only changes between dives, so twice a second is plenty.
    if (Math.abs(this.time - this.evolution.at) > 0.5) {
      this.evolution.tier = storyRewards.computeVisualEvolutionTier();
      this.evolution.at = this.time;
    }
    s.evolutionTier = this.evolution.tier;
    s.pistolMk = this.stats.pistolMk;
    s.skillGlow = this.skillGlow();
    s.wallStick = p.wallStick;
    s.onGround = p.onGround;
    s.hurtAnim = p.hurtAnim;
    s.invulnTimer = p.invulnTimer;
    s.aimAngle = p.aimAngle;
    s.weaponRecoil = p.weaponRecoil;
    s.dashTimer = p.dashTimer;
    s.meteorSlamActive = p.meteorSlamActive;
    s.chronoFieldTimer = p.chronoFieldTimer;
    s.feverActive = rpg.feverTimer > 0;
    s.combo = this.combo;
    s.mood = p.mood;
    s.hp = rpg.hp / rpg.maxHp;
    s.firing = p.weaponRecoil > 0.05 || p.fireCdTimer > 0;
    s.sick = p.onGround && p.groundPlat?.type === 'poison' && s.species !== 'myco';
    s.nucleusX = p.nucleusX;
    s.nucleusY = p.nucleusY;
    s.grappleActive = p.grappleActive;
    s.grappleX = p.grappleX;
    s.grappleY = p.grappleY;
    s.katamariStacks = p.katamariStacks;
    s.mirrorShieldReady = p.mirrorShieldCd <= 0;
    s.nearestEnemyX = bestE ? bestE.x : null;
    s.nearestEnemyY = bestE ? bestE.y : null;
    s.species = saveStore.data.selectedClass;
    return s;
  }
}
