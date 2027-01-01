import { sfx } from '../../audio/AudioEngine';
import type { GameSimulation } from '../GameSimulation';
import { burst } from './Slime';

const { PI } = Math;
export type Splash = 'hop' | 'run' | 'double' | 'wall';

/** Every way of leaving something looks and sounds like itself. The shapes are the slime's, the pool is the same. */
export function splash(sim: GameSimulation, kind: Splash): void {
  const p = sim.player, foot = p.y + p.r * 0.85, way = Math.sign(p.vx) || p.facing;
  if (kind === 'hop') {
    // A crown, straight up around him.
    for (const side of [-1, 1]) burst(p.x + side * p.r * 0.7, foot, -PI / 2 + side * 0.5, 0.4, 3, 210, 2.6, 0, 0);
    sfx.sound('drip', p.x, 0.3, 1.1, 0.12);
  } else if (kind === 'run') {
    // Everything stays behind, low and long.
    burst(p.x - way * p.r * 0.6, foot, way > 0 ? PI + 0.35 : -0.35, 0.5, 9, 330, 2.7, -p.vx * 0.12, 0);
    sfx.sound('squelch', p.x, 0.32, 1.35, 0.1);
  } else if (kind === 'double') {
    // Nothing to push off from but his own: a flat ring under him, and a few drops that were too slow.
    for (const a of [0, PI]) burst(p.x, foot, a + (a ? 0.16 : -0.16), 0.3, 6, 300, 2.8, p.vx * 0.2, 0);
    burst(p.x, foot, PI / 2, 0.7, 4, 190, 3.2, p.vx * 0.3, 0);
    sfx.sound('stretch', p.x, 0.34, 1.4, 0.1);
  } else {
    // Peeled off the wall: threads that go back to it.
    burst(p.x - way * p.r, p.y, way > 0 ? PI : 0, 1.5, 10, 250, 3, 0, p.vy * 0.15);
    sfx.sound('suck', p.x, 0.38, 1.25, 0.1);
  }
}
