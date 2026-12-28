import { sfx } from '../../audio/AudioEngine';
import { H, SHAFT_L, SHAFT_R } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { ceilingDamage } from '../../rpg/Vitality';
import { coach } from '../../ui/TutorialCoach';
import type { Gear } from '../../world/Entities';
import { placeGear } from '../../world/Gears';
import type { GameSimulation } from '../GameSimulation';
import { damagePlayer } from './Damage';
import { prune } from './Lists';
import { sprayAround } from './Slime';

const stays = (g: Gear): boolean => g.y > -120;

/** Moves every gear along its run and lets it bite. */
export function updateGears(sim: GameSimulation, wDt: number): void {
  const list = sim.gears;
  if (!list.length) return;
  const p = sim.player;
  for (const g of list) {
    g.fromX = g.x;
    g.fromY = g.y;
    g.angle += g.spin * wDt;
    g.phase += g.pace * wDt;
    if (g.heat > 0) g.heat = Math.max(0, g.heat - wDt * 1.6);
    placeGear(g);
    if (g.y < 30 || g.y > H + 40) continue;
    if (g.kind === 'wall' && Math.random() < 6 * wDt) {
      const left = g.x < (SHAFT_L + SHAFT_R) / 2;
      fx.spawnParticles(g.x + (left ? 4 : -4), g.y + g.r * 0.7, 1, '#ffb45c', 130, 2, 420, false, left ? 0.4 : Math.PI - 0.4, 0.7, true);
    }
    if (Math.abs(g.y - p.y) < 230 && Math.abs(g.x - p.x) < 420 && coach.tryTrigger('tut_shaft_gear')) sim.slowMoTimer = Math.max(sim.slowMoTimer, 1);
    const dx = p.x - g.x;
    const dy = p.y - g.y;
    const reach = g.r * 0.9 + p.r * 0.76;
    const gap = dx*dx + dy*dy;
    if (gap > reach*reach && gap < (reach+18)**2 && p.invulnTimer <= 0) sim.mutations.graze(g, sim.time);
    if (p.invulnTimer > 0 || dx * dx + dy * dy > reach * reach) continue;
    bite(sim, g, dx, dy);
  }
  prune(list, stays);
}

function bite(sim: GameSimulation, g: Gear, dx: number, dy: number): void {
  const p = sim.player;
  const d = Math.hypot(dx, dy) || 1;
  g.heat = 1;
  sfx.playGearBite(g.x);
  // Thrown off along the way out, and never up into the saws.
  p.vx = (dx / d) * 330;
  sprayAround(sim, 14, 360, 3.8);
  fx.spawnParticles(g.x + (dx / d) * g.r, g.y + (dy / d) * g.r, 18, '#ffd27a', 380, 3.2, 420, false, Math.atan2(dy, dx), 1.3, true);
  damagePlayer(sim, ceilingDamage(sim.depth), dy < 0 ? -265 : 180, { by: tr`Ett kugghjul`, saw: true, end: 'gear' });
}
