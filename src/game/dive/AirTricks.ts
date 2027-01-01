import { recipeFlip } from './Recipes';
import { powerGains } from './Powers';
import { traitFlip } from './Traits';
import { trinketFlip } from './Trinkets';
import { oddFlip } from './Oddities';
import { note } from './Temper';
import { eligible } from './Stunts';
import { best, feat } from '../../rpg/Emblems';
import { can, didMove } from '../../rpg/Mastery';
import { tellSchool } from '../school/School';
import { post } from './Letters';
import { sfx } from '../../audio/AudioEngine';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { achievements } from '../../platform/Achievements';
import { cam } from '../../rendering/Camera2D';
import { TIER_COLORS } from '../../rendering/vex/shared';
import { rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import { coach } from '../../ui/TutorialCoach';
import type { GameSimulation } from '../GameSimulation';
import { timeToHit } from '../Timing';
import { thrown, turnsOf, type TrickDef, type TrickLine, type TrickResult } from '../Tricks';
import { airTime, feel, impulseSquish, trick } from './Moves';
import { strike } from './Falls';
import { addFever, checkComboMilestones } from './Rewards';
import { sprayAround } from './Slime';
import type { Stats } from './Types';
import { fireEquippedCyberWeapon, type WeaponKind } from './Weapons';

const TAU = Math.PI * 2;
/** Closer to the ground than this a press is for the landing, not for a move that cannot be finished. */
const TOO_LATE = 0.26;

/** Shots around in one turn. The heavy weapons fill the circle with fewer. */
const RING: Record<WeaponKind, number> = { pistol: 14, shotgun: 8, smart: 7, railgun: 8, graviton: 4, monowire: 3, saw: 8, harpoon: 6, snot: 9 };
export const WHIRL = { cost: 16, wait: 2.4 } as const;

/** Which family of moves the left stick asks for. */
export function lineFor(moveX: number, moveY: number, vx: number): TrickLine {
  if (moveY < -0.5 && Math.abs(moveX) < 0.6) return 'grab';
  if (moveY > 0.5 && Math.abs(moveX) < 0.6) return 'back';
  if (Math.abs(moveX) < 0.25) return 'spin';
  return Math.abs(vx) > 60 && moveX * vx < 0 ? 'back' : 'front';
}

/** Something solid is so close below that there is no time for a move. */
function landsSoon(sim: GameSimulation): boolean {
  const p = sim.player;
  if (p.vy <= 0) return false;
  return sim.platforms.some(
    (o) => !o.broken && !o.slack && p.x > o.x - p.r && p.x < o.x + o.w + p.r && o.y > p.y && timeToHit(o.y - p.y - p.r, p.vy) <= TOO_LATE
  );
}

/** Nothing else to do with the button in the air: a move of the player's own. It pays when it is landed. */
export function airTrick(sim: GameSimulation, stats: Stats, line: TrickLine = lineFor(input.moveX, input.moveY, sim.player.vx), free = false): void {
  const p = sim.player;
  if (!(free || can(sim, 'flip')) || p.onGround || p.meteorSlamActive || p.dashTimer > 0 || p.wallStick !== 0 || landsSoon(sim)) return;
  const first = sim.tricks.air.count === 0;
  sim.tricks.room = airTime(sim);
  const res = sim.tricks.ask(line, Math.abs(p.vx) > 40 ? p.vx : p.facing);
  if (!res) return;
  tellSchool(sim, 'flip');
  p.jumpBuffer = 0;
  // Turning takes a little out of the fall, once.
  if (first && p.vy > 0) p.vy *= 0.78;
  impulseSquish(sim, 0.8, 1.24);
  sprayAround(sim, 4 + res.trick.tier * 2, 150 + res.trick.tier * 25, 2.4);
  show(sim, res);
  coach.completeIfActive('tut_air_trick');
  if (input.isHeld('fire')) startRing(sim, stats, res, 0.5);
}

function show(sim: GameSimulation, res: TrickResult): void {
  const p = sim.player;
  const { trick: move } = res;
  const n = sim.tricks.air.count;
  post(sim,'trick');
  if (!sim.school && saveStore.recordTrick(move.id)) firstTime(sim, move);
  sim.mutations.addTrick(sim, move.id);
  sfx.playTrick(Math.min(3, move.tier + (n > 2 ? 1 : 0)) as 0 | 1 | 2 | 3, false, p.x);
  fx.spawnText(p.x, p.y + 52, sim.tricks.multiplier() > 1 ? `${move.name} ×${sim.tricks.multiplier()}` : move.name, TIER_COLORS[move.tier], 14 + move.tier * 2);
  if (move.tier >= 2) cam.kickZoom(1.015 + move.tier * 0.005);
}

/** The very first time a move is done, everybody gets to see it: slowly, and with its name. */
export function firstTime(sim: GameSimulation, move: TrickDef): void {
  if (sim.home || sim.school || !eligible(sim) || (move.tier === 0 && !move.gun)) return;
  const p = sim.player;
  sim.slowMoTimer = Math.max(sim.slowMoTimer, Math.min(1.1, 0.35 + turnsOf(move) * 0.25));
  sfx.sound('slow-in', p.x, 0.5);
  cam.kickZoom(1.06);
  fx.spawnText(p.x, p.y - 74, tr`Nytt trick: ${move.name}`, '#ffd76a', 22);
}

/** Vex touches down. Moves that were finished are paid out, one that was not costs the whole lot. */
export function landTricks(sim: GameSimulation): void {
  const { tricks } = sim;
  const loose = thrown(tricks.current?.gun), clean = tricks.land();
  if (tricks.air.count === 0) return;
  if (clean) {
    didMove(sim, 'flip');
    // The better the moves, the bigger the bow.
    const { count, top } = tricks.air;
    strike(sim, top >= 3 || count > 3 ? 'hero' : top >= 1 || count > 1 ? 'handplant' : 'squat');
    return payTricks(sim);
  }
  const p = sim.player;
  tricks.spoil();
  p.vx *= 0.45;
  strike(sim, 'faceplant');
  impulseSquish(sim, 1.7, 0.46);
  sfx.playSquish(0.7, 0.5, p.x);
  cam.addTrauma(0.2);
  input.rumble(0.4, 0.2, 90);
  if (loose) {
    // What goes up comes down, on somebody.
    sfx.sound('anvil', p.x, 0.6, 1.3);
    fx.spawnParticles(p.x, p.y - p.r, 7, '#ffd76a', 190, 3, 320, false, -Math.PI / 2, 1.6);
    sim.slowMoTimer = Math.max(sim.slowMoTimer, 0.12);
  }
  fx.spawnText(p.x, p.y - 42, loose ? tr`Vapnet i skallen` : tr`Slarvig landning`, '#ff8a5a', loose ? 18 : 15);
}

/** Safe again: on a floor, on a head or on the line. */
export function payTricks(sim: GameSimulation): void {
  const { air } = sim.tricks;
  if (air.count === 0) return;
  const p = sim.player;
  const { count, top, turns } = air;
  const mult = sim.tricks.multiplier();
  const points = air.points * mult;
  if (sim.arena) sim.arena.mult = Math.max(sim.arena.mult, mult);
  sim.tricks.clearAir();
  sim.tricks.extend();
  sim.score += points * (rpg.feverTimer > 0 ? 2 : 1);
  // What pays for the shots of the next one.
  rpg.addPlasma(4 * count + 4 * top);
  addFever(sim, 2 * count + 3 * top);
  if (sim.combo > 0) sim.comboTimer = sim.stats.comboDur;
  if (count >= 2 || top >= 2) {
    sim.combo++;
    sim.comboTimer = sim.stats.comboDur;
    sim.maxCombo = Math.max(sim.maxCombo, sim.combo);
    checkComboMilestones(sim);
  }
  if (count >= 3) achievements.unlock('ach_air3');
  if (eligible(sim)) {
    if (count >= 5) feat('ms-alltpaengang');
    if (turns >= 7) feat('mb-sjuvarv');
    best('ms-ansvarig', Object.keys(saveStore.data.tricks).length);
  }
  if (top === 3) achievements.unlock('ach_top_trick');
  const color = TIER_COLORS[Math.min(3, top + (count > 2 ? 1 : 0))];
  feel(sim, top >= 2 || count > 2 ? 'proud' : 'cheeky', 0.7);
  if (p.onGround) note(sim, 'flip', 0.5);
  oddFlip(sim);
  trinketFlip(sim);
  traitFlip(sim);
  powerGains(sim, 'flip');
  recipeFlip(sim);
  fx.spawnText(p.x, p.y - 46, mult > 1 ? tr`Satt! ${points} ×${mult}` : tr`Satt! +${points}`, mult > 4 ? '#ffd76a' : color, 15 + Math.min(11, count + top + mult));
  if (mult > 1) sfx.sound('streak', p.x, Math.min(1, 0.4 + mult * 0.08), 0.9 + mult * 0.06);
  if (!sim.school && (top >= 1 || count >= 2)) {
    const grade = top >= 3 || mult >= 5 || count >= 5 ? 2 : top >= 2 || count >= 3 ? 1 : 0;
    sim.medal = { grade, at: sim.time };
    sfx.sound('stamp', p.x, 0.42 + grade * 0.14, 1.25 - grade * 0.14);
  }
  if (top < 2 && count < 3 && mult < 4) return;
  fx.spawnShockwave(p.x, p.y + p.r * 0.6, color, 84 + top * 14, 0.3);
  fx.spawnParticles(p.x, p.y + p.r * 0.6, 8 + top * 5, color, 240, 3.2, 260, false, -Math.PI / 2, 2, true);
  input.rumble(0.2 + top * 0.08, 0.4, 80);
}

/** The aim was whirled around: Vex goes with it and shoots in every direction. */
export function whirl(sim: GameSimulation, stats: Stats, dir: number): void {
  const p = sim.player;
  if (p.whirlCd > 0 || p.ring > 0 || p.meteorSlamActive || sim.home) return;
  if (!rpg.usePlasma(WHIRL.cost)) return;
  if (p.grappleActive) {
    // On the line the line does the carrying.
  } else if (p.onGround) {
    p.vy = -stats.jumpVel * 0.62;
    p.onGround = false;
    p.groundPlat = null;
    p.coyoteTimer = 0;
  } else p.vy = Math.min(p.vy, 60);
  p.whirlCd = WHIRL.wait;
  p.facing = dir;
  const res = trick(sim, 'whirl');
  if (!res) return;
  sim.tricks.dir = dir;
  if (!p.onGround && !p.grappleActive) sim.tricks.count(res);
  coach.completeIfActive('tut_whirl');
  achievements.unlock('ach_whirl');
  impulseSquish(sim, 1.3, 0.78);
  sprayAround(sim, 12, 260, 3);
  feel(sim, 'evil', sim.tricks.span + 0.2);
  sfx.playSwoosh(0.9, p.x);
  cam.kickZoom(1.03);
  cam.chroma = Math.max(cam.chroma, 0.4);
  fx.spawnShockwave(p.x, p.y, TIER_COLORS[res.trick.tier], 130, 0.36);
  startRing(sim, stats, res, 0.8);
}

/** Shots all the way around for as long as the move takes. */
function startRing(sim: GameSimulation, stats: Stats, res: TrickResult, damage: number): void {
  const p = sim.player;
  const { trick: move } = res;
  if (thrown(move.gun)) return;
  const turns = Math.max(1, Math.round(Math.abs(move.roll) + Math.abs(move.twist)));
  if (move.gun !== 'whirl' && !rpg.usePlasma(WHIRL.cost * 0.6)) return;
  sim.tricks.locked = true;
  p.ring = p.ringTime = sim.tricks.span * 0.92;
  p.ringTurns = Math.min(2, turns);
  p.ringFrom = p.aimAngle;
  p.ringShots = 0;
  p.ringDamage = damage;
  p.fireCdTimer = Math.max(p.fireCdTimer, p.ring + stats.fireInterval);
}

/** Radians off a shot around may bend to hit what is there. Half the gap to its neighbour, so nothing slips through. */
function snap(sim: GameSimulation, angle: number, cone: number): number {
  const p = sim.player;
  let best = cone;
  const look = (x: number, y: number) => {
    if (Math.hypot(x - p.x, y - p.y) > 520) return;
    let d = Math.atan2(y - p.y, x - p.x) - angle;
    d -= Math.round(d / TAU) * TAU;
    if (Math.abs(d) < Math.abs(best)) best = d;
  };
  for (const e of sim.enemies) if (!e.dead) look(e.x, e.y);
  if (sim.activeBoss) look(sim.activeBoss.x, sim.activeBoss.y);
  return best === cone ? angle : angle + best;
}

/** One step of the shots around. The weapon points where the next one goes. */
export function shootAround(sim: GameSimulation, dt: number, stats: Stats): void {
  const p = sim.player;
  if (p.whirlCd > 0) p.whirlCd -= dt;
  if (p.ring <= 0) return;
  p.ring -= dt;
  const done = Math.min(1, 1 - p.ring / p.ringTime);
  const { dir } = sim.tricks;
  const whole = RING[stats.sw.weaponKind] * p.ringTurns;
  const angleOf = (part: number) => p.ringFrom + dir * part * p.ringTurns * TAU;
  while (p.ringShots < whole && p.ringShots / whole <= done) {
    const a = angleOf(p.ringShots / whole);
    p.aimAngle = snap(sim, a, (TAU / RING[stats.sw.weaponKind]) * 0.5);
    fireEquippedCyberWeapon(sim, stats, { damage: p.ringDamage, loud: p.ringShots % 3 === 0 });
    p.ringShots++;
  }
  p.aimAngle = angleOf(done);
}
