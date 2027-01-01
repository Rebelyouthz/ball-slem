import { achievements } from '../../platform/Achievements';
import { sfx } from '../../audio/AudioEngine';
import { CLEAR_H, openWalls, setStage, type StageShape, W } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { SeededRNG } from '../../core/SeededRNG';
import { input } from '../../input/InputManager';
import { softSlime } from '../../physics/SoftBodySlime';
import { cam } from '../../rendering/Camera2D';
import { learn, moveById, type MoveId, reach, stageOf } from '../../rpg/Mastery';
import { type ActLine, actTime } from '../../story/Act';
import { rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import { slimeware } from '../../slimeware/SlimewareSystem';
import { makePlatform } from '../../world/ChunkGenerator';
import type { Enemy, Platform } from '../../world/Entities';
import { fitDeck } from '../dive/Deck';
import { updateEnemiesAndBoss } from '../dive/Enemies';
import { feel } from '../dive/Moves';
import { updatePlayer } from '../dive/Player';
import { updateProjectilesAndPickups } from '../dive/Projectiles';
import { resetSlime, spill, sprayAround, updateSlime } from '../dive/Slime';
import type { GameSimulation } from '../GameSimulation';
import { emptyRooms } from '../rooms/Rooms';
import { closeTunnel } from '../side/Run';
import { gymFloor, LESSONS, type Lesson, type Room, type Show } from './Lessons';

/** How fast things go while something is learnt slowly. */
export const SLOW = 0.35;
/** Clean ones before it goes on: once slowly, once at full speed, and then for real. */
export const CLEAN = 1;
/** Seconds for a try, counted from when the first of the three things is done. */
const TIME = { slow: 7, full: 9 };
/** How much One steers in the air at full speed. What is learnt here is when, not how far. */
const NUDGE = 0.7;

export type Phase = 'talk' | 'why' | 'show' | 'try' | 'good' | 'miss' | 'done';

/** The gym inside One's memory. The same Vex, the same buttons and the same physics as out there. */
export interface School {
  lesson: Lesson;
  /** 0 slowly, 1 at full speed. */
  pace: 0 | 1;
  phase: Phase;
  /** Seconds in this phase, and in this try. */
  since: number;
  t: number;
  /** Which of the three things it is time for. 3: all done. */
  step: number;
  clean: number;
  misses: number;
  /** Time stands still until the right thing is done. */
  waiting: boolean;
  waited: number;
  /** Time waits at full speed too, after a miss. */
  help: boolean;
  /** This is the moment for the next thing, whether time waits for it or not. */
  now: boolean;
  /** Where the stick has to go, in radians, or null. */
  way: number | null;
  /** The speed things go at right now. */
  flow: number;
  floor: number;
  ledges: Platform[];
  // What has happened in this try.
  hits: number;
  bounced: number;
  landed: number;
  dashed: number;
  released: number;
  flips: number;
  kicked: number;
  parried: number;
  snapped: number;
  fired: number;
  /** Seconds since the last of the three was done. */
  over: number;
  /** When the first of the three was done, or -1. */
  begun: number;
  /** The last step was passed by, not done. */
  skipped: boolean;
  /** Goes up with everything worth redrawing the signs for. */
  serial: number;
  /** What is said before it begins. */
  talk: ActLine[];
  /** Vex came here by touching a piece: the way back to where it lay. */
  back?: () => void;
  /** What One is saying. */
  said: { n: number; at: number };
}

export function enterSchool(sim: GameSimulation, id: MoveId): void {
  closeTunnel(sim);
  rpg.reset();
  Object.assign(sim, {
    depth: 0, scrollSpeed: 0, scrolled: 0, combo: 0, comboTimer: 0, hitstop: 0, slowMoTimer: 0, zoneIdx: 0, checkpointPhase: 'none', riskOverloadActive: false, home: null, side: null, race: null,
    activeBoss: null, wreck: null, arena: null, rooms: emptyRooms(), enemies: [], projectiles: [], beams: [], worldProps: [], icicles: [], gears: [], secrets: [], pickups: [], wallDecals: [], lanterns: [],
  });
  sim.burst = null;
  sim.looseEye = null;
  openWalls(false);
  const known = stageOf(id);
  sim.school = {
    lesson: LESSONS[id], pace: known >= 1 ? 1 : 0, phase: beginning(), begun: -1, skipped: false, now: false, way: null, since: 0, t: 0, step: 0, clean: 0, misses: 0, waiting: false, waited: 0, help: false, flow: 1, floor: 0, ledges: [],
    hits: 0, bounced: 0, landed: 0, dashed: 0, released: 0, flips: 0, kicked: 0, parried: 0, snapped: 0, fired: 0, over: 0, serial: 0, talk: [], said: { n: 0, at: 0 },
  };
  if (known >= 1) sim.school.phase = 'try';
  lay(sim);
  if (sim.school.phase === 'why') say(sim, 907);
  else say(sim, LESSONS[id].says[known >= 1 ? 1 : 0]);
  sim.mode = 'playing';
  sfx.isPlaying = true;
  sfx.zone = 0;
  sfx.safeMode = true;
  sfx.hasBoss = false;
  sfx.want('school', 'move', 'vex');
  bus.emit('boss:defeated', undefined);
  bus.emit('hud:dirty', undefined);
}

export function leaveSchool(sim: GameSimulation): void {
  if (!sim.school) return;
  sim.school = null;
  rpg.allOut = false;
  sim.enemies = [];
  sim.projectiles = [];
}

/** The very first time, what all of this is for. */
const beginning = (): Phase => (saveStore.data.gymTold ? 'show' : 'why');

/** It has been read. */
export function understood(sim: GameSimulation): void {
  const s = sim.school;
  if (s?.phase !== 'why') return;
  saveStore.data.gymTold = true;
  saveStore.saveSoon();
  turn(s, 'show');
  say(sim, s.lesson.says[0]);
}

/** Past the step at hand, and only that one. It gives no star, and lies there to be done another day. */
export function skipStep(sim: GameSimulation): void {
  const s = sim.school;
  if (!s || (s.phase !== 'show' && s.phase !== 'try' && s.phase !== 'miss')) return;
  if (s.pace === 0) faster(sim, s);
  else finish(sim, s, true);
}

/** One opens his mouth. The voice belongs to whoever draws the sign. */
function say(sim: GameSimulation, n: number): void {
  const s = sim.school!;
  s.said = { n, at: sim.time };
  s.serial++;
}

function room(sim: GameSimulation): Room {
  const s = sim.school!;
  const rng = new SeededRNG('school');
  return {
    sim, s, floor: s.floor, mid: W / 2,
    ledge(x, up, w) {
      const pl = makePlatform(rng, x, s.floor - up, w, 'normal', 0, 'standard');
      pl.hasLaserGate = false;
      s.ledges.push(pl);
      sim.platforms.push(pl);
      return pl;
    },
    dummy(x, up) {
      const e: Enemy = {
        type: 'crawler', elite: 'none', isHoloDummy: true, x, y: s.floor - up, baseY: s.floor - up, vx: 0, vy: 0, r: 23, hp: 9999, maxHp: 9999, hurtTimer: 0, attackTimer: 9, stateTimer: 0,
        telegraphTimer: 0, flippedTimer: 0, latched: false, hijacked: false, dead: false, deadTimer: 0, plat: null,
      };
      sim.enemies.push(e);
      return e;
    },
    lamp(x, up) {
      sim.lanterns.push({ ax: x, ay: s.floor - up - 46, len: 46, angle: 0, angVel: 0, color: '#ffd9a0' });
    },
    start(x, up) {
      const p = sim.player;
      p.x = p.prevX = x;
      p.y = p.prevY = s.floor - up - p.r;
    },
  };
}

/** Everything back where it stood. */
function lay(sim: GameSimulation): void {
  const s = sim.school!;
  const p = sim.player;
  s.floor = gymFloor(CLEAR_H);
  Object.assign(s, { ledges: [], t: 0, step: 0, waiting: false, waited: 0, begun: -1, hits: 0, bounced: 0, landed: 0, dashed: 0, released: 0, flips: 0, kicked: 0, parried: 0, snapped: 0, fired: 0, over: 0 });
  sim.platforms = [];
  sim.enemies = [];
  sim.projectiles = [];
  sim.beams = [];
  sim.lanterns = [];
  sim.worldProps = [];
  sim.pickups = [];
  sim.rooms.dividers = [];
  const ground = makePlatform(new SeededRNG('gym'), -200, s.floor, W + 400, 'normal', 0, 'standard');
  ground.hasLaserGate = false;
  ground.rock = 'floor';
  sim.platforms.push(ground);
  Object.assign(p, {
    vx: 0, vy: 0, slipX: 0, slipY: 0, drop: 0, onGround: true, groundPlat: ground, grappleActive: false, hooked: null, meteorSlamActive: false, dashTimer: 0, dashCdTimer: 0, stun: 0, judge: 0, stance: null, hurtAnim: 0,
    jumpBuffer: 0, coyoteTimer: 0, cling: 0, flung: 0, leap: 0, spring: 0, kicks: 0, invulnTimer: 0, chronoFieldTimer: 0, wallTouchTimer: 0, puddle: 0, puddleCd: 0, throws: 0, snaps: 0, lineRest: 0, whirlCd: 0, ring: 0, hijackTimer: 0, facing: 1, led: 0, edge: 0, lean: 0, cast: 0, bounce: 0, press: 0,
  });
  fx.tlife.fill(0);
  sim.tricks.reset();
  sim.hands.clear();
  sim.hitstop = sim.slowMoTimer = 0;
  s.lesson.build(room(sim));
  s.serial++;
}

function turn(s: School, phase: Phase): void {
  s.phase = phase;
  s.since = 0;
  s.waiting = false;
  s.serial++;
}

/** Things the rest of the game tells the school about. */
export type SchoolEvent = 'hit' | 'bounce' | 'land' | 'crash' | 'dash' | 'release' | 'golden' | 'flip' | 'kick' | 'parry' | 'snap';
export function tellSchool(sim: GameSimulation, what: SchoolEvent, much = 1): void {
  const s = sim.school;
  if (!s) return;
  switch (what) {
    case 'hit': s.hits++; break;
    case 'bounce': s.bounced = Math.max(s.bounced, much); break;
    case 'land': s.landed = 1; break;
    case 'crash': s.landed = -1; break;
    case 'dash': s.dashed++; break;
    case 'release': s.released = Math.max(1, s.released); break;
    case 'golden': s.released = 2; break;
    case 'flip': s.flips++; break;
    case 'kick': s.kicked++; break;
    case 'parry': s.parried++; break;
    case 'snap': s.snapped++; break;
  }
}

const hands: Show = { x: 0, y: 0, aim: null, press: new Set(), hold: new Set() };

/** One step in the gym. */
export function updateSchool(sim: GameSimulation, dt: number, s: School): void {
  const p = sim.player;
  s.since += dt;
  sim.scrolled = 0;
  rpg.hp = rpg.maxHp;
  rpg.plasma = rpg.maxPlasma;
  rpg.fever = 0;
  slimeware.overheat = 0;
  if (s.phase === 'done') return still(sim, dt);
  // A found piece is an introduction. Leave the scored exercises in the optional gym.
  const watch = !!s.back && saveStore.data.settings.beginner;
  if (watch && s.phase === 'why') turn(s, 'show');
  if (watch && (s.phase === 'try' || (s.phase === 'show' && s.since > 9))) return finish(sim, s, true);
  if (s.phase === 'why') return still(sim, dt);
  if (s.phase === 'talk') {
    if (s.since > actTime(s.talk[0]) || (s.since > 0.4 && (input.consumePress('jump') || input.consumePress('fire')))) {
      s.talk.shift();
      const next = s.talk.length ? 'talk' : beginning();
      turn(s, next);
      if (next !== 'talk') say(sim, next === 'why' ? 907 : s.lesson.says[0]);
    }
    return still(sim, dt);
  }
  // Whoever has seen enough gets to try.
  if (!watch && s.phase === 'show' && s.since > 0.6 && (input.consumePress('jump') || input.consumePress('fire'))) {
    lay(sim);
    turn(s, 'try');
  }
  if (s.phase === 'good' && s.since > 0.95) return praise(sim, s);
  if (s.phase === 'miss' && s.since > 0.8) {
    lay(sim);
    turn(s, 'try');
  }
  if (sim.hitstop > 0) {
    sim.hitstop -= dt;
    sim.stepTime = 0;
    cam.update(dt, p.x, p.vy, false, 0);
    return;
  }

  const r = room(sim);
  const { cues } = s.lesson;
  const slow = s.pace === 0 || s.help;
  const cue = cues[s.step];
  s.now = !!cue?.due?.(r);
  if (s.phase === 'try' && slow && s.now && !cue.ask?.(r)) {
    // Time stands still. Whoever is dead is in no hurry.
    if (!s.waiting) {
      s.waiting = true;
      s.serial++;
      sfx.sound('slow-in', p.x, 0.4);
    }
    s.waited += dt;
    s.flow = 0;
    return still(sim, dt);
  }
  if (s.waiting) {
    s.waiting = false;
    s.serial++;
    // The stick went down while time stood still. That was the push.
    if (cue?.key === 'slam') p.press = 1;
    sfx.sound('right', p.x, 0.5);
    fx.spawnShockwave(p.x, p.y, moveById(s.lesson.id).color, 90, 0.3);
  }
  const wanted = s.phase === 'good' || s.phase === 'miss' ? 1 : s.phase === 'show' ? 0.6 : slow ? SLOW : 1;
  s.flow += (wanted - s.flow) * Math.min(1, dt * 12);
  const step = dt * s.flow;
  s.t += step;

  if (s.phase === 'show') played(sim, r, () => act(sim, step, s));
  else if (s.phase === 'miss' || s.phase === 'good') resting(() => act(sim, step, s));
  else steered(sim, r, s, slow, () => act(sim, step, s));

  if (s.phase !== 'try' && s.phase !== 'show') return;
  while (s.step < 3 && cues[s.step].done(r)) {
    s.step++;
    s.serial++;
    if (s.begun < 0) s.begun = s.t;
    if (s.phase === 'try') sfx.sound('ui-tick', p.x, 0.5, 1 + s.step * 0.12);
  }
  if (s.step >= 3) {
    if (s.phase === 'show') {
      s.over += dt;
      if (s.over > 0.6) {
        if (watch) return finish(sim, s, true);
        lay(sim);
        turn(s, 'try');
        sfx.sound('whistle', undefined, 0.6);
      }
    } else good(sim, s);
  } else if (s.lesson.lost?.(r) || (s.begun < 0 ? s.phase === 'show' && s.t > TIME.slow : s.t - s.begun > (slow ? TIME.slow : TIME.full))) {
    if (s.phase === 'show') {
      lay(sim);
      turn(s, 'try');
    } else miss(sim, s);
  }
}

function good(sim: GameSimulation, s: School): void {
  const p = sim.player;
  const { color } = moveById(s.lesson.id);
  s.clean++;
  s.misses = 0;
  turn(s, 'good');
  sfx.sound('right', p.x, 0.8, 1 + s.clean * 0.08);
  sfx.sound('crowd-yay', undefined, 0.3 + s.clean * 0.1);
  feel(sim, s.clean > 1 ? 'triumph' : 'joy', 0.9);
  sprayAround(sim, 14, 260, 3);
  fx.spawnShockwave(p.x, p.y, color, 150);
  fx.spawnParticles(p.x, p.y, 26, color, 300, 4, 260, false, null, Math.PI * 2, true);
  input.rumble(0.4, 0.6, 120);
}

function miss(sim: GameSimulation, s: School): void {
  const p = sim.player;
  s.clean = 0;
  s.misses++;
  turn(s, 'miss');
  sfx.sound('wrong', p.x, 0.5);
  if (s.misses === 1) sfx.sound('crowd-aww', undefined, 0.3);
  feel(sim, s.misses > 2 ? 'sob' : 'wince', 0.8);
  // Once is enough to know what went wrong. From here on time waits, and then it cannot be missed.
  if (s.pace === 1) s.help = true;
  if (s.misses === 3) say(sim, 906);
  else say(sim, s.misses % 3 === 1 ? 901 : s.misses % 3 === 2 ? 903 : 905);
}

/** After a clean one: faster, or that was it. */
function praise(sim: GameSimulation, s: School): void {
  if (s.clean < CLEAN) {
    lay(sim);
    turn(s, 'try');
  } else if (s.pace === 0) {
    // Every other time he wants to be sure it was no accident.
    const again = stageOf(s.lesson.id) < 1 && moveById(s.lesson.id).name.length % 2 ? 902 : s.lesson.says[1];
    reach(s.lesson.id, 1);
    faster(sim, s, again);
  } else finish(sim, s, false);
}

function faster(sim: GameSimulation, s: School, line: number = s.lesson.says[1]): void {
  Object.assign(s, { pace: 1, clean: 0, misses: 0, help: false });
  say(sim, line);
  sfx.sound('whistle-long', undefined, 0.6);
  lay(sim);
  turn(s, 'try');
}

function finish(sim: GameSimulation, s: School, skipped: boolean): void {
  const alone = !s.help;
  const fresh = !skipped && reach(s.lesson.id, 2);
  learn(s.lesson.id);
  s.skipped = skipped;
  lay(sim);
  turn(s, 'done');
  if (skipped) return;
  say(sim, fresh ? s.lesson.says[2] : alone ? 904 : 909);
  sfx.jingle('new-move');
  feel(sim, 'triumph', 9);
}

/** Everything that happens in the gym while time goes. */
function act(sim: GameSimulation, dt: number, s: School): void {
  const p = sim.player;
  rpg.allOut = true;
  const stats = (sim.stats = rpg.getStats());
  sim.stepTime = dt;
  for (const l of sim.lanterns) {
    l.angVel += (-l.angle * 9 - l.angVel * 0.5) * dt;
    l.angle += l.angVel * dt;
  }
  if (p.chronoFieldTimer > 0) p.chronoFieldTimer -= dt;
  input.latched = s.flow < 0.9 && !p.onGround && p.vy < 0 && !p.grappleActive;
  if (s.lesson.id === 'parry' && !s.fired && s.t > 0.8) shootAt(sim, s);
  achievements.hold = true;
  updatePlayer(sim, dt, stats);
  input.latched = false;
  updateEnemiesAndBoss(sim, dt, dt, stats);
  updateProjectilesAndPickups(sim, dt, dt, stats);
  achievements.hold = false;
  hitDummy(sim);
  after(sim, dt);
}

/** The body and the slime live on, but nobody goes anywhere. */
function still(sim: GameSimulation, dt: number): void {
  sim.stepTime = 0;
  sim.player.animTime += dt * 6;
  after(sim, dt * 0.12);
}

function after(sim: GameSimulation, dt: number): void {
  const p = sim.player;
  fx.update(dt, sim.platforms, spill);
  softSlime.updateMembrane(dt, sim.slimeStateAt(p.x + p.slipX, p.y + p.slipY));
  updateSlime(sim, dt);
  cam.update(dt, p.x, p.vy, false, 0);
}

function shootAt(sim: GameSimulation, s: School): void {
  const e = sim.enemies[0];
  const p = sim.player;
  if (!e) return;
  s.fired++;
  const a = Math.atan2(p.y - e.y, p.x - e.x);
  sim.projectiles.push({ x: e.x + Math.cos(a) * 30, y: e.y + Math.sin(a) * 30, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, r: 9, dmg: 0, color: '#ff5a78', life: 5, fromPlayer: false, kind: 'laser_orb', bounces: 0 });
  sfx.sound('turret-call', e.x, 0.6);
}

/** Dummies are holograms, so shots go through the ordinary way of counting them. */
function hitDummy(sim: GameSimulation): void {
  const e = sim.enemies[0];
  if (!e || e.hurtTimer <= 0) return;
  if (sim.school!.lesson.id === 'stomp') return;
  if (e.hurtTimer > 0.05) {
    e.hurtTimer = 0.05;
    tellSchool(sim, 'hit');
  }
}

/** Runs one step with somebody else's hands on the sticks. */
function played(sim: GameSimulation, r: Room, run: () => void): void {
  Object.assign(hands, { x: 0, y: 0, aim: null });
  hands.press.clear();
  hands.hold.clear();
  sim.school!.lesson.show(r, hands);
  sim.school!.way = wayOf(sim.school!, hands);
  borrow(hands, run);
}
/**
 * Vex steers, and One helps. While it is learnt slowly he holds the course from the moment Vex sets off, so
 * the only thing to get right is when. At full speed he only leans on it in the air.
 */
function wayOf(s: School, h: Show): number | null {
  const key = s.lesson.cues[s.step]?.key;
  if (key === 'land') return -Math.PI / 2;
  if (key === 'catch' || key === 'slam') return Math.PI / 2;
  if (key === 'aim' || key === 'fire') return h.aim ?? s.way;
  // Once it has pointed one way it does not flicker back when Vex is where he should be.
  return h.x ? (h.x < 0 ? Math.PI : 0) : (s.way ?? 0);
}
const course: Show = { x: 0, y: 0, aim: null, press: new Set(), hold: new Set() };
function steered(sim: GameSimulation, r: Room, s: School, slow: boolean, run: () => void): void {
  const { onGround } = sim.player;
  const mine = input.moveX;
  Object.assign(course, { x: 0, y: 0, aim: null });
  course.press.clear();
  course.hold.clear();
  s.lesson.show(r, course);
  s.way = wayOf(s, course);
  if (!onGround) input.moveX = mine + (course.x - mine) * (slow ? 1 : NUDGE);
  else if (slow && s.lesson.cues[s.step]?.key !== 'move') input.moveX = course.x;
  s.lesson.ease?.(r, sim.stepTime);
  // A short tap is enough while it is learnt slowly: the line stays in the hand until it is time to let go.
  input.hangs = slow && sim.player.grappleActive && course.hold.has('grapple');
  try {
    run();
  } finally {
    input.moveX = mine;
    input.hangs = false;
  }
}

const IDLE: Show = { x: 0, y: 0, aim: null, press: new Set(), hold: new Set() };
const resting = (run: () => void): void => borrow(IDLE, run);

function borrow(h: Show, run: () => void): void {
  const { moveX, moveY, aimX, aimY, hasManualAim, puppet } = input;
  input.moveX = h.x;
  input.moveY = h.y;
  input.hasManualAim = h.aim !== null;
  if (h.aim !== null) {
    input.aimX = Math.cos(h.aim);
    input.aimY = Math.sin(h.aim);
  }
  input.puppet = h;
  try {
    run();
  } finally {
    Object.assign(input, { moveX, moveY, aimX, aimY, hasManualAim, puppet });
  }
}

/** The phone was turned in here: the same try again, in the new room. */
export function reshapeSchool(sim: GameSimulation, shape: StageShape): void {
  openWalls(false);
  setStage(shape);
  fitDeck();
  resetSlime();
  fx.clearAll();
  lay(sim);
  const s = sim.school!;
  if (s.phase !== 'done' && s.phase !== 'why') turn(s, s.talk.length ? 'talk' : 'try');
}
