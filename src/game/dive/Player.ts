import { sfx } from '../../audio/AudioEngine';
import { CEIL_SPIKE_H, H, SHAFT_L, SHAFT_R, SHAFT_W, W } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { input } from '../../input/InputManager';
import { achievements } from '../../platform/Achievements';
import { cam } from '../../rendering/Camera2D';
import { rpg, saveStore } from '../../rpg/Progression';
import { storyRewards } from '../../rpg/StoryAndRewards';
import { slimeware } from '../../slimeware/SlimewareSystem';
import { coach } from '../../ui/TutorialCoach';
import type { Platform } from '../../world/ChunkGenerator';
import type { GameSimulation } from '../GameSimulation';
import { saveCheckpointSuspend } from './Checkpoints';
import { damagePlayer } from './Damage';
import { addSurfaceDecal, addWallDecal } from './Decals';
import { killEnemy } from './Enemies';
import { feel, impulseSquish, spawnGooStrand, swing, trick, tryStickyGrapple } from './Moves';
import { smashWorldProp, tryCrackSecretWall } from './Props';
import { addFever, awardGold, spawnMitosisClone } from './Rewards';
import type { Stats } from './Types';
import { fireChainLightning, fireEquippedCyberWeapon, fireProjectile, updateAimAngle } from './Weapons';

export function updatePlayerAndCombat(sim: GameSimulation, dt: number, _wDt: number, stats: Stats): void {
  const p = sim.player;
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
      updateAimAngle(sim);
      fireProjectile(sim, p.x, p.y, p.aimAngle, stats.weaponDmg * 1.4, 'pellet', '#ff3358', 820);
      sfx.playCyberWeapon('smart', p.x);
    }
    if (p.hijackTimer <= 0) {
      // Chestburst slow-mo explosion!
      sfx.playExplosion(p.x, true);
      sim.slowMoTimer = 0.35;
      cam.addTrauma(0.8);
      cam.chroma = 0.95;
      input.rumble(0.95, 0.7, 260);
      fx.spawnShockwave(p.x, p.y, '#ff3358', 210);
      fx.spawnParticles(p.x, p.y, 38, '#ff3358', 360, 5.5, 420);
      fx.spawnText(p.x, p.y - 40, 'Utbrytning', '#ff3358', 20);
      for (const e of sim.enemies) {
        if (!e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 190) {
          e.hp -= 160;
          if (e.hp <= 0) killEnemy(sim, e, true);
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

  updateAimAngle(sim);

  // ★ ACTIVE FORM-WEAVING 1: STICKY GRAPPLE-WHIP [LB / Q / RightClick] ★
  if (input.consumePress('grapple')) {
    tryStickyGrapple(sim, stats);
  }
  if (p.grappleActive) swing(sim, dt, stats, moveX);

  // ★ ACTIVE FORM-WEAVING 2: CHRONO-PARRY / KATAMARI BURST [RB / F] ★
  if (input.consumePress('chrono')) {
    if (sw.wetwareKind === 'katamari' && p.katamariStacks > 0) {
      achievements.unlock('ach_katamari');
      const count = p.katamariStacks * 3;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        fireProjectile(sim, p.x, p.y, a, stats.weaponDmg * 1.6, 'saw', '#fbbf24', 680, 2);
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
      for (const pj of sim.projectiles) {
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
        sim.hitstop = 0.055;
        feel(sim, 'cool', 0.9);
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

    if (sw.wetwareKind === 'mitosis') spawnMitosisClone(sim);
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
      sim.beams.push({ x1: oldX, y1: oldY, x2: p.x, y2: p.y, color: '#c074ff', life: 0.22, maxLife: 0.22 });
      fx.spawnShockwave(p.x, p.y, '#c074ff', 105);
      fx.spawnParticles(p.x, p.y, 18, '#c074ff', 240, 4.5, 120);
      sfx.playDash(p.x, true);
      cam.chroma = 0.55;
      input.rumble(0.5, 0.7, 110);
      // EMP damage along blink!
      for (const e of sim.enemies) {
        if (!e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 105) {
          e.hp -= stats.stompDmg * 1.3;
          if (e.hp <= 0) killEnemy(sim, e, true);
        }
      }
    } else {
      p.dashTimer = stats.dashDuration;
      p.vx = Math.cos(p.dashAngle) * stats.dashSpeed;
      p.vy = Math.sin(p.dashAngle) * stats.dashSpeed * 0.88;
      if (Math.sin(p.dashAngle) > 0.35) p.waveDashWindow = 0.24; // Ready for Celeste Wave-Dash on touchdown!
      impulseSquish(sim, 1.46, 0.64);
      trick(sim, 'dash');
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
      impulseSquish(sim, 0.58, 1.54);
      sfx.playStompDiveWhistle(p.x);
      cam.kickDir(0, -4);
      fx.spawnShockwave(p.x, p.y, '#818cf8', 72, 0.22);
      fx.spawnParticles(p.x, p.y, 16, '#818cf8', 210, 4.5, 220);
      bus.emit('hud:dirty', undefined);
    }
  }

  // ★ EMBEDDED 360° CYBER-WEAPON FIRING & RECOIL PROPULSION [RT / LeftClick] ★
  if (input.isHeld('fire') && p.fireCdTimer <= 0) {
    fireEquippedCyberWeapon(sim, stats);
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
    for (const pr of sim.worldProps) {
      if (!pr.broken && !pr.opened && Math.hypot(pr.x - p.x, pr.y - p.y) < p.r + 24) {
        if (pr.type === 'tnt' && !pr.lit) {
          pr.lit = true;
          pr.fuse = 0.18;
        } else if (pr.type === 'crate' || pr.type === 'crystal' || pr.type === 'chest_wood') {
          smashWorldProp(sim, pr);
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
      spawnGooStrand(sim, p.x, p.y + p.r, '#2ef79f');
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
      impulseSquish(sim, 0.68, 1.42);
      sfx.playJump(1, p.x);
      fx.spawnParticles(p.x, p.y + p.r, 10, '#2ef79f', 140, 4, 380);
      coach.completeIfActive('tut_lab_move_jump', 'tut_lab_fire_recoil');

      // Static Gel Capacitor Relic: fires chain lightning on jump!
      if (rpg.hasRelic('rel_static')) fireChainLightning(sim, p.x, p.y, stats.weaponDmg * 1.5);
    } else if (
      ((p.wallStick !== 0 || p.wallStickBuffer > 0) && sw.hasIceGrip) ||
      // In good flow Vex can kick off a wall without the implant, once per time in the air.
      (sim.tricks.tier >= 1 && p.wallTouchTimer > 0 && !p.wallKicked)
    ) {
      const wDir = p.wallStick !== 0 ? p.wallStick : p.wallTouchTimer > 0 ? p.wallTouch : p.lastWallDir;
      p.wallKicked = true;
      p.wallTouchTimer = 0;
      spawnGooStrand(sim, p.x + wDir * p.r, p.y, '#34d399');
      p.vy = -stats.jumpVel * 0.98;
      p.vx = -wDir * stats.moveSpeed * 1.2;
      p.wallStick = 0;
      p.wallStickBuffer = 0;
      p.jumpBuffer = 0;
      p.meteorSlamActive = false;
      impulseSquish(sim, 0.7, 1.38);
      p.facing = -wDir;
      trick(sim, 'wall');
      sfx.playJump(1.18, p.x);
      fx.spawnParticles(p.x, p.y, 12, '#34d399', 165, 4, 320);
    } else if (stats.hasDoubleJump && p.doubleJumpsLeft > 0) {
      p.vy = -stats.jumpVel * 0.95;
      p.doubleJumpsLeft--;
      p.jumpBuffer = 0;
      p.meteorSlamActive = false;
      trick(sim, 'double');
      impulseSquish(sim, 0.74, 1.34);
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
        addWallDecal(sim, 'L', p.y, '#34d399');
      }
      if (p.dashTimer > 0) tryCrackSecretWall(sim, 'L', p.y);
      p.vx = Math.max(0, p.vx * -0.18);
    } else if (p.x + p.r > SHAFT_R) {
      p.x = SHAFT_R - p.r;
      p.wallTouch = 1;
      p.wallTouchTimer = 0.16;
      if (sw.hasIceGrip && moveX > 0.1) {
        p.wallStick = 1;
        p.lastWallDir = 1;
        p.wallStickBuffer = 0.12;
        addWallDecal(sim, 'R', p.y, '#34d399');
      }
      if (p.dashTimer > 0) tryCrackSecretWall(sim, 'R', p.y);
      p.vx = Math.min(0, p.vx * -0.18);
    }

    if (p.vy >= 0) {
      const footPrev = prevY + p.r;
      const footCurr = p.y + p.r;

      if (
        sim.checkpointPhase === 'lab_intro' ||
        sim.checkpointPhase === 'active_bridge' ||
        sim.checkpointPhase === 'retracting'
      ) {
        const hg = sim.bridge.openGap / 2;
        if ((p.x < W / 2 - hg || p.x > W / 2 + hg) && footPrev <= sim.bridge.y + 14 && footCurr >= sim.bridge.y) {
          p.y = sim.bridge.y - p.r;
          p.vy = 0;
          landedPlat = {
            type: 'bridge',
            x: SHAFT_L,
            y: sim.bridge.y,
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
          if (sim.checkpointPhase === 'active_bridge' && !sim.bridge.triggered) {
            sim.bridge.triggered = true;
            rpg.hp = rpg.hasSkill('b5') ? rpg.maxHp : Math.min(rpg.maxHp, rpg.hp + 30);
            awardGold(sim, 15);
            slimeware.coolOverheat(100);
            sfx.playSkillUnlock();
            cam.kickZoom(1.05);
            input.rumble(0.3, 0.5, 160);
            fx.spawnShockwave(p.x, p.y + 20, '#2ef79f', 165);
            saveCheckpointSuspend(sim);
            bus.emit('outpost:arrived', undefined);
            bus.emit('hud:dirty', undefined);
          }
          break;
        }
      }

      for (let i = 0; i < sim.platforms.length; i++) {
        const pl = sim.platforms[i];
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
              for (const e of sim.enemies) {
                if (!e.dead && Math.hypot(e.x - p.x, e.y - surfY) < blastR) {
                  e.flippedTimer = 3.8;
                  e.vy = -190;
                  e.hp -= stats.stompDmg * stompMul;
                  if (e.hp <= 0) killEnemy(sim, e, true);
                }
              }
              for (const pr of sim.worldProps) {
                if (!pr.broken && !pr.opened && Math.hypot(pr.x - p.x, pr.y - surfY) < 95) {
                  if (pr.type === 'crate' || pr.type === 'crystal' || pr.type === 'chest_wood') {
                    smashWorldProp(sim, pr);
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
                sim.hitstop = 0.042;
                sim.score += 110;
                addFever(sim, 10);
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
                impulseSquish(sim, 1.48, 0.56);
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
              trick(sim, 'bounce');
              impulseSquish(sim, 0.64, 1.46);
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
              sim.tricks.land();
              // Coming in fast and sideways, Vex rolls and keeps the speed.
              const rolls = p.vy > 300 && Math.abs(p.vx) > 200 && trick(sim, 'roll') !== null;
              if (rolls) p.vx *= 1.12;
              else if (p.vy > 620 && !p.mood) feel(sim, 'strain', 0.24);
              impulseSquish(sim, 1.4, 0.64);
              sfx.playSquish(0.95, 0.18, p.x);
              addSurfaceDecal(pl, p.x, 'rgba(46,247,159,0.88)', false);
              fx.spawnParticles(p.x, surfY, 8, 'rgba(46,247,159,0.88)', 115, 3.8, 360);
              // Hard landing on same platform flips armored Crystal Beetles onto their backs!
              if (p.vy > 480 || saveStore.data.selectedClass === 'obsidian') {
                for (const e of sim.enemies) {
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
      addSurfaceDecal(landedPlat, p.x, 'rgba(46,247,159,0.86)', false);
    }
    if (landedPlat.type === 'lava' && !stats.setSupernovaLava && p.invulnTimer <= 0) {
      damagePlayer(sim, 26 * (1 - stats.hazardRes), -410);
      fx.spawnParticles(p.x, p.y + p.r, 16, '#f97316', 240, 4.5, 320);
    } else if (landedPlat.type === 'poison') {
      if (saveStore.data.selectedClass === 'myco') {
        rpg.hp = Math.min(rpg.maxHp, rpg.hp + 12 * dt);
      } else if (p.invulnTimer <= 0) {
        damagePlayer(sim, 14 * (1 - stats.hazardRes), 0);
        fx.spawnParticles(p.x, p.y + p.r, 10, '#84cc16', 155, 4, 240);
      }
    }
  } else {
    p.onGround = false;
    p.groundPlat = null;
  }

  if (p.y - p.r <= CEIL_SPIKE_H - 2 && sim.checkpointPhase !== 'lab_intro') {
    const diff = storyRewards.getDifficulty();
    const ceilDmg = Math.round((48 + Math.min(36, Math.floor(sim.depth / 130) * 5)) * diff.ceilingDmgMult);
    p.y = CEIL_SPIKE_H + p.r + 10;
    p.vy = Math.max(395, p.vy);
    // Right after a hit Vex is safe for a moment, so do not print damage that never happened.
    const hurts = p.invulnTimer <= 0;
    if (hurts) sfx.playExplosion(p.x, false);
    damagePlayer(sim, ceilDmg, 410);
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
  for (let i = sim.beams.length - 1; i >= 0; i--) {
    sim.beams[i].life -= dt;
    if (sim.beams[i].life <= 0) sim.beams.splice(i, 1);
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
  sim.tricks.warm(sim.combo);
  sim.tricks.update(dt, p.onGround);
}
