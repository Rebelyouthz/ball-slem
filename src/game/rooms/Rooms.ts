import { bookedScene, scenes } from '../../rpg/Scenes';
import { nextFilm, scripts } from '../../rpg/Nova';
import { DEPTH_LINE, zoneAt, ZONES } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { saveStore } from '../../rpg/SaveStore';
import { radio, storyGoal } from '../../rpg/Story';
import { BOSS_ROSTER } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { Divider, keepSides } from './Divider';
import { Door, buildDoor, updateDoor } from './Door';
import { Fork, buildFork } from './Fork';
import { Press, buildPress, pressAhead, updatePress } from './Press';
import { Stall, buildStall, updateStall } from './Stall';
import { Vault, buildVault, updateVault } from './Vault';
import { Waterfall, buildWaterfall, updateFalls } from './Waterfall';

/**
 * Places that are built by hand and set between the random ledges: a fork with two ways down, a vault
 * with a puzzle, and a merchant. They come in a mixed order at even distances, never right before an
 * outpost or a boss.
 */
export interface Rooms {
  dividers: Divider[];
  forks: Fork[];
  vaults: Vault[];
  stalls: Stall[];
  doors: Door[];
  falls: Waterfall[];
  /** The Squeeze, while it has not been passed. */
  presses?: Press[];
  /** Depth of the next waterfall, in the one area that has them. */
  fallAt: number;
  /** Depth of the next one. */
  nextAt: number;
  bonusAt?: number;
  /** What is left of this round. */
  bag: Kind[];
}

type Kind = 'fork' | 'vault' | 'stall' | 'door';

const BUILD = { fork: buildFork, vault: buildVault, stall: buildStall, door: buildDoor } as const;
/** Metres each of them needs to itself. */
const LENGTH: Record<Kind, number> = { fork: 62, vault: 18, stall: 16, door: 14 };
const FALL_LENGTH = 24;
const FIRST = 85;
/** Metres until the story's door turns up once more, for whoever missed it. */
const AGAIN = 240;

/** Where the next door of the story is, seen from `depth`. */
export function storyDepth(depth: number): number {
  const step = storyGoal();
  return step?.door ? Math.max(step.depth, depth + 40) : Infinity;
}

export const emptyRooms = (): Rooms => ({ dividers: [], forks: [], vaults: [], stalls: [], doors: [], falls: [], fallAt: 0, nextAt: FIRST, bag: [] });

/** Builds one at `y` if it is time for it, and returns where the shaft goes on. */
export function buildRoom(sim: GameSimulation, y: number): number | null {
  const { rooms, rng } = sim;
  const depth = sim.depth + (y - DEPTH_LINE) / 26;
  // The door the story is about does not wait for its turn.
  const step = depth >= sim.storyAt ? storyGoal() : null;
  const falls = !step && ZONES[zoneAt(depth)].id === 'city' && depth >= rooms.fallAt;
  if (!step && pressAhead(sim, depth) && stopAhead(sim) - depth > 34) {
    rooms.nextAt = Math.max(rooms.nextAt, depth + 40);
    return buildPress(sim, rng, y, depth, saveStore.data.difficulty || 'standard');
  }
  if (!step && !falls && depth < rooms.nextAt) return null;
  if (falls) {
    if (stopAhead(sim) - depth < FALL_LENGTH + 14) return null;
    rooms.fallAt = depth + FALL_LENGTH + rng.range(16, 34);
    return buildWaterfall(sim, rng, y, depth, saveStore.data.difficulty || 'standard');
  }
  if (!rooms.bag.length) rooms.bag = shuffled(sim);
  const available=depth>=(rooms.bonusAt??0) && !step && !sim.isDailyRun && !sim.race && !rooms.doors.some(d=>d.film!==undefined || d.scene);
  const scene=available?bookedScene():undefined;
  const film=available && !scene?nextFilm():undefined;
  const kind = step || scene || film!==undefined ? 'door' : rooms.bag[0];
  const stop = stopAhead(sim);
  // The stop is measured where Vex is, but it clears everything below the screen.
  if (stop - depth < LENGTH[kind] + 14 && stop > sim.depth) return null;
  if (step) sim.storyAt = depth + AGAIN;
  else if (!scene && film===undefined) rooms.bag.shift();
  rooms.nextAt = depth + LENGTH[kind] + rng.range(34, 60);
  const diff = saveStore.data.difficulty || 'standard';
  if (scene || film!==undefined) rooms.bonusAt=depth+AGAIN;
  if (scene) {
    const bottom=buildDoor(sim,rng,y,depth,diff);
    const door=rooms.doors[rooms.doors.length-1];
    door.name=scenes[scene].title;
    door.scene=scene;
    door.beats=[];
    radio('kaelen',tr`${door.name} · Leta efter stjärnan över dörren.`);
    return bottom;
  }
  if (film!==undefined) {
    const bottom=buildDoor(sim,rng,y,depth,diff);
    const door=rooms.doors[rooms.doors.length-1];
    door.name='Nova · '+scripts[film];
    door.film=film;
    door.beats=[];
    radio('nova',tr`Följ den lila skylten. Ta med så många ögon du har kvar.`);
    return bottom;
  }
  return step ? buildDoor(sim, rng, y, depth, diff, step) : BUILD[kind](sim, rng, y, depth, diff);
}

/** Metres where the next outpost or boss is. */
export const stopAhead = (sim: GameSimulation): number =>
  Math.min(sim.nextCheckpointDepth, BOSS_ROSTER[sim.nextBossRosterIdx]?.depth ?? sim.nextEndlessBossDepth);

function shuffled(sim: GameSimulation): Kind[] {
  const kinds: Kind[] = ['fork', 'vault', 'stall', 'door'];
  for (let i = kinds.length - 1; i > 0; i--) {
    const k = sim.rng.int(0, i);
    [kinds[i], kinds[k]] = [kinds[k], kinds[i]];
  }
  return kinds;
}

/** How fast the saws come down, 0..1. They take it easy while Vex is busy in a room. */
export function hurryOf(sim: GameSimulation): number {
  const { vaults, stalls, doors } = sim.rooms;
  for (const v of vaults) if (busy(sim, v)) return CALM;
  for (const s of stalls) if (busy(sim, s)) return CALM;
  for (const d of doors) if (!d.used && busy(sim, d)) return CALM;
  for (const g of sim.rooms.presses ?? []) if (!g.done && busy(sim, g)) return CALM;
  return 1;
}

const CALM = 0.22;
const busy = (sim: GameSimulation, r: Vault | Stall | Door | Press): boolean =>
  r.calm > 0 && sim.player.y < r.floor.y && r.floor.y - sim.player.y < 190;

export function updateRooms(sim: GameSimulation, dt: number): void {
  const { rooms } = sim;
  if (!rooms.dividers.length && !rooms.vaults.length && !rooms.stalls.length && !rooms.doors.length && !rooms.falls.length && !rooms.presses?.length) return;
  const p = sim.player;
  for (const v of rooms.vaults) {
    if (p.onGround && p.groundPlat === v.floor) v.calm -= dt;
    updateVault(sim, v, dt);
  }
  for (const s of rooms.stalls) {
    if (p.onGround && p.groundPlat === s.floor) s.calm -= dt;
    updateStall(sim, s, dt);
  }
  for (const d of rooms.doors) {
    if (p.onGround && p.groundPlat === d.floor) d.calm -= dt;
    updateDoor(sim, d, dt);
  }
  for (const g of rooms.presses ?? []) {
    if (g.met) g.calm -= dt;
    updatePress(sim, g, dt);
  }
  updateFalls(sim, dt);
  keepSides(sim, rooms.dividers);
}

export function scrollRooms(sim: GameSimulation, step: number): void {
  const { rooms } = sim;
  for (const d of rooms.dividers) d.y -= step;
  for (const f of rooms.forks) f.y -= step;
  for (const f of rooms.falls) f.y -= step;
  if (rooms.falls.some((f) => f.y + f.h < -60)) rooms.falls = rooms.falls.filter((f) => f.y + f.h >= -60);
  if (rooms.dividers.some(gone)) rooms.dividers = rooms.dividers.filter((d) => !gone(d));
  if (rooms.forks.some((f) => f.y < -160)) rooms.forks = rooms.forks.filter((f) => f.y >= -160);
  if (rooms.vaults.some(past)) rooms.vaults = rooms.vaults.filter((v) => !past(v));
  if (rooms.stalls.some(past)) rooms.stalls = rooms.stalls.filter((s) => !past(s));
  if (rooms.presses?.some(past)) rooms.presses = rooms.presses.filter((g) => !past(g));
  if (rooms.doors.some(past)) {
    if (rooms.doors.some((d) => past(d) && d.item && !d.used)) radio('kaelen', tr`Du missade dörren. Det finns en väg in till, ungefär ${AGAIN} meter ner.`);
    rooms.doors = rooms.doors.filter((d) => !past(d));
  }
}

const past = (r: Vault | Stall | Door | Press): boolean => r.floor.y < -60 || r.floor.broken;
const gone = (d: Divider): boolean => d.y + d.h < -60;

/** Something else begins at `y`: what has not been reached yet goes away, and a wall ends there. */
export function clearRoomsBelow(sim: GameSimulation, y: number): void {
  const { rooms } = sim;
  rooms.vaults = rooms.vaults.filter((v) => v.floor.y < y);
  rooms.stalls = rooms.stalls.filter((s) => s.floor.y < y);
  rooms.doors = rooms.doors.filter((d) => d.floor.y < y);
  rooms.presses = rooms.presses?.filter((g) => g.floor.y < y);
  rooms.forks = rooms.forks.filter((f) => f.y < y);
  rooms.falls = rooms.falls.filter((f) => f.y < y - 60);
  for (const f of rooms.falls) f.h = Math.min(f.h, y - f.y);
  rooms.dividers = rooms.dividers.filter((d) => d.y < y - 60 && (d.kind === 'rock' || rooms.vaults.some((v) => v.door === d)));
  for (const d of rooms.dividers) d.h = Math.min(d.h, y - 40 - d.y);
}

/** The floors gave way under everything that was built up there. */
export function breakRooms(sim: GameSimulation): void {
  const { rooms } = sim;
  const burst = (x: number, y: number): void => {
    if (y > -40) fx.spawnGibs(x, y, 5, '#64748b', '#334155');
  };
  for (const v of rooms.vaults) for (const s of v.stones) burst(s.x, v.floor.y - 24);
  for (const s of rooms.stalls) {
    burst(s.keeperX, s.floor.y - 50);
    for (const w of s.goods) burst(w.x, s.floor.y - 30);
  }
  for (const d of rooms.dividers) burst(d.x, d.y + d.h);
  rooms.presses = [];
  rooms.vaults = [];
  rooms.stalls = [];
  rooms.doors = [];
  rooms.forks = [];
  rooms.dividers = [];
  rooms.falls = [];
}

/** The phone was turned. `across` maps an old place in the shaft to the new one. */
export function reshapeRooms(sim: GameSimulation, across: (x: number) => number, lower: number): void {
  const { rooms } = sim;
  for (const d of rooms.dividers) {
    d.x = across(d.x);
    d.y += lower;
  }
  for (const f of rooms.forks) f.y += lower;
  for (const f of rooms.falls) {
    f.x = across(f.x);
    f.y += lower;
  }
  for (const v of rooms.vaults) for (const s of v.stones) s.x = across(s.x);
  for (const g of rooms.presses ?? []) g.x = across(g.x);
  for (const s of rooms.stalls) {
    s.keeperX = across(s.keeperX);
    for (const w of s.goods) w.x = across(w.x);
  }
}
