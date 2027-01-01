import { assisted } from '../Assistance';
import { allOut, bodyShare } from '../../rpg/Body';
import { boing, feelPound, leaveEdge } from './Edge';
import { LINE_KEEP, thrown } from '../Tricks';
import { sail } from './Sail';
import { can, didMove } from '../../rpg/Mastery';
import { tellSchool } from '../school/School';
import { kickMs } from '../../rpg/Variants';
import { armBank, eligible } from './Stunts';
import { post } from './Letters';
import { beatLift } from './Heartbeat';
import { sfx } from '../../audio/AudioEngine';
import { SHAFT_L, SHAFT_R } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { achievements } from '../../platform/Achievements';
import { rpg } from '../../rpg/Progression';
import { coach } from '../../ui/TutorialCoach';
import type { GameSimulation } from '../GameSimulation';
import { wallImpulse, CUT_PULL, DIVE_PULL, DIVE_SPEED, GRAVITY, SLAM_GRAVITY, SLAM_SPEED, TOP_PULL, TOP_SPEED, weigh, weight } from '../Gravity';
import { tilts } from '../../world/Ground';
import { timeToHit } from '../Timing';
import { dash, parry, rideHijacked, stompDown } from './Abilities';
import { flow, pour, PUDDLE, rise } from './Puddle';
import { throwGoo, updateGoo, wantsGoo } from './GooBall';
import { splash } from './Splash';
import { GULP, spit, updateSwallow } from './Swallow';
import { updateSplit } from './Split';
import { airTrick, shootAround, whirl } from './AirTricks';
import { moveClone, settleBody } from './Body';
import { actStance, awaitLanding, countDrop, feelHands, groundBelow, mustLand, rebound, springUp } from './Falls';
import { WADE, WET_JUMP, wade } from './Ground';
import { brakeUnderSaws } from './HeadBounce';
import { hold } from './Cling';
import { hitCeiling, moveAndCollide, standOn } from './Collide';
import { RUN_TOP, accelerate } from './Motion';
import { feel, airTime, impulseSquish, trick } from './Moves';
import { smashWorldProp } from './Props';
import { fly, reelIn, swing, throwRope } from './Rope';
import { caught, looseGun } from './Toss';
import { jumpStrands, loseSlime, wallStrands } from './Slime';
import type { Stats } from './Types';
import { fireChainLightning, fireEquippedCyberWeapon, updateAimAngle } from './Weapons';

/** Vex for one step: buttons first, then forces, then the world pushing back. */
/** No foot to push off with yet. It is the thought that counts. */
function tryToHop(sim: GameSimulation): void {
  const p = sim.player;
  impulseSquish(sim, 1.24, 0.72);
  sfx.playSquish(0.7, 0.3, p.x);
  feel(sim, 'strain', 0.5);
}

export function updatePlayer(sim: GameSimulation, dt: number, stats: Stats): void {
  const p = sim.player;
  if (p.invulnTimer > 0) p.invulnTimer -= dt;
  if (p.hurtAnim > 0) p.hurtAnim -= dt;
  if (p.dashCdTimer > 0) p.dashCdTimer -= dt * (!p.onGround && rpg.hasSkill('k22') ? 1.18 : 1);
  if (p.coyoteTimer > 0) p.coyoteTimer -= dt;
  if (p.jumpBuffer > 0) p.jumpBuffer -= dt;
  if (p.platLiftBuffer > 0) p.platLiftBuffer -= dt;
  if (p.wallStickBuffer > 0) p.wallStickBuffer -= dt;
  if (p.waveDashWindow > 0) p.waveDashWindow -= dt;
  if (p.fireCdTimer > 0) p.fireCdTimer -= dt;
  if (p.weaponRecoil > 0) p.weaponRecoil = Math.max(0, p.weaponRecoil - dt * 7);
  if (p.stun > 0) p.stun -= dt;

  if (p.hijackTimer > 0) return rideHijacked(sim, dt, stats);

  // The same for everybody in a race, and the gym is measured out for a body that works.
  rpg.allOut = allOut(sim);
  weigh(rpg.allOut ? 1 : bodyShare());
  const leans = leaveEdge(sim, stats, dt);
  const pressedJump = input.consumePress('jump');
  const wants = sim.school ? pressedJump : sim.assistance.step(sim, dt, pressedJump);
  input.flicked = false;
  const pressed = wants && can(sim, 'hop');
  if (wants && !pressed && p.onGround) tryToHop(sim);
  if (pressed) p.jumpBuffer = stats.timedWindow;
  feelHands(sim, dt, pressed);
  if (p.judge > 0) p.jumpBuffer = 0;
  // The stick went up for the ground: that is no jump in the air and no trick.
  if (pressed && input.moveY < -0.5 && mustLand(sim) && !headBelow(sim)) p.jumpBuffer = 0;
  // Flat on the ground after a crash there is nothing to steer with.
  const moveX = p.stun > 0 || p.judge > 0 || leans ? 0 : p.led || (!sim.school && sim.assistance.steering) || input.moveX;
  const { moveY } = input;
  if (Math.abs(moveX) > 0.04) p.facing = moveX > 0 ? 1 : -1;
  updateAimAngle(sim);

  if (input.consumePress('grapple') && can(sim, 'rope')) throwRope(sim, stats);
  if (p.grappleActive) swing(sim, dt, stats, moveX);
  if (p.hooked) reelIn(sim, dt);
  fly(sim, dt);
  // On the bridge the same button opens the hatch.
  if (input.consumePress('chrono') && can(sim, 'parry') && sim.checkpointPhase !== 'active_bridge') parry(sim, stats);
  updateSplit(sim, dt);
  updateSwallow(sim, dt);
  updateGoo(sim, dt);
  if (wantsGoo(sim, moveY)) throwGoo(sim);
  if (p.onGround || p.wallTouchTimer > 0) p.throws = p.snaps = 0;
  if (p.cast > 0) p.cast -= dt / 0.44;
  if (p.puddleCd > 0) p.puddleCd -= dt;
  if (p.puddle > 0) flow(sim, dt);
  else if (p.onGround && moveY > 0.5 && p.puddleCd <= 0 && p.stun <= 0 && can(sim, 'puddle') && input.consumePress('dash')) pour(sim, stats, moveX);
  if (p.puddle <= 0 && input.consumePress('dash') && can(sim, 'dash') && p.dashCdTimer <= 0 && p.dashTimer <= 0) dash(sim, stats, moveX, moveY);
  if (can(sim, 'pound')) {
    stompDown(sim, stats, feelPound(sim));
  }
  if (input.consumePress('whirl') && can(sim, 'whirl')) whirl(sim, stats, input.whirlDir);
  shootAround(sim, dt, stats);
  // With his mouth full there is only one thing to shoot with.
  const autoFire = assisted(sim) && !sim.home && p.aiming && p.stun <= 0 && !sim.passage &&
    sim.checkpointPhase !== 'active_bridge' && sim.checkpointPhase !== 'lab_intro';
  if (sim.belly) {
    if (input.consumePress('fire') || ((input.isHeld('fire') || autoFire) && sim.belly.left < GULP.keep - 0.6)) spit(sim);
  } else if ((input.consumePress('fire') || input.isHeld('fire') || autoFire) && p.fireCdTimer <= 0 && can(sim, 'shoot')) {
    fireEquippedCyberWeapon(sim, stats);
    if (autoFire && p.fireCdTimer <= 0) p.fireCdTimer = .18;
  }

  const atApex = !p.onGround && Math.abs(p.vy) < TOP_SPEED * (rpg.hasSkill('k2') ? 1.5 : 1);
  run(sim, dt, stats, moveX, moveY, atApex);
  fall(sim, dt, stats, atApex);
  hold(sim, dt, moveX);
  countDrop(sim, dt);
  wade(sim, dt);
  if (p.dashTimer <= 0 && !p.grappleActive) brakeUnderSaws(sim);
  if (p.jumpBuffer > 0 && p.stun <= 0) jump(sim, stats);

  standOn(sim, dt, stats, moveAndCollide(sim, dt, stats, moveX));
  awaitLanding(sim, dt, stats);
  springUp(sim, stats);
  rebound(sim, stats);
  boing(sim);
  hitCeiling(sim);
  moveClone(sim, dt);
  actStance(sim, dt);
  settleBody(sim, dt);
  loseSlime(sim, dt);

  p.animTime += dt * 18;
  p.rollPhase += p.vx * dt * 0.085;
  p.flipTimer = Math.max(0, p.flipTimer - dt);
  p.wallTouchTimer = Math.max(0, p.wallTouchTimer - dt);
  if (p.mood && (p.moodTimer -= dt) <= 0) p.mood = null;
  sim.tricks.warm(sim.combo);
  const tossing = thrown(sim.tricks.current?.gun);
  // On a wall, on the line and under the ceiling the line goes on.
  if (sim.tricks.line && (p.wallStick !== 0 || p.grappleActive || !p.onGround)) sim.tricks.lineLeft = LINE_KEEP;
  sim.tricks.update(dt, p.onGround, sim.tricks.current && !p.onGround && !p.grappleActive ? airTime(sim) : Infinity);
  if (tossing) looseGun(sim);
  if (tossing && !sim.tricks.current && sim.tricks.flight.catchTime && eligible(sim)) caught(sim);
}

/** Speed sideways, on the ground, in the air and during a dash. */
export function run(sim: GameSimulation, dt: number, stats: Stats, moveX: number, moveY: number, atApex: boolean): void {
  const p = sim.player;
  const { sw } = stats;
  // Horizontal Acceleration & 360° Curved Mid-Dash Steering.
  const onIce = p.onGround && p.groundPlat?.type === 'ice' && !sw.hasIceGrip;
  const onPoison = p.onGround && p.groundPlat?.type === 'poison';
  const onRail = p.onGround && p.groundPlat?.type === 'rail';
  if (p.leap > 0) p.leap = p.onGround ? 0 : p.leap - dt;
  const flies = (p.flung > 0 || p.leap > 0) && !p.onGround;
  const top = stats.moveSpeed * RUN_TOP * (onPoison ? 0.75 : 1) * (onRail ? 1.3 : 1) * (atApex ? 1.08 : 1) * (p.wet ? WADE : 1) * (p.puddle > 0 ? PUDDLE.pace : 1);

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
    if (Math.abs(moveX) > 0.015) {
      // In flight the speed of the throw is kept for as long as the stick does not fight it.
      p.vx = accelerate(p.vx, moveX, flies ? Math.max(top, p.vx * Math.sign(moveX) * 0.998) : top, stats.accel * aMul, dt, p.onGround);
    } else {
      const drag = p.puddle > 0 ? 0.988 : p.onGround ? (onIce ? 0.986 : onRail ? 0.95 : 0.7) : flies ? 0.994 : 0.935;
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

/** The feather: as slow as a fall that costs nothing, for as long as the plasma lasts. */
const GLIDE = { speed: 165, plasma: 44, after: 70 } as const;

function glides(sim: GameSimulation, stats: Stats, held: boolean, down: boolean): boolean {
  const p = sim.player;
  // The button is still down from the jump itself, so it takes a little of the fall before it opens.
  return stats.perks.mode.fall === 'fm_feather' && held && !down && !p.onGround && !p.meteorSlamActive && (p.vy > GLIDE.speed || (p.vy > 60 && p.drop > GLIDE.after));
}

/** Gravity: light at the top of a jump, heavy on the way down, cut short when jump is let go. */
export function fall(sim: GameSimulation, dt: number, stats: Stats, atApex: boolean): void {
  const p = sim.player;
  const { sw } = stats;
  // Gravity: heavier on the way down, and a jump is cut short when the button is let go.
  const jumpHeld = input.isHeld('jump');
  const holdingDown = input.moveY > 0.45;
  // Down is no way to fall faster. Throwing himself at the ground is a move, and has to be learnt.
  const dives = holdingDown && !!sim.race;
  p.gliding = false;
  if (sail(sim, dt, jumpHeld)) return;
  let gravMul = atApex ? TOP_PULL : p.vy > 35 ? weight.pull : 1;

  // Crisp Variable Jump Height when releasing Jump early.
  if (!jumpHeld && !(assisted(sim) && sim.side?.slide) && p.vy < -85 && p.flipTimer <= 0 && p.flung <= 0) {
    gravMul = CUT_PULL;
    p.vy *= Math.pow(0.86, dt * 60);
  }

  if (sw.thrusterMode === 'hover' && jumpHeld && p.vy > 35 && !holdingDown) {
    gravMul = 0.24; // Zero-G Hover glide
    p.vy = Math.min(p.vy, 145);
  } else if (glides(sim, stats, jumpHeld, holdingDown) && rpg.usePlasma(GLIDE.plasma * dt)) {
    p.gliding = true;
    gravMul = 0.1;
    p.vy += (Math.min(p.vy, GLIDE.speed) - p.vy) * Math.min(1, dt * 11);
    if (Math.random() < 26 * dt) fx.spawnParticles(p.x + (Math.random() - 0.5) * p.r * 2, p.y - p.r * 0.6, 1, '#bff6ff', 46, 2.4, -120, false, -Math.PI / 2, 0.6, true);
  } else if (dives && p.vy > -75) {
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
    p.vy = Math.min(p.vy, p.meteorSlamActive ? SLAM_SPEED : dives ? DIVE_SPEED : weight.speed);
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

/** Seconds on the ground that still count as the same dance. */
const BEAT = 0.17;

/** One hop right after another gets higher, up to four in a row. */
function keepStep(sim: GameSimulation, stats: Stats): number {
  const p = sim.player;
  if (stats.perks.mode.jump !== 'jm_bounce') return 1;
  p.steps = sim.time - p.landedAt < BEAT ? Math.min(4, p.steps + 1) : 0;
  if (!p.steps) return 1;
  fx.spawnShockwave(p.x, p.y + p.r, '#2ef79f', 46 + p.steps * 16, 0.24);
  fx.spawnText(p.x, p.y - 34, tr`Takt ${p.steps}`, '#2ef79f', 13 + p.steps * 1.5);
  return 1 + p.steps * 0.05;
}

/** A jump with speed keeps that speed, and gets some more. */
function leap(sim: GameSimulation, stats: Stats): void {
  const p = sim.player;
  if (stats.perks.mode.jump !== 'jm_long' || Math.abs(input.moveX) < 0.4) return;
  const top = stats.moveSpeed * RUN_TOP;
  const way = Math.sign(input.moveX);
  if (p.vx * way < top * 0.6) return;
  p.vx = way * Math.max(Math.abs(p.vx), top * 1.35);
  p.leap = 0.6;
  fx.spawnParticles(p.x, p.y + p.r * 0.7, 9, '#9dffd8', 230, 3, 120, false, way > 0 ? Math.PI : 0, 0.6, true);
}

/** Uses the buffered jump press: from the ground, off a wall or in the air. */
export function jump(sim: GameSimulation, stats: Stats): void {
  const p = sim.player;
  const { sw } = stats;
  if (p.coyoteTimer > 0 || p.onGround) {
    if (p.puddle > 0) rise(sim);
    post(sim, 'jump');
    if (p.wet && p.groundPlat?.patch?.kind === 'water') {
      const amount = sim.mutations.water(p.groundPlat);
      if (amount) {
        rpg.addPlasma(amount);
        fx.spawnText(p.x, p.y-36, '+'+amount+' plasma', '#94edff', 16);
      }
    }
    jumpStrands(sim, p.onGround ? p.groundPlat : null);
    const isWaveDash = sw.thrusterMode === 'wavedash' && p.waveDashWindow > 0;
    p.vy = -stats.jumpVel * (!sim.school && sim.assistance.boost ? 1.42 : 1) * (isWaveDash ? 0.92 : 1.0) * (p.wet ? WET_JUMP : 1) * keepStep(sim, stats) * beatLift(sim);
    if (isWaveDash) {
      achievements.unlock('ach_wavedash');
      p.vx = p.facing * stats.moveSpeed * 1.9;
      p.waveDashWindow = 0;
      fx.spawnShockwave(p.x, p.y + p.r, '#ffbe3b', 95);
      fx.spawnText(p.x, p.y - 32, 'Wave-dash', '#ffbe3b', 16);
    } else if (p.platLiftBuffer > 0) {
      p.vx += p.platLiftVx * 0.45;
    }
    if (!isWaveDash) leap(sim, stats);
    didMove(sim, 'hop');
    p.onGround = false;
    p.groundPlat = null;
    p.hop = true;
    p.coyoteTimer = 0;
    p.jumpBuffer = 0;
    p.meteorSlamActive = false;
    impulseSquish(sim, 0.7, 1.42);
    sfx.playJump(1, p.x);
    splash(sim, Math.abs(p.vx) > 190 ? 'run' : 'hop');
    coach.completeIfActive('tut_lab_move_jump', 'tut_lab_fire_recoil');

    // Static Gel Capacitor Relic: fires chain lightning on jump.
    if (rpg.hasRelic('rel_static')) fireChainLightning(sim, p.x, p.y, stats.weaponDmg * 1.5);
  } else if (
    can(sim, 'wall') && (((p.wallStick !== 0 || p.wallStickBuffer > 0) && sw.hasIceGrip) ||
    // In good flow, or with the legs for it, Vex can kick off a wall without the implant.
    (p.wallTouchTimer > 0 && p.kicks < Math.max(sim.school ? 1 : 0, sim.time <= sim.mutations.kickUntil ? 1 : 0, sim.tricks.tier >= 1 ? 1 : 0, stats.perks.wallKicks)))
  ) {
    const wDir = p.wallStick !== 0 ? p.wallStick : p.wallTouchTimer > 0 ? p.wallTouch : p.lastWallDir;
    p.kicks++;
    p.hop = false;
    p.wallTouchTimer = 0;
    wallStrands(sim, wDir);
    p.wallSlap = 0;
    wallImpulse(p, wDir, stats.jumpVel, stats.moveSpeed);
    if (sim.mutations.kick(sim.time)) {
      p.vx *= 1.2;
      fx.spawnText(p.x,p.y-40,tr`Aj!`,'#83ffbd',20);
      fx.spawnShockwave(p.x,p.y,'#83ffbd',65);
    }
    p.wallStick = 0;
    p.wallStickBuffer = 0;
    p.jumpBuffer = 0;
    p.meteorSlamActive = false;
    impulseSquish(sim, 0.7, 1.4);
    p.facing = -wDir;
    const flight = sim.tricks.flight;
    if (!flight.wall && sim.tank.wallBoost) {
      p.vx *= 1 + sim.tank.wallBoost;
      fx.spawnParticles(p.x + wDir * p.r, p.y, 6, '#d7ff70', 210, 3, 380, false, wDir > 0 ? Math.PI : 0, 1);
    }
    flight.wall = true;
    armBank(sim);
    if (p.dashCdTimer > 0 && !flight.kickRefunded && rpg.hasSkill('k10')) {
      flight.kickRefunded = true;
      sim.mutations.kickAt = sim.time;
      p.dashCdTimer = Math.max(0, p.dashCdTimer - kickMs(rpg.variant('k10')) / 1000);
      fx.spawnShockwave(p.x + wDir * p.r, p.y, '#38e8ff', 54);
      fx.spawnParticles(p.x, p.y, 8, '#b8ffff', 190, 3, 180, false, wDir > 0 ? Math.PI : 0, .8, true);
    }
    trick(sim, 'wall');
    didMove(sim, 'wall');
    tellSchool(sim, 'kick');
    sfx.playJump(1.18, p.x, 'wall-kick');
    splash(sim, 'wall');
  } else if (p.airLeft > 0 && !headBelow(sim) && !groundBelow(sim)) {
    p.vy = -stats.jumpVel * stats.airJump;
    p.hop = false;
    p.cling = 0;
    p.airLeft--;
    p.jumpBuffer = 0;
    p.meteorSlamActive = false;
    trick(sim, 'double');
    impulseSquish(sim, 0.7, 1.44);
    splash(sim, 'double');
    sfx.playJump(1.28, p.x, 'hop-air');
    fx.spawnShockwave(p.x, p.y + 10, '#ffbe3b', 56);
  } else if (!headBelow(sim) && !p.grappleActive) airTrick(sim, stats);
}
