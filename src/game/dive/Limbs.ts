import { sfx } from '../../audio/AudioEngine';
import { H, W } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import { knows, learn, moveById, type MoveId, type PieceId } from '../../rpg/Mastery';
import { saveStore } from '../../rpg/SaveStore';
import { stepsDone } from '../../rpg/Story';
import type { ActLine } from '../../story/Act';
import type { Platform } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { PIT } from '../home/Layout';
import { heard } from '../Moments';
import { feel, impulseSquish } from './Moves';
import { sprayAround } from './Slime';

/** A piece of One, lying where somebody lost it. */
export interface Limb {
  id: PieceId;
  /** What it lies on, and how far in. At home there is nothing to hold on to: it lies by the hole. */
  plat: Platform | null;
  dx: number;
  up: number;
  /** Seconds it has been there. Below zero it cannot be touched yet. */
  t: number;
}

/** Metres of peace after a piece has been found. */
export const REST = 150;
/** Where the knees lie, on the way from the tank to the hole. */
export const KNEES = PIT.x + PIT.w + 96;

/**
 * What the shaft hands out, how deep it lies, and what has to have happened first: so many chapters, or
 * so many metres, for whoever would rather fall than listen.
 */
const HUNT: readonly { id: PieceId; from: number; step: number; best: number; after?: string; say?: readonly ActLine[] }[] = [
  { id: 'dash', from: 16, step: 0, best: 0, say: ['k1-01', 'k1-02'] },
  { id: 'rope', from: 55, step: 0, best: 0 },
  { id: 'flip', from: 45, step: 1, best: 240 },
  { id: 'pound', from: 60, step: 2, best: 420 },
  { id: 'wall', from: 60, step: 3, best: 620 },
  { id: 'parry', from: 70, step: 3, best: 850 },
  { id: 'puddle', from: 70, step: 4, best: 1150 },
  { id: 'rope2', from: 60, step: 4, best: 1200 },
  { id: 'quiet', from: 80, step: 4, best: 1420, after: 'street' },
  { id: 'whirl', from: 80, step: 4, best: 1500 },
  { id: 'rope3', from: 70, step: 4, best: 1500, after: 'salt' },
  { id: 'mouth', from: 70, step: 5, best: 1800, after: 'echoed' },
  { id: 'palms', from: 70, step: 5, best: 2100, after: 'stopped' },
  { id: 'bones', from: 90, step: 5, best: 2100, after: 'stopped', say: ['k15-01'] },
  { id: 'sail', from: 120, step: 6, best: 3000, after: 'released' },
];

export function limbAt(sim: GameSimulation, l: Limb): [number, number] {
  if (l.plat) return [l.plat.x + l.dx, l.plat.y - l.up];
  return sim.home ? [sim.home.left + l.dx, sim.home.floor - l.up] : [-999, -999];
}

/** Nobody goes down the hole without knees. */
export const needsKnees = (): boolean => !knows('land');

/** The knees are laid out at home for whoever has none. */
export function layKnees(sim: GameSimulation): void {
  sim.limb = needsKnees() ? { id: 'land', plat: null, dx: KNEES, up: 30, t: 0 } : null;
}

export function updateLimbs(sim: GameSimulation, dt: number): void {
  if (!saveStore.data.limbs || sim.isDailyRun || sim.race) return;
  // What lies in the shaft stays there while Vex is in a tunnel.
  if (sim.side && !sim.side.slide) return;
  if (!sim.limb && !sim.home && !sim.side) hide(sim);
  const l = sim.limb;
  if (!l) return;
  l.t += dt;
  const [x, y] = limbAt(sim, l);
  if (!sim.home && !sim.side && (y < 60 || l.plat?.broken)) {
    // Gone past. It turns up again further down: somebody down there really wants to get rid of it.
    sim.limb = null;
    sim.limbFrom = sim.depth + 26;
    return;
  }
  const seen = HUNT.find((o) => o.id === l.id);
  if (seen?.say && !sim.home && y < H * 0.8 && l.t < 900) {
    l.t = 900;
    sim.script.say(...seen.say);
  }
  const p = sim.player;
  const near = Math.abs(p.x - x) < p.r + 26;
  // Along the ground nobody jumps past one. In the shaft it takes a touch.
  if (l.t < 0 || !near || (Math.abs(p.y - y) > p.r + 34 && !sim.side && !sim.home) || sim.mode !== 'playing' || sim.passage || sim.arena) return;
  touch(sim, l, x, y);
}

/** The picture is turning white: nothing moves until Vex is in the gym. */
export const touched = (sim: GameSimulation): boolean => !!sim.limb && sim.limb.t < -50;

function touch(sim: GameSimulation, l: Limb, x: number, y: number): void {
  const { color } = moveById(l.id);
  l.t = -99;
  sim.script.reset();
  sim.freeze(0.5);
  cam.kickZoom(1.12);
  cam.triggerShockwave(x, y);
  input.rumble(0.4, 0.8, 300);
  sfx.sound('squelch', x, 0.8);
  sfx.sound('unlock', x, 0.8);
  feel(sim, 'wow', 2);
  fx.spawnShockwave(x, y, color, 190);
  fx.spawnParticles(x, y, 34, color, 300, 4.4, 160, false, null, Math.PI * 2, true);
  if (l.id === 'rope2' || l.id === 'palms' || l.id === 'bones' || l.id === 'mouth' || l.id === 'sail') return grow(sim, l.id, x, y);
  bus.emit('limb:found', { id: l.id as MoveId });
}

/** What One has to say about each of them. */
const SAID: Partial<Record<PieceId, readonly ActLine[]>> = { rope2: ['k9-07'], palms: ['k14-05'], bones: ['k15-02'], mouth: ['k12-21', 'k12-22'] };

/** Stronger, not new: it grows on at once, and there is nothing to practise. */
function grow(sim: GameSimulation, id: PieceId, x: number, y: number): void {
  const { color, name, what } = moveById(id);
  learn(id);
  sim.limb = null;
  sim.limbFrom = sim.depth + REST;
  sim.slowMoTimer = Math.max(sim.slowMoTimer, 0.8);
  sprayAround(sim, 18, 300, 3);
  impulseSquish(sim, 1.5, 0.6);
  sfx.jingle('evolve', 0.7);
  sfx.sound('stretch', x, 1);
  fx.spawnShockwave(x, y, '#ffffff', 120, 0.24);
  fx.spawnText(x, y - 70, name, color, 28);
  const said = SAID[id];
  if (said) sim.script.say(...said);
  bus.emit('piece:grown', { name, what, color, art: moveById(id).art });
}

/** Puts the next one on a ledge that is on its way up. */
function hide(sim: GameSimulation): void {
  if (sim.arena || sim.checkpointPhase !== 'none' || sim.depth < sim.limbFrom ) return;
  const next = HUNT.find((o) => !knows(o.id));
  if (!next || needsKnees() || sim.depth < next.from || ((stepsDone() < next.step || (next.after && !heard(next.after))) && saveStore.data.bestDepth < next.best)) return;
  const plat = sim.platforms.find(
    (o) => o.y > H + 12 && o.y < H + 420 && o.type === 'normal' && !o.patch && !o.broken && !o.rock && o.w >= 96 && o.x > 20 && o.x + o.w < W - 20 && !sim.rooms.doors.some((d) => d.floor === o) && !sim.rooms.stalls.some((d) => d.floor === o)
  );
  if (plat) sim.limb = { id: next.id, plat, dx: plat.w / 2, up: 30, t: 0 };
}
