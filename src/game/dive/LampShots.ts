import { sfx } from '../../audio/AudioEngine';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { cam } from '../../rendering/Camera2D';
import type { Lantern } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { ignite } from './Ammo';

/** Two shots make a lamp swing. The third breaks it, and burning oil comes down on whoever is standing there. */
export const LAMP = { holds: 3, reach: 24, burst: 165, damage: 1.6 } as const;

/** One step for a lamp at `x`, `y`: has somebody shot at it? */
export function shootLamp(sim: GameSimulation, lt: Lantern, x: number, y: number): void {
  if (lt.hook || lt.spent || sim.home || sim.school || sim.race) return;
  for (const q of sim.projectiles) {
    if (!q.fromPlayer || q.life <= 0 || q.cargo || q.lamp === lt || Math.abs(q.x - x) > LAMP.reach || Math.abs(q.y - y - 4) > LAMP.reach) continue;
    q.lamp = lt;
    lt.angVel += Math.sign(q.vx || 1) * 3.4;
    lt.shot = (lt.shot ?? 0) + 1;
    fx.spawnParticles(x, y, 6, lt.color, 210, 2.6, 420, false, null, Math.PI * 2, true);
    if (lt.shot < LAMP.holds) sfx.sound('glass-creak', x, 0.5, 1 + lt.shot * 0.15);
    else return burst(sim, lt, x, y);
  }
}

function burst(sim: GameSimulation, lt: Lantern, x: number, y: number): void {
  lt.spent = true;
  sfx.sound('glass-break', x, 0.8);
  sfx.sound('fry', x, 0.5);
  cam.addTrauma(0.24);
  fx.spawnShockwave(x, y, '#ff9a3d', LAMP.burst, 0.34);
  fx.spawnParticles(x, y, 26, '#ff9a3d', 330, 4.4, 620, false, Math.PI / 2, 2.4, true);
  fx.spawnParticles(x, y, 12, '#ffe9a8', 250, 2.6, 500, false, null, Math.PI * 2, true);
  let hit = 0;
  for (const e of sim.enemies) {
    // It runs downwards, so it reaches further there.
    if (e.dead || e.isHoloDummy || Math.abs(e.x - x) > LAMP.burst || e.y < y - 60 || e.y > y + LAMP.burst * 1.7) continue;
    e.hp -= sim.stats.weaponDmg * LAMP.damage;
    e.hurtTimer = 0.2;
    ignite(e, sim.stats.weaponDmg * 2);
    hit++;
  }
  if (hit) {
    sim.score += 40 * hit;
    fx.spawnText(x, y - 34, hit > 1 ? tr`Belysningsplan × ${hit}` : tr`Belysningsplan`, '#ffb35c', 17);
  }
}
