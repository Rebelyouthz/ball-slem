import { sfx } from '../../audio/AudioEngine';
import { CLEAR_H, H, SHAFT_L, SHAFT_R, SHAFT_W, W } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { input } from '../../input/InputManager';
import { achievements } from '../../platform/Achievements';
import { cam } from '../../rendering/Camera2D';
import { rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import { storyRewards } from '../../rpg/StoryAndRewards';
import { slimeware } from '../../slimeware/SlimewareSystem';
import { makePlatform } from '../../world/ChunkGenerator';
import { BOSS_ROSTER, BossEntity, Platform } from '../../world/Entities';
import { findFreeY } from '../../world/PlatformLayout';
import type { GameSimulation } from '../GameSimulation';
import { announceBossLoot } from '../RunRewards';
import { damagePlayer } from './Damage';
import { feel, impulseSquish, trick } from './Moves';
import { addFever, checkComboMilestones, gainXP, spawnGoldCoins } from './Rewards';
import type { Stats } from './Types';
import { fireProjectile } from './Weapons';

export function spawnBiomeBoss(sim: GameSimulation, rosterIdx: number, endlessScale = 1.0, isEndless = false): void {
  const info = BOSS_ROSTER[rosterIdx];
  const diff = storyRewards.getDifficulty();
  const hp = Math.round(info.hp * diff.enemyHpMult * endlessScale);
  const bossName = isEndless ? `${info.name}, uppväckt` : info.name;
  sim.activeBoss = {
    tier: rosterIdx,
    name: bossName,
    x: W / 2,
    y: H + 90,
    targetY: CLEAR_H * 0.52,
    vx: 155 + rosterIdx * 24,
    vy: 0,
    r: rosterIdx === 5 ? 56 : 48,
    hp,
    maxHp: hp,
    phase: 1,
    actionState: 'patrol',
    stateTimer: 3.0,
    hurtTimer: 0,
    dying: 0,
    laserAngle: 0,
    acidLevel: 0,
    trueCloneIdx: 1,
    clonePositions: [
      { x: SHAFT_L + SHAFT_W * 0.17, y: CLEAR_H * 0.48, alive: false },
      { x: W / 2, y: CLEAR_H * 0.48, alive: true },
      { x: SHAFT_R - SHAFT_W * 0.17, y: CLEAR_H * 0.48, alive: false },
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

export function updateActiveBoss(sim: GameSimulation, dt: number, wDt: number, stats: Stats): void {
  const b = sim.activeBoss!;
  const p = sim.player;
  b.fromX = b.x;
  b.fromY = b.y;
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
    spawnArenaPlatform(sim, makePlatform(sim.rng, W / 2 - 110, H + 40, 220, 'bounce', sim.depth));

    // Dr. Kaelen drops emergency Bio-Heal & TNT support during Final Boss Overseer-9 Omega.
    if (b.tier === 5) {
      sim.pickups.push({ x: W / 2, y: p.y - 90, kind: 'heal', anim: 0 });
      rpg.addPlasma(60);
    }
    // Prism-Seraph activates 3 Mirror Bodies on Phase 2 & 3.
    if (b.tier === 4) {
      b.trueCloneIdx = sim.rng.int(0, 2);
      b.clonePositions = [
        { x: SHAFT_L + SHAFT_W * 0.185, y: CLEAR_H * 0.45, alive: true },
        { x: W / 2, y: CLEAR_H * 0.52, alive: true },
        { x: SHAFT_R - SHAFT_W * 0.185, y: CLEAR_H * 0.45, alive: true },
      ];
    }
    bus.emit('boss:update', { hp: b.hp, maxHp: b.maxHp, phase: b.phase });
  }

  b.stateTimer -= wDt;
  const speedMult = 1 + (b.phase - 1) * 0.26;

  // Vulkansmeden and Overseer-9: four turning beams.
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
          damagePlayer(sim, 20 * (1 - stats.hazardRes), -240);
        }
      }
    }
  }

  // Kryomatriarken: nets of ice that throw Vex back up.
  if (b.tier === 1) {
    for (let i = b.cryoWebs.length - 1; i >= 0; i--) {
      const web = b.cryoWebs[i];
      web.y -= sim.scrollSpeed * 0.4 * wDt;
      if (p.vy > 0 && p.x > web.x1 && p.x < web.x2 && Math.abs(p.y + p.r - web.y) < 16) {
        p.vy = -stats.jumpVel * 1.48;
        p.doubleJumpsLeft = stats.hasDoubleJump ? 1 : 0;
        trick(sim, 'bounce');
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

  // Alkemistkolossen: the acid rises.
  if (b.tier === 2) {
    // Measured from the lower edge, so it rises as far above the thumbs as it does on a lying screen.
    const targetAcid = (H - CLEAR_H) + (b.actionState === 'acid_surge' ? 115 + b.phase * 22 : 34);
    b.acidLevel += (targetAcid - b.acidLevel) * Math.min(1, wDt * 2.5);
    if (p.y + p.r > H - b.acidLevel && p.invulnTimer <= 0 && saveStore.data.selectedClass !== 'myco') {
      damagePlayer(sim, 18 * (1 - stats.hazardRes), -470);
    } else if (p.y + p.r > H - b.acidLevel && saveStore.data.selectedClass === 'myco') {
      p.vy = -440;
    }
  }

  // Prismaserafen: see-through copies.
  if (b.tier === 4 && b.phase >= 2) {
    b.clonePositions.forEach((cl, idx) => {
      if (!cl.alive) return;
      cl.y = CLEAR_H * 0.48 + Math.sin(sim.time * 2.4 + idx * 2) * 62;
      if (idx === b.trueCloneIdx) {
        b.x += (cl.x - b.x) * Math.min(1, dt * 6);
        b.y += (cl.y - b.y) * Math.min(1, dt * 6);
      } else if (Math.hypot(p.x - cl.x, p.y - cl.y) < p.r + 42) {
        // Shatter mirror decoy for free bounce & plasma.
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
      b.targetY = CLEAR_H * 0.5 + Math.sin(sim.time * 2.1) * 78;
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
        // Cryo-Matriarch spins a new Bouncy Cryo-Web + fires Stompable Cryo-Orbs.
        b.actionState = 'laser_sweep';
        b.stateTimer = 0.85;
        if (b.cryoWebs.length < 2) {
          b.cryoWebs.push({ y: b.y + 85, x1: SHAFT_L + 70, x2: SHAFT_R - 70, hp: 3 });
        }
        for (let i = 0; i < 4 + b.phase; i++) {
          const a = (i / (4 + b.phase)) * Math.PI * 2 + sim.time;
          fireProjectile(sim, b.x, b.y, a, 18, 'cryo', '#67e8f9', 235 * speedMult, 0, false);
        }
        sfx.playCrystalBreak(b.x);
      } else if (b.tier === 2) {
        // Alchemist Colossus triggers Rising Acid Surge + drops floating TNT barrel.
        b.actionState = 'acid_surge';
        b.stateTimer = 2.4;
        const tntPlat = spawnArenaPlatform(sim, 
          makePlatform(sim.rng, W / 2 - 90, CLEAR_H * 0.62, 180, 'normal', sim.depth)
        );
        if (tntPlat) {
          sim.worldProps.push({ type: 'tnt', x: W / 2, y: tntPlat.y - 22, plat: tntPlat, broken: false, fuse: 0, lit: false });
        }
        fx.spawnText(W / 2, CLEAR_H - 140, 'Syran stiger, håll dig högt', '#84cc16', 18);
      } else {
        b.actionState = 'laser_sweep';
        b.stateTimer = 0.85;
        const shots = 5 + b.phase * 2;
        for (let i = 0; i < shots; i++) {
          const a = (i / shots) * Math.PI * 2 + sim.time;
          fireProjectile(sim, b.x, b.y, a, 20, 'laser_orb', '#e879f9', 270 * speedMult, 0, false);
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

  if (sim.platforms.length < 5) {
    spawnArenaPlatform(sim, 
      makePlatform(
        sim.rng,
        SHAFT_L + sim.rng.range(40, SHAFT_W - 215),
        H + 30,
        175,
        sim.rng.chance(0.45) ? 'bounce' : 'normal',
        sim.depth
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
      trick(sim, 'perfect', true);
      feel(sim, 'fierce', 0.5);
      p.invulnTimer = Math.max(p.invulnTimer, 0.42);
      impulseSquish(sim, 1.44, 0.6);
      sim.combo += 2;
      sim.comboTimer = stats.comboDur;
      checkComboMilestones(sim);
      addFever(sim, 24);
      rpg.addPlasma(35);
      sim.freeze(0.07);
      cam.addTrauma(0.65);
      cam.kickZoom(1.1);
      cam.kickDir(0, 12);
      cam.flash('#2ef79f', 0.2);
      cam.chroma = 0.85;
      input.rumble(0.85, 0.7, 160);
      sfx.playStomp(sim.combo + 3, true, b.x);
      fx.spawnSlash(b.x, b.y - 25, '#2ef79f', 170);
      fx.spawnShockwave(b.x, b.y - 25, '#2ef79f', 135);
      damageBoss(sim, stompHit);
    } else {
      damagePlayer(sim, 26, -250);
      p.vx = (p.x < b.x ? -1 : 1) * 340;
    }
  }
}

export function damageBoss(sim: GameSimulation, dmg: number): void {
  const b = sim.activeBoss;
  if (!b) return;
  b.hp -= dmg;
  b.hurtTimer = 0.28;
  fx.spawnText(b.x + (Math.random() - 0.5) * 40, b.y - 45, `${Math.round(dmg)}`, '#ffcb52', 17);
  bus.emit('boss:update', { hp: Math.max(0, b.hp), maxHp: b.maxHp, phase: b.phase });
  if (b.hp <= 0) beatBoss(sim, b);
}

const BOSS_ACHIEVEMENTS = ['ach_boss1', 'ach_boss2', 'ach_boss3', 'ach_boss4', 'ach_boss5', 'ach_omega'];
const BOSS_CONTRACTS = ['c_boss1', 'c_boss2'];
/** How long a beaten boss burns before it blows up. */
const WRECK_TIME = 1.25;

/** The last hit. What was won is saved at once, but no card or chest covers the wreck before it has blown up. */
function beatBoss(sim: GameSimulation, b: BossEntity): void {
  sim.activeBoss = null;
  sim.wreck = b;
  b.dying = WRECK_TIME;
  b.stateTimer = 0;
  b.vx = 0;
  for (const pj of sim.projectiles) if (!pj.fromPlayer) pj.life = 0;
  sfx.playExplosion(b.x, false);
  cam.addTrauma(0.7);
  cam.flash('#fff3cf', 0.3);
  cam.chroma = 1.0;
  input.rumble(0.8, 0.8, 260);
  sim.freeze(0.11);
  sim.slowMoTimer = 0.5;
  fx.spawnShockwave(b.x, b.y, '#fff3cf', 190, 0.3);

  if (BOSS_ACHIEVEMENTS[b.tier]) achievements.unlock(BOSS_ACHIEVEMENTS[b.tier]);
  const contract = BOSS_CONTRACTS[b.tier] && saveStore.tryCompleteContract(BOSS_CONTRACTS[b.tier]);
  if (contract) rpg.runContractsDone.push(contract);

  const diff = storyRewards.getDifficulty();
  const shards = Math.round((12 + b.tier * 8) * rpg.getStats().sw.shardRewardMult * diff.shardMult);
  sim.runShardsEarned += shards;
  saveStore.addCoreShards(shards);
  saveStore.data.highestBossCleared = Math.max(saveStore.data.highestBossCleared || 0, b.tier + 1);
  const life = rpg.gainLife();
  rpg.sp += 2;
  rpg.gems += 55;
  sim.score += 1800 + b.tier * 600;
  addFever(sim, 65);
  const relic = rpg.grantRandomRelic();
  const blueprint = slimeware.discoverRandomBlueprint();
  if (blueprint) rpg.runBlueprintsFound.push(blueprint.name);
  saveStore.save();

  fx.spawnText(b.x, b.y - 32, `${b.name} besegrad`, '#fde047', 21);
  bus.emit('boss:defeated', undefined);

  bus.emit('hud:dirty', undefined);
  b.whenGone = () => {
    if (endsTheStory(sim, b)) return;
    rpg.rollRelicDraftChoices(3);
    if (relic) announceBossLoot(b.name, relic, shards, blueprint, life);
    gainXP(sim, 180 + b.tier * 60);
    bus.emit('comms:show', {
      speaker: 'Dr Kaelen',
      avatar: 'DK',
      text: 'Snyggt, Vex! Vid nästa utpost väntar en relik till.',
      dur: 5.5,
      tone: 'kaelen',
    });
  };
}

/** The overseer, the first time. After that the dive goes on for ever. */
function endsTheStory(sim: GameSimulation, b: BossEntity): boolean {
  return b.tier === 5 && sim.endlessLoopCount === 0;
}

/** Small explosions run over the hull while it sinks, then all of it goes. */
export function updateWreck(sim: GameSimulation, wDt: number): void {
  const b = sim.wreck;
  if (!b) return;
  b.fromX = b.x;
  b.fromY = b.y;
  b.dying -= wDt;
  // Nothing may hurt Vex between the win and the report.
  sim.player.invulnTimer = Math.max(sim.player.invulnTimer, 0.8);
  b.y += (20 + (WRECK_TIME - b.dying) * 60) * wDt;
  if (b.hurtTimer > 0) b.hurtTimer -= wDt;
  b.stateTimer -= wDt;
  if (b.stateTimer <= 0 && b.dying > 0) {
    // Closer and closer together.
    b.stateTimer = 0.06 + b.dying * 0.11;
    const x = b.x + (Math.random() - 0.5) * 120;
    const y = b.y + (Math.random() - 0.5) * 100;
    b.hurtTimer = 0.2;
    fx.spawnShockwave(x, y, '#ffbe3b', 62, 0.22);
    fx.spawnParticles(x, y, 12, '#ffd27a', 260, 4.2, 260, false, null, Math.PI * 2, true);
    fx.spawnGibs(x, y, 3, '#64748b', '#f97316');
    sfx.playExplosion(x, false);
    cam.addTrauma(0.2);
  }
  if (b.dying <= 0) blowUp(sim, b);
}

function blowUp(sim: GameSimulation, b: BossEntity): void {
  sim.wreck = null;
  sfx.playExplosion(b.x, true);
  cam.addTrauma(1.0);
  cam.flash('#fde047', 0.36);
  cam.chroma = 1.0;
  cam.triggerShockwave(b.x, b.y);
  input.rumble(1.0, 1.0, 500);
  fx.spawnShockwave(b.x, b.y, '#ffbe3b', 280);
  fx.spawnShockwave(b.x, b.y, '#ffffff', 150, 0.24);
  fx.spawnGibs(b.x, b.y, 34, '#64748b', '#f97316');
  fx.spawnParticles(b.x, b.y, 80, '#fde047', 460, 6.2, 380, false, null, Math.PI * 2, true);
  spawnGoldCoins(sim, b.x, b.y, 10 + b.tier * 3);
  b.whenGone?.();

  if (!endsTheStory(sim, b)) return;
  saveStore.data.runsPlayed++;
  saveStore.data.victories++;
  if (saveStore.data.activeHeatLevel > 0) achievements.unlock('ach_heat1');
  saveStore.data.maxHeatCleared = Math.max(saveStore.data.maxHeatCleared, saveStore.data.activeHeatLevel + 1);
  saveStore.save();
  sim.mode = 'victory';
  bus.emit('screen:changed', { top: 'victory' });
}

/** Adds a platform mid-fight at the nearest free height. Returns null if there is no room. */
export function spawnArenaPlatform(sim: GameSimulation, pl: Platform): Platform | null {
  const y = findFreeY(sim.platforms, pl);
  if (y === null) return null;
  pl.y = y;
  sim.platforms.push(pl);
  return pl;
}
