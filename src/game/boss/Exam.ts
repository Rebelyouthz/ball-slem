import { sfx } from '../../audio/AudioEngine';
import { SHAFT_L, SHAFT_R, SHAFT_W, W } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { cam } from '../../rendering/Camera2D';
import { moveById, type MoveId } from '../../rpg/Mastery';
import type { Act } from '../../rendering/world/KeySign';
import { prey } from '../dive/Split';
import { fireProjectile } from '../dive/Weapons';
import { hear, heard } from '../Moments';
import { stunBoss } from './Fight';
import type { Attack } from './Minds';
import { strike } from './Strikes';

interface Question {
  move: MoveId;
  /** Seconds into the exam when it is asked. */
  at: number;
  /** What the hands do, for the sign over Vex. */
  act: Act;
}

/**
 * The last thing Overseer-9 has left: everything Vex has learnt, asked for in the order it was learnt. Each of them
 * can be answered with the move it is named after, and there is always somewhere to stand for whoever forgot.
 */
export const EXAM: readonly Question[] = [
  { move: 'hop', at: 0, act: { key: 'jump', how: 'tap', way: null } },
  { move: 'dash', at: 1.7, act: { key: 'dash', how: 'tap', way: null } },
  { move: 'rope', at: 3.5, act: { key: 'grapple', how: 'hold', way: null } },
  { move: 'parry', at: 5.9, act: { key: 'chrono', how: 'tap', way: null } },
  { move: 'puddle', at: 7.4, act: { key: 'catch', how: 'hold', way: Math.PI / 2 } },
];
const OVER = 9.2;
const RED = '#ff4d67';

export const EXAM_ATTACK: Attack = {
  move: 'exam',
  from: 3,
  warn: 1.1,
  begin(s) {
    if (heard('exam')) return;
    s.sim.script.reset();
    s.sim.script.say('k19-06', 'k19-07');
  },
  run(s) {
    const { b, sim, a, floor } = s;
    // Hangs still in the middle, high up, and marks.
    const k = Math.min(1, s.dt * 4);
    b.x += (W / 2 - b.x) * k;
    b.y += (floor - 262 + Math.sin(sim.time * 1.6) * 8 - b.y) * k;
    const q = EXAM[b.step];
    if (q && b.age >= q.at) {
      b.step++;
      const p = prey(sim);
      const from = p.x > W / 2 ? -1 : 1;
      fx.spawnText(W / 2, b.y - 92, `${b.step}. ${moveById(q.move).name}`, '#ffe1e6', 30);
      fx.spawnShockwave(b.x, b.y, RED, 150);
      sfx.sound('stamp', b.x, 0.9, 0.8);
      cam.addTrauma(0.16);
      if (!heard('exam')) sim.slowMoTimer = Math.max(sim.slowMoTimer, 0.45);
      if (q.move === 'hop') for (const d of [-1, 1]) strike(a.strikes, 'wave', { x: W / 2 + d * 46, y: floor, vx: d * 330, w: 40, h: 40, life: 4, dmg: 20 });
      // A wall of light. It cannot be jumped, only gone through.
      else if (q.move === 'dash') strike(a.strikes, 'wave', { x: from < 0 ? SHAFT_L + 16 : SHAFT_R - 16, y: floor, vx: -from * 430, w: 34, h: 236, warn: 0.5, life: 5, dmg: 24 });
      // Nowhere on the floor is good any more.
      else if (q.move === 'rope') {
        const n = Math.ceil(SHAFT_W / 128);
        for (let i = 0; i < n; i++) strike(a.strikes, 'column', { x: SHAFT_L + ((i + 0.5) / n) * SHAFT_W, y: floor, warn: 1.45, life: 0.42, w: SHAFT_W / n, h: 112, dmg: 22 });
      } else if (q.move === 'parry') fireProjectile(sim, b.x, b.y, Math.atan2(p.y - b.y, p.x - b.x), 24, 'laser_orb', '#ffb0bc', 300, 0, false);
      else strike(a.strikes, 'ray', { x: SHAFT_L, y: floor - 34, x2: SHAFT_R, y2: floor - 34, warn: 0.85, life: 0.4, w: 16, dmg: 22 });
    }
    if (b.age < OVER) return false;
    hear('exam');
    // Nobody has ever got this far. He has no form for it.
    stunBoss(sim, 3);
    return true;
  },
};
