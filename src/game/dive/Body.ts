import { CEIL_SPIKE_H, H, SHAFT_L, SHAFT_R, W } from '../../core/Constants';
import { along, STANCES, type StanceId } from '../../rendering/vex/Stances';
import type { GameSimulation } from '../GameSimulation';

/** The clone from mitosis wetware mirrors Vex across the shaft. */
export function moveClone(sim: GameSimulation, dt: number): void {
  const p = sim.player;
  // Update Mitosis Cyber-Slime Clone.
  if (p.mitosisTimer > 0) {
    p.mitosisTimer -= dt;
    const targetCloneX = W - p.x; // Mirrors across shaft or flanks Vex
    p.cloneVx += (targetCloneX - p.cloneX) * 9 * dt;
    p.cloneVx *= Math.pow(0.88, dt * 60);
    p.cloneVy += ((p.y - 10) - p.cloneY) * 11 * dt;
    p.cloneVy *= Math.pow(0.88, dt * 60);
    p.cloneX = Math.max(SHAFT_L + 22, Math.min(SHAFT_R - 22, p.cloneX + p.cloneVx * dt));
    p.cloneY = Math.max(CEIL_SPIKE_H + 30, Math.min(H - 30, p.cloneY + p.cloneVy * dt));
  }
}

/** Thick gel gives way fast and comes back slowly. */
const GIVE = 135;
const RISE = 88;
const THICK = 11.5;

interface Squashed {
  squishX: number;
  squishY: number;
  squishVx: number;
  squishVy: number;
  onGround: boolean;
  stance?: StanceId | null;
  stanceT?: number;
}

/**
 * The shape of the whole body as one swing: 1 is round. What it loses in height it gains in
 * width. Standing, it sinks a little under its own weight.
 */
export function settleSquash(p: Squashed, dt: number): void {
  const acts = p.onGround && p.stance ? along(STANCES[p.stance].sink, p.stanceT ?? 0) : 0;
  const restY = acts || (p.onGround ? 0.91 : 1);
  const flat = p.squishY < restY;
  // Acting, the body goes where the act wants it, and only quivers a little on the way.
  p.squishVy += ((restY - p.squishY) * (acts ? 340 : flat ? RISE : GIVE) - p.squishVy * (acts ? 24 : THICK)) * dt;
  p.squishY = Math.max(0.36, Math.min(1.75, p.squishY + p.squishVy * dt));
  const wide = Math.pow(p.squishY, -0.86);
  p.squishVx += ((wide - p.squishX) * GIVE * 1.6 - p.squishVx * THICK * 1.5) * dt;
  p.squishX = Math.max(0.5, Math.min(1.95, p.squishX + p.squishVx * dt));
}

/** Springs and gel: everything soft that follows after the movement. */
export function settleBody(sim: GameSimulation, dt: number): void {
  const p = sim.player;
  settleSquash(p, dt);
  // Spread out like a parachute, with the air tugging at the edges.
  if (p.puddle > 0) p.squishVy += ((0.3 + Math.sin(sim.time * 22) * 0.02 - p.squishY) * 420) * dt;
  if (p.onGround && p.lean > 0 && p.slipY > 0) {
    // Stretch under the load. The horizontal spring preserves the gel's volume.
    p.squishVy += 33 * p.lean * p.lean * dt;
  }
  if (p.gliding) p.squishVy += ((0.66 + Math.sin(sim.time * 15) * 0.05 - p.squishY) * 210) * dt;

  // Edge.ts writes the full overhang every step. Damping that target pulled
  // the visible lip back towards the rock until the very last frame.
  const keep = p.onGround && p.lean > 0 ? 1 : Math.exp(-dt * 24);
  p.slipX *= keep;
  p.slipY *= keep;

  for (let i = sim.beams.length - 1; i >= 0; i--) {
    sim.beams[i].life -= dt;
    if (sim.beams[i].life <= 0) sim.beams.splice(i, 1);
  }

  p.nucleusX += (-p.vx * 0.015 - p.nucleusX) * Math.min(1, dt * 10);
  p.nucleusY += (-p.vy * 0.012 - p.nucleusY) * Math.min(1, dt * 10);
}
