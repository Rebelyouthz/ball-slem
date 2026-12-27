import { sfx } from '../../audio/AudioEngine';
import { W } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import { limbs } from '../../rpg/Mastery';
import { rpg } from '../../rpg/Progression';
import type { ActLine } from '../../story/Act';
import type { Enemy, Platform } from '../../world/Entities';
import { feel, impulseSquish } from '../dive/Moves';
import { drench, sprayAround } from '../dive/Slime';
import type { GameSimulation } from '../GameSimulation';
import type { Divider } from '../rooms/Divider';
import type { Door } from '../rooms/Door';
import type { Mason } from './Beats';
import { slide, startPassage } from './Run';
import { lead, type Tunnel } from './Tunnel';

/**
 * Rasbranten: where Vex wakes up in a jam jar with nothing, and finds the foot, the hand and the forehead
 * on the way to the lift. Each piece lies right before the first thing that cannot be done without it.
 */
export const PLACE = {
  shelf: 30, shelfUp: 104, start: 120, radio: 330,
  foot: 940, low: 1090, mid: 1400, pipe: 1560,
  hand: 1880, lock: 2130, gate: 2240,
  forehead: 2520, crawler: 2780, high: 2960,
  saws: 3180, lift: 4320,
} as const;
/** How high the walls are. A hop reaches 72, a good bounce on a head about twice that. */
export const WALLS = { low: 50, mid: 60, gate: 660, high: 122 } as const;
/** Shots the lock takes. */
export const LOCK = 3;
/** Seconds before there is a new crawler where the old one died. */
const NEXT = 1.3;
/** Seconds the lift takes, and how far it is seen going. */
export const RIDE = 5.6;

export interface Slide {
  t: number;
  /** Vex still sits in the jar. `cracked` is when it broke, and where. */
  jar: boolean;
  cracked: { t: number; x: number } | null;
  roll: number;
  said: Set<string>;
  gate: Divider;
  lock: Enemy | null;
  hits: number;
  /** Seconds since the gate gave way. */
  open: number;
  yard: Platform;
  crawler: Enemy | null;
  gone: number;
  chase: boolean;
  /** Seconds since the letter fell out of the pipe. */
  post: number;
  /** Seconds in the lift. */
  ride: number;
}

export const slideDoor = (floor: Platform): Door => ({ floor, side: -1, name: '', item: null, slide: true, push: 0, called: false, used: false, calm: 0 });

/** Lays all of it out, and puts Vex where the last piece was found. */
export function buildSlide(sim: GameSimulation, t: Tunnel, m: Mason): void {
  const known = limbs().length;
  // Open sky, or at least open rubble: no roof to hit.
  t.roof = t.floor - 640;
  t.roofRock.y = t.roof - 24;
  const wall = (x: number, h: number): Divider => {
    const d: Divider = { x, y: t.floor - h, h: h + 40, half: 22, kind: 'door' };
    sim.rooms.dividers.push(d);
    return d;
  };
  m.ground(PLACE.crawler - 170 + 160);
  const yard = m.ground(PLACE.high - PLACE.crawler + 150);
  m.ground(PLACE.saws + 320 - m.x);
  m.block(PLACE.shelf, t.floor - PLACE.shelfUp, 190, 'normal');
  wall(PLACE.low, WALLS.low);
  wall(PLACE.mid, WALLS.mid);
  const gate = wall(PLACE.gate, WALLS.gate);
  wall(PLACE.high, WALLS.high);
  m.coins(PLACE.low + 60, 150, 40, 4);
  m.coins(PLACE.mid - 40, 80, 100, 3, 24);
  m.coins(PLACE.high - 30, 60, 176, 3, 18);
  // With the saws behind: over a pit, over a stump, over another pit, and in.
  m.pit(104, 'spikes');
  m.coins(m.x - 104, 104, 84, 4, 30);
  m.ground(250);
  wall(m.x - 60, 34);
  m.ground(150);
  m.pit(112, 'spikes');
  m.coins(m.x - 112, 112, 84, 4, 30);
  m.ground(1400);

  t.exitX = t.length = PLACE.lift;
  t.prize.x = PLACE.lift - 60;
  t.calm = true;
  t.slide = {
    t: 0, jar: known < 1, cracked: null, roll: 0, said: new Set(), gate, lock: null, hits: 0, open: 0, yard, crawler: null, gone: NEXT, chase: false, post: 0, ride: 0,
  };
  if (known < 2) {
    t.slide.lock = {
      type: 'crawler', elite: 'none', isHoloDummy: true, prop: 'rb_box', x: PLACE.lock, y: t.floor - 128, baseY: t.floor - 128, vx: 0, vy: 0, r: 25, hp: 9999, maxHp: 9999, hurtTimer: 0, attackTimer: 9,
      stateTimer: 0, telegraphTimer: 0, flippedTimer: 0, latched: false, hijacked: false, dead: false, deadTimer: 0, plat: null,
    };
    sim.enemies.push(t.slide.lock);
  } else drop(sim, t.slide);
  const first = sim.platforms.find((o) => o.rock === 'floor')!;
  const lay = (id: 'hop' | 'shoot' | 'stomp', x: number) => (sim.limb = { id, plat: first, dx: x - first.x, up: 30, t: 0 });
  if (known < 1) lay('hop', PLACE.foot);
  else if (known < 2) lay('shoot', PLACE.hand);
  else if (known < 3) lay('stomp', PLACE.forehead);
}

/** Back to where the last piece was found, for whoever comes back to a game that was put away. */
export function startAt(sim: GameSimulation, t: Tunnel): void {
  const p = sim.player;
  const known = limbs().length;
  const x = [PLACE.start, PLACE.foot, PLACE.hand, PLACE.forehead][Math.min(3, known)];
  p.x = p.prevX = x;
  p.y = p.prevY = t.floor - (known ? 0 : PLACE.shelfUp) - p.r - 3;
  p.vx = p.vy = 0;
  const over = x - lead();
  if (over > 0) slide(sim, t, over);
  p.prevX = p.x;
  if (t.slide!.jar) sim.script.say('p2-01', 'p2-02', 'p2-03');
}

/** The next piece goes out when the one before it has been learnt. */
function nextPiece(sim: GameSimulation, t: Tunnel): void {
  if (sim.limb) return;
  const known = limbs().length;
  if (known !== 1 && known !== 2) return;
  const first = sim.platforms.find((o) => o.rock === 'floor')!;
  const x = known === 1 ? PLACE.hand : PLACE.forehead;
  sim.limb = { id: known === 1 ? 'shoot' : 'stomp', plat: first, dx: x - t.gone - first.x, up: 30, t: 0 };
}

export function updateSlide(sim: GameSimulation, t: Tunnel, dt: number): void {
  const s = t.slide!;
  const p = sim.player;
  const at = p.x + t.gone;
  s.t += dt;
  // Nobody dies here. It only looks that way.
  rpg.hp = Math.min(rpg.maxHp, rpg.hp + dt * 9);
  if (s.cracked) s.cracked.t += dt;
  if (s.ride > 0) return rideUp(sim, t, s, dt);

  const once = (key: string, when: boolean, ...lines: ActLine[]): boolean => {
    if (!when || s.said.has(key)) return false;
    s.said.add(key);
    sim.script.say(...lines);
    return true;
  };

  if (s.jar) {
    p.vx = Math.max(-150, Math.min(150, p.vx));
    s.roll += (p.vx * dt) / 30;
    if (p.onGround && p.y + p.r > t.floor - 8) shatter(sim, t, s);
    return;
  }
  const known = limbs().length;
  if (known < 1) {
    once('fall', s.cracked !== null, 'p2-04', 'p2-05', 'p2-06');
    once('roll', at > PLACE.radio + 90, 'p2-07', 'p2-08');
    once('foot', at > PLACE.foot - 330, 'p2-09', 'p2-10', 'p2-11', 'p2-12');
  }
  once('over', known >= 1 && at > PLACE.low + 40 && at < PLACE.mid, 'p2-20', 'p2-21', 'p2-22');
  if (once('post', at > PLACE.pipe - 60 && at < PLACE.hand - 40, 'p2-23', 'p2-24', 'p2-25')) {
    s.post = 0.01;
    sfx.sound('post', p.x, 0.8);
    fx.spawnParticles(PLACE.pipe - t.gone, t.floor - 80, 14, '#e8dcc0', 190, 3, 260);
  }
  if (s.post > 0) s.post += dt;
  once('hand', known === 1 && at > PLACE.hand - 190, 'p2-26');
  once('brow', known === 2 && at > PLACE.forehead - 170, 'p2-28');
  nextPiece(sim, t);
  guardGate(sim, t, s, dt);
  feedYard(sim, t, s, dt);

  if (!s.chase && known >= 3 && at > PLACE.saws) {
    s.chase = true;
    t.calm = false;
    t.grace = 2.4;
    sim.script.drop();
    once('saws', true, 'p2-32', 'p2-33', 'p2-34');
    sfx.sound('gears', 0, 1);
    sfx.sound('rocks', W / 2, 0.8);
    cam.addTrauma(0.6);
    input.rumble(0.6, 0.4, 420);
    feel(sim, 'scared', 1.4);
  }
  if (p.onGround && at > PLACE.lift - 16) {
    s.ride = 0.001;
    t.calm = true;
    t.grace = 99;
    sim.script.drop();
    sim.script.say('p2-35', 'p2-36');
    sfx.sound('cart-door', p.x, 1);
    feel(sim, 'phew', 2);
  }
}

function shatter(sim: GameSimulation, t: Tunnel, s: Slide): void {
  const p = sim.player;
  s.jar = false;
  s.cracked = { t: 0, x: p.x + t.gone };
  sim.script.drop();
  sim.freeze(0.1);
  sfx.sound('glass-break', p.x, 1);
  sfx.sound('glassbits', p.x, 0.8);
  sfx.playSquish(0.8, 0.6, p.x);
  cam.addTrauma(0.45);
  cam.kickZoom(1.05);
  input.rumble(0.5, 0.7, 180);
  impulseSquish(sim, 1.6, 0.5);
  sprayAround(sim, 22, 330, 3.8);
  drench(2.6);
  feel(sim, 'dizzy', 1.6);
  for (const [color, n] of [['#d9fff4', 26], ['#9fe8dc', 18], ['#ff5a78', 10]] as const) fx.spawnParticles(p.x, p.y, n, color, 380, 4.4, 760, false, -Math.PI / 2, 2.4);
}

/** Three shots in the lock, and the boards fall. */
function guardGate(sim: GameSimulation, t: Tunnel, s: Slide, dt: number): void {
  if (s.open > 0) s.open += dt;
  const e = s.lock;
  if (!e) return;
  if (e.hurtTimer > 0.05) {
    e.hurtTimer = 0.05;
    s.hits++;
    sfx.sound('hit-armour', e.x, 0.8, 0.9 + s.hits * 0.12);
    fx.spawnParticles(e.x, e.y, 10, '#ffd37a', 260, 3, 420, false, null, Math.PI * 2, true);
    cam.addTrauma(0.12);
  }
  if (s.hits < LOCK) return;
  sim.enemies = sim.enemies.filter((o) => o !== e);
  drop(sim, s);
  s.open = 0.001;
  sfx.sound('crash', e.x, 1);
  sfx.sound('rocks', e.x, 0.7);
  sim.slowMoTimer = Math.max(sim.slowMoTimer, 0.5);
  cam.addTrauma(0.5);
  feel(sim, 'wow', 1.4);
  fx.spawnParticles(PLACE.gate - t.gone, t.floor - 110, 44, '#8a6238', 360, 6, 640, false, null);
  fx.spawnShockwave(e.x, e.y, '#ffd37a', 150);
}

function drop(sim: GameSimulation, s: Slide): void {
  s.lock = null;
  sim.rooms.dividers = sim.rooms.dividers.filter((d) => d !== s.gate);
}

/** There is always one more crawler to jump on. They come out of the ceiling and have no say in it. */
function feedYard(sim: GameSimulation, t: Tunnel, s: Slide, dt: number): void {
  if (s.crawler && !s.crawler.dead && sim.enemies.includes(s.crawler)) {
    s.gone = 0;
    // It stays in its yard, so it can never be lured away from the wall.
    const x = s.crawler.x + t.gone;
    if (x > PLACE.high - 55) s.crawler.vx = -Math.abs(s.crawler.vx);
    else if (x < PLACE.crawler - 130) s.crawler.vx = Math.abs(s.crawler.vx);
    return;
  }
  s.gone += dt;
  if (s.gone < NEXT || limbs().length < 2) return;
  const at = PLACE.crawler + 20 - t.gone;
  if (at > W + 200) return;
  const e = t.mason!.foe('crawler', at, s.yard);
  e.vx = 26;
  s.crawler = e;
  sfx.sound('land-metal', at, 0.6);
  fx.spawnParticles(at, t.floor - 6, 12, '#8a7a66', 170, 4, 420);
}

function rideUp(sim: GameSimulation, t: Tunnel, s: Slide, dt: number): void {
  const p = sim.player;
  const before = s.ride;
  s.ride += dt;
  const x = PLACE.lift - t.gone;
  p.x += (x - p.x) * Math.min(1, dt * 7);
  p.vx = p.vy = 0;
  p.y = t.floor - liftUp(s) - p.r - 6;
  p.onGround = true;
  if (before < 0.5 && s.ride >= 0.5) {
    sfx.sound('chain', p.x, 0.9);
    cam.addTrauma(0.3);
  }
  // Three knocks from somewhere below, then two. Nobody says anything about it for a long time.
  for (const at of [1.5, 1.78, 2.06, 2.7, 2.98]) if (before < at && s.ride >= at) sfx.sound('knock', p.x - 200, 0.7, 0.7);
  if (s.ride > RIDE && !sim.passage) startPassage(sim, t.door, 'out');
}

/** px the lift has gone up. */
export const liftUp = (s: Slide): number => (s.ride < 0.5 ? 0 : 96 * (1 - Math.exp(-(s.ride - 0.5) * 0.9)));

/** The slide is behind Vex, and Randen begins. */
export function leaveSlide(): void {
  bus.emit('slide:done', undefined);
}
