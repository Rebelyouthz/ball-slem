import { sfx } from '../../audio/AudioEngine';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import { addFever } from './Rewards';
import type { GameSimulation } from '../GameSimulation';
import type { GunMove } from '../Tricks';
import { feel, impulseSquish } from './Moves';
import { eligible } from './Stunts';
import { fireProjectile } from './Weapons';

/** The weapon is up in the air on its own, and nobody has told it to stop. */
export const TOSS = { damage: 0.42, range: 470, catch: 0.24, reward: 2.1, shots: { toss: 3, juggle: 6, counter: 4 } as Readonly<Partial<Record<GunMove, number>>> } as const;
const TAU = Math.PI * 2;

/** The nearest one the loose gun happens to point at, or simply the way it is turning. */
function aimLoose(sim: GameSimulation, x: number, y: number, angle: number): number {
  let best: number = TOSS.range, at = angle;
  for (const e of sim.enemies) {
    if (e.dead || e.isHoloDummy) continue;
    const d = Math.hypot(e.x - x, e.y - y);
    if (d < best) best = d, at = Math.atan2(e.y - y, e.x - x);
  }
  const b = sim.activeBoss;
  if (b && Math.hypot(b.x - x, b.y - y) < best) at = Math.atan2(b.y - y, b.x - x);
  return at;
}

/** One step for a weapon that is not in the hand. It fires as it turns, for free. */
export function looseGun(sim: GameSimulation): void {
  const { current, progress, flight } = sim.tricks, p = sim.player;
  const whole = current?.gun ? TOSS.shots[current.gun] : 0;
  if (!whole || !eligible(sim) || p.onGround) {
    flight.loose = 0;
    return;
  }
  if (flight.loose >= whole || progress < (flight.loose + 0.7) / (whole + 0.8)) return;
  flight.loose++;
  const up = Math.sin(progress * Math.PI), x = p.x + sim.tricks.dir * 12, y = p.y - 26 - up * 58;
  const a = aimLoose(sim, x, y, progress * TAU * 2.5 * sim.tricks.dir);
  fireProjectile(sim, x, y, a, sim.stats.weaponDmg * TOSS.damage, 'pellet', '#ffd76a', 760, 0, true, true);
  fx.spawnParticles(x, y, 4, '#ffcf6a', 230, 2.6, 0, false, a, 0.5, true);
  sfx.sound('pistol', x, 0.34, 1.15 + flight.loose * 0.06);
}

/** Back in the hand, with a slap. */
export function caught(sim: GameSimulation): void {
  const p = sim.player;
  sfx.sound('reload', p.x, 0.62, 1.1);
  impulseSquish(sim, 1.1, 0.9);
  fx.spawnShockwave(p.x, p.y, '#70ebff', 42, 0.18);
  fx.spawnText(p.x + 26, p.y - 30, tr`Fångad`, '#8df3ff', 13);
  input.rumble(0.12, 0.2, 45);
}

/** What the first shot after a catch is worth. The one that comes at once is worth a lot more. */
export function catchReward(sim: GameSimulation, left: number): number {
  if (left < 0.65 - TOSS.catch) return 1;
  const p = sim.player;
  fx.spawnText(p.x, p.y - 58, tr`Fångad och avfyrad!`, '#ffd76a', 20);
  fx.spawnShockwave(p.x, p.y, '#ffd76a', 96, 0.26);
  fx.spawnParticles(p.x, p.y, 14, '#ffd76a', 330, 3.6, 0, false, p.aimAngle, 0.8, true);
  sfx.sound('crit', p.x, 0.7);
  sim.slowMoTimer = Math.max(sim.slowMoTimer, 0.16);
  cam.kickZoom(1.035);
  addFever(sim, 8);
  feel(sim, 'sly', 0.8);
  return TOSS.reward;
}
