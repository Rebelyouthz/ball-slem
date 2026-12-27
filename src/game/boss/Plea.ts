import { sfx } from '../../audio/AudioEngine';
import { H, W } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import type { BossEntity } from '../../world/Entities';
import { spawnGoldCoins } from '../dive/Rewards';
import type { GameSimulation } from '../GameSimulation';
import { hear, heard } from '../Moments';

/** The Drill Warden, the first time it is beaten. It does not blow up. It has a question. */
export interface Plea {
  t: number;
  asked: boolean;
  /** Seconds it has been allowed to drill. */
  bore: number;
}

/** Seconds from the last hit until it dares to ask. */
const ASKS = 1.1;
/** Seconds to get the nose down before it goes. */
const AIMS = 0.7;

export const begs = (sim: GameSimulation, b: BossEntity): boolean => b.tier === 0 && !sim.arena?.endless && !sim.isDailyRun && !heard('bored');

/** True until it has drilled itself out of sight. */
export function updatePlea(sim: GameSimulation, b: BossEntity, dt: number): boolean {
  const q = b.plea!;
  const floor = sim.arena?.floor.y ?? H;
  const rest = floor - b.r * 0.7;
  q.t += dt;
  if (b.hurtTimer > 0) b.hurtTimer -= dt;
  if (!q.asked) {
    b.y = Math.min(rest, b.y + 300 * dt);
    b.tilt += (-b.tilt) * Math.min(1, dt * 5);
    if (Math.random() < dt * 9) fx.spawnParticles(b.x + (Math.random() - 0.5) * 90, b.y - 40, 3, '#94a3b8', 60, 5, -90);
    if (q.t < ASKS) return true;
    q.asked = true;
    b.y = rest;
    sim.script.reset();
    sim.script.say('k5-08', 'k5-09', 'k5-10');
    return true;
  }
  if (!q.bore && !sim.script.ending(1.7)) {
    // It holds its breath, as far as a drilling machine can.
    b.tilt = Math.sin(q.t * 5) * 0.03;
    b.squash = Math.sin(q.t * 9) * 0.05;
    return true;
  }
  if (!q.bore) sfx.sound('drill', b.x, 1.15);
  q.bore += dt;
  const down = Math.min(1, q.bore / AIMS);
  b.tilt = b.face * (Math.PI / 2) * down * down * (3 - 2 * down);
  if (q.bore < AIMS) {
    b.y = rest - Math.sin(down * Math.PI) * 74;
    return true;
  }
  // Straight down, faster and faster, with the floor flying around it.
  const s = q.bore - AIMS;
  b.y += (70 + s * 560) * dt;
  b.x += Math.sin(s * 70) * 90 * dt;
  cam.addTrauma(dt * 2.4);
  if (Math.random() < dt * 34) {
    fx.spawnGibs(b.x + (Math.random() - 0.5) * 110, floor, 3, '#64748b', '#8a5a3a');
    fx.spawnParticles(b.x + (Math.random() - 0.5) * 90, floor, 5, Math.random() < 0.5 ? '#ffd27a' : '#cbd5e1', 380, 4.4, 620, false, -Math.PI / 2, 1.9, true);
  }
  if (b.y < Math.max(H, floor) + 190) return true;
  hear('bored');
  sfx.playExplosion(b.x, false);
  sfx.sound('boss-win', W / 2, 0.9, 1, 1, 'impact', 0.35);
  sfx.jingle('gold-rain', 0.5, 0.5);
  cam.addTrauma(0.7);
  cam.triggerShockwave(b.x, floor);
  input.rumble(0.8, 1, 420);
  fx.spawnShockwave(b.x, floor, '#ffd27a', 220);
  spawnGoldCoins(sim, b.x, floor - 40, 13);
  return false;
}
