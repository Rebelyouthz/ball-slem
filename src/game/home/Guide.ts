import { signHeight, type Build } from './Construction';
import { input } from '../../input/InputManager';
import { sfx } from '../../audio/AudioEngine';
import type { Speaker } from '../../rpg/catalog/Story';
import { impulseSquish, trick } from '../dive/Moves';
import { sprayDown } from '../dive/Slime';
import type { GameSimulation } from '../GameSimulation';
import type { Home, Spot } from './Home';
import { CAGE, HOUSES, PIT, TALL } from './Layout';

/** A finger is big, so the things in the village can be hit a little outside their edges. */
const ROOM = 14;
const THERE = 24;
/** So long can a walk through the village take at most. */
const PATIENCE = 7;

const tallOf = (who: Speaker): number => TALL[who] ?? 130;

/** How high over the ground the sign of a spot hangs. */
export function signUp(s: Spot, caller: Speaker | null, work: Build | null = null): number {
  switch (s.kind) {
    case 'house': return signHeight(HOUSES.find((o) => o.id === s.id)!, work) - 16;
    case 'person': return tallOf(s.who) + (s.who === caller ? 58 : 8);
    case 'board': return 134;
    case 'crate': return 88;
    case 'daily': return 84;
    case 'lift': return CAGE;
  }
}

/** What a finger at (`x`, `y`) on the stage points at. People stand in front of the houses. */
export function spotAt(h: Home, x: number, y: number): Spot | null {
  const up = h.floor - y;
  const order = { person: 0, daily: 1, crate: 2, board: 3, lift: 4, house: 5 };
  let best: Spot | null = null;
  for (const s of h.spots) {
    const wide = s.kind === 'house' ? HOUSES.find((o) => o.id === s.id)!.size * 0.4 : s.kind === 'person' ? 34 : 52;
    if (Math.abs(h.left + s.x - x) > wide + ROOM || up < -ROOM || up > signUp(s, h.caller, h.built) + 44) continue;
    if (!best || order[s.kind] < order[best.kind]) best = s;
  }
  return best;
}

/** Sends Vex to a spot. What is there opens by itself on arrival. */
export function sendTo(h: Home, s: Spot): void {
  h.goal = s;
  h.walked = 0;
}

/** One step of the walk: down from the roofs, over the hole, and stop in front. Any move of the stick ends it. */
export function guide(sim: GameSimulation, h: Home, dt: number): void {
  const p = sim.player;
  p.led = 0;
  const s = h.goal;
  if (!s) return;
  h.walked += dt;
  if (Math.abs(input.moveX) > 0.25 || input.peekPress('jump') || input.peekPress('grapple') || h.walked > PATIENCE || sim.passage) {
    h.goal = null;
    return;
  }
  const x = p.x - h.left;
  const way = s.x > x ? 1 : -1;
  const far = Math.abs(s.x - x);
  const high = p.onGround && p.y + p.r < h.floor - 20;
  if (far < THERE) {
    if (high) {
      // On the roof of the house Vex wants to visit: straight down through the planks.
      p.y += 16;
      p.vy = 60;
      p.onGround = false;
      return;
    }
    if (!p.onGround) return;
    p.vx *= 0.3;
    h.goal = null;
    h.arrived = s;
    return;
  }
  p.led = way;
  const edge = way > 0 ? PIT.x - x : x - PIT.x - PIT.w;
  const across = s.kind !== 'lift' && (s.x - PIT.x - PIT.w / 2) * way > 0;
  if (!across || !p.onGround || edge < -4 || edge > 46) return;
  p.vy = -640;
  p.vx = way * 560;
  p.flung = 0.9;
  p.onGround = false;
  p.groundPlat = null;
  impulseSquish(sim, 0.66, 1.45);
  trick(sim, 'release');
  sprayDown(sim, 8, 230);
  sfx.playJump(1.2, p.x);
}
