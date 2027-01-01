import { assisted } from '../Assistance';
import { knows } from '../../rpg/Mastery';
import { HOP_SPEED } from '../Gravity';
import { leaveSchool } from '../school/School';
import { chunks } from '../dive/Chunks';
import { followWorker } from './NightShift';
import { sideRecording } from '../../audio/StoryVoices';
import { parcelFoley } from '../../audio/SceneFoley';
import { deliver, deliveries } from '../side/Freight';
import { hasRoof, progress, project, SEALED, type Build } from './Construction';
import { input } from '../../input/InputManager';
import { saveStore } from '../../rpg/SaveStore';
import { sfx } from '../../audio/AudioEngine';
import { openWalls, setStage, StageShape, W } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { slime } from '../../core/SlimeDrops';
import { SeededRNG } from '../../core/SeededRNG';
import { softSlime } from '../../physics/SoftBodySlime';
import { cam } from '../../rendering/Camera2D';
import { liftStop, Stop } from '../../rpg/Lift';
import { packable } from '../../rpg/Pack';
import { rpg } from '../../rpg/Progression';
import { BuildingId } from '../../rpg/Settlement';
import type { RewardChestTier } from '../../rpg/catalog/Chests';
import type { Speaker } from '../../rpg/catalog/Story';
import { isHome, mustHear, talkWaiting } from '../../rpg/Story';
import { tr } from '../../i18n';
import { storyRewards } from '../../rpg/StoryAndRewards';
import { slimeware } from '../../slimeware/SlimewareSystem';
import { makePlatform } from '../../world/ChunkGenerator';
import type { Platform } from '../../world/Entities';
import { fitDeck } from '../dive/Deck';
import { KNEES, layKnees, touched, updateLimbs } from '../dive/Limbs';
import { dropCart } from '../cart/Plug';
import { feel, impulseSquish } from '../dive/Moves';
import { ACT } from '../../story/Act';
import { updatePlayer } from '../dive/Player';
import { updateProjectilesAndPickups } from '../dive/Projectiles';
import { drench, resetSlime, spill, sprayAround, updateSlime } from '../dive/Slime';
import type { GameSimulation } from '../GameSimulation';
import { emptyRooms } from '../rooms/Rooms';
import { closeTunnel, settle, startPassage, updatePassage } from '../side/Run';
import { floorLevel } from '../side/Tunnel';
import { gather, live as liveOn, type Villager } from './Folk';
import { guide } from './Guide';
import { BOARD_X, CRATE_X, DAILY_X, HOUSES, LAMPS, LEDGES, LENGTH, LIFT_W, LIFT_X, PEOPLE_AT, PIT, TANK_X } from './Layout';

/** Something Vex can do where Vex stands. */
export type Spot = { x: number } & ({ kind: 'house'; id: BuildingId } | { kind: 'person'; who: Speaker } | { kind: 'board' } | { kind: 'crate' } | { kind: 'daily' } | { kind: 'lift' });

/** Randen, between two dives. The same Vex, the same rope and the same jumps, and nothing that hurts. */
export interface Home {
  floor: number;
  /** Where the left end of the village is on the stage. Everything in it is drawn from there. */
  left: number;
  /** px moved in the latest step, and in all. */
  slid: number;
  gone: number;
  spots: Spot[];
  near: Spot | null;
  /** The chest of the day. `opened` counts the seconds since the lid flew up, and is below zero until then. */
  daily: { day: number; tier: RewardChestTier; opened: number } | null;
  /** Where Vex has been sent by a tap, for how long, and where that walk just ended. */
  goal: Spot | null;
  walked: number;
  arrived: Spot | null;
  /** Who has something new to tell. */
  caller: Speaker | null;
  /** He was on his way down, and somebody shouted. */
  called?: boolean;
  /** The latest small remark over somebody's head. */
  greeting?: {at:number; index:number; text:string};
  /** Whoever lives here, and what they are up to. */
  folk: Villager[];
  companion?: {x:number; y:number; vx:number; vy:number};
  say: { overhead?:boolean; who: Speaker; text: string; t: number; dur: number } | null;
  /** The house that was just worked on: how long ago, and from how high up. */
  built: Build | null;
  /** The floor of the lift, once it works again. */
  lift: Platform | null;
  /** Where it is on its way with Vex in it, and how fast. */
  ride: (Stop & { v: number }) | null;
  /** Kaelen has said to wait. */
  warned?: boolean;
  /** Seconds since Vex came out of the tank. */
  awake: number;
  cue?: import('./Window').WindowCue;
  cakeAt?:number;
  visitAt?:number;
  /** Delivery is permanent. Only this visit gets the flight and the first words. */
  parcelAt?:number;
  parcelFrom?:{x:number; y:number};
}

const REACH = 82;
/** How far down the hole Vex gets before the picture closes. */
const GONE = 128;

export function goHome(sim: GameSimulation): void {
  closeTunnel(sim);
  leaveSchool(sim);
  dropCart(sim);
  rpg.reset();
  Object.assign(sim, {
    depth: 0, scrollSpeed: 0, scrolled: 0, combo: 0, comboTimer: 0, hitstop: 0, slowMoTimer: 0, zoneIdx: 0, checkpointPhase: 'none', riskOverloadActive: false,
    activeBoss: null, wreck: null, arena: null, rooms: emptyRooms(), enemies: [], projectiles: [], beams: [], worldProps: [], icicles: [], gears: [], secrets: [], pickups: [], wallDecals: [],
  });
  // Whole again after a death. While this is set the body is not drawn.
  sim.burst = null;
  sim.looseEye = null;
  sim.tricks.reset();
  sim.hands.clear();
  openWalls(true);
  sim.home = { folk: gather(), floor: 0, left: 0, slid: 0, gone: 0, spots: [], near: null, daily: null, goal: null, walked: 0, arrived: null, caller: null, say: null, built: null, lift: null, ride: null, awake: 0 };
  lay(sim, TANK_X);
  layKnees(sim);
  sim.script.reset();
  const p = sim.player;
  settle(sim, p.x, sim.home.floor - 120, -1);
  // Out of the tank with a splash.
  p.vx = -60;
  p.vy = -430;
  p.hurtAnim = p.judge = p.stun = 0;
  p.stance = null;
  sprayAround(sim, 16, 330, 3.6);
  drench(3.4);
  sfx.playSquish(1.1, 0.3, p.x);
  feel(sim, 'joy', 1.4);
  refreshHome(sim);
  sim.mode = 'playing';
  sfx.isPlaying = true;
  sfx.zone = 0;
  sfx.safeMode = true;
  sfx.hasBoss = false;
  bus.emit('boss:defeated', undefined);
  bus.emit('hud:dirty', undefined);
}

export function leaveHome(sim: GameSimulation): void {
  if (!sim.home) return;
  sim.home = null;
  sim.player.led = 0;
  openWalls(false);
}

/** Who is here and who has something to say. Called again when that may have changed. */
export function refreshHome(sim: GameSimulation): void {
  const h = sim.home;
  if (!h) return;
  h.caller = talkWaiting()?.lines.find(([who]) => who !== 'vex' && who !== 'overseer')?.[0] ?? null;
  h.spots = [
    ...HOUSES.map((o): Spot => ({ kind: 'house', id: o.id, x: o.x })),
    ...PEOPLE_AT.filter((o) => isHome(o.who)).map((o): Spot => ({ kind: 'person', who: o.who, x: o.x })),
    { kind: 'board', x: BOARD_X },
  ];
  const next = storyRewards.nextLoginDay();
  if (next && h.daily?.day !== next.day && (!h.daily || h.daily.opened < 0 || h.daily.opened > 1)) h.daily = { day: next.day, tier: next.chestTier, opened: -1 };
  if (h.daily && h.daily.opened < 0 && !next) h.daily = null;
  if (h.daily && h.daily.opened < 0) h.spots.push({ kind: 'daily', x: DAILY_X });
  if (packable().length) h.spots.push({ kind: 'crate', x: CRATE_X });
  if (h.lift) h.spots.push({ kind: 'lift', x: LIFT_X });
}

function builder(sim: GameSimulation) {
  const h = sim.home!;
  const rng = new SeededRNG('randen');
  const put = (from: number, up: number, w: number, plank: boolean): Platform => {
    const pl = makePlatform(rng, h.left + from, h.floor - up, w, 'normal', 0, 'standard');
    pl.hasLaserGate = false;
    // Whatever has been painted already needs no platform drawn over it.
    if (!plank) pl.rock = 'floor';
    sim.platforms.push(pl);
    return pl;
  };
  return put;
}

function addRoof(sim: GameSimulation, id: BuildingId): void {
  const o = HOUSES.find(o => o.id === id)!;
  const put = builder(sim);
  for (const [dx, up, w] of o.roofs) put(o.x + dx - w / 2, up, w, false);
}

/** Puts ground, roofs, planks and lamps where they belong, seen from Vex at `x` in the village. */
function lay(sim: GameSimulation, x: number): void {
  const h = sim.home!;
  h.floor = floorLevel();
  h.left = leftFor(x);
  const put = builder(sim);
  sim.platforms = [];
  put(-400, 0, 400 + PIT.x, false);
  h.lift = liftStop() ? put(LIFT_X - LIFT_W / 2, 0, LIFT_W, false) : null;
  put(PIT.x + PIT.w, 0, LENGTH + 400 - PIT.x - PIT.w, false);
  for (const o of HOUSES) if (hasRoof(o.id, h.built)) addRoof(sim, o.id);
  for (const [mid, up, w] of LEDGES) put(mid - w / 2, up, w, true);
  sim.lanterns = LAMPS.map((l, i) => ({ ax: h.left + l.x, ay: h.floor - l.up, len: l.len, angle: 0, angVel: 0.1 * (i % 2 ? 1 : -1), color: i % 3 === 1 ? '#2ef79f' : '#ffd9a0' }));
  sim.player.x = h.left + x;
}

const leftFor = (x: number): number => Math.max(W - LENGTH, Math.min(0, W / 2 - x));

/** One step at home. With a panel open the village lives on, but Vex waits. */
export function updateHome(sim: GameSimulation, dt: number, h: Home): void {
  const p = sim.player;
  const live = sim.mode === 'playing';
  sim.scrolled = 0;
  h.slid = 0;
  const before=h.awake;
  h.awake += dt;
  const route=saveStore.data.story.stage?.delivered;
  if (live && route!==undefined) parcelFoley(h,before,route,deliveries[route]);
  if (h.say && (h.say.t += dt) > h.say.dur) h.say = null;
  if (h.built) updateBuild(sim, h, h.built, dt);
  if (h.daily && h.daily.opened >= 0) {
    const before = h.daily.opened;
    h.daily.opened += dt;
    // Whoever has been away has more than one waiting. The next one drops in when the first is empty.
    if (before <= 1 && h.daily.opened > 1) refreshHome(sim);
  }
  if (updatePassage(sim, dt)) {
    sim.stepTime = 0;
    return;
  }
  if (touched(sim)) {
    sim.stepTime = 0;
    return;
  }
  sim.stepTime = dt;
  rpg.allOut = false;
  const stats = (sim.stats = rpg.getStats());
  // The hole in the middle of the street is for the rope. Until there is one, the jump has to carry over it.
  if (!knows('rope')) stats.jumpVel = Math.max(stats.jumpVel, HOP_SPEED * 1.3);
  // Nothing runs out up here.
  rpg.plasma = rpg.maxPlasma;
  rpg.fever = 0;
  slimeware.overheat = 0;
  p.drop = 0;
  if (sim.slowMoTimer > 0) sim.slowMoTimer -= dt;

  for (const l of sim.lanterns) {
    l.angVel += (-l.angle * 9 - l.angVel * 0.5 + Math.sin(sim.time * 0.9 + l.ax * 0.01) * 0.12) * dt;
    l.angle += l.angVel * dt;
  }
  if (h.ride && h.lift) sink(sim, h.lift, h.ride, dt);
  else if (live) {
    guide(sim, h, dt);
    updatePlayer(sim, dt, stats);
    keepIn(sim, h);
    if (sim.limb) {
      if (!h.warned && saveStore.data.story.told.includes('intro') && Math.abs(p.x - h.left - KNEES) < 210) {
        h.warned = true;
        sayAt(sim, 'kaelen', ACT['p3-01'][1]);
        void sfx.recorded('p3-01');
      }
      // Whatever way Vex comes, over the roofs too, the knees are first.
      if (p.x - h.left < KNEES + 4 && p.x - h.left > PIT.x - 40 && sim.limb.t > 0) p.x = h.left + KNEES + 4;
      updateLimbs(sim, dt);
    }
    follow(sim, h, dt);
    const delivery=deliver(sim,p.x-h.left);
    if(delivery) sayAt(sim,saveStore.data.story.stage?.delivered?'nova':'ripper',delivery,true);
    liveOn(sim, h, dt);
    look(sim, h);
  } else {
    p.led = 0;
    h.goal = null;
    p.animTime += dt * 8;
  }
  followWorker(sim,dt);
  updateProjectilesAndPickups(sim, dt, dt, stats);
  fx.update(dt, sim.platforms, spill);
  softSlime.updateMembrane(dt, sim.slimeStateAt(p.x + p.slipX, p.y + p.slipY));
  updateSlime(sim, dt);
  cam.update(dt, p.x, p.vy, false, 0);
}

/** The lift goes down with Vex, faster and faster, until the picture closes. */
function sink(sim: GameSimulation, lift: Platform, ride: { v: number }, dt: number): void {
  const p = sim.player;
  ride.v = Math.min(420, ride.v + 520 * dt);
  lift.y += ride.v * dt;
  p.prevX = p.x;
  p.prevY = p.y;
  p.x += (sim.home!.left + LIFT_X - p.x) * Math.min(1, dt * 8);
  p.y = lift.y - p.r;
  p.vx = p.vy = 0;
  p.animTime += dt * 8;
  if (lift.y > sim.home!.floor + GONE) startPassage(sim, null, 'dive');
}

/** Not yet: he is pulled up over the edge by the scruff of his neck, and gets to hear why. */
function comeBack(sim: GameSimulation, h: Home): void {
  const p = sim.player;
  p.x = h.left + PIT.x + PIT.w + p.r * 1.6;
  p.y = h.floor - p.r - 60;
  p.vx = 90;
  p.vy = -260;
  p.drop = 0;
  p.meteorSlamActive = false;
  p.dashTimer = 0;
  h.called = true;
  sfx.sound('stretch', p.x, 0.8, 1.2);
  sfx.sound('vex-hup', p.x, 0.6);
  feel(sim, 'shock', 1);
  impulseSquish(sim, 0.7, 1.4);
  sayAt(sim, h.caller!, tr`Vänta! Du måste höra det här först.`);
}

/** The ends of the village, and the walls of the hole. */
function keepIn(sim: GameSimulation, h: Home): void {
  const p = sim.player;
  const l = h.left + 34 + p.r;
  const r = h.left + LENGTH - 34 - p.r;
  if (p.x < l || p.x > r) {
    p.x = Math.max(l, Math.min(r, p.x));
    p.vx *= -0.2;
  }
  if (p.y + p.r < h.floor + 16) return;
  const a = h.left + PIT.x + p.r * 0.8;
  const b = h.left + PIT.x + PIT.w - p.r * 0.8;
  if (p.x < a || p.x > b) {
    p.x = Math.max(a, Math.min(b, p.x));
    p.vx *= -0.3;
  }
  if (p.grappleActive || p.y < h.floor + GONE || sim.passage) return;
  if (h.caller && (mustHear() || assisted(sim))) return comeBack(sim, h);
  startPassage(sim, null, 'dive');
}

/** Vex is kept in the middle for as long as there is village left on both sides. */
function follow(sim: GameSimulation, h: Home, dt: number): void {
  const p = sim.player;
  const wanted = leftFor(p.x - h.left);
  const step = (h.left - wanted) * Math.min(1, dt * 7);
  if (Math.abs(step) < 0.01) return;
  h.left -= step;
  h.slid = step;
  h.gone += step;
  for (const pl of sim.platforms) {
    pl.x -= step;
    pl.railMin -= step;
    pl.railMax -= step;
  }
  for (const l of sim.lanterns) l.ax -= step;
  for (const pj of sim.projectiles) pj.x -= step;
  for (const bm of sim.beams) {
    bm.x1 -= step;
    bm.x2 -= step;
  }
  p.x -= step;
  p.prevX -= step;
  if (p.grappleActive) p.grappleX -= step;
  fx.scrollAll(0, step);
  slime.scroll(0, step);
  chunks.scroll(0, step);
}

/** What the button would do right now. */
function look(sim: GameSimulation, h: Home): void {
  const p = sim.player;
  h.near = null;
  if (sim.passage || p.y + p.r < h.floor - 90 || p.y > h.floor) return;
  const x = p.x - h.left;
  let best = REACH;
  for (const s of h.spots) {
    // Whoever has something to say comes first.
    const d = Math.abs(s.x - x) - (s.kind === 'person' ? (s.who === h.caller ? (saveStore.data.runsPlayed === 0 && Math.abs(x - TANK_X) < 52 ? 110 : 34) : 12) : 0);
    if (d >= best || (s.kind === 'lift' && p.groundPlat !== h.lift)) continue;
    best = d;
    h.near = s;
  }
}

/** The lid of today's chest flies up. What was in it is handed out by whoever asks. */
export function openDaily(sim: GameSimulation): void {
  const h = sim.home;
  if (!h?.daily || h.daily.opened >= 0) return;
  h.daily.opened = 0;
  const x = h.left + DAILY_X;
  cam.addTrauma(0.3);
  fx.spawnParticles(x, h.floor - 34, 34, '#ffe08a', 330, 3.6, 420, false, -Math.PI / 2, 1.5, true);
  feel(sim, 'joy', 1.4);
  refreshHome(sim);
}

/** Vex steps in, the winch bites, and the light above gets small. */
export function callLift(sim: GameSimulation, stop: Stop): void {
  const h = sim.home;
  if (!h || h.ride || sim.passage) return;
  h.ride = { ...stop, v: 0 };
  h.near = null;
  const x = h.left + LIFT_X;
  sfx.playBridgeRetract();
  cam.addTrauma(0.4);
  fx.spawnParticles(x, h.floor - 6, 20, '#ffd59a', 240, 3.4, 420, false, -Math.PI / 2, 2, true);
}

function startBuild(sim: GameSimulation, id: BuildingId, from: number, complete: boolean): void {
  const h = sim.home;
  if (!h) return;
  // A second order can arrive before the first animation finishes.
  const prior = h.built;
  if (prior?.tier === 1 && prior.to === 1 && progress(prior) < SEALED) addRoof(sim, prior.id);
  h.built = project(id, from, complete);
  feel(sim, 'joy', 0.85);
  refreshHome(sim);
}

export function layHouse(sim: GameSimulation, id: BuildingId, from: number): void {
  startBuild(sim, id, from, false);
}

export function celebrateHouse(sim: GameSimulation, id: BuildingId, from = 0): void {
  startBuild(sim, id, from, true);
}

const JOINTS = [0.1, 0.19, 0.28, 0.39, 0.505, 0.62, 0.76, SEALED];

function updateBuild(sim: GameSimulation, h: Home, work: Build, dt: number): void {
  const before = progress(work);
  work.t += dt;
  const now = progress(work);
  if (work.t > work.duration + 1.15) h.built = null;
  if (now === before) return;
  if (work.tier === 1 && work.to === 1 && before < SEALED && now >= SEALED) addRoof(sim, work.id);
  const o = HOUSES.find(v => v.id === work.id)!;
  const x = h.left + o.x;
  if (x < -o.size / 2 || x > W + o.size / 2) return;
  for (const joint of JOINTS) {
    if (before >= joint || now < joint) continue;
    cam.addTrauma(joint === SEALED ? 0.18 : 0.065);
    input.rumble(0.13, 0.24, 35);
    for (let side = -1; side <= 1; side += 2)
      fx.spawnParticles(x + side * o.size * 0.32, h.floor - 5, 5, '#b9a58a', 100, 3.2, 65, false, -Math.PI / 2, 2.2);
  }
  if (now === 1) {
    cam.addTrauma(0.22);
    input.rumble(0.36, 0.26, 110);
    fx.spawnParticles(x, h.floor - 124, 26, '#ffe9ae', 220, 3, 240, false, -Math.PI / 2, 2.5, true);
    feel(sim, 'triumph', 1.35);
  }
}

export function sayAt(sim: GameSimulation, who: Speaker, text: string, overhead=false): void {
  if (!sim.home) return;
  const clip = sideRecording([who, text]);
  const dur = Math.max(2.6 + text.length * 0.052, (clip?.seconds ?? 0) + 1);
  sim.home.say = { overhead, who, text, t: 0, dur };
  if (clip) void sfx.speak(clip.name);
  else if (!overhead) sfx.playVoiceComms(who === 'ripper' ? 'ripper' : 'kaelen');
}

/** The phone was turned at home: the village is laid out again around Vex. */
export function reshapeHome(sim: GameSimulation, shape: StageShape): void {
  const h = sim.home!;
  const p = sim.player;
  const x = p.x - h.left;
  const up = h.floor - p.y;
  openWalls(false);
  setStage(shape);
  fitDeck();
  openWalls(true);
  resetSlime();
  fx.clearAll();
  sim.projectiles = [];
  sim.beams = [];
  lay(sim, x);
  p.y = h.floor - Math.max(p.r, up);
  p.prevX = p.x;
  p.prevY = p.y;
  p.grappleActive = false;
}
