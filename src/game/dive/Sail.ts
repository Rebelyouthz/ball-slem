import { sfx } from '../../audio/AudioEngine';
import { fx } from '../../core/ParticlePool';
import { input } from '../../input/InputManager';
import { grown } from '../../rpg/Mastery';
import { rpg } from '../../rpg/Progression';
import type { GameSimulation } from '../GameSimulation';
import { feel, impulseSquish } from './Moves';

/** Sailing on his own skin. Down trades height for speed, up trades the speed for height again. */
export const SAIL = {
  /** Seconds of falling before it catches. */
  after: 0.24, sink: 118, dive: 470, climb: -330, cruise: 330, top: 690, stall: 230, plasma: 5,
} as const;

export const hasSail = (sim: GameSimulation): boolean => grown(sim, 'sail', 'released');

/** One step under the sail. Says whether it carried him, and then nothing else pulls at him. */
export function sail(sim: GameSimulation, dt: number, held: boolean): boolean {
  const p = sim.player;
  const could = held && !p.onGround && !p.meteorSlamActive && !p.grappleActive && p.dashTimer <= 0 && p.cling <= 0 && p.wallStick === 0 && p.puddle <= 0 && p.flipTimer <= 0 && hasSail(sim);
  p.sailWait = could && (p.sail > 0 || p.vy > 60) ? p.sailWait + dt : 0;
  if (!could || p.sailWait < SAIL.after || !rpg.usePlasma(SAIL.plasma * dt)) {
    if (p.sail > 0) {
      if (p.sail > 0.5) sfx.sound('slide', p.x, 0.25, 1.6);
      p.sail = 0;
    }
    return false;
  }
  if (p.sail === 0) {
    sfx.sound('stretch', p.x, 0.8, 1.1);
    impulseSquish(sim, 1.35, 0.72);
    feel(sim, 'proud', 0.6);
    p.sailing = false;
  }
  p.sail = Math.min(1, p.sail + dt * 7);
  const way = Math.abs(input.moveX) > 0.25 ? Math.sign(input.moveX) : Math.sign(p.vx) || p.facing, speed = Math.abs(p.vx);
  const steer = input.moveY;
  let vy: number = SAIL.sink, vx: number = Math.max(SAIL.cruise, speed - 60);
  if (steer > 0.35) {
    // Nose down: everything he loses in height he gets back as speed.
    vy = SAIL.dive;
    vx = SAIL.top;
    p.sailing = true;
  } else if (steer < -0.35 && speed > SAIL.stall) {
    // Nose up: he lives on the speed for as long as there is any.
    vy = SAIL.climb * Math.min(1, speed / SAIL.top);
    vx = 0;
    if (p.sailing) {
      p.sailing = false;
      sfx.sound('whoop', p.x, 0.5);
      feel(sim, 'cheeky', 0.8);
      fx.spawnShockwave(p.x, p.y + 10, '#8dffb8', 60, 0.22);
    }
  }
  p.vy += (vy - p.vy) * Math.min(1, dt * (steer < -0.35 ? 5.5 : 4.6));
  const turning = way !== Math.sign(p.vx) && speed > 30;
  p.vx += (way * vx - p.vx) * Math.min(1, dt * (turning ? 3.4 : steer > 0.35 ? 2.1 : steer < -0.35 ? 1.25 : 1.6));
  p.sailTilt += (Math.max(-0.7, Math.min(0.7, p.vy / 560)) * way - p.sailTilt) * Math.min(1, dt * 9);
  // A fall that is flown is no fall.
  p.drop = 0;
  if (speed > 430 && Math.random() < dt * 34) fx.spawnParticles(p.x - way * 26, p.y + (Math.random() - 0.5) * 26, 1, '#c9ffe4', 60, 2.2, 0, false, way > 0 ? Math.PI : 0, 0.4, true);
  return true;
}
