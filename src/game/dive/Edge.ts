import { SHAFT_L, SHAFT_R } from '../../core/Constants';
import { slime } from '../../core/SlimeDrops';
import { sfx } from '../../audio/AudioEngine';
import { input } from '../../input/InputManager';
import type { Platform } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { weight } from '../Gravity';
import { airTrick } from './AirTricks';
import { airTime, feel, impulseSquish } from './Moves';
import { mustLand } from './Falls';
import { sprayDown } from './Slime';
import type { Stats } from './Types';

/** How near the edge the middle of Vex has to be, px. */
export const NEAR = 46;
/** Less push than this is only standing there and leaning. */
const PUSH = 0.06;
/** Flatter than this and he is only walking: in the side shafts that takes him over a gap, and must not cost a step. */
const STEEP = 0.6;
/** So steep that it is straight up or down, which means other things. */
const OUT = 0.2;
/** Free fall there has to be under the edge for it to be one. */
const DROP = 64;
/** Seconds before the next one. Held all the way, the stick takes Vex from ledge to ledge. */
const REST = 0.2;
/** Above half a push a sideways run carries straight through. */
const WALK_THROUGH = 0.5;
/** Seconds in the air for a somersault that is done before the ground comes. */
const ROOM = 0.47;
/** Forwards, backwards and half a turn, one after the other. */
const WAYS = ['spin', 'front', 'back'] as const;
/** How hard he pushes off: from hardly at all, up to as much as it takes to get round. */
const POP = { least: 130, most: 340 };

export interface Edge {
  move: 'tip' | 'drop';
  way: 1 | -1;
  x: number;
  pl: Platform;
}
const found: Edge = { move: 'tip', way: 1, x: 0, pl: null! };

/** The edge that the stick asks for, or null. */
export function edgeAsked(sim: GameSimulation): Edge | null {
  const p = sim.player;
  const pl = p.groundPlat;
  const { moveX: x, moveY: y } = input;
  if (!p.onGround || !pl || p.edge > 0 || p.led || p.stun > 0 || p.judge > 0 || p.puddle > 0 || p.dashTimer > 0 || p.grappleActive || p.meteorSlamActive || sim.race) return null;
  if (Math.hypot(x, y) < PUSH || Math.abs(x) < OUT * Math.hypot(x, y) || (sim.side && Math.abs(y) < Math.abs(x) * STEEP)) return null;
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
  return Object.assign(found, { move: y < -Math.abs(x) * STEEP ? 'tip' : 'drop', way, x: edge, pl });
}

/** How hard the stick is pushed, 0 at the least that counts. */
const strength = (): number => Math.max(0, Math.min(1, (Math.hypot(input.moveX, input.moveY) - PUSH) / (1 - PUSH)));

/**
 * Everything that is done at an edge with nothing but the left stick. Vex leans out as fast as the stick says, and comes
 * back if it is let go before he is over. True while he leans: then he goes nowhere else.
 */
export function leaveEdge(sim: GameSimulation, stats: Stats, dt: number): boolean {
  const p = sim.player;
  if (p.edge > 0) p.edge -= dt;
  // The button is a jump, wherever Vex stands. A flick of the stick is not, at an edge.
  const jumps = input.isHeld('jump') || (input.peekPress('jump') && !input.flicked);
  const e = jumps ? null : edgeAsked(sim);
  if (!e) {
    p.lean = 0;
    return false;
  }
  if (input.flicked) input.consumePress('jump');
  input.flicked = false;
  const { way } = e;
  const run = Math.max(0, p.vx * way);
  const gap = (e.x - p.x) * way;
  // Up to the edge he walks as always.
  if (gap > 3 + run * dt * 1.5 && p.lean <= 0) return false;
  const k = strength();
  const mag = Math.hypot(input.moveX, input.moveY);
  // A committed stride keeps its velocity. Leave deliberate up/down tricks intact.
  const walking = Math.abs(input.moveY) < Math.abs(input.moveX) * STEEP;
  if (walking && mag > WALK_THROUGH) {
    if (p.lean > 0 && p.slipX * way > 0) {
      // Transfer the visible overhang into the stride, without a backwards
      // step or skipping the ordinary downward collision sweep.
      p.x += p.slipX;
      p.slipX = 0;
      if ((p.x - e.x) * way > 0) {
        p.vy = Math.max(p.vy, p.lean * 120);
        p.onGround = false;
        p.groundPlat = null;
      }
    }
    p.lean = 0;
    return false;
  }
  if (p.lean <= 0) {
    // Speed goes with him over the edge.
    p.leanRun = run;
    p.lean = 0.02 + Math.min(0.6, (run / 475) * 0.6 * k);
    sfx.playSquish(1.1, 0.12, p.x);
  }
  // The supported part of the belly shrinks. The last stretch slides faster under gravity.
  const slow = e.move === 'drop' && mag <= WALK_THROUGH;
  const before = p.lean;
  const rate = slow ? .34 + 1.65 * k + 1.9 * p.lean * p.lean : 1.5 + 4.5 * k;
  p.lean += rate * dt;
  p.x = e.x - way;
  p.vx = 0;
  p.facing = way;
  const lean = Math.min(1, p.lean);
  const down = e.move === 'drop';
  // Far enough out that the edge does not catch him again.
  const out = p.r * 0.72 + 10;
  p.slipX = way * lean * out;
  const sag = lean * lean * (.55 + .5 * lean ** 3);
  p.slipY = p.r * (down ? sag : -0.3 * Math.sin(lean * Math.PI));
  if (slow && before < .55 && lean >= .55) {
    // One thin tether starts stretching before the main drop, anchored in the ledge.
    slime.strand(e.x - way * 3, e.pl.y, Math.PI / 2 + way * .82, 2.8, p.r * 1.65, e.pl);
  }
  if (lean < 1) {
    // While he hangs there the belly gives: he creaks, and a thread lets go now and then.
    if (lean > 0.3) {
      p.drip = (p.drip ?? 0) - dt;
      if (p.drip <= 0) {
        p.drip = 0.55 + Math.random() * 0.7;
        slime.spawn(p.x + p.slipX + way * p.r * 0.5, p.y + p.slipY + p.r * 0.7, way * 14, 25, 2 + Math.random() * 1.8);
        if (Math.random() < 0.5) sfx.playSquish(0.62 + Math.random() * 0.16, 0.07, p.x);
      }
    }
    return true;
  }

  p.x = e.x + way * out;
  p.slipX = p.slipY = 0;
  p.onGround = p.hop = false;
  p.groundPlat = null;
  p.lean = p.jumpBuffer = 0;
  // Whoever is a little late with the button still gets the whole jump.
  p.coyoteTimer = 0.12;
  p.edge = REST;
  if (down) {
    // The body runs down over the edge, and from there he falls like anybody else.
    p.y += p.r * 1.05;
    p.vy = 60 + 80 * k;
    p.vx = way * Math.min(300, 35 + 60 * k + p.leanRun * 0.55 * (1 - Math.max(0, input.moveY)));
    impulseSquish(sim, 0.84, 1.24);
    feel(sim, 'smug', 0.4);
    sfx.playSquish(0.85, 0.2, p.x);
  } else {
    // The same as off somebody's head: once round, and down as fast as he always falls.
    p.vx = way * Math.min(380, 80 + 120 * k + p.leanRun * 0.5);
    let pop = POP.least + 60 * k;
    while (pop < POP.most && airTime(sim, -pop) < ROOM) pop += 15;
    p.vy = -pop;
    impulseSquish(sim, 1.14, 0.88);
    feel(sim, 'joy', 0.5);
    sfx.playSquish(1.3, 0.22, p.x);
    // Nobody has to learn how to fall over.
    if (airTime(sim) >= ROOM * 0.9) airTrick(sim, stats, WAYS[(p.tips = (p.tips ?? 0) + 1) % WAYS.length], true);
  }
  sprayDown(sim, 3, 90);
  input.rumble(0.08, 0.2, 40);
  return false;
}

/** Whoever has not learnt to land yet is jelly: a small bounce, less of it for every move he knows. */
export function boing(sim: GameSimulation): void {
  const p = sim.player;
  const hit = p.bounce;
  p.bounce = 0;
  if (hit < 280 || weight.boing <= 0.05 || !p.onGround || p.vy < 0 || p.jumpBuffer > 0 || p.judge > 0 || p.stun > 0 || p.stance === 'faceplant') return;
  p.vy = -Math.min(270, hit * 0.42) * weight.boing;
  p.onGround = false;
  // It is his own spring, so the jump is still there all through it.
  p.coyoteTimer = 0.24;
  impulseSquish(sim, 0.82, 1.22);
}


/**
 * The slam with one stick: a new push down once he is in the air. The one that took him over the edge does not count, so
 * nobody does it by steering, and where a landing is due the stick means that instead.
 */
export function feelPound(sim: GameSimulation): boolean {
  const p = sim.player;
  if (sim.race || (sim.school && sim.school.lesson.id !== 'pound') || p.onGround || p.meteorSlamActive || p.grappleActive || mustLand(sim)) {
    p.press = 0;
    return false;
  }
  if (input.moveY < 0.25) p.press = 1;
  if (!p.press || input.moveY < 0.75 || Math.abs(input.moveX) > input.moveY * 0.6) return false;
  const { floor } = sim.ahead;
  if (floor && floor.y - p.y < p.r + 60) return false;
  p.press = 0;
  return true;
}
