import { sfx } from '../../audio/AudioEngine';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import { rpg } from '../../rpg/Progression';
import { HP } from '../../rpg/Vitality';
import { coach } from '../../ui/TutorialCoach';
import type { Platform } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { throwUp } from './HeadBounce';
import { crashDamage, DROP, dropDanger, gradeLanding, HAMMER } from '../Landing';
import { timeToHit } from '../Timing';
import { damagePlayer } from './Damage';
import { RUN_TOP } from './Motion';
import { feel, impulseSquish, trick } from './Moves';
import { addFever, checkComboMilestones } from './Rewards';
import { burstRing, jumpStrands, sprayDown } from './Slime';
import type { Stats } from './Types';

/** A stomp is meant to hit the ground, so it may come from higher up. */
const STOMP_REACH = 1.5;
const ANCHOR_REACH = 2.4;
/** The ball saves a miss from this much further than the limit. */
const BALL_REACH = 1.55;

/** A press of the jump button. One that comes too soon after the last is hammering, and no timing. */
export function brace(sim: GameSimulation, window: number): void {
  const p = sim.player;
  p.brace = p.sinceJump >= HAMMER ? window : 0;
  p.sinceJump = 0;
}

/** Keeps count of how far Vex has dropped since something last caught the fall, and shows when it gets dangerous. */
export function countDrop(sim: GameSimulation, dt: number): void {
  const p = sim.player;
  p.sinceJump += dt;
  if (p.brace > 0) p.brace -= dt;
  const caught =
    p.onGround || p.grappleActive || p.wallStick !== 0 || p.vy < DROP.calm || (p.dashTimer > 0 && Math.sin(p.dashAngle) < 0.6);
  // Whoever is on the way to a boss falls for as long as it takes, and lands on their feet.
  if (caught || sim.arena || sim.side || sim.checkpointPhase === 'active_bridge') {
    p.drop = 0;
    return;
  }
  const reach = sim.stats.perks.fallReach;
  const before = dropDanger(p.drop, reach);
  p.drop += p.vy * dt;
  const danger = dropDanger(p.drop, reach);
  if (danger <= 0) return;
  if (before <= 0) sfx.playFall(p.x);
  if (before < 1 && danger >= 1) {
    feel(sim, 'scared', 1.2);
    cam.kickZoom(1.035);
    input.rumble(0.15, 0.4, 90);
    if (coach.tryTrigger('tut_shaft_landing')) sim.slowMoTimer = Math.max(sim.slowMoTimer, 1.1);
  }
  cam.tremble(danger * 0.15);
  if (Math.random() < danger * 46 * dt) {
    const side = (Math.random() - 0.5) * 2;
    fx.spawnParticles(p.x + side * p.r * 1.1, p.y - p.r * 0.3, 1, danger >= 1 ? '#ff5a78' : '#ffbe3b', 70, 2.6, -260, false, -Math.PI / 2, 0.5, true);
  }
}

/** The ground is so close that a press is for the landing, and not for a jump in the air. */
export function groundBelow(sim: GameSimulation): boolean {
  const p = sim.player;
  if (p.drop < DROP.warn * sim.stats.perks.fallReach) return false;
  return sim.platforms.some(
    (o) => !o.broken && !o.slack && p.x > o.x - p.r && p.x < o.x + o.w + p.r && o.y > p.y && timeToHit(o.y - p.y - p.r, p.vy) <= p.jumpBuffer + 0.03
  );
}

/** Vex comes down on a ledge. Returns true if it was far enough to need the button, whether it was pressed or not. */
export function touchDown(sim: GameSimulation, pl: Platform, y: number, stats: Stats): boolean {
  const p = sim.player;
  const { fallReach, mode } = stats.perks;
  const drop = p.meteorSlamActive ? p.drop / (mode.fall === 'fm_anchor' ? ANCHOR_REACH : STOMP_REACH) : p.drop;
  p.drop = 0;
  if (drop <= DROP.soft * fallReach || pl.type === 'arena') return false;
  if (pl.type === 'moss' && p.brace <= 0) {
    // Moss takes it all. Whoever times it anyway gets paid for that.
    sfx.playSquish(0.7, 0.4, p.x);
    fx.spawnParticles(p.x, y, 16, '#a7fff0', 190, 3.4, 60, false, -Math.PI / 2, 2.6, true);
    return false;
  }
  const grade = gradeLanding(p.brace, stats.landWindow);
  p.brace = 0;
  p.jumpBuffer = 0;
  if (grade >= 2) rollOut(sim, y, grade === 3, drop, stats);
  else if (mode.fall === 'fm_ball' && drop <= DROP.soft * fallReach * BALL_REACH && !p.meteorSlamActive) ballOff(sim, y, drop, stats);
  else crash(sim, y, drop, stats);
  return true;
}

/** The stick is up, and not to the side: out of the landing and straight into a jump. */
const upwards = (): boolean => input.moveY < -0.45 && Math.abs(input.moveX) < 0.45;

/** Out of a landing on time with the stick up. Both sticks up throw higher. */
export function springUp(sim: GameSimulation, stats: Stats): void {
  const p = sim.player;
  if (!p.spring) return;
  const both = input.aimFromStick && input.aimY < -0.5;
  throwUp(sim, stats.jumpVel * (p.spring === 3 ? 1.24 : 1.08) * (both ? 1.2 : 1) * stats.perks.spring);
  p.spring = 0;
  p.onGround = false;
  p.groundPlat = null;
  p.coyoteTimer = 0;
  p.airLeft = stats.airJumps;
  trick(sim, 'bounce', true);
  impulseSquish(sim, 0.6, 1.56);
  jumpStrands(sim, null);
  sprayDown(sim, both ? 16 : 10, 300);
  sfx.playJump(both ? 1.5 : 1.35, p.x);
  if (both) fx.spawnText(p.x, p.y - 58, tr`Superhopp`, '#ff7ad9', 19);
}

/** Right on time: the fall turns into a roll, or a jump, and the speed is kept. */
function rollOut(sim: GameSimulation, y: number, spotOn: boolean, drop: number, stats: Stats): void {
  const p = sim.player;
  const color = spotOn ? '#ff7ad9' : '#2ef79f';
  const metres = Math.round(drop / 26);
  if (Math.abs(input.moveX) > 0.2) {
    p.vx = Math.sign(input.moveX) * Math.max(Math.abs(p.vx), stats.moveSpeed * RUN_TOP * (spotOn ? 1.35 : 1.16));
  }
  p.invulnTimer = Math.max(p.invulnTimer, spotOn ? 0.3 : 0.16);
  if (upwards()) p.spring = spotOn ? 3 : 2;
  else trick(sim, 'roll', spotOn);
  feel(sim, spotOn ? 'stars' : 'cocky', 0.6);
  impulseSquish(sim, 1.5, 0.54);
  rpg.addPlasma(spotOn ? 26 : 14);
  addFever(sim, spotOn ? 16 : 8);
  sim.score += metres * (spotOn ? 24 : 12);
  sim.landings++;
  if (sim.combo > 0) sim.comboTimer = stats.comboDur;
  if (spotOn) {
    rpg.heal(HP.landing);
    sim.combo++;
    sim.comboTimer = stats.comboDur;
    sim.maxCombo = Math.max(sim.maxCombo, sim.combo);
    checkComboMilestones(sim);
    sim.freeze(0.06);
    sim.slowMoTimer = Math.max(sim.slowMoTimer, 0.14);
    cam.triggerShockwave(p.x, y);
    cam.chroma = Math.max(cam.chroma, 0.5);
  } else sim.freeze(0.03);
  cam.kickDir(0, spotOn ? 12 : 8);
  cam.kickZoom(spotOn ? 1.06 : 1.03);
  input.rumble(0.4, spotOn ? 0.9 : 0.6, 100);
  sfx.playLanding(true, spotOn, p.x);
  burstRing(p.x, y - 4, spotOn ? 14 : 9, spotOn ? 300 : 230);
  fx.spawnShockwave(p.x, y, color, spotOn ? 150 : 104, 0.3);
  fx.spawnParticles(p.x, y, spotOn ? 22 : 12, color, 260, 3.8, 320, false, -Math.PI / 2, 2.7, true);
  fx.spawnText(p.x, y - 64, spotOn ? tr`Klockren landning ${metres} m` : tr`Snygg landning ${metres} m`, color, spotOn ? 20 : 17);
}

/** Too far, and no button: flat against the rock. */
function crash(sim: GameSimulation, y: number, drop: number, stats: Stats): void {
  const p = sim.player;
  if (p.bags > 0) return popBag(sim, y);
  p.vx *= 0.15;
  p.stun = 0.34;
  impulseSquish(sim, 1.95, 0.32);
  sfx.playLanding(false, false, p.x);
  cam.kickDir(0, 18);
  burstRing(p.x, y - 4, 20, 340);
  fx.spawnShockwave(p.x, y, '#ff3358', 150, 0.34);
  fx.spawnGibs(p.x, y, 8, '#94a3b8', '#475569');
  fx.spawnText(p.x, y - 74, tr`Kraschlandning`, '#ff5a78', 21);
  damagePlayer(sim, crashDamage(drop, sim.depth, stats.perks.fallReach), 0, { inner: true, by: tr`En kraschlandning`, ease: stats.perks.fallPain });
}

/** The airbag takes this one: a bubble of gel that bursts under Vex. */
function popBag(sim: GameSimulation, y: number): void {
  const p = sim.player;
  p.bags--;
  p.vx *= 0.6;
  p.invulnTimer = Math.max(p.invulnTimer, 0.5);
  feel(sim, 'whee', 0.9);
  impulseSquish(sim, 1.6, 0.5);
  sfx.playSquish(0.62, 0.55, p.x);
  sfx.playLanding(true, false, p.x);
  cam.kickDir(0, 10);
  cam.kickZoom(1.04);
  sim.freeze(0.04);
  burstRing(p.x, y - 4, 22, 360);
  fx.spawnShockwave(p.x, y - 8, '#8ff0ff', 150, 0.36);
  fx.spawnShockwave(p.x, y - 8, '#ffffff', 86, 0.22);
  fx.spawnParticles(p.x, y - 10, 20, '#8ff0ff', 250, 4, 260, false, -Math.PI / 2, 2.8, true);
  fx.spawnText(p.x, y - 72, tr`Krockkudden tog det`, '#8ff0ff', 20);
}

/** A near miss: it hurts half as much, and Vex bounces on. */
function ballOff(sim: GameSimulation, y: number, drop: number, stats: Stats): void {
  const p = sim.player;
  p.spring = 0;
  damagePlayer(sim, crashDamage(drop, sim.depth, stats.perks.fallReach), 0, { inner: true, by: tr`En kraschlandning`, ease: stats.perks.fallPain * 0.5 });
  if (sim.mode !== 'playing') return;
  p.rebound = stats.jumpVel * 1.02;
  impulseSquish(sim, 1.7, 0.44);
  sfx.playSquish(0.9, 0.4, p.x);
  burstRing(p.x, y - 4, 16, 320);
  fx.spawnShockwave(p.x, y, '#ffbe3b', 120, 0.3);
  fx.spawnText(p.x, y - 72, tr`Studs`, '#ffbe3b', 19);
}

/** Up again right after the ground has been dealt with. */
export function rebound(sim: GameSimulation, stats: Stats): void {
  const p = sim.player;
  if (!p.rebound) return;
  throwUp(sim, p.rebound);
  p.rebound = 0;
  p.onGround = false;
  p.groundPlat = null;
  p.coyoteTimer = 0;
  p.airLeft = stats.airJumps;
  trick(sim, 'bounce');
}
