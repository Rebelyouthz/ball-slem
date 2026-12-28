import { SHAFT_L, SHAFT_R } from '../../core/Constants';
import { sfx } from '../../audio/AudioEngine';
import { input } from '../../input/InputManager';
import { can } from '../../rpg/Mastery';
import type { Platform } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { airTrick } from './AirTricks';
import { airTime, feel, impulseSquish } from './Moves';
import { shiftTo } from './Motion';
import { sprayDown } from './Slime';
import type { Stats } from './Types';

/** How near the edge the middle of Vex has to be, px. */
export const NEAR = 46;
/** Less push than this is only standing there and leaning. */
const PUSH = 0.55;
/** How steep the stick has to be: more than this much up or down for every bit out. Flatter than that is walking. */
const STEEP = 0.6;
/** So steep that it is straight up or down, which means other things. */
const OUT = 0.2;
/** Free fall there has to be under the edge for it to be one. */
const DROP = 64;
/** Seconds before the next one. Held all the way, the stick takes Vex from ledge to ledge. */
const REST = 0.2;
/** Seconds of fall it takes to go all the way round. */
const ROOM = 0.6;

export interface Edge {
  move: 'tip' | 'glide';
  way: 1 | -1;
  x: number;
  pl: Platform;
}
const found: Edge = { move: 'tip', way: 1, x: 0, pl: null! };

/** The edge that the stick asks for, or null. Up and out tips Vex over it, down and out lets him run down over it. */
export function edgeAsked(sim: GameSimulation): Edge | null {
  const p = sim.player;
  const pl = p.groundPlat;
  const { moveX: x, moveY: y } = input;
  if (!p.onGround || !pl || p.edge > 0 || p.led || p.stun > 0 || p.judge > 0 || p.puddle > 0 || p.dashTimer > 0 || p.grappleActive || p.meteorSlamActive || sim.race) return null;
  if (Math.hypot(x, y) < PUSH || Math.abs(x) < OUT || Math.abs(y) < Math.abs(x) * STEEP) return null;
  const way = x > 0 ? 1 : -1;
  const edge = way > 0 ? pl.x + pl.w : pl.x;
  const gap = (edge - p.x) * way;
  if (gap > NEAR || gap < -p.r) return null;
  const spot = edge + way * (p.r + 6);
  if (spot < SHAFT_L + p.r || spot > SHAFT_R - p.r) return null;
  for (const o of sim.platforms) {
    if (o === pl || o.broken || spot < o.x - p.r * 0.5 || spot > o.x + o.w + p.r * 0.5) continue;
    if (o.y > pl.y - p.r * 2.4 && o.y < pl.y + DROP) return null;
  }
  return Object.assign(found, { move: y < 0 ? 'tip' : 'glide', way, x: edge, pl });
}

/** Everything that is done at an edge with nothing but the left stick. True when Vex has left it. */
export function leaveEdge(sim: GameSimulation, stats: Stats): boolean {
  const p = sim.player;
  if (p.edge > 0) p.edge -= sim.stepTime;
  // The button is a jump, wherever Vex stands. A flick of the stick is not, at an edge.
  if (input.isHeld('jump') || (input.peekPress('jump') && !input.flicked)) return false;
  const e = edgeAsked(sim);
  if (!e) return false;
  if (input.flicked) input.consumePress('jump');
  input.flicked = false;
  const run = Math.abs(p.vx);
  const gap = Math.max(0, (e.x - p.x) * e.way);
  p.onGround = false;
  p.groundPlat = null;
  p.hop = false;
  p.coyoteTimer = p.jumpBuffer = 0;
  p.edge = REST;
  p.facing = e.way;
  if (e.move === 'tip') {
    // Just high enough to roll over the edge, and as fast outwards as it takes to clear it.
    p.vy = -215;
    p.vx = e.way * Math.max(150, Math.min(420, Math.max(run * 0.9, (gap + p.r * 0.7) / 0.18)));
    impulseSquish(sim, 1.2, 0.84);
    feel(sim, 'joy', 0.5);
    sfx.playSquish(1.3, 0.24, p.x);
    // Every other time, if there is room for it, he goes all the way round.
    if (can(sim, 'flip') && airTime(sim) > ROOM && (p.tips = (p.tips ?? 0) + 1) % 2) airTrick(sim, stats, 'front');
  } else {
    shiftTo(p, e.x + e.way * p.r * 0.6, p.y + p.r * 0.3);
    p.vy = 240 + run * 0.3;
    p.vx = e.way * Math.max(70, Math.min(190, run * 0.42));
    impulseSquish(sim, 0.76, 1.38);
    feel(sim, 'smug', 0.5);
    sfx.playSquish(0.8, 0.26, p.x);
    sprayDown(sim, 4, 120);
  }
  input.rumble(0.08, 0.2, 40);
  return true;
}
