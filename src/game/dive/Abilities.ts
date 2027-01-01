import { traitParry } from './Traits';
import { didMove } from '../../rpg/Mastery';
import { tellSchool } from '../school/School';
import { diveGoal } from './Letters';
import { fireSnap, mendHeart, payInterest } from "./PairEffects";
import { refundHP } from '../../rpg/Variants';
import { nearestIncoming, PARRY_COST, reflectable } from '../Parry';
import { awardStunt, cardStunt } from './Stunts';
import { sfx } from '../../audio/AudioEngine';
import { CEIL_SPIKE_H, H, SHAFT_L, SHAFT_R } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { achievements } from '../../platform/Achievements';
import { cam } from '../../rendering/Camera2D';
import { rpg } from '../../rpg/Progression';
import { coach } from '../../ui/TutorialCoach';
import type { GameSimulation } from '../GameSimulation';
import { killEnemy } from './Enemies';
import { mustLand } from './Falls';
import { feel, impulseSquish, trick } from './Moves';
import { spawnMitosisClone } from './Rewards';
import { sprayAround } from './Slime';
import type { Stats } from './Types';
import { fireProjectile, updateAimAngle } from './Weapons';

/** Parasite wetware: steers the enemy that was taken over until Vex breaks out. */
export function rideHijacked(sim: GameSimulation, dt: number, stats: Stats): void {
  const p = sim.player;
  const before = p.hijackTimer;
  p.hijackTimer -= dt;
  if (sim.chains.acidHeld && before > .45 && p.hijackTimer <= .45 && p.hijackTimer > 0) {
    sfx.playRune(4, p.x, .85);
  }
  p.onGround = false;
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
  if (sim.chains.acidHeld && p.hijackTimer>0 && p.hijackTimer<=.45 && input.consumePress('jump')) {
    sim.chains.deliver(sim);
    p.hijackTimer=0;
    sim.tricks.endFlight();
    sim.tricks.flight.escaped = true;
    p.vy=-stats.jumpVel;
    sfx.playJump(1.3,p.x);
    return;
  }
  if (p.hijackTimer <= 0) {
    const acid=sim.chains.acidHeld?18:0;
    sim.chains.acidHeld=false;
    sim.tricks.endFlight();
    sim.tricks.flight.escaped = true;
    // Chestburst slow-mo explosion.
    sfx.playExplosion(p.x, true);
    sim.slowMoTimer = 0.35;
    cam.addTrauma(0.8);
    cam.chroma = 0.95;
    input.rumble(0.95, 0.7, 260);
    fx.spawnShockwave(p.x, p.y, '#ff3358', 210);
    fx.spawnParticles(p.x, p.y, 38, '#ff3358', 360, 5.5, 420);
    fx.spawnText(p.x, p.y - 40, tr`Utbrytning`, '#ff3358', 20);
    for (const e of sim.enemies) {
      if (!e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 190) {
        e.hp -= 160 + (Math.hypot(e.x-p.x,e.y-p.y)<115?acid:0);
        if (e.hp <= 0) killEnemy(sim, e, true);
      }
    }
    p.vy = -stats.jumpVel * 1.1;
  }
}

/** Slows time and sends nearby shots back. With scrap armour it throws the scrap instead. */
export function parry(sim: GameSimulation, stats: Stats): void {
  const p = sim.player;
  const { sw } = stats;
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
    fx.spawnText(p.x, p.y - 34, tr`Splitterstorm`, '#fbbf24', 18);
  } else if (sim.time < sim.mutations.freeParryUntil || rpg.usePlasma(PARRY_COST)) {
    if (rpg.feverTimer <= 0) sim.mutations.freeParryUntil = -1;
    p.chronoFieldTimer = 2.6;
    sfx.playSkillUnlock();
    cam.kickZoom(1.06);
    cam.chroma = 0.65;
    input.rumble(0.4, 0.8, 160);
    fx.spawnShockwave(p.x, p.y, '#fde047', sim.parryRadius);
    // Chrono-Parry reflects nearby enemy projectiles with a relic bonus.
    let parried = 0;
    // The highlighted shot leads the fan. A departing shot can also be caught.
    let lead = sim.bankReady ? nearestIncoming(sim.projectiles, p.x, p.y, sim.parryRadius) : undefined;
    for (const pj of sim.projectiles) {
      if (reflectable(pj, p.x, p.y, sim.parryRadius)) {
        lead ??= pj;
        pj.fromPlayer = true;
        pj.reflected = true;
        pj.banked = sim.bankReady;
        pj.vx *= -1.8;
        pj.vy *= -1.8;
        pj.dmg = stats.weaponDmg * (1 + sim.tank.reflectedBoost) * (rpg.hasRelic('rel_chrono_re') ? 3.5 : 2.2);
        pj.color = '#fde047';
        parried++;
      }
    }
    if (parried > 0) {
      diveGoal(sim,'parry');
      traitParry(sim);
      didMove(sim, 'parry');
      tellSchool(sim, 'parry');
      sim.reflectedAt = sim.time;
      if (rpg.hasSkill('v10') && rpg.hp < rpg.maxHp) {
        const before = rpg.hp;
        rpg.heal(refundHP(rpg.variant('v10')));
        sim.mutations.refundAt = sim.time;
        fx.spawnText(p.x, p.y + p.r + 10, `+${rpg.hp - before} HP`, '#8bffbf', 15);
        fx.spawnParticles(p.x, p.y, 7, '#8bffbf', 115, 3, -95);
      }
      achievements.unlock('ach_parry');
      if (rpg.hasRelic('rel_chrono_re')) rpg.addPlasma(25);
      sim.freeze(0.07);
      feel(sim, 'cool', 0.9);
      if (sim.time <= sim.mutations.comebackUntil) {
        mendHeart(sim);
        sim.mutations.comebackUntil = -1;
        cardStunt(sim, 'second', p.x, p.y);
      }
      const badge = sim.bankReady ? awardStunt(sim, 'bank', p.x, p.y)
        : p.grappleActive && !p.onGround ? awardStunt(sim, 'jury', p.x, p.y) : undefined;
      sim.tricks.flight.bankUntil = -1;
      if (badge?.id === 'bank') {
        if (lead) payInterest(sim, lead, stats.weaponDmg);
        feel(sim, badge.mood, .74);
        fx.spawnParticles(p.x, p.y, 12, badge.color, 210, 3.2, 220);
      }
      const title = badge?.name ?? tr`Parerat`;
      fx.spawnText(p.x, p.y - 44, parried > 1 ? `${title} x${parried}` : title, badge?.color ?? '#fde047', 20);
    } else {
      fx.spawnText(p.x, p.y - 34, tr`Tiden saktar in`, '#fde047', 16);
    }
    bus.emit('hud:dirty', undefined);
  }
}

/** A short burst in any direction. Some implants make it a blink or let it curve. */
export function dash(sim: GameSimulation, stats: Stats, moveX: number, moveY: number): void {
  const p = sim.player;
  const { sw } = stats;
  let dx = moveX;
  let dy = moveY;
  if (Math.hypot(dx, dy) < 0.2) {
    dx = p.facing;
    dy = 0;
  }
  if(sim.lump?.prop && !sim.side) sim.lump.dashing=true;
  sim.chains.dash(sim);
  if (rpg.hasSkill('k11')) {
    sim.mutations.lootUntil = sim.time + .7;
    fx.spawnShockwave(p.x, p.y, '#ffdc72', 78, .18);
  }
  p.dashAngle = Math.atan2(dy, dx);
  fireSnap(sim);
  const gap = p.y - p.r - CEIL_SPIKE_H;
  if (!sim.side && !p.onGround && gap > 0 && gap <= 2 * p.r && Math.sin(p.dashAngle) > .5) {
    const stunt = awardStunt(sim, 'shave', p.x, p.y);
    if (stunt) fx.spawnText(p.x, p.y + 46, stunt.name, stunt.color, 18);
  }
  p.dashCdTimer = stats.dashCd;
  didMove(sim, 'dash');
  tellSchool(sim, 'dash');
  p.invulnTimer = Math.max(p.invulnTimer, 0.28);
  p.grappleActive = false;

  if (sw.wetwareKind === 'mitosis') spawnMitosisClone(sim);
  coach.completeIfActive('tut_lab_dash');

  if (sw.thrusterMode === 'blink') {
    achievements.unlock('ach_blink');
    // Blink: straight through lasers and other dangers.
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
    // EMP damage along blink.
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
    if (Math.sin(p.dashAngle) > 0.35) p.waveDashWindow = 0.24; // Ready for Celeste Wave-Dash on touchdown
    // Long along the way it goes, whichever way that is.
    const flat = Math.abs(Math.cos(p.dashAngle)) > 0.6;
    impulseSquish(sim, flat ? 1.62 : 0.62, flat ? 0.6 : 1.58);
    sprayAround(sim, 8, 170, 2.8);
    trick(sim, 'dash');
    sfx.playDash(p.x, false);
    cam.addTrauma(0.22);
    cam.kickDir(-Math.cos(p.dashAngle) * 7, -Math.sin(p.dashAngle) * 5);
    input.rumble(0.35, 0.5, 95);
    fx.spawnParticles(p.x, p.y, 16, '#38e8ff', 200, 4.8, 90);
  }
}

/** Straight down with force enough to break cracked floors. */
export function stompDown(sim: GameSimulation, stats: Stats, asked = false): void {
  const p = sim.player;
  if (!p.onGround && !p.meteorSlamActive && (input.consumePress('slam') || asked)) {
    // Down with the stick to catch the ground, while the other one happened to be down as well.
    if (mustLand(sim) && sim.hands.up < 1) return;
    if (rpg.usePlasma(stats.stompDashTier >= 3 ? 10 : 15)) {
      sim.mutations.boosted = sim.time <= sim.mutations.slamUntil;
      sim.mutations.slamUntil = -1;
      if (sim.mutations.boosted) fx.spawnShockwave(p.x,p.y,'#ce96ff',95);
      p.meteorSlamActive = true;
      didMove(sim, 'pound');
      p.dashTimer = 0;
      p.grappleActive = false;
      p.vy = Math.max(p.vy, 980 + stats.stompDashTier * 65);
      p.vx *= 0.32;
      impulseSquish(sim, 0.54, 1.7);
      sprayAround(sim, 7, 190, 2.8);
      sfx.playStompDiveWhistle(p.x);
      cam.kickDir(0, -4);
      fx.spawnShockwave(p.x, p.y, '#818cf8', 72, 0.22);
      fx.spawnParticles(p.x, p.y, 16, '#818cf8', 210, 4.5, 220);
      bus.emit('hud:dirty', undefined);
    }
  }
}
