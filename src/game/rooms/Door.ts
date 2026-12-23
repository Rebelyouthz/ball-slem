import { SHAFT_L, SHAFT_R, SHAFT_W } from '../../core/Constants';
import type { SeededRNG } from '../../core/SeededRNG';
import { input } from '../../input/InputManager';
import type { DifficultyId } from '../../rpg/catalog/Difficulty';
import type { StoryStep } from '../../rpg/catalog/Story';
import { makePlatform } from '../../world/ChunkGenerator';
import type { Platform } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import type { Beat } from '../side/Beats';
import { radio } from '../../rpg/Story';
import { startPassage } from '../side/Run';

/** A way into the rock, on a ledge by the wall. Behind it lies a tunnel that runs sideways. */
export interface Door {
  floor: Platform;
  side: -1 | 1;
  /** What the sign over it says. */
  name: string;
  /** What the story needs from in there. */
  item: string | null;
  /** The part of the story it belongs to. */
  step?: StoryStep;
  /** What is in there. Left open, it is something new every time. */
  beats?: readonly Beat[];
  /** 0..1 how far Vex has pushed into it. */
  push: number;
  used: boolean;
  calm: number;
}

/** From the wall to the middle of the opening. */
const IN = 52;
const NAMES = ['Gamla transporten', 'Vattengången', 'Smugglarhålet', 'Ortens baksida', 'Kabeltunneln', 'Bortglömda orten', 'Sågverket', 'Dräneringen'] as const;

export const doorX = (d: Door): number => (d.side < 0 ? SHAFT_L + IN : SHAFT_R - IN);

export function buildDoor(sim: GameSimulation, rng: SeededRNG, top: number, depth: number, diff: DifficultyId, step?: StoryStep): number {
  const story = step?.door;
  const side = rng.chance(0.5) ? -1 : 1;
  // Nobody should fall past what the whole village is waiting for.
  const w = story ? Math.min(560, SHAFT_W * 0.74) : Math.min(330, SHAFT_W * 0.46);
  const y = top + 150;
  const floor = makePlatform(rng, side < 0 ? SHAFT_L + 4 : SHAFT_R - 4 - w, y, w, 'normal', depth, diff);
  floor.hasLaserGate = false;
  sim.platforms.push(floor);
  sim.rooms.doors.push({ floor, side, name: story?.name ?? rng.pick(NAMES), item: story?.item ?? null, beats: story?.beats, step, push: 0, used: false, calm: 5 });
  // Something bright on the way in, so nobody runs past without having looked.
  for (let i = 0; i < 3; i++) sim.pickups.push({ x: floor.x + w * (side < 0 ? 0.55 + i * 0.13 : 0.45 - i * 0.13), y: y - 30, kind: 'gem', anim: i * 2 });
  if (story) radio('kaelen', `${story.name}! ${side < 0 ? 'Till vänster' : 'Till höger'}, under den gyllene skylten. Rulla in genom dörren.`, 6);
  return y + 116;
}

/** Vex goes in by walking in. */
export function updateDoor(sim: GameSimulation, d: Door, dt: number): void {
  if (d.used) return;
  const p = sim.player;
  const here = p.onGround && p.groundPlat === d.floor && Math.abs(p.x - doorX(d)) < 46;
  d.push = Math.max(0, Math.min(1, d.push + (here && input.moveX * d.side > 0.3 ? dt / 0.1 : -dt / 0.2)));
  if (d.push < 1) return;
  d.used = true;
  startPassage(sim, d, 'in');
}
