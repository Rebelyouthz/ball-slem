import { rpg } from '../../rpg/Progression';
import { sfx } from '../../audio/AudioEngine';
import { SHAFT_L, SHAFT_R } from '../../core/Constants';
import { backSplats } from '../../core/BackSplats';
import { sheetOffset, sheetX, sheetY, slime, SlimeWorld } from '../../core/SlimeDrops';
import { softSlime } from '../../physics/SoftBodySlime';
import { vexGel } from '../../rpg/Looks';
import type { Platform } from '../../world/Entities';
import { chunks as bin } from './Chunks';
import { SLIME } from '../../world/Foes';
import { GEL, INKS, inkOf } from '../../world/Inks';
import { drainWall, type WallDrip } from '../../world/WallFilm';
import { borrowSheet, returnSheet } from '../../world/SlimeSheet';
import type { GameSimulation } from '../GameSimulation';
import { addSurfaceDecal, addWallDecal } from './Decals';
import { BRIDGE_DECK } from './Deck';
import { platformStays } from './Lists';

/**
 * When Vex splashes, drips and sticks. Decides how much and where. The drops themselves live in
 * `SlimeDrops`, what lies on a platform in `SlimeSheet`.
 */
const { random, PI } = Math;
const spread = (n: number) => (random() - 0.5) * 2 * n;

export const gelColor = () => vexGel().hi;

type Wettable = Pick<Platform, 'x' | 'w' | 'sheet'>;

function pour(plat: Wettable, wx: number, amount: number, width: number, ink = GEL): void {
  plat.sheet ??= borrowSheet(plat.w);
  plat.sheet.pour(sheetOffset(plat,wx),amount,width,ink);
}

/** Particles that stick: liquids flow, everything else leaves a stain. */
export function spill(plat: Pick<Platform, 'x' | 'w' | 'spots' | 'sheet'>, wx: number, color: string): void {
  const ink = color === SLIME ? GEL : inkOf(color);
  if (ink === undefined) addSurfaceDecal(plat, wx, color);
  else pour(plat, wx, 9, 8, ink);
}

/** Somebody else's insides: thrown in a fan, some of it in long threads, and it lands as a puddle. `force` 1 is a kill. */
export function bleed(x: number, y: number, angle: number, fan: number, color: string | null, force: number, carryX = 0, carryY = 0): void {
  const ink = inkOf(color);
  if (ink === undefined) return;
  const n = Math.round(4 + force * 15);
  let head = -1;
  for (let i = 0; i < n; i++) {
    const tail = head >= 0 && random() < 0.55;
    const a = angle + spread(fan) * (tail ? 0.3 : 1);
    const v = (150 + random() * 330) * (0.55 + force * 0.5) * (tail ? 0.7 : 1);
    const r = (1.3 + random() * random() * 4.2) * (0.72 + force * 0.4) * (tail ? 0.6 : 1);
    head = slime.spawn(x + spread(5), y + spread(5), Math.cos(a) * v + carryX, Math.sin(a) * v - 60 * force + carryY, r, tail ? head : -1, 1.9, ink);
  }
}

// ---------------------------------------------------------------- How much

/**
 * How much loose slime there is on Vex, 0..1. Every splash takes some and it comes back by itself. So
 * the first one is always a proper one, while ten in a row do not bury the ledge.
 */
let loose = 1;
/** Drops thrown that would empty it, and what comes back in a second. */
const PLENTY = 96;
const REFILL = 0.62;

/** How many of `count` drops are thrown right now. */
function ration(count: number): number {
  const n = Math.max(Math.min(2, count), Math.round(count * (0.4 + 0.6 * loose)));
  loose = Math.max(0, loose - n / PLENTY);
  return n;
}

// ---------------------------------------------------------------- Bursts

/**
 * Drops in a fan around a direction. Some drag a tail behind them, the way thick liquid leaves in
 * fingers: a heavy drop first, thinner and slower ones after it on the same thread.
 */
export function burst(x: number, y: number, angle: number, fan: number, count: number, speed: number, size: number, carryX = 0, carryY = 0): void {
  count = ration(count);
  let head = -1;
  let tail = 0;
  let a = 0;
  let v = 0;
  let r = 0;
  for (let i = 0; i < count; i++) {
    if (head >= 0 && tail < 2 && r > 1.5 && random() < 0.62) {
      tail++;
      v *= 0.8;
      r *= 0.62;
      a += spread(0.05);
    } else {
      head = -1;
      tail = 0;
      a = angle + ((i + random()) / count - 0.5) * fan;
      v = speed * (0.5 + random() * 0.75);
      const big = random();
      r = 1.4 + big * big * size;
    }
    const out = 6 - tail * 3;
    head = slime.spawn(x + Math.cos(a) * out, y + Math.sin(a) * out, Math.cos(a) * v + carryX, Math.sin(a) * v + carryY, r, head);
  }
}

/** Vex lands: a crown to both sides, a heap underneath and two ridges where the gel was pressed out. */
export function landSplash(sim: GameSimulation, plat: Platform, y: number, impact: number): void {
  const p = sim.player;
  const out = p.r * (1.1 + impact * 0.5);
  // The heap follows the same rule as the drops.
  const much = 0.45 + 0.55 * loose;
  const angle = plat.angle, sn = Math.sin(angle), cs = Math.cos(angle);
  const centre = sheetOffset(plat, p.x);
  const rail = plat.surfaceVx ?? 0, spin = plat.surfaceSpin ?? 0;
  const carry = (p.vx - rail) * cs * 0.3;
  const skid = Math.max(-1, Math.min(1, carry / 155));
  function crown(at: number, dir: number, fan: number, n: number, speed: number, size: number, lift: number) {
    const rx = Math.max(0, Math.min(plat.w, at));
    const x = sheetX(plat, rx), top = angle ? sheetY(plat, rx) : y;
    burst(x + sn * lift, top - cs * lift, dir + angle, fan, n, speed, size,
      rail + carry * cs - spin * (top - plat.y - plat.h / 2),
      carry * sn + spin * (x - plat.x - plat.w / 2));
  }
  // Reuse two of the existing drops on either side for a connected lip.
  // Ice sheets out low, moss absorbs the kick, steel throws the gel back up.
  const ice = plat.type === 'ice';
  const soft = plat.type === 'moss' || plat.type === 'bounce';
  const curl = impact >= .52 && loose > .45;
  for (let side = -1; side <= 1; side += 2) {
    const at = centre + side * out * 0.8;
    if (at < -12 || at > plat.w + 12) continue;
    // Splash forward in a low sheet. Trailing drops peel up as the body slides away.
    const lead = side * skid;
    if (curl) {
      const rx = Math.max(0, Math.min(plat.w, at));
      const x = sheetX(plat, rx), top = angle ? sheetY(plat, rx) : y;
      const dx = rail + carry * cs - spin * (top - plat.y - plat.h / 2);
      const dy = carry * sn + spin * (x - plat.x - plat.w / 2);
      const force = .55 + impact * .5;
      const along = side * (ice ? 300 : soft ? 140 : 205) * force * (1 + lead * .2);
      const up = (ice ? 145 : soft ? 195 : 290) * force * (1 - lead * .23);
      const base = slime.spawn(x + sn * 3, top - cs * 3, dx + along * cs * .5 + sn * 60,
        dy + along * sn * .5 - cs * 60, 4.3 * force);
      slime.crest(base, dx + along * cs + sn * up, dy + along * sn - cs * up,
        3.8 * force, (ice ? 32 : 46) * force);
    }
    crown(at, (side < 0 ? -PI * .82 : -PI * .18) + skid * .19, .95 - lead * .13, (curl ? 1 : 3) + Math.round(impact * 7),
      (130 + impact * 235) * (1 + lead * .18), (2.3 + impact * 2.8) * (1 - lead * .13), 2);
    pour(plat, sheetX(plat, centre + side * out), (16 + impact * 46) * much, 11 + impact * 8);
  }
  if (impact > 0.4) crown(centre, -PI / 2, 1.5, 2 + Math.round(impact * 4),
    190 + impact * 190, 2.6 + impact * 1.6, 4);
  pour(plat, p.x, (30 + impact * 95) * much, p.r + impact * 12);
  if (impact > 0.55) for (let i = impact > 1 ? 2 : 1; i > 0; i--) hitBack(sim, p.x + spread(46 + impact * 40), y - 24 - random() * 46, 9 + impact * 9 + random() * 5);
}

/** Vex takes off and the floor does not want to let go. */
export function jumpStrands(sim: GameSimulation, plat: Platform | null): void {
  const p = sim.player;
  const y = p.y + p.r;
  const trail = Math.max(-1, Math.min(1, (p.vx - (plat?.surfaceVx ?? 0)) / 500));
  for (let i = 0; i < 4; i++) {
    const at = -0.72 + i * 0.48 + spread(0.08);
    const x = p.x + at * p.r;
    if (plat && (x < plat.x || x > plat.x + plat.w)) continue;
    slime.strand(x, y, PI / 2 - at * .95 + trail * .28, 2.5 + random() * 2.2, (46 + random() * 58) * (1 - at * trail * .28), plat);
  }
  const angle = plat?.angle ?? 0, rail = plat?.surfaceVx ?? 0;
  const top = plat && angle ? sheetY(plat, sheetOffset(plat, p.x)) : y;
  burst(p.x, top - 3, angle - PI / 2, 2.5, 6, 175, 2.4, rail + (p.vx - rail) * .35, -60);
  if (plat) pour(plat, p.x, 34, p.r * 0.9);
}

/** Off a wall: strands to the wall, and a smear that starts to run. */
export function wallStrands(sim: GameSimulation, side: number): void {
  const p = sim.player;
  // The wall of the shaft, or one that stands in the middle of it.
  const outer = side < 0 ? SHAFT_L : SHAFT_R;
  const x = Math.abs(p.x - outer) < p.r + 12 ? outer : p.x + side * p.r;
  for (let i = -1; i <= 1; i++) {
    const a = (side < 0 ? PI : 0) + i * 0.5 * -side;
    slime.strand(x, p.y + i * p.r * 0.5, a, 2.4 + random() * 1.8, 54 + random() * 52, null, i === 0);
  }
  burst(x - side * 3, p.y, side < 0 ? 0 : PI, 2.2, 7, 170, 2.6);
  if (x === outer) addWallDecal(sim, side < 0 ? 'L' : 'R', p.y, gelColor(), 26);
}

export function wallSplash(sim: GameSimulation, side: number, hard: number): void {
  const p = sim.player;
  const x = side < 0 ? SHAFT_L + 3 : SHAFT_R - 3;
  addWallDecal(sim, side < 0 ? 'L' : 'R', p.y, gelColor(), 18 + hard * 30);
  const carry = Math.max(-180, Math.min(180, p.vy * .32));
  for (const up of [-1, 1]) {
    const a = up * (PI * .5 + side * .57);
    burst(x, p.y + up * p.r * .7, a, .9, 3 + Math.round(hard * 5),
      130 + hard * 190, 2.4 + hard * 1.6, 0, carry);
  }
}

/** In every direction at once: hurt, or pushing off thin air. */
export function sprayAround(sim: GameSimulation, count: number, speed: number, size: number): void {
  const p = sim.player;
  burst(p.x, p.y, -PI / 2, PI * 2, count, speed, size, p.vx * 0.3, p.vy * 0.2 - 40);
  // Hurt, not only shaken.
  if (count >= 14) for (let i = 0; i < 2; i++) hitBack(sim, p.x + spread(52), p.y + spread(38), 11 + random() * 9);
}

/** Pressed out flat to every side, where Vex hits a head. */
export function burstRing(x: number, y: number, count: number, speed: number): void {
  for (const side of [-1, 1]) burst(x, y, side < 0 ? PI + 0.35 : -0.35, 0.8, Math.ceil(count / 2), speed, 3.2);
}

/** The rim rolls out below the faster tips. Spend the same two rations as a sixteen-drop burst. */
export function stompCrown(x: number, y: number, vx: number, impact: number, big = false): void {
  const force = .76 + Math.min(1, Math.max(0, impact) / 980) * .32 + (big ? .13 : 0);
  const carry = Math.max(-118, Math.min(118, vx * .34));
  for (const side of [-1, 1]) {
    const count = ration(8);
    const fingers = Math.min(3, Math.floor(count / 2));
    const sweep = force * side;
    let rim = -1;
    for (let k = 0; k < fingers; k++) {
      const t = fingers === 1 ? .5 : k / (fingers - 1);
      const root = x + side * (4 + 8 * t);
      rim = slime.spawn(root, y, carry + sweep * (80 + 186 * t), -64 * force, 5.2 - t, rim);
      // A tall inner crest, then a low, fast curl. The thinner outside edge fails first.
      slime.crest(rim, carry + sweep * (178 + 306 * t),
        -(402 - 188 * t + side * carry * .38 + spread(24)) * force, 5.3 - t, 61 - 19 * t);
    }
    for (let i = 2 * fingers; i < count; i++) {
      slime.spawn(x + side * 11, y, carry + sweep * (285 + spread(157)), -(358 + spread(132)) * force, 2.4 + spread(.6));
    }
  }
}

export function sprayDown(sim: GameSimulation, count: number, speed: number): void {
  const p = sim.player;
  burst(p.x, p.y + p.r * 0.8, PI / 2, 1.7, count, speed, 2.8, p.vx * 0.3);
}

/** The line lets go and comes down as what it was made of. */
export function dropLine(sim: GameSimulation, perfect: boolean): void {
  const p = sim.player;
  const dx = p.grappleX - p.x;
  const dy = p.grappleY - p.y;
  const parts = Math.max(5, Math.min(12, Math.round(Math.hypot(dx, dy) / 17)));
  let last = -1;
  for (let i = 0; i < parts; i++) {
    const t = (i + 0.7) / parts;
    // Near Vex the line follows the throw, at the other end it stays where it held.
    const with_ = (1 - t) * 0.55;
    last = slime.spawn(p.x + dx * t, p.y + dy * t, p.vx * with_ + spread(34), p.vy * with_ + spread(34), 1.8 + random() * 1.5, last);
  }
  const back = Math.atan2(-p.vy, -p.vx);
  burst(p.x + Math.cos(back) * p.r, p.y + Math.sin(back) * p.r, back, 1.5, perfect ? 12 : 7, 150, 3, p.vx * 0.35, p.vy * 0.35);
}

/** Thrown off the rope at full swing: two long threads come after him, and they are in no hurry. `pumps` is how hard he swung. */
export function ribbons(sim: GameSimulation, pumps: number): void {
  const p = sim.player, back = Math.atan2(-p.vy, -p.vx), parts = 5 + pumps * 2;
  for (const side of [-1, 1]) {
    const a = back + side * 0.42;
    let last = -1;
    for (let i = 0; i < parts; i++) {
      const keep = 0.86 - i * 0.055;
      last = slime.spawn(p.x + Math.cos(a) * (p.r + i * 4), p.y + Math.sin(a) * (p.r + i * 4), p.vx * keep + spread(22), p.vy * keep + side * 18 + spread(22), 3.4 - i * 0.16 + random() * 0.8, last);
    }
  }
}

/** Down after a long way through the air: flat out to both sides, and up over the edge of everything. `m` is how many metres. */
export function bigLanding(sim: GameSimulation, m: number): void {
  const p = sim.player, much = Math.min(1, m / 60);
  burstRing(p.x, p.y + p.r * 0.7, 12 + much * 22, 230 + much * 210);
  burst(p.x, p.y + p.r * 0.4, -PI / 2, 1.5, 6 + much * 12, 240 + much * 190, 3.6, p.vx * 0.2, -40);
  hitBack(sim, p.x + spread(40), p.y - 26, 13 + much * 16);
}

/** What is thrown so hard that it reaches the rock behind. Indoors and at home there is nothing there to hit. */
function hitBack(sim: GameSimulation, x: number, y: number, r: number): void {
  if (sim.home || sim.side || sim.arena) return;
  backSplats.add(Math.max(SHAFT_L + 24, Math.min(SHAFT_R - 24, x)), y, r);
}

/** All of Vex at once: everywhere, on everything. */
export function splashAll(sim: GameSimulation, cause: 'saw' | 'pancake' | 'pop' = 'pop', much = 1, pool = much): void {
  const p = sim.player;
  if (pool > 0) for (const pl of sim.platforms) {
    if (much === 1 || pl.broken || pl.y < p.y || pl.y > p.y + 170 || p.x < pl.x - 30 || p.x > pl.x + pl.w + 30) continue;
    pour(pl, p.x, 420 * pool, 62);
    break;
  }
  if (much < 1) {
    const n = (of: number) => Math.round(of * much);
    if (n(44)) burst(p.x, p.y, -PI / 2, PI * 2, n(44), 380, 4.8, p.vx * 0.2, -50);
    if (much >= 0.5) hitBack(sim, p.x, p.y, 34);
    return;
  }
  burst(p.x, p.y, -PI / 2, PI * 2, 44, 420, 5.4, p.vx * 0.25, -70);
  if (cause === 'pancake') {
    for (const side of [-1, 1]) burst(p.x, p.y + p.r - 3, side < 0 ? PI + 0.28 : -0.28, 0.46, 16, 710, 4.6);
  } else if (cause === 'saw') {
    burst(p.x, p.y, PI / 2, 1.9, 32, 660, 4.5, 120, 110);
  } else burst(p.x, p.y, -PI / 2, 1.7, 26, 620, 4.2, p.vx * 0.2, -40);
  hitBack(sim, p.x, p.y, 40);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + random();
    const far = 60 + random() * 90;
    hitBack(sim, p.x + Math.cos(a) * far, p.y + Math.sin(a) * far * 0.8, 10 + random() * 14);
  }
  for (const pl of sim.platforms) {
    if (pl.broken || pl.y < p.y || pl.y > p.y + 170 || p.x < pl.x - 30 || p.x > pl.x + pl.w + 30) continue;
    pour(pl, p.x, 420, 62);
    break;
  }
}

/** Straight out of the tank, or up out of a heap: for a while it runs off Vex. */
export function drench(seconds: number): void {
  soaked = Math.max(soaked, seconds);
}

/** Every step sticks a little and leaves a lump behind. */
function footfalls(on: Platform, p: { x: number; y: number; r: number; vx: number }, dt: number): void {
  const speed = Math.abs(p.vx);
  if (speed < 30) return;
  stride += speed * dt;
  if (stride < STRIDE) return;
  stride %= STRIDE;
  foot = -foot;
  const way = Math.sign(p.vx);
  const x = p.x - way * p.r * 0.55 + foot * 3;
  const at = sheetOffset(on, x);
  if (at < 0 || at > on.w) return;
  const y = sheetY(on, at);
  const tilt = on.angle || 0;
  const spin = on.surfaceSpin ?? 0;
  pour(on, x, 11, 9);
  slime.strand(x, y, PI / 2 + tilt + way * 0.55, 1.9 + random() * 1.1, 24 + random() * 20 + speed * 0.03, on);
  if (speed > 170) {
    const back = -way * (30 + random() * 60), lift = 90 + random() * 80;
    const sn = Math.sin(tilt), cs = Math.cos(tilt);
    slime.spawn(x, y - 2, (on.surfaceVx ?? 0) + back * cs + lift * sn - spin * (y - on.y - on.h / 2),
      back * sn - lift * cs + spin * (x - on.x - on.w / 2), 1.3 + random() * 1.3, -1, .8);
  }
  if (!sfx.sound('step', x, 0.1 + Math.min(0.16, speed * 0.0004), foot > 0 ? .96 : 1.06)) sfx.playSquish(foot > 0 ? 2.05 : 2.4, 0.022 + Math.min(0.03, speed * 0.00008), x);
}

// ---------------------------------------------------------------- Every step

/** Pixels between two footfalls. */
const STRIDE = 34;
let stride = 0;
let foot = 1;
let soaked = 0;


let flung = 0;
let flungLast = -1;
let wasOn: Platform | null = null;
let plop = 0;

/** What Vex loses on the way: swinging, dashing, spinning, running and sliding. */
export function loseSlime(sim: GameSimulation, dt: number): void {
  const p = sim.player;
  loose = Math.min(1, loose + REFILL * dt);
  const speed = Math.hypot(p.vx, p.vy);
  const move = sim.tricks.current;
  const spins = move ? Math.abs(move.roll) + Math.abs(move.twist) * 0.6 + Math.abs(move.tumble) * 0.6 : 0;

  // Every release path reaches this point, including a rope or dash interrupt.
  if (p.clingTo && p.cling <= 0) {
    const pl = p.clingTo;
    p.clingTo = null;
    if (!p.onGround && !pl.broken && !pl.slack) {
      const at = sheetOffset(pl, p.x, pl.h);
      const drift = Math.sign(p.vx - (pl.surfaceVx ?? 0));
      for (let i = -1; i <= 1; i++) {
        const rx = at + i * p.r * .72;
        if (rx < 0 || rx > pl.w) continue;
        // The trailing strand peels first. The central one stretches furthest.
        const reach = i === 0 ? 72 : 47 + i * (drift || 1) * 9;
        slime.strand(sheetX(pl, rx, pl.h), 0, -PI / 2 + i * .73, i ? 2.7 : 4, reach, pl, false, pl.h);
      }
    }
  }

  const on = p.onGround ? p.groundPlat : null;
  if (on) {
    footfalls(on, p, dt);
    if (soaked > 0) pour(on, p.x + spread(p.r * 0.8), 70 * dt * Math.min(1, soaked), 9);
    if (Math.abs(p.vx) > 20) {
      on.sheet ??= borrowSheet(on.w);
      on.sheet.smear(sheetOffset(on, p.x) - Math.sign(p.vx) * 6, 2.3);
    }
  } else if (wasOn && !p.onGround && p.vy >= 0 && !wasOn.broken) {
    // Rolled off the end instead of jumping: it hangs on to the corner, and some of it stays there.
    const right = p.x > wasOn.x + wasOn.w / 2;
    const x = right ? wasOn.x + wasOn.w - 1 : wasOn.x + 1;
    for (let i = 0; i < 3; i++) slime.strand(x, wasOn.y, PI / 2 + (right ? 1 : -1) * (0.7 + i * 0.35), 2.6 + random() * 1.6, 52 + random() * 50, wasOn);
    pour(wasOn, x, 60, 14);
  }
  wasOn = on;

  let rate = 0;
  if (p.grappleActive) rate = 4 + speed / 34;
  else if (p.dashTimer > 0) rate = 62;
  else if (p.meteorSlamActive) rate = 46;
  else if (spins > 0 && !p.onGround) rate = Math.min(26, 6 + (spins * 9 * 0.6) / Math.max(0.4, sim.tricks.span));
  else if (p.onGround && Math.abs(p.vx) > 90) rate = Math.abs(p.vx) / 48;
  else if (p.cling > 0) rate = 5;
  else if (!p.onGround) rate = 0.8 + speed / 300;
  // Never quite dry: standing still, a drop runs down and lands by the feet now and then.
  else if (p.onGround) rate = 0.45;
  if (soaked > 0) {
    soaked -= dt;
    rate += Math.min(1, soaked) * 13;
  }
  flung = Math.min(3, flung + rate * dt);
  if (rate === 0) flungLast = -1;
  while (flung >= 1) {
    flung--;
    const size = 1.2 + random() * random() * 2.8;
    if (p.onGround && p.dashTimer <= 0 && Math.abs(p.vx) > 20) {
      // Kicked up by the heel.
      const back = -Math.sign(p.vx);
      slime.spawn(p.x + back * p.r * 0.9, p.y + p.r - 3, p.vx * 0.25 + back * random() * 60, -50 - random() * 100, size * 0.8, -1, 0.9);
      continue;
    }
    if (spins > 0 && !p.grappleActive && p.dashTimer <= 0) {
      // Off the rim, the way a wet wheel throws.
      const a = random() * PI * 2;
      const way = sim.tricks.dir * (move && move.roll < 0 ? -1 : 1);
      const v = 90 + spins * 60 + random() * 90;
      flungLast = slime.spawn(
        p.x + Math.cos(a) * p.r,
        p.y + Math.sin(a) * p.r,
        p.vx * 0.5 - Math.sin(a) * way * v + Math.cos(a) * 60,
        p.vy * 0.5 + Math.cos(a) * way * v + Math.sin(a) * 60,
        size
      );
      continue;
    }
    // Torn off the back of the body. Hanging, the weight of the swing throws it outwards too.
    const back = Math.atan2(-p.vy, -p.vx) + spread(0.75);
    let ox = 0;
    let oy = 0;
    if (p.grappleActive) {
      const len = Math.hypot(p.x - p.grappleX, p.y - p.grappleY) || 1;
      ox = ((p.x - p.grappleX) / len) * (40 + speed * 0.2);
      oy = ((p.y - p.grappleY) / len) * (40 + speed * 0.2);
    }
    const keep = p.dashTimer > 0 || p.meteorSlamActive ? 0.12 : 0.5;
    flungLast = slime.spawn(
      p.x + Math.cos(back) * p.r * 0.9 + spread(3),
      p.y + Math.sin(back) * p.r * 0.9 + spread(3),
      p.vx * keep + ox + spread(28),
      p.vy * keep + oy + spread(28),
      size + (p.dashTimer > 0 ? 1.2 : 0),
      random() < 0.65 ? flungLast : -1
    );
  }
}

const world: SlimeWorld<Platform> & { sim: GameSimulation | null } = {
  sim: null,
  platforms: [],
  wallL: SHAFT_L,
  wallR: SHAFT_R,
  onFloor(plat, x, r, speed, ink) {
    pour(plat, x, r * r * (ink ? 1.5 : 1.15), r * 1.6 + 4, ink);
    if (r > 2.8 && speed > 320 && plop <= 0) {
      plop = 0.11;
      sfx.playSquish(1.7 + random() * 0.7, 0.018 + r * 0.006, x);
    }
  },
  onWall(side, y, r, ink) {
    if (r > 1.7) addWallDecal(this.sim!, side, y, ink ? INKS[ink] : gelColor(), 4 + r * 5);
  },
};

/** One step for all the slime that is no longer part of Vex. */
/** What comes out of him when it hurts. The gel is his skin. */
export const BLOOD = INKS[1];
let oozed = 0;
/** He drips where he has been, on the ground and in the air, for as long as it hurts. */
function ooze(sim: GameSimulation, dt: number): void {
  if (sim.mode !== 'playing' || sim.burst) return;
  const much = softSlime.wounds.bleeding(rpg.hp / Math.max(1, rpg.maxHp));
  if (much <= 0) return;
  oozed += dt * (1.5 + 15 * much * much);
  if (oozed < 1) return;
  oozed %= 1;
  const p = sim.player;
  const side = random() * 2 - 1;
  slime.spawn(p.x + side * p.r * 0.8, p.y + p.r * (random() * 0.7), p.vx * 0.25 + side * 45, -20 - random() * 60, 1.7 + random() * 1.9, -1, 1.6, 1);
}

export function updateSlime(sim: GameSimulation, dt: number): void {
  ooze(sim, dt);
  const p = sim.player;
  world.sim = sim;
  world.platforms = sim.platforms;
  world.wallL = SHAFT_L;
  world.wallR = SHAFT_R;
  plop -= dt;
  slime.update(dt, world);
  bin.update(dt, sim.platforms);
  if (!sim.burst) for (let i = 0; i < slime.capacity; i++) {
    // Somebody else's insides on him: he is made of the same kind of thing, so they stay for a while.
    if (!slime.ink[i] || slime.life[i] <= 0.1) continue;
    const dx = slime.x[i] - p.x, dy = slime.y[i] - p.y;
    if (dx * dx + dy * dy > p.r * p.r * 0.8) continue;
    softSlime.wounds.stain(dx / p.r, dy / p.r, 0.1 + slime.r[i] * 0.035, slime.ink[i]);
    softSlime.jelly.shove(slime.vx[i] * 0.05, slime.vy[i] * 0.05);
    slime.life[i] = 1e-6;
    if (slime.r[i] > 2.4) {
      sfx.sound('splat-small', p.x, 0.3, 1.1, 0.1);
      if (random() < 0.12 && sfx.say('vex-eww', p.x, 0.5, 3.5) && !p.mood) {
        p.mood = 'yuck';
        p.moodTimer = 0.9;
      }
    }
  }
  backSplats.update(dt);
  const tearAt = slime.pull(dt, p.x + p.slipX, p.y + p.slipY, softSlime.jelly);
  if (tearAt !== undefined && !sim.burst) sfx.playTear(tearAt);

  for (const pl of sim.platforms) {
    const sheet = pl.sheet;
    const vx = pl.surfaceVx ?? 0, spin = pl.surfaceSpin ?? 0;
    // Frozen frames (including the death sequence) must not repeat a rail step.
    if (pl.surfaceVx) pl.surfaceVx = 0;
    if (pl.surfaceSpin) pl.surfaceSpin = 0;
    if (!sheet) continue;
    if (pl.broken && pl.y > 0) {
      // The floor is gone, so what lay on it falls.
      for (let i = 0; i < sheet.n; i += 2) {
        if (sheet.height[i]<=.8) continue;
        const rx=((i+.5)/sheet.n)*sheet.width;
        slime.spawn(sheetX(pl,rx),sheetY(pl,rx),spread(50)+vx*.48,-random()*70,1.4+sheet.height[i]*.4,-1,1.7,sheet.ink[i]);
      }
    }
    if (!platformStays(pl)) {
      returnSheet(sheet);
      pl.sheet = undefined;
      continue;
    }
    if (sheet.wet) {
      dripFrom = pl;
      dripVx = vx;
      dripSpin = spin;
      sheet.step(dt, Math.sin(pl.angle), drip, vx);
    }
  }
  if (BRIDGE_DECK.sheet) {
    BRIDGE_DECK.y = sim.bridge.y;
    dripFrom = BRIDGE_DECK;
    dripVx = dripSpin = 0;
    BRIDGE_DECK.sheet.step(dt, 0, drip);
    if (sim.checkpointPhase === 'none' || sim.checkpointPhase === 'retracting') dropDeck();
  }
  if (sim.wallDecals.length) {
    const color = gelColor();
    for (const w of sim.wallDecals) {
      const ink = w.color === color ? GEL : inkOf(w.color);
      if (ink === undefined) continue;
      wallInk = ink;
      drainWall(w, dt, wallDrip);
    }
  }
}

let wallInk = GEL;
const wallDrip: WallDrip = (side, out, y, vx, vy, r) => {
  const edge = side === 'L' ? SHAFT_L : SHAFT_R, dir = side === 'L' ? 1 : -1;
  const head = slime.spawn(edge + dir * out, y, dir * vx, vy, r, -1, 1.7, wallInk);
  slime.spawn(edge + dir * (out - 2), y - r, dir * vx * .5, vy * .65, r * .42, head, 1.7, wallInk);
};

/** The hatch opens and what lay on it falls. */
function dropDeck(): void {
  const sheet = BRIDGE_DECK.sheet!;
  for (let i = 0; i < sheet.n; i += 2) {
    if (sheet.height[i] > 0.8) slime.spawn(BRIDGE_DECK.x + ((i + 0.5) / sheet.n) * sheet.width, BRIDGE_DECK.y, spread(50), random() * 60, 1.4 + sheet.height[i] * 0.4);
  }
  returnSheet(sheet);
  BRIDGE_DECK.sheet = undefined;
}

let dripFrom: Platform | null = null;
let dripVx = 0, dripSpin = 0;
const drip = (rx: number, down: number, r: number, drift: number, ink: number): void => {
  const pl = dripFrom!;
  const x = sheetX(pl, rx, down), y = sheetY(pl, rx, down);
  slime.spawn(x, y, dripVx + drift * Math.cos(pl.angle) - dripSpin * (y - pl.y - pl.h / 2),
    24 + drift * Math.sin(pl.angle) + dripSpin * (x - pl.x - pl.w / 2), r, -1, 1.7, ink);
};

export function resetSlime(): void {
  bin.clear();
  softSlime.wounds.clear();
  loose = 1;
  slime.clear();
  backSplats.clear();
  soaked = stride = 0;
  foot = 1;
  BRIDGE_DECK.sheet = undefined;
  wasOn = null;
  flung = 0;
  flungLast = -1;
}
