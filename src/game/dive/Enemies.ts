import { sfx } from '../../audio/AudioEngine';
import { SHAFT_L, SHAFT_R } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { input } from '../../input/InputManager';
import { achievements } from '../../platform/Achievements';
import { cam } from '../../rendering/Camera2D';
import { rpg, saveStore } from '../../rpg/Progression';
import { storyRewards } from '../../rpg/StoryAndRewards';
import { slimeware } from '../../slimeware/SlimewareSystem';
import type { Enemy } from '../../world/ChunkGenerator';
import { MATTER } from '../../world/Foes';
import type { GameSimulation } from '../GameSimulation';
import { updateActiveBoss, updateWreck } from './Bosses';
import { damagePlayer } from './Damage';
import { addSurfaceDecal } from './Decals';
import { enemyStays, prune } from './Lists';
import { shiftTo } from './Motion';
import { feel, impulseSquish, trick } from './Moves';
import { smashWorldProp } from './Props';
import { addFever, awardGold, checkComboMilestones, gainXP, spawnMitosisClone } from './Rewards';
import type { Stats } from './Types';
import { fireProjectile } from './Weapons';

export function updateEnemiesAndBoss(sim: GameSimulation, dt: number, wDt: number, stats: Stats): void {
  const p = sim.player;
  const sw = stats.sw;
  const jumpHeld = input.isHeld('jump');

  // Orbital Saw-Drone melee shredding!
  const hasOrbitalSaws = sw.weaponKind === 'saw';

  for (const e of sim.enemies) {
    e.fromX = e.x;
    e.fromY = e.y;
    if (e.hurtTimer > 0) e.hurtTimer -= dt;
    if (e.flippedTimer > 0) e.flippedTimer -= wDt;
    if (e.dead) {
      e.deadTimer -= dt;
      e.vy += 1150 * dt;
      e.x += e.vx * 0.5 * dt;
      e.y += e.vy * dt;
      continue;
    }

    // ★ 11 DISTINCT TACTICAL ENEMY STATE MACHINES (+ LAB 9 HOLO-DUMMY) ★
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy);

    if (e.isHoloDummy) {
      e.y = e.baseY + Math.sin(sim.time * 3.5) * 8;
      if (e.hp < 9000) e.hp = 9999;
      if (dist < p.r + e.r && p.vy > 20) {
        p.vy = -stats.jumpVel * 1.12;
        trick(sim, 'perfect', true);
        rpg.addPlasma(40);
        sfx.playStomp(3, true, e.x);
        fx.spawnSlash(e.x, e.y, '#38e8ff', 130);
        fx.spawnText(e.x, e.y - 34, `${Math.round(stats.stompDmg * 1.7)} skada`, '#38e8ff', 16);
      }
      continue;
    }

    if (e.type === 'bat' || e.type === 'spore') {
      e.x += e.vx * wDt;
      e.y = e.baseY + Math.sin(sim.time * (e.type === 'spore' ? 2.4 : 4.8) + e.x * 0.02) * 20;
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
        e.x = p.x + Math.sin(sim.time * 18) * 18;
        e.y = p.y + 12;
        rpg.fever = Math.max(0, rpg.fever - 14 * dt);
        if (p.dashTimer > 0 || p.flipTimer > 0) {
          e.latched = false;
          killEnemy(sim, e, true);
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
        const orbDmg = Math.round((25 + Math.min(18, Math.floor(sim.depth / 260) * 3)) * storyRewards.getDifficulty().enemyDmgMult);
        fireProjectile(sim, e.x, e.y, Math.atan2(dy, dx), orbDmg, 'laser_orb', '#e879f9', 365, 0, false);
      }
    } else if (e.plat && !e.plat.broken) {
      e.y = e.plat.y - 21;
      if (e.type === 'turret') {
        e.vx = dx >= 0 ? 1 : -1;
        e.attackTimer -= wDt;
        if (e.attackTimer <= 0 && dist < 440) {
          e.attackTimer = 2.2;
          const cryoDmg = Math.round((22 + Math.min(16, Math.floor(sim.depth / 260) * 3)) * storyRewards.getDifficulty().enemyDmgMult);
          // Shoots STOMPABLE Cryo-Orbs!
          fireProjectile(sim, e.x, e.y - 6, dx >= 0 ? 0 : Math.PI, cryoDmg, 'cryo', '#67e8f9', 215, 0, false);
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
        killEnemy(sim, e, false);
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
        killEnemy(sim, e, true);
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
        sim.combo += timedFlip ? 2 : 1;
        sim.comboTimer = stats.comboDur;
        if (sim.combo > sim.maxCombo) sim.maxCombo = sim.combo;
        checkComboMilestones(sim);
        addFever(sim, timedFlip ? 18 : 9);
        rpg.addPlasma(timedFlip ? 22 : 11);

        if (sw.wetwareKind === 'mitosis' && timedFlip) spawnMitosisClone(sim);
        if (timedFlip && (sw.hasSandevistan || saveStore.data.selectedClass === 'chronozero')) {
          sim.slowMoTimer = 0.34;
        }

        shiftTo(p, p.x, Math.min(p.y, e.y - e.r - p.r * 0.65));
        p.vy = -(stats.jumpVel * (e.type === 'spore' ? 1.32 : timedFlip ? 1.15 : 0.88));
        p.doubleJumpsLeft = stats.hasDoubleJump ? 1 : 0;
        p.meteorSlamActive = false;
        p.wallKicked = false;
        const move = trick(sim, timedFlip ? 'perfect' : 'stomp', timedFlip);
        feel(sim, timedFlip ? 'stars' : 'fierce', timedFlip ? 0.55 : 0.3);
        p.jumpBuffer = 0;
        impulseSquish(sim, 1.44, 0.58);
        p.invulnTimer = Math.max(p.invulnTimer, 0.25);

        sim.freeze(timedFlip ? 0.065 : 0.03);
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
        sfx.playStomp(sim.combo, timedFlip, e.x);

        const sprayAng = Math.atan2(e.y - p.y, e.x - p.x);
        const { spill, spray, sparks } = MATTER[e.type];
        fx.spawnParticles(e.x, e.y, timedFlip ? 18 : 10, spray, 290, 4.8, 540, !!spill, sprayAng, 1.8);
        if (sparks) fx.spawnParticles(e.x, e.y, timedFlip ? 9 : 5, sparks, 340, 3, 420, false, sprayAng, 2.2, true);
        if (e.plat && spill) addSurfaceDecal(e.plat, e.x, spill);

        if (droneParry) {
          fx.spawnText(e.x, e.y - 42, `Parerat x${sim.combo}`, '#fde047', 20);
        } else if (timedFlip) {
          fx.spawnShockwave(e.x, footY, '#ffbe3b', 105);
          fx.spawnText(e.x, e.y - 38, `${move ? move.trick.name : 'Perfekt'} x${sim.combo}`, '#ffbe3b', 19);
        } else {
          fx.spawnShockwave(e.x, footY, '#2ef79f', 64);
          fx.spawnText(e.x, e.y - 28, `${move && move.trick.tier > 0 ? move.trick.name : 'Studs'} x${sim.combo}`, '#2ef79f', 15);
        }

        if (stats.hasShockwave) {
          fx.spawnShockwave(e.x, e.y, '#f97316', 155);
          for (const other of sim.enemies) {
            if (other !== e && !other.dead && Math.hypot(other.x - e.x, other.y - e.y) < 155) {
              other.flippedTimer = 3.2;
              other.hp -= 44;
              if (other.hp <= 0) killEnemy(sim, other, timedFlip);
            }
          }
          for (const pr of sim.worldProps) {
            if (!pr.broken && Math.hypot(pr.x - e.x, pr.y - e.y) < 135 && (pr.type === 'crate' || pr.type === 'crystal')) {
              smashWorldProp(sim, pr);
            }
          }
        }
        if (e.hp <= 0) killEnemy(sim, e, timedFlip);
      } else {
        if (e.elite === 'vampiric') e.hp = Math.min(e.maxHp, e.hp + 25);
        const diff = storyRewards.getDifficulty();
        const heavy = e.type === 'drone' || e.type === 'mech' || e.type === 'beetle' || e.type === 'mimic';
        const depthDmg = Math.min(24, Math.floor(sim.depth / 220) * 4);
        const hitDmg = Math.round(((heavy ? 35 : 26) + depthDmg + (e.elite !== 'none' ? 7 : 0)) * diff.enemyDmgMult);
        damagePlayer(sim, hitDmg, -245);
        p.vx = (p.x < e.x ? -1 : 1) * 295;
      }
    }
  }
  prune(sim.enemies, enemyStays);

  // ★ 6 MULTI-PHASE BIOME BOSSES ★
  if (sim.activeBoss) {
    updateActiveBoss(sim, dt, wDt, stats);
  }
  updateWreck(sim, wDt);
}

export function killEnemy(sim: GameSimulation, e: Enemy, timedFlip: boolean): void {
  if (e.dead) return;
  if (e.isHoloDummy) {
    e.hp = 9999;
    fx.spawnText(e.x, e.y - 26, 'Träff', '#38e8ff', 15);
    return;
  }
  e.dead = true;
  e.deadTimer = 0.55;
  sim.kills++;
  if (e.type === 'beetle') achievements.unlock('ach_beetleflip');
  if (e.elite !== 'none') {
    achievements.unlock('ach_elite');
    sim.runShardsEarned += 2;
    saveStore.addCoreShards(2);
  }
  saveStore.recordKill(e.type);
  slimeware.coolOverheat(20);

  const stats = rpg.getStats();
  // 4x [Magma] SUPERNOVA Set-Bonus: Every 4th kill erupts in a thermal blast!
  if (stats.setSupernovaLava && sim.kills % 4 === 0) {
    fx.spawnShockwave(e.x, e.y, '#f97316', 145);
    for (const other of sim.enemies) {
      if (!other.dead && !other.isHoloDummy && Math.hypot(other.x - e.x, other.y - e.y) < 145) {
        other.hp -= stats.weaponDmg * 1.8;
      }
    }
  }
  const mult = (1 + sim.combo * 0.45 + (rpg.hasSkill('e3') && timedFlip ? 0.55 : 0)) * (rpg.feverTimer > 0 ? 2 : 1);
  const pts = Math.round(75 * mult);
  sim.score += pts;
  rpg.gems += Math.max(1, Math.round((e.type === 'mimic' ? 5 : timedFlip ? 2 : 1) * stats.gemMult));
  awardGold(sim, e.type === 'mimic' ? 9 : e.elite !== 'none' ? 5 : timedFlip ? 2 : 1);
  if (e.type === 'mimic' || (e.elite !== 'none' && Math.random() < 0.42)) {
    sim.pickups.push({ x: e.x, y: e.y - 12, kind: 'key', anim: 0, vx: (Math.random() - 0.5) * 90, vy: -220 });
  }
  const xpComboMult = 1 + Math.min(1.4, sim.combo * 0.14);
  gainXP(sim, Math.round(14 * xpComboMult));
  rpg.addPlasma(13);

  if (saveStore.data.selectedClass === 'volt9' && !sim.player.onGround) {
    sim.player.dashCdTimer *= 0.45;
  }
  if (stats.sw.wetwareKind === 'katamari') {
    sim.player.katamariStacks = Math.min(8, sim.player.katamariStacks + 1);
  }

  const healAmt =
    (stats.hasBloodthirst ? (timedFlip ? 11 : 5) : 0) +
    (rpg.hasRelic('rel_vamp') && timedFlip ? (rpg.feverTimer > 0 ? 14 : 8) : 0);
  if (healAmt > 0) rpg.hp = Math.min(rpg.maxHp, rpg.hp + healAmt);

  // Acid Crawler / Acid Nova Relic poison explosion!
  if (e.type === 'crawler' || rpg.hasRelic('rel_acid_nova')) {
    fx.spawnShockwave(e.x, e.y, '#84cc16', 110);
    if (rpg.hasRelic('rel_acid_nova')) {
      for (const other of sim.enemies) {
        if (!other.dead && Math.hypot(other.x - e.x, other.y - e.y) < 115) {
          other.hp -= 35;
        }
      }
    }
  }

  // Off the platform in a small hop, turning over.
  e.vy = -190;
  const { spill, spray, sparks, gibs } = MATTER[e.type];
  fx.spawnGibs(e.x, e.y, timedFlip ? 11 : 6, gibs[0], gibs[1]);
  fx.spawnParticles(e.x, e.y, 20, spray, 310, 5.2, 580, !!spill);
  if (sparks) fx.spawnParticles(e.x, e.y, 12, sparks, 380, 3.2, 460, false, null, Math.PI * 2, true);
  fx.spawnShockwave(e.x, e.y, sparks ?? spray, 62, 0.24);
  sim.freeze(0.028);
  fx.spawnText(e.x, e.y - 12, `+${pts}`, '#fde047', 16);
  bus.emit('hud:dirty', undefined);
}
