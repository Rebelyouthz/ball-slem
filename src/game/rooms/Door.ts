import { SHAFT_L, SHAFT_R, SHAFT_W } from '../../core/Constants';
import type { SeededRNG } from '../../core/SeededRNG';
import { sfx } from '../../audio/AudioEngine';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import type { DifficultyId } from '../../rpg/catalog/Difficulty';
import type { StoryStep } from '../../rpg/catalog/Story';
import { makePlatform } from '../../world/ChunkGenerator';
import type { Platform } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import type { Beat } from '../side/Beats';
import { radio } from '../../rpg/Story';
import { impulseSquish } from '../dive/Moves';
import { sprayAround } from '../dive/Slime';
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
  /** Not a door at all: the way up from the jar. */
  slide?: boolean;
  /** The sunken street: no door there either. */
  street?: boolean;
  scene?: import('../../rpg/Scenes').Scene;
  film?: import('../../rpg/Nova').Route;
  step?: StoryStep;
  /** What is in there. Left open, it is something new every time. */
  beats?: readonly Beat[];
  /** 0..1 how far Vex has pushed into it. */
  push: number;
  /** The button has been pressed: Vex walks the last bit alone. */
  called: boolean;
  heldUp?: boolean;
  used: boolean;
  calm: number;
}

/** From the wall to the middle of the opening. */
const IN = 52;
const NAMES = [tr`Gamla transporten`, tr`Vattengången`, tr`Smugglarhålet`, tr`Ortens baksida`, tr`Kabeltunneln`, tr`Bortglömda orten`, tr`Sågverket`, tr`Dräneringen`] as const;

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
  sim.rooms.doors.push({ floor, side, name: story?.name ?? rng.pick(NAMES), item: story?.item ?? null, beats: story?.beats, step, push: 0, called: false, used: false, calm: 5 });
  // Something bright on the way in, so nobody runs past without having looked.
  for (let i = 0; i < 3; i++) sim.pickups.push({ x: floor.x + w * (side < 0 ? 0.55 + i * 0.13 : 0.45 - i * 0.13), y: y - 30, kind: 'gem', anim: i * 2 });
  if (story) radio('kaelen', tr`${story.name}! ${side < 0 ? tr`Till vänster` : tr`Till höger`}, under den gyllene skylten. Tryck på Gå in när du står där.`, 6);
  return y + 116;
}

/** From the middle of the opening to where Vex can step in. */
const STEP = 46;
/** This close a stick held straight up means the door and not a jump. */
const UP_REACH = 130;
/** How high over the ledge Vex still counts as standing by the door, so a hop changes nothing. */
const HOP = 96;

/** The door Vex stands by: the button on the screen is about this one. */
export function doorHere(sim: GameSimulation): Door | null {
  if (sim.passage || sim.side) return null;
  const p = sim.player;
  for (const d of sim.rooms.doors) {
    const up = d.floor.y - p.y - p.r;
    if (!d.used && up > -8 && up < HOP && p.x > d.floor.x - p.r && p.x < d.floor.x + d.floor.w + p.r) return d;
  }
  return null;
}

/** Sends Vex in through it. */
export function callDoor(sim: GameSimulation, d: Door): void {
  d.called = true;
  input.consumePress('jump');
  sim.crusherGraceTimer = Math.max(sim.crusherGraceTimer, 0.8);
}

/** A stick straight up is the way in, on glass and on a gamepad. On a keyboard the same key jumps. */
export const pushesUp = (): boolean => input.device !== 'kb' && input.moveY < -0.62 && Math.abs(input.moveX) < 0.6;

/** Only a deliberate request opens a door. Running into the wall never counts. */
export function updateDoor(sim: GameSimulation, d: Door, dt: number): void {
  if (d.used) return;
  const p = sim.player;
  const near = doorHere(sim) === d;
  const off = doorX(d) - p.x;
  const up = pushesUp();
  if (near && !d.called && Math.abs(off) < UP_REACH && up && !d.heldUp) callDoor(sim, d);
  d.heldUp = up || (!!d.heldUp && input.moveY < -.32);
  // Whoever changes their mind just steers away.
  if (d.called && (!near || input.moveX * off < -20)) d.called = false;
  if (d.called) p.led = Math.abs(off) > STEP - 8 ? Math.sign(off) : 0;
  const here = near && Math.abs(off) < STEP && d.called;
  d.push = Math.max(0, Math.min(1, d.push + (here ? dt / 0.1 : -dt / 0.2)));
  if (!here || d.push < 1) return;
  d.used = true;
  p.led = 0;
  impulseSquish(sim, 0.7, 1.4);
  sprayAround(sim, 10, 220, 3);
  sfx.playSquish(1.25, 0.32, p.x);
  startPassage(sim, d, 'in');
}
