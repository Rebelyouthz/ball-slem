import { CEIL_SPIKE_H, H, SHAFT_L, SHAFT_R, W } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { rpg } from '../../rpg/Progression';
import type { GameSimulation } from '../GameSimulation';

/** The clone from mitosis wetware mirrors Vex across the shaft. */
export function moveClone(sim: GameSimulation, dt: number): void {
  const p = sim.player;
  // Update Mitosis Cyber-Slime Clone!
  if (p.mitosisTimer > 0) {
    p.mitosisTimer -= dt;
    const targetCloneX = W - p.x; // Mirrors across shaft or flanks Vex!
    p.cloneVx += (targetCloneX - p.cloneX) * 9 * dt;
    p.cloneVx *= Math.pow(0.88, dt * 60);
    p.cloneVy += ((p.y - 10) - p.cloneY) * 11 * dt;
    p.cloneVy *= Math.pow(0.88, dt * 60);
    p.cloneX = Math.max(SHAFT_L + 22, Math.min(SHAFT_R - 22, p.cloneX + p.cloneVx * dt));
    p.cloneY = Math.max(CEIL_SPIKE_H + 30, Math.min(H - 30, p.cloneY + p.cloneVy * dt));
  }
}

/** Springs, gel and strands: everything soft that follows after the movement. */
export function settleBody(sim: GameSimulation, dt: number): void {
  const p = sim.player;
  // Harmonic Spring Squash & Stretch Recovery
  const springK = 215;
  const damp = 14.2;
  p.squishVx += ((1 - p.squishX) * springK - p.squishVx * damp) * dt;
  p.squishVy += ((1 - p.squishY) * springK - p.squishVy * damp) * dt;
  p.squishX = Math.max(0.55, Math.min(1.55, p.squishX + p.squishVx * dt));
  p.squishY = Math.max(0.55, Math.min(1.55, p.squishY + p.squishVy * dt));

  const keep = Math.exp(-dt * 24);
  p.slipX *= keep;
  p.slipY *= keep;

  for (let i = p.gooStrands.length - 1; i >= 0; i--) {
    p.gooStrands[i].life -= dt;
    if (p.gooStrands[i].life <= 0) p.gooStrands.splice(i, 1);
  }
  for (let i = sim.beams.length - 1; i >= 0; i--) {
    sim.beams[i].life -= dt;
    if (sim.beams[i].life <= 0) sim.beams.splice(i, 1);
  }

  // Dripping Bioluminescent Gel
  p.dripTimer -= dt;
  if (p.dripTimer <= 0 && (Math.abs(p.vx) > 45 || !p.onGround)) {
    p.dripTimer = 0.068 + Math.random() * 0.075;
    const c = rpg.feverTimer > 0 ? '#fde047' : p.meteorSlamActive ? '#818cf8' : '#2ef79f';
    fx.spawnSingleDrip(
      p.x + (Math.random() - 0.5) * 20,
      p.y + p.r * 0.72,
      p.vx * 0.16,
      45 + Math.random() * 45,
      2.5 + Math.random() * 2.5,
      c
    );
  }

  p.nucleusX += (-p.vx * 0.015 - p.nucleusX) * Math.min(1, dt * 10);
  p.nucleusY += (-p.vy * 0.012 - p.nucleusY) * Math.min(1, dt * 10);
}
