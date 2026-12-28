import { feat } from '../../rpg/Emblems';
import { tr } from '../../i18n';
import { can, didMove } from '../../rpg/Mastery';
import { tellSchool } from '../school/School';
import { slimeware } from '../../slimeware/SlimewareSystem';
import { primeSnap } from './PairEffects';
import { greetWorker } from '../home/NightShift';
import { flingTeeth } from './Chatterbox';
import { slugPct } from '../../rpg/Variants';
import { fireProjectile } from './Weapons';
import { armBank, eligible } from './Stunts';
import { catchable, startHaul } from '../side/Freight';
import { diveGoal, post } from './Letters';
import { grown } from '../../rpg/Growth';
import { sfx } from '../../audio/AudioEngine';
import { fx } from '../../core/ParticlePool';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import { TIER_COLORS } from '../../rendering/vex/shared';
import { rpg } from '../../rpg/Progression';
import type { Enemy, Lantern, Platform } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { roofOf } from '../side/Tunnel';
import { anchorCost, letGo, LINE_REACH, stepSwing, SWING_SECONDS, throwLine } from '../Swing';
import { payTricks } from './AirTricks';
import { passBottom, throwing, touchDown } from './Pump';
import { hijack } from './Enemies';
import { feel, impulseSquish, trick } from './Moves';
import { checkComboMilestones } from './Rewards';
import { dropLine, ribbons, wallStrands } from './Slime';
import type { Stats } from './Types';

/** Seconds of flying after a throw: light, fast, and turning. */
const FLIGHT = { perfect: 1.15, plain: 0.72 } as const;
const TAU = Math.PI * 2;

/** Where the line would hold right now. One object, filled again every time. */
export const aimPoint = { x: 0, y: 0, lamp: undefined as Lantern | undefined, plat: null as Platform | null, found: false };

/**
 * The arm grows twice. A short one throws once in every jump, a longer one twice, and the whole one as often as
 * it likes. In tunnels and rooms the hooks hang where a hook should, so there it always reaches.
 */
export const ropeLevel = (sim: GameSimulation): 1 | 2 | 3 => (sim.side || sim.home || can(sim, 'rope3') ? 3 : can(sim, 'rope2') ? 2 : 1);
const ARM = { 1: { reach: 0.7, seconds: 0.67, throws: 1 }, 2: { reach: 0.85, seconds: 0.84, throws: 2 }, 3: { reach: 1, seconds: 1, throws: Infinity } } as const;
const ropeReach = (sim: GameSimulation) => (LINE_REACH * sim.stats.perks.reach + sim.tank.extraReach) * ARM[ropeLevel(sim)].reach;
/** No lines left before the next landing or bounce. */
export const ropesOut = (sim: GameSimulation): boolean => sim.player.throws >= ARM[ropeLevel(sim)].throws;
/** So soon after letting go, the next line is one move with the last. */
const SNAP = 0.45;

/** Looks for the best thing to throw at: lanterns before ledges, and rather ahead than behind. */
export function findAnchor(sim: GameSimulation): boolean {
  const p = sim.player;
  const push = input.moveX;
  const way = Math.abs(push) > 0.2 ? Math.sign(push) : Math.abs(p.vx) > 60 ? Math.sign(p.vx) : p.facing;
  const reach = ropeReach(sim);
  let best = Infinity;
  aimPoint.found = false;
  aimPoint.lamp = undefined;
  if (ropesOut(sim)) return false;
  const box=sim.side?.scene && catchable(sim,sim.side);
  if(box) {
    aimPoint.x=box.x;aimPoint.y=box.y;aimPoint.plat=null;aimPoint.found=true;
    return true;
  }
  const offer = (x: number, y: number, plat: Platform | null, bonus: number, lamp?:Lantern) => {
    if (y < roofOf(sim) + 22) return;
    // Not straight back to where the line just let go.
    const again = p.lineRest > 0 && Math.hypot(x - p.grappleX, y - p.grappleY) < 46;
    const cost = anchorCost(p, { x, y }, way, reach) - bonus + (again ? 260 : 0);
    if (cost >= best) return;
    best = cost;
    aimPoint.x = x;
    aimPoint.y = y;
    aimPoint.lamp = lamp;
    aimPoint.plat = plat;
    aimPoint.found = true;
  };
  for (const lt of sim.lanterns) offer(lt.ax + Math.sin(lt.angle) * lt.len, lt.ay + Math.cos(lt.angle) * lt.len, null, 90, lt);
  for (const pl of sim.platforms) {
    if (pl.broken || pl.slack || pl.y > p.y - 25) continue;
    const x = Math.max(pl.x + 12, Math.min(pl.x + pl.w - 12, p.x + way * 130));
    offer(x, pl.y + pl.h, pl, 0);
  }
  return aimPoint.found;
}

const swingFor = (sim: GameSimulation, stats: Stats): number => SWING_SECONDS * ARM[ropeLevel(sim)].seconds * (stats.perks.mode.rope === 'rm_twin' ? 1.5 : 1);

/** Radians around the aim where the hook finds a head, and how fast it pulls. */
const HOOK = { cone: 0.5, speed: 980, seconds: 0.6 } as const;

/** Aimed at an enemy, the line takes hold of it and pulls Vex to its head. */
function hookOn(sim: GameSimulation): boolean {
  const p = sim.player;
  if (!input.hasManualAim) return false;
  const reach = ropeReach(sim);
  const aim = Math.atan2(input.aimY, input.aimX);
  let best: Enemy | null = null;
  let least: number = HOOK.cone;
  for (const e of sim.enemies) {
    if (e.dead || e.isHoloDummy || Math.hypot(e.x - p.x, e.y - p.y) > reach) continue;
    let off = Math.atan2(e.y - p.y, e.x - p.x) - aim;
    off = Math.abs(off - Math.round(off / TAU) * TAU);
    if (off >= least) continue;
    least = off;
    best = e;
  }
  if (!best) return false;
  payTricks(sim);
  sim.tricks.flight.yoyo.clear();
  sim.tricks.flight.bankUntil = -1;
  sim.tricks.flight.goldenRelease = false;
  sim.tricks.flight.dentures = false;
  p.hooked = best;
  sim.tricks.flight.hooked = best;
  sim.tricks.flight.hookUntil = sim.time + HOOK.seconds + .12;
  p.hookTimer = HOOK.seconds;
  p.meteorSlamActive = false;
  p.cling = 0;
  p.hop = false;
  p.onGround = false;
  p.coyoteTimer = 0;
  sfx.sound('rope-bite', p.x, .7, 1, .1, 'impact');
  sfx.playSwoosh(0.7, p.x);
  input.rumble(0.3, 0.5, 80);
  impulseSquish(sim, 0.66, 1.4);
  fx.spawnShockwave(best.x, best.y, '#c8f04f', 70, 0.24);
  return true;
}

/** In along the hook, and down on the head from right above it. */
export function reelIn(sim: GameSimulation, dt: number): void {
  const p = sim.player;
  const e = p.hooked!;
  p.hookTimer -= dt;
  const dx = e.x - p.x;
  const dy = e.y - e.r - p.r * 0.9 - p.y;
  const d = Math.hypot(dx, dy);
  const there = d < HOOK.speed * dt * 1.5 + 6;
  if (e.dead || there || p.hookTimer <= 0 || p.y - p.r < roofOf(sim) + 20) {
    p.hooked = null;
    p.dashTimer = 0;
    p.drop = 0;
    if (there && !e.dead) p.vx = 0;
    p.vy = there && !e.dead ? 260 : p.vy * 0.5;
    return;
  }
  // A dash that somebody else steers: no gravity, and nothing hurts on the way.
  p.dashTimer = 0.05;
  p.dashAngle = Math.atan2(dy, dx);
  p.vx = (dx / d) * HOOK.speed;
  p.vy = (dy / d) * HOOK.speed;
  p.invulnTimer = Math.max(p.invulnTimer, 0.12);
  if (Math.abs(dx) > 8) p.facing = Math.sign(dx);
}

/** The rope button: takes over an enemy with the parasite, or throws the line. */
export function throwRope(sim: GameSimulation, stats: Stats): void {
  const p = sim.player;
  if (startHaul(sim)) return;
  if (stats.sw.wetwareKind === 'parasite') {
    for (const e of sim.enemies) {
      if (Math.hypot(e.x - p.x, e.y - p.y) < 190 && hijack(sim, e, 'rope')) return;
    }
  }
  if (stats.perks.mode.rope === 'rm_hook' && hookOn(sim)) return;
  if (!findAnchor(sim)) return refuse(sim);
  payTricks(sim);
  // Two lines: from one to the next without losing a step.
  if (stats.perks.mode.rope === 'rm_twin' && p.lineRest > 0 && !p.onGround) {
    p.vx *= 1.16;
    p.vy *= 1.16;
    fx.spawnShockwave(p.x, p.y, '#c8f04f', 70, 0.24);
  }
  if (p.lineRest > 0 && 0.6 - p.lineRest < SNAP && !p.onGround) snap(sim, stats);
  p.throws++;
  p.pumps = 0;
  sim.gear.wind=0;
  sim.tricks.flight.yoyo.clear(p.x);
  sim.tricks.flight.bankUntil = -1;
  sim.tricks.flight.goldenRelease = false;
  sim.tricks.flight.dentures = false;
  p.grappleActive = true;
  sim.mutations.haul = { landed: 0 };
  if (sim.tricks.flight.escaped) {
    sim.tricks.flight.escaped = false;
    diveGoal(sim, 'escape');
  }
  throwLine(p, aimPoint.x, aimPoint.y);
  if(aimPoint.lamp) {
    if(sim.home) greetWorker(sim,aimPoint.lamp);
    else if(!sim.school) sim.train.board(sim,aimPoint.lamp);
  }
  p.anchorTo = aimPoint.plat;
  p.anchorOff = aimPoint.plat ? aimPoint.x - aimPoint.plat.x : 0;
  p.grappleTimer = swingFor(sim, stats);
  p.swingDir = 0;
  p.swept = 0;
  p.flung = 0;
  p.cling = 0;
  p.hop = false;
  p.meteorSlamActive = false;
  p.dashTimer = 0;
  if (!sfx.sound('rope-bite', p.x, .55)) sfx.playSquish(1.4, 0.22, p.x);
  input.rumble(0.2, 0.4, 70);
}

/** From one line straight to the next. The fingers know the way, and a little speed comes along. */
function snap(sim: GameSimulation, stats: Stats): void {
  const p = sim.player;
  tellSchool(sim, 'snap');
  if (sim.race || sim.isDailyRun || !can(sim, 'rope3')) return;
  didMove(sim, 'rope3');
  p.snaps++;
  if (stats.perks.mode.rope !== 'rm_twin') {
    p.vx *= 1.08;
    p.vy *= 1.08;
  }
  fx.spawnText(p.x, p.y - 58, p.snaps > 1 ? tr`Nytt tag × ${p.snaps}` : tr`Nytt tag`, '#8df3ff', 16 + Math.min(8, p.snaps * 2));
  fx.spawnShockwave(p.x, p.y, '#8df3ff', 60 + p.snaps * 14, 0.24);
  sfx.sound('perfect', p.x, 0.35, 1 + Math.min(0.6, p.snaps * 0.1));
}

/** A line that holds nothing, from the hand to `x`, `y` and back. `left` 1 is a whole throw, less is only the way home. */
export function cast(sim: GameSimulation, x: number, y: number, left: number): void {
  const p = sim.player;
  p.cast = left;
  p.castX = x;
  p.castY = y;
}

/** The arm is empty, and it is felt at once why nothing happened. */
function refuse(sim: GameSimulation): void {
  const p = sim.player;
  const out = ropesOut(sim);
  if (!out || p.onGround) {
    // Nothing in reach, but he throws all the same: out it goes, finds nothing, and comes slapping back.
    const way = Math.abs(input.moveX) > 0.2 ? Math.sign(input.moveX) : p.facing;
    const a = input.hasManualAim ? Math.atan2(input.aimY, input.aimX) : -Math.PI / 2 + way * 0.62;
    const far = ropeReach(sim) * 0.72;
    cast(sim, Math.cos(a) * far, Math.sin(a) * far, 1);
    impulseSquish(sim, 0.92, 1.1);
    if (!sfx.sound('rope-bite', p.x, 0.22)) sfx.playSquish(1.7, 0.14, p.x);
    if (sim.time < p.sulk) return;
    p.sulk = sim.time + 1.4;
    fx.spawnText(p.x, p.y - 54, tr`Inget att fästa i`, '#8df3ff', 15);
    return;
  }
  if (sim.time < p.sulk) return;
  p.sulk = sim.time + 1.4;
  impulseSquish(sim, 0.9, 1.12);
  sfx.sound('empty', p.x, 0.5);
  fx.spawnText(p.x, p.y - 54, ropeLevel(sim) > 1 ? tr`Bara två rep i luften` : tr`Bara ett rep i luften`, '#8df3ff', 15);
}

/** One step on the line, until it is let go. */
export function swing(sim: GameSimulation, dt: number, stats: Stats, push: number): void {
  const p = sim.player;
  if (input.isHeld('grapple')) sim.gear.windLine(sim,dt);
  p.grappleTimer -= dt;
  const pl = p.anchorTo;
  if (pl) {
    p.grappleX = pl.x + p.anchorOff;
    p.grappleY = pl.y + pl.h;
  }
  const from = Math.atan2(p.x - p.grappleX, p.y - p.grappleY);
  const along = stepSwing(p, dt, push);
  // The saws are above the arc, never in it.
  if (p.y - p.r < roofOf(sim) + 24 && p.vy < 0) p.vy *= -0.15;
  const speed = Math.abs(along);

  const way = speed > 40 ? Math.sign(along) : 0;
  const below = p.y > p.grappleY;
  const out = Math.abs(p.x - p.grappleX) > Math.abs(p.y - p.grappleY) * 0.5;
  const yo = sim.tricks.flight.yoyo;
  if (below && !p.onGround && eligible(sim)) {
    yo.sweep(p.x, p.y, sim.enemies, sim.time);
    const head = out && yo.atTurn(p.x, along, sim.time);
    if (head) {
      fx.spawnShockwave(head.x, head.y - head.r, '#ffde78', 46, .26);
      input.rumble(.08, .2, 45);
    }
  } else yo.clear();
  // Turning around far out on the arc is time for a twirl.
  if (way && p.swingDir && way !== p.swingDir) {
    p.swept = 0;
    if (out && below) trick(sim, 'swing');
  }
  if (way) p.swingDir = way;
  // Once around the anchor and back: that is a giant.
  p.swept += (speed / Math.max(60, p.lineLength)) * dt;
  if (p.swept > TAU) {
    p.swept -= TAU;
    trick(sim, 'loop');
    fx.spawnShockwave(p.grappleX, p.grappleY, '#2ef79f', p.lineLength + 30, 0.3);
  }
  // Fastest at the bottom of the arc, and that is where it is heard and felt.
  const at = Math.atan2(p.x + p.vx * dt - p.grappleX, p.y + p.vy * dt - p.grappleY);
  if (below && way && Math.sign(from) !== Math.sign(at) && Math.abs(from) < 0.5 && speed > 120) passBottom(sim, push, way, ropeLevel(sim));
  if (below && Math.sign(from) !== Math.sign(at) && Math.abs(from) < 0.5 && speed > 330) {
    sfx.playSwoosh(speed / 1000, p.x);
    cam.kickZoom(1 + speed * 0.00003);
    input.rumble(0.08 + speed * 0.0002, 0.15, 60);
  }
  cam.lean = (along / 1000) * 0.045;
  if (speed > 430 && Math.random() < speed * 0.05 * dt) {
    fx.spawnParticles(p.x - p.vx * 0.03, p.y - p.vy * 0.03, 1, '#b9ffe2', 60, 2.2, 0, false, Math.atan2(-p.vy, -p.vx), 0.3, true);
  }

  const age = swingFor(sim, stats) - p.grappleTimer;
  const jump = p.jumpBuffer > 0;
  const landed = p.onGround && age > 0.3;
  if (!jump && !landed && !pl?.broken && input.isHeld('grapple') && p.grappleTimer > 0 && p.grappleY > roofOf(sim) + 14) return;
  const manual = jump || !input.isHeld('grapple');
  if (!manual || pl?.broken || p.grappleTimer <= 0 || p.grappleY <= roofOf(sim) + 14) yo.clear();
  fling(sim, stats, age);
  if (yo.letGo(p.x, sim.time)) feel(sim, 'scared', .54);
}

/** Off the line and into the air. */
function fling(sim: GameSimulation, stats: Stats, age: number): void {
  const p = sim.player;
  p.grappleActive = false;
  // The line does not vanish out of the hand: it lets go up there and comes home.
  cast(sim, p.grappleX - p.x, p.grappleY - p.y, 0.7);
  p.anchorTo = null;
  p.lineRest = 0.6;
  p.jumpBuffer = 0;
  p.kicks = 0;
  p.airLeft = stats.airJumps;
  const perfect = letGo(p, stats.jumpVel, stats.moveSpeed, stats.perks.ease, throwing(sim));
  p.flown = 1;
  tellSchool(sim, perfect ? 'golden' : 'release');
  if (perfect) {
    didMove(sim, 'rope');
    if (eligible(sim)) feat('ms-repkonstnar');
  }
  const speed = Math.hypot(p.vx, p.vy);
  p.flung = (perfect ? FLIGHT.perfect : FLIGHT.plain) * stats.perks.flight;
  sim.tricks.flight.goldenRelease = perfect && eligible(sim);
  p.flungMoves = perfect ? 2 : speed > 620 ? 1 : 0;
  sim.mutations.slamUntil = perfect && grown('word') ? sim.time + grown('word') / 1000 : -1;
  sim.gear.release(sim);
  if (perfect) {
    if(sim.tank.coolRelease && slimeware.overheat>0 && eligible(sim)) {
      slimeware.coolOverheat(sim.tank.coolRelease);
      fx.spawnParticles(p.x,p.y,8,'#94faff',167,3.8,182);
    }
    sim.perfectSwingAt = sim.time;
    sim.chains.throwBlade(sim);
    flingTeeth(sim);
    sim.train.depart(sim);
    primeSnap(sim);
    if (rpg.hasSkill('b10')) {
      sim.mutations.slugAt = sim.time;
      const angle = Math.atan2(p.vy, p.vx);
      const damage = stats.weaponDmg * slugPct(rpg.variant('b10')) / 100;
      fireProjectile(sim, p.x, p.y, angle, damage, 'pellet', '#a6ff42', Math.max(900, speed + 280), 1, true, true, 'slug');
      fx.spawnParticles(p.x, p.y, 8, '#a6ff42', 380, 4, 90, false, angle, .38, true);
    }
    sim.gear.stunt(sim,'rope');
    if (sim.side?.take && !sim.side.take.done) sim.side.take.perfect=true;
    post(sim, 'rope');
  }
  if (perfect && rpg.hasSkill('k6')) p.dashCdTimer = 0;
  if (perfect && stats.perks.reel) rpg.addPlasma(stats.perks.reel);
  dropLine(sim, perfect);
  if (p.pumps > 0 && !sim.race) ribbons(sim, p.pumps);
  p.onGround = false;
  p.coyoteTimer = 0;
  impulseSquish(sim, 0.68, 1.42);
  sfx.playJump(perfect ? 1.45 : 1.25, p.x, 'rope-release');
  if (speed > 480) sfx.playSwoosh(0.9, p.x);
  if (Math.abs(p.vx) > 60) p.facing = Math.sign(p.vx);
  const res = age > 0.16 || perfect ? trick(sim, 'release', perfect) : null;
  if (!perfect || !res) return;
  fx.spawnShockwave(p.x, p.y, TIER_COLORS[res.trick.tier], 96);
  fx.spawnParticles(p.x, p.y, 14, '#b9ffe2', 260, 3, 0, false, Math.atan2(-p.vy, -p.vx), 0.8, true);
  cam.kickZoom(1.035);
  feel(sim, 'whee', 0.8);
  input.rumble(0.3, 0.6, 90);
  // The same throw over and over does not build a chain.
  if (sim.combo > 0 && res.variety >= 1) {
    sim.combo++;
    checkComboMilestones(sim);
  }
}

/** Flying: one move flows into the next, and a wall in the way is something to kick off from. */
export function fly(sim: GameSimulation, dt: number): void {
  const p = sim.player;
  if (p.lineRest > 0) p.lineRest -= dt;
  if (p.flown > 0) {
    if (p.onGround || p.grappleActive || p.cling > 0) touchDown(sim);
    else p.flown += Math.hypot(p.vx, p.vy) * dt;
  }
  if (p.flung <= 0) return;
  if (p.onGround || p.meteorSlamActive || p.dashTimer > 0) {
    p.flung = 0;
    return;
  }
  p.flung -= dt;
  if (p.flungMoves > 0 && !sim.tricks.current && p.flung > 0.2) {
    p.flungMoves--;
    trick(sim, 'release');
  }
  const speed = Math.abs(p.vx);
  if (speed > 380 && Math.random() < 30 * dt) {
    fx.spawnParticles(p.x - Math.sign(p.vx) * p.r, p.y + (Math.random() - 0.5) * p.r * 1.6, 1, '#d8fff0', 40, 2, 0, false, Math.atan2(-p.vy, -p.vx), 0.12, true);
  }
}

/** In flight against a wall at speed: both hands on it, and off again the other way. */
export function kickOff(sim: GameSimulation, side: number): boolean {
  const p = sim.player;
  if (p.flung <= 0 || p.vx * side < 340) return false;
  armBank(sim);
  wallStrands(sim, side);
  p.vx *= -0.62;
  p.vy = Math.min(p.vy, -250);
  p.facing = -side;
  p.wallTouch = side;
  p.wallTouchTimer = 0.2;
  p.flung = Math.max(p.flung, 0.5);
  impulseSquish(sim, 0.62, 1.36);
  trick(sim, 'wall');
  sfx.playJump(1.2, p.x, 'wall-kick');
  input.rumble(0.25, 0.4, 70);
  fx.spawnParticles(side < 0 ? p.x - p.r : p.x + p.r, p.y, 9, '#94a3b8', 170, 3, 300, false, side < 0 ? 0 : Math.PI, 1.5);
  return true;
}
