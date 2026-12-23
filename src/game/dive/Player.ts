import { sfx } from '../../audio/AudioEngine';
import { SHAFT_L, SHAFT_R } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { input } from '../../input/InputManager';
import { achievements } from '../../platform/Achievements';
import { rpg } from '../../rpg/Progression';
import { coach } from '../../ui/TutorialCoach';
import type { GameSimulation } from '../GameSimulation';
import { CUT_PULL, DIVE_PULL, DIVE_SPEED, FALL_PULL, FALL_SPEED, GRAVITY, SLAM_GRAVITY, SLAM_SPEED, TOP_PULL, TOP_SPEED } from '../Gravity';
import { tilts } from '../../world/Ground';
import { timeToHit } from '../Timing';
import { dash, parry, rideHijacked, stompDown } from './Abilities';
import { airTrick, shootAround, whirl } from './AirTricks';
import { moveClone, settleBody } from './Body';
import { brace, countDrop, groundBelow, springUp } from './Falls';
import { WADE, WET_JUMP, wade } from './Ground';
import { brakeUnderSaws } from './HeadBounce';
import { hold } from './Cling';
import { hitCeiling, moveAndCollide, standOn } from './Collide';
import { RUN_TOP, accelerate } from './Motion';
import { impulseSquish, trick } from './Moves';
import { smashWorldProp } from './Props';
import { fly, swing, throwRope } from './Rope';
import { jumpStrands, loseSlime, sprayDown, wallStrands } from './Slime';
import type { Stats } from './Types';
import { fireChainLightning, fireEquippedCyberWeapon, updateAimAngle } from './Weapons';

/** Vex for one step: buttons first, then forces, then the world pushing back. */
export function updatePlayer(sim: GameSimulation, dt: number, stats: Stats): void {
  const p = sim.player;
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
  if (p.stun > 0) p.stun -= dt;

  if (p.hijackTimer > 0) return rideHijacked(sim, dt, stats);

  if (input.consumePress('jump')) {
    p.jumpBuffer = stats.timedWindow;
    brace(sim, stats.timedWindow);
  }
  if (input.consumePress('catch')) brace(sim, stats.timedWindow);
  // Flat on the ground after a crash there is nothing to steer with.
  const moveX = p.stun > 0 ? 0 : p.led || input.moveX;
  const { moveY } = input;
  if (Math.abs(moveX) > 0.1) p.facing = moveX > 0 ? 1 : -1;
  updateAimAngle(sim);

  if (input.consumePress('grapple')) throwRope(sim, stats);
  if (p.grappleActive) swing(sim, dt, stats, moveX);
  fly(sim, dt);
  // On the bridge the same button opens the hatch.
  if (input.consumePress('chrono') && sim.checkpointPhase !== 'active_bridge') parry(sim, stats);
  if (input.consumePress('dash') && p.dashCdTimer <= 0 && p.dashTimer <= 0) dash(sim, stats, moveX, moveY);
  stompDown(sim, stats);
  if (input.consumePress('whirl')) whirl(sim, stats, input.whirlDir);
  shootAround(sim, dt, stats);
  if (input.isHeld('fire') && p.fireCdTimer <= 0) fireEquippedCyberWeapon(sim, stats);

  const atApex = !p.onGround && Math.abs(p.vy) < TOP_SPEED * (rpg.hasSkill('k2') ? 1.5 : 1);
  run(sim, dt, stats, moveX, moveY, atApex);
  fall(sim, dt, stats, atApex);
  hold(sim, dt, moveX);
  countDrop(sim, dt);
  wade(sim, dt);
  if (p.dashTimer <= 0 && !p.grappleActive) brakeUnderSaws(sim);
  if (p.jumpBuffer > 0 && p.stun <= 0) jump(sim, stats);

  standOn(sim, dt, stats, moveAndCollide(sim, dt, stats, moveX));
  springUp(sim, stats);
  hitCeiling(sim);
  moveClone(sim, dt);
  settleBody(sim, dt);
  loseSlime(sim, dt);

  p.animTime += dt * 18;
  p.rollPhase += p.vx * dt * 0.085;
  p.flipTimer = Math.max(0, p.flipTimer - dt);
  p.wallTouchTimer = Math.max(0, p.wallTouchTimer - dt);
  if (p.mood && (p.moodTimer -= dt) <= 0) p.mood = null;
  sim.tricks.warm(sim.combo);
  sim.tricks.update(dt, p.onGround);
}

/** Speed sideways, on the ground, in the air and during a dash. */
export function run(sim: GameSimulation, dt: number, stats: Stats, moveX: number, moveY: number, atApex: boolean): void {
  const p = sim.player;
  const { sw } = stats;
  // Horizontal Acceleration & 360° Curved Mid-Dash Steering.
  const onIce = p.onGround && p.groundPlat?.type === 'ice' && !sw.hasIceGrip;
  const onPoison = p.onGround && p.groundPlat?.type === 'poison';
  const onRail = p.onGround && p.groundPlat?.type === 'rail';
  const flies = p.flung > 0 && !p.onGround;
  const top = stats.moveSpeed * RUN_TOP * (onPoison ? 0.75 : 1) * (onRail ? 1.3 : 1) * (atApex ? 1.08 : 1) * (p.wet ? WADE : 1);

  if (p.dashTimer > 0) {
    p.dashTimer -= dt;
    // Twin-Vector Microjets: Curve the dash trajectory mid-flight in 360°.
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
    // Smash crates / ignite TNT / open unlocked wooden chests during dash.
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
      // In flight the speed of the throw is kept for as long as the stick does not fight it.
      p.vx = accelerate(p.vx, moveX, flies ? Math.max(top, p.vx * Math.sign(moveX) * 0.998) : top, stats.accel * aMul, dt, p.onGround);
    } else {
      const drag = p.onGround ? (onIce ? 0.986 : onRail ? 0.95 : 0.7) : flies ? 0.994 : 0.935;
      p.vx *= Math.pow(drag, dt * 60);
      if (Math.abs(p.vx) < 6) p.vx = 0;
    }

    // Rail grind sparks.
    if (onRail && Math.abs(p.vx) > 90 && Math.random() < 38 * dt) {
      fx.spawnParticles(p.x, p.y + p.r, 2, '#38e8ff', 140, 2.8, 360);
    }
  }

  if (p.onGround && p.groundPlat && tilts(p.groundPlat) && !sw.hasIceGrip) {
    p.vx += Math.sin(p.groundPlat.angle) * 680 * dt;
  }
}

/** Gravity: light at the top of a jump, heavy on the way down, cut short when jump is let go. */
export function fall(sim: GameSimulation, dt: number, stats: Stats, atApex: boolean): void {
  const p = sim.player;
  const { sw } = stats;
  // Gravity: heavier on the way down, and a jump is cut short when the button is let go.
  const jumpHeld = input.isHeld('jump');
  const holdingDown = input.moveY > 0.45;
  let gravMul = atApex ? TOP_PULL : p.vy > 35 ? FALL_PULL : 1;

  // Crisp Variable Jump Height when releasing Jump early.
  if (!jumpHeld && p.vy < -85 && p.flipTimer <= 0 && p.flung <= 0) {
    gravMul = CUT_PULL;
    p.vy *= Math.pow(0.86, dt * 60);
  }

  if (sw.thrusterMode === 'hover' && jumpHeld && p.vy > 35 && !holdingDown) {
    gravMul = 0.24; // Zero-G Hover glide
    p.vy = Math.min(p.vy, 145);
  } else if (holdingDown && p.vy > -75) {
    gravMul *= DIVE_PULL;
  } else if (p.flung > 0) gravMul *= 0.7;

  const grav = (p.meteorSlamActive ? SLAM_GRAVITY : GRAVITY) * gravMul;
  if (p.wallStick !== 0 && sw.hasIceGrip) {
    p.vy = holdingDown ? 265 : jumpHeld ? -215 : 36;
    if (Math.random() < 36 * dt) {
      fx.spawnParticles(p.wallStick < 0 ? SHAFT_L + 3 : SHAFT_R - 3, p.y, 1, '#34d399', 110, 3.2, 240);
    }
  } else if (p.dashTimer <= 0 && !p.grappleActive && p.cling <= 0) {
    p.vy += grav * dt;
    p.vy = Math.min(p.vy, p.meteorSlamActive ? SLAM_SPEED : holdingDown ? DIVE_SPEED : FALL_SPEED);
  }
}

/** A head right under Vex: then the press is for the bounce, and a jump in the air would waste it. */
function headBelow(sim: GameSimulation): boolean {
  const p = sim.player;
  const under = (x: number, y: number, r: number) =>
    Math.abs(x - p.x) < r + p.r && y > p.y && timeToHit(y - r - p.y - p.r, p.vy) <= p.jumpBuffer;
  const b = sim.activeBoss;
  if (b && under(b.x, b.y, b.r)) return true;
  return sim.enemies.some((e) => !e.dead && under(e.x, e.y, e.r));
}

/** Uses the buffered jump press: from the ground, off a wall or in the air. */
export function jump(sim: GameSimulation, stats: Stats): void {
  const p = sim.player;
  const { sw } = stats;
  if (p.coyoteTimer > 0 || p.onGround) {
    jumpStrands(sim, p.onGround ? p.groundPlat : null);
    const isWaveDash = sw.thrusterMode === 'wavedash' && p.waveDashWindow > 0;
    p.vy = -stats.jumpVel * (isWaveDash ? 0.92 : 1.0) * (p.wet ? WET_JUMP : 1);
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
    p.hop = true;
    p.coyoteTimer = 0;
    p.jumpBuffer = 0;
    p.meteorSlamActive = false;
    impulseSquish(sim, 0.7, 1.42);
    sfx.playJump(1, p.x);
    coach.completeIfActive('tut_lab_move_jump', 'tut_lab_fire_recoil');

    // Static Gel Capacitor Relic: fires chain lightning on jump.
    if (rpg.hasRelic('rel_static')) fireChainLightning(sim, p.x, p.y, stats.weaponDmg * 1.5);
  } else if (
    ((p.wallStick !== 0 || p.wallStickBuffer > 0) && sw.hasIceGrip) ||
    // In good flow Vex can kick off a wall without the implant, once per time in the air.
    (sim.tricks.tier >= 1 && p.wallTouchTimer > 0 && !p.wallKicked)
  ) {
    const wDir = p.wallStick !== 0 ? p.wallStick : p.wallTouchTimer > 0 ? p.wallTouch : p.lastWallDir;
    p.wallKicked = true;
    p.hop = false;
    p.wallTouchTimer = 0;
    wallStrands(sim, wDir);
    p.vy = -stats.jumpVel * 0.98;
    p.vx = -wDir * stats.moveSpeed * 1.2;
    p.wallStick = 0;
    p.wallStickBuffer = 0;
    p.jumpBuffer = 0;
    p.meteorSlamActive = false;
    impulseSquish(sim, 0.7, 1.4);
    p.facing = -wDir;
    trick(sim, 'wall');
    sfx.playJump(1.18, p.x);
  } else if (stats.hasDoubleJump && p.doubleJumpsLeft > 0 && !headBelow(sim) && !groundBelow(sim)) {
    p.vy = -stats.jumpVel * 0.95;
    p.hop = false;
    p.cling = 0;
    p.doubleJumpsLeft--;
    p.jumpBuffer = 0;
    p.meteorSlamActive = false;
    trick(sim, 'double');
    impulseSquish(sim, 0.7, 1.44);
    sprayDown(sim, 9, 260);
    sfx.playJump(1.28, p.x);
    fx.spawnShockwave(p.x, p.y + 10, '#ffbe3b', 56);
  } else if (!headBelow(sim) && !p.grappleActive) airTrick(sim, stats);
}
