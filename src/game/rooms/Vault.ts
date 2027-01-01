import { feat } from '../../rpg/Emblems';
import { sfx } from '../../audio/AudioEngine';
import { SHAFT_L, SHAFT_R, SHAFT_W } from '../../core/Constants';
import type { SeededRNG } from '../../core/SeededRNG';
import { can, didMove } from '../../rpg/Mastery';
import { hear, heard } from '../Moments';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import { rpg } from '../../rpg/Progression';
import type { DifficultyId } from '../../rpg/catalog/Difficulty';
import { saveStore } from '../../rpg/SaveStore';
import { makePlatform } from '../../world/ChunkGenerator';
import type { Platform } from '../../world/Entities';
import { throwUp } from '../dive/HeadBounce';
import { trick } from '../dive/Moves';
import { spawnGoldCoins } from '../dive/Rewards';
import type { GameSimulation } from '../GameSimulation';
import type { Divider } from './Divider';

/**
 * A chamber behind a door with sockets. Three stones in front of it play a tune by lighting up. Jump on
 * them in the same order and the door opens. A wrong one starts the tune over.
 */
export interface Vault {
  floor: Platform;
  roof: Platform;
  door: Divider;
  side: -1 | 1;
  stones: Stone[];
  /** Somebody has stepped on a wrong one. */
  missed?: boolean;
  /** How many times. After the second one the next stone tells its number. */
  misses?: number;
  /** The first one ever: every stone tells its number. */
  first?: boolean;
  tune: number[];
  /** Notes played right so far. */
  got: number;
  state: 'closed' | 'open';
  /** Runs through the tune while it is shown. */
  clock: number;
  /** Seconds the door has been open. */
  opened: number;
  /** No tune here: bars that only a puddle gets under. They go up from the inside. */
  bars?: boolean;
  /** Vex has been close enough to see what they are. */
  met?: boolean;
  /** Time to try that is left before the saws stop waiting. */
  calm: number;
}

export interface Stone {
  x: number;
  y: number;
  /** Glows and sinks a little when something lands on it. */
  glow: number;
  /** Red after a mistake. */
  wrong: number;
}

export const STONE_COLORS = ['#38e8ff', '#ffbe3b', '#e879f9'] as const;
const BEAT = 0.52;
const PAUSE = 1.1;
/** Half the width and the height of a stone. */
const HALF = 30;
export const STONE_H = 54;

/** Every other chamber from here on has bars. Seen before one can get in, so there is something to come back for. */
const BARS = 620;
const GAP = 27;

export function buildVault(sim: GameSimulation, rng: SeededRNG, top: number, depth: number, diff: DifficultyId): number {
  const side = rng.chance(0.5) ? -1 : 1;
  const w = Math.min(560, SHAFT_W - 96);
  const x = side < 0 ? SHAFT_L + 6 : SHAFT_R - 6 - w;
  const y = top + 130;
  const floor = makePlatform(rng, x, y, w, 'normal', depth, diff);
  floor.hasLaserGate = false;
  const room = 126;
  const wall = side < 0 ? SHAFT_L : SHAFT_R;
  const roof = makePlatform(rng, side < 0 ? SHAFT_L + 6 : SHAFT_R - 6 - room - 14, y - 118, room + 14, 'normal', depth, diff);
  roof.hasLaserGate = false;
  sim.platforms.push(floor, roof);
  const bars = !sim.race && !sim.isDailyRun && depth > BARS && Math.floor(depth) % 2 === 1;
  const door: Divider = bars
    ? { x: wall - side * room, y: y - 118, h: 118 - GAP, half: 13, kind: 'door', low: true }
    : { x: wall - side * room, y: y - 96, h: 96, half: 12, kind: 'door' };
  sim.rooms.dividers.push(door);
  sim.worldProps.push({ type: 'chest_gold', x: wall - side * 58, y: y - 22, plat: floor, broken: false, fuse: 0, lit: false, free: true });

  if (bars) {
    sim.rooms.vaults.push({ floor, roof, door, side, stones: [], tune: [], got: 0, state: 'closed', clock: 0, opened: 0, calm: 9, bars });
    return y + 118;
  }
  const from = side < 0 ? door.x + 70 : x + 46;
  const to = side < 0 ? x + w - 46 : door.x - 70;
  const stones: Stone[] = [0, 1, 2].map((i) => ({ x: from + ((to - from) * i) / 2, y, glow: 0, wrong: 0 }));
  const tune: number[] = [];
  const n = depth < 900 ? 3 : 4;
  const first = !heard('stones') && !sim.race && !sim.isDailyRun;
  // The first one ever has all three, once each: 1, 2, 3.
  if (first) for (const all = [0, 1, 2]; all.length; ) tune.push(all.splice(rng.int(0, all.length - 1), 1)[0]);
  // Never the same one twice in a row, so every note is a jump to somewhere else.
  while (tune.length < n) {
    const k = rng.int(0, 2);
    if (k !== tune[tune.length - 1]) tune.push(k);
  }
  sim.rooms.vaults.push({ floor, roof, door, side, stones, tune, got: 0, state: 'closed', clock: 0, opened: 0, calm: 15, first });
  return y + 118;
}

/** Which stone the tune lights up right now, or -1. */
function shown(v: Vault): number {
  const at = v.clock % (v.tune.length * BEAT + PAUSE);
  const i = Math.floor(at / BEAT);
  return i < v.tune.length && at - i * BEAT < BEAT * 0.72 ? v.tune[i] : -1;
}

export function updateVault(sim: GameSimulation, v: Vault, dt: number): void {
  const p = sim.player;
  const y = v.floor.y;
  v.stones.forEach((s) => {
    s.y = y;
    s.glow = Math.max(0, s.glow - dt * 2.4);
    s.wrong = Math.max(0, s.wrong - dt * 2);
  });
  if (v.state === 'open') {
    v.opened += dt;
    return;
  }
  if (v.bars) return atBars(sim, v);
  const near = Math.abs(p.y - y) < 230 && y < 1500;
  if (v.got === 0 && near) {
    const before = shown(v);
    v.clock += dt;
    const now = shown(v);
    if (now >= 0 && now !== before) {
      v.stones[now].glow = 1;
      sfx.playRune(now, v.stones[now].x, 0.5);
    }
  }
  if (p.vy < 30) return;
  for (let i = 0; i < 3; i++) {
    const s = v.stones[i];
    const top = y - STONE_H;
    if (Math.abs(p.x - s.x) > HALF + p.r * 0.5 || p.y + p.r < top - 2 || p.y + p.r > top + 22) continue;
    press(sim, v, i);
    return;
  }
}

function press(sim: GameSimulation, v: Vault, i: number): void {
  const p = sim.player;
  const s = v.stones[i];
  p.y = v.floor.y - STONE_H - p.r - 1;
  throwUp(sim, sim.stats.jumpVel * 0.92);
  p.airLeft = sim.stats.airJumps;
  p.meteorSlamActive = false;
  trick(sim, 'stomp');
  s.glow = 1;
  input.rumble(0.2, 0.35, 60);
  if (v.tune[v.got] !== i) {
    v.got = 0;
    v.missed = true;
    v.misses = (v.misses ?? 0) + 1;
    v.clock = -0.5;
    for (const o of v.stones) o.wrong = 1;
    sfx.playArmorClang(s.x);
    fx.spawnText(s.x, s.y - 96, tr`Fel ton`, '#ff8c9c', 17);
    return;
  }
  v.got++;
  sfx.playRune(i, s.x, 1);
  fx.spawnShockwave(s.x, s.y - 40, STONE_COLORS[i], 80);
  fx.spawnParticles(s.x, s.y - STONE_H, 10, STONE_COLORS[i], 210, 3.6, 260, false, -Math.PI / 2, 2, true);
  if (v.got < v.tune.length) return;
  if (!v.missed) feat('mu-spelman');

  open(sim, v);
  if (!v.first) return;
  hear('stones');
  fx.spawnText(v.floor.x + v.floor.w / 2, v.floor.y + 74, tr`Nästa gång är ordningen en annan`, '#eafff4', 19);
}

/** The numbers a stone shows: the places it has in the tune, as long as they are still to come. */
export function numbersOf(v: Vault, i: number): string {
  if (v.state === 'open' || (!v.first && (v.misses ?? 0) < 2)) return '';
  const all = v.tune.map((k, at) => (k === i && at >= v.got && (v.first || at === v.got) ? at + 1 : 0)).filter(Boolean);
  return all.join(' ');
}

/** Under them, or not. Once Vex stands up in there they have lost. */
function atBars(sim: GameSimulation, v: Vault): void {
  const p = sim.player;
  if (p.groundPlat !== v.floor || !p.onGround) return;
  const gap = (p.x - v.door.x) * v.side;
  if (!v.met && gap > -90) {
    v.met = true;
    if (!heard('bars')) {
      hear('bars');
      sim.script.say('k9-08');
    }
    if (!can(sim, 'puddle')) fx.spawnText(v.door.x - v.side * 60, v.floor.y - 140, tr`Inte än`, '#8fb0a8', 18);
  }
  if (gap < v.door.half + p.r + 2 || p.puddle > 0) return;
  didMove(sim, 'puddle');
  open(sim, v);
}

function open(sim: GameSimulation, v: Vault): void {
  v.state = 'open';
  sim.rooms.dividers = sim.rooms.dividers.filter((d) => d !== v.door);
  saveStore.data.totalSecretsCracked = (saveStore.data.totalSecretsCracked || 0) + 1;
  saveStore.saveSoon();
  const x = v.door.x;
  sfx.playSkillUnlock();
  sfx.playBridgeRetract();
  cam.addTrauma(0.4);
  cam.kickZoom(1.06);
  cam.triggerShockwave(x, y0(v));
  fx.spawnShockwave(x, y0(v), '#fde047', 170);
  fx.spawnParticles(x, y0(v), 34, '#fde047', 340, 4.6, 260, false, null, Math.PI * 2, true);
  fx.spawnText(x - v.side * 90, v.floor.y - 150, tr`Valvet är öppet`, '#fde047', 23);
  spawnGoldCoins(sim, x + v.side * 50, v.floor.y - 40, 4);
  rpg.addPlasma(30);
}

const y0 = (v: Vault): number => v.floor.y - 48;
