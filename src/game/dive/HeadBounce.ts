import { ringBounce } from './Rings';
import { powerGains } from './Powers';
import { can, didMove } from '../../rpg/Mastery';
import { tellSchool } from '../school/School';
import { quakePct, bouncePlasma, skullPct } from '../../rpg/Variants';
import { stompStunts } from './Stunts';
import { diveGoal, post } from './Letters';
import { sfx } from '../../audio/AudioEngine';
import { DEPTH_LINE, H } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import { rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import type { GameSimulation } from '../GameSimulation';
import { GRAVITY, HOP_SPEED, throwSpeed, type Ride } from '../Gravity';
import { roofOf } from '../side/Tunnel';
import { GRADES, Grade, gradeHit } from '../Timing';
import type { TrickResult } from '../Tricks';
import { payTricks } from './AirTricks';
import { airTime, feel, impulseSquish, trick } from './Moves';
import { addFever, checkComboMilestones } from './Rewards';
import { burstRing, stompCrown } from './Slime';
import type { Stats } from './Types';

const ride: Ride = { scroll: 0, line: 0 };

function rideNow(sim: GameSimulation): Ride {
  ride.scroll = sim.scrollSpeed;
  ride.line = sim.checkpointPhase === 'none' && !sim.arena && !sim.side ? DEPTH_LINE : H;
  return ride;
}

/**
 * Better legs, a bigger gun or a pad must never make the saws more dangerous than they are for a small
 * hop. Whatever goes up too fast is slowed down along the arc that turns just below them.
 */
export function brakeUnderSaws(sim: GameSimulation): void {
  const p = sim.player;
  const least = HOP_SPEED * 0.72;
  if (p.vy > -least || sim.checkpointPhase === 'lab_intro') return;
  // Far down there is always room, and nothing to work out.
  if (p.vy * p.vy < GRAVITY * (p.y - p.r - roofOf(sim) - 60) * 1.1 && p.y < DEPTH_LINE) return;
  p.vy = -throwSpeed(-p.vy, p.y, roofOf(sim) + p.r + 16, rideNow(sim), least);
}

/** Something the shaft does to Vex. It throws high, but never all the way into the saws. */
export function throwUp(sim: GameSimulation, speed: number): void {
  const p = sim.player;
  p.hop = false;
  p.cling = 0;
  p.throws = 0;
  p.vy = -throwSpeed(speed, p.y, roofOf(sim) + p.r + 30, rideNow(sim));
}

/** What a head has to tell about itself. */
export interface Head {
  target?: object;
  x: number;
  y: number;
  r: number;
  /** Times the height it throws: a balloon gives more than a rock. */
  spring: number;
  /** A boss: everything is heavier. */
  big?: boolean;
}

export interface Bounce {
  grade: Grade;
  crit: number;
  move: TrickResult | null;
}

const result: Bounce = { grade: 0, crit: 1, move: null };

/** Vex lands on a head and goes up again. The better the timing and the longer the row, the bigger it gets. */
export function headBounce(sim: GameSimulation, stats: Stats, head: Head): Bounce {
  const p = sim.player;
  const impact = p.vy;
  const grade = !can(sim, 'stomp') ? 0 : gradeHit(p.jumpBuffer, stats.timedWindow, input.isHeld('jump') && p.vy > 40);
  const g = GRADES[grade];
  tellSchool(sim, 'bounce', grade);
  if (grade >= 2) didMove(sim, 'stomp');
  const timed = grade >= 2;
  if (grade===3 && stats.fit.grip==='mod_teeth') sim.gear.teeth=sim.time+1.2;
  if (grade === 3 && rpg.hasSkill('b9')) sim.mutations.echo = true;

  p.airLeft = stats.airJumps;
  p.meteorSlamActive = false;
  p.kicks = 0;
  p.jumpBuffer = 0;
  p.onGround = false;
  const guard = grade === 3 ? sim.tank.flipGuard : 0;
  p.invulnTimer = Math.max(p.invulnTimer, (head.big ? 0.42 : 0.25) + guard);
  if (guard) fx.spawnShockwave(p.x, p.y, '#76eaff', p.r * 1.65, .25 + guard);

  payTricks(sim);
  const move = trick(sim, timed ? 'perfect' : 'stomp', timed, g.climb, airTime(sim, -stats.jumpVel * g.up * head.spring));
  const row = sim.tricks.climb;
  // Every head in a row throws a little higher, so there is air for the bigger flips.
  throwUp(sim, stats.jumpVel * g.up * head.spring * (timed ? stats.perks.spring : 1) * (1 + Math.min(8, row - 1) * 0.025));

  if (sim.checkpointPhase !== 'lab_intro') post(sim, 'head');
  saveStore.data.totalFlips = (saveStore.data.totalFlips || 0) + 1;
  sim.combo += g.combo;
  sim.comboTimer = stats.comboDur;
  if (sim.combo > sim.maxCombo) sim.maxCombo = sim.combo;
  checkComboMilestones(sim);
  powerGains(sim, 'bounce');
  ringBounce(sim);
  addFever(sim, g.fever * (head.big ? 1.3 : 1));
  rpg.addPlasma((rpg.hasSkill('e6') ? bouncePlasma(rpg.variant('e6')) : 0) + g.plasma * (head.big ? 1.5 : 1));

  const heft = head.big ? 1.35 : 1;
  feel(sim, row >= 3 ? 'menace' : timed ? 'stars' : 'fierce', row >= 3 ? 0.62 : timed ? 0.55 : 0.3);
  impulseSquish(sim, 1.4 + grade * 0.07, 0.6 - grade * 0.05);
  sim.freeze(g.freeze * (head.big ? 1.15 : 1));
  if (g.slow > 0) sim.slowMoTimer = Math.max(sim.slowMoTimer, g.slow);
  cam.addTrauma(g.trauma * heft);
  cam.kickZoom(1 + (g.zoom - 1) * heft);
  cam.kickDir(0, (4 + grade * 2.5) * heft);
  input.rumble(0.3 + grade * 0.18, 0.4 + grade * 0.17, 60 + grade * 35);
  sfx.playStomp(sim.combo + (head.big ? 3 : 0), timed, head.x);
  if (grade === 3) sfx.playTrick(3, true, head.x);

  // Right under Vex, where the hit is: sparks, a ring, and slime pressed out to all sides.
  const top = head.y - head.r * 0.5;
  fx.spawnParticles(head.x, top, grade === 3 ? 9 : 8 + grade * 5, g.color, 230 + grade * 45, 4.2, 180, false, null, Math.PI * 2, true);
  fx.spawnShockwave(head.x, top, g.color, 60 + grade * 26);
  if (grade === 3) stompCrown(p.x, p.y + p.r * .8, p.vx, impact, head.big);
  else burstRing(p.x, p.y + p.r * 0.7, 4 + grade * 4, 170 + grade * 60);
  if (timed) {
    cam.chroma = Math.max(cam.chroma, 0.35 + grade * 0.13);
    fx.spawnSlash(head.x, head.y, g.color, 120 + grade * 20);
  }
  if (grade === 3) {
    cam.triggerShockwave(head.x, top);
    if (head.target && rpg.hasSkill('e12')) {
      sim.mutations.quakes.push({
        x: head.x + (sim.side?.gone ?? 0), y: top + sim.travel, delay: .18, room: sim.side,
        damage: stats.stompDmg * quakePct(rpg.variant('e12')) / 100,
      });
    }
  }
  if (!head.target) sim.tricks.flight.lastPerfect=null;
  const flight = head.target && stompStunts(sim, head.target, head.x, top, grade===3);
  if (flight?.fresh && flight.count === 2) feel(sim, 'puffed', .44);
  const punch = flight?.fresh && flight.count === 3 && rpg.hasSkill('e10');
  if (punch) {
    sim.mutations.punchAt = sim.time;
    fx.spawnShockwave(head.x, top, '#ffbe3b', 110, .28);
    fx.spawnParticles(head.x, top, 12, '#ffdd6b', 310, 4, 490);
  }
  if (flight?.fresh && flight.count === 3) {
    feel(sim, 'cheeky', .68);
    diveGoal(sim, 'hats');
    fx.spawnText(head.x, head.y + head.r + 10, tr`Pall`, '#ffe1a0', 13);
  }
  if (flight?.badge?.id==='crown') {
    feel(sim,'smug',1.18);
    sfx.playRune(8,p.x,.55);
  }
  if (flight?.badge?.id === 'yoyo' || flight?.badge?.id === 'office') {
    feel(sim, flight.badge.mood, .82);
    fx.spawnParticles(head.x, top, 12, flight.badge.color, 210, 3, 0, false, -Math.PI / 2, 1.4, true);
  }
  const name = move ? move.trick.name : g.name;
  const said = flight?.badge?.name ?? (row === 3 ? tr`Hattprovning` : row === 6 ? tr`Massgrav` : grade === 3 ? tr`Klockren ${name}` : name);
  // Keep the callout clear of the rising gel and any podium badge.
  const labelY = grade === 3 ? Math.max(top + 54, head.y + head.r + 36) : head.y - head.r - 16;
  fx.spawnText(head.x, labelY, `${said} x${sim.combo}`, flight?.badge?.color ?? g.color, 15 + grade * 2 + Math.min(4, row * 0.5));

  result.grade = grade;
  result.crit = g.crit * (row > g.climb && rpg.hasSkill('e8') ? 1.25 : 1);
  if (punch) result.crit *= 1 + skullPct(rpg.variant('e10')) / 100;
  result.move = move;
  return result;
}
