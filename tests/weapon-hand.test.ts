import '../tools/balance/browser';
import { expect, it } from 'vitest';
import { GameSimulation } from '../src/game/GameSimulation';
import { JellyBody } from '../src/physics/JellyBody';
import { softSlime } from '../src/physics/SoftBodySlime';

it('knows where the skin is however many laps the arm has turned', () => {
  const body = new JellyBody(20);
  for (const laps of [-40, -5, -4, -1, 0, 3, 40]) {
    expect(body.reach(0.7 + laps * Math.PI * 2)).toBeCloseTo(body.reach(0.7), 3);
    expect(Number.isFinite(body.skinX(laps * Math.PI * 2) + body.skinY(laps * Math.PI * 2))).toBe(true);
  }
});

/** More than four laps to the left, and every shot was born nowhere until the game was started again. */
it.each([-1, 1])('still has a barrel after twenty laps of aiming round and round, way %i', (way) => {
  const sim = new GameSimulation();
  sim.startRun('LAPS');
  for (let i = 0; i < 20 * 120; i++) {
    const s = sim.slimeStateAt(300, 300);
    s.aimAngle = Math.atan2(Math.sin(way * i * 0.06), Math.cos(way * i * 0.06));
    softSlime.updateMembrane(1 / 120, s);
    expect(Math.hypot(softSlime.muzzleX, softSlime.muzzleY)).toBeLessThan(90);
  }
});
