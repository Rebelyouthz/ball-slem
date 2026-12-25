import '../tools/balance/browser';
import { describe, expect, it } from 'vitest';
import { SHAFT_L, SHAFT_R } from '../src/core/Constants';
import { slime } from '../src/core/SlimeDrops';
import { GameSimulation } from '../src/game/GameSimulation';
import { resetSlime, wallSplash } from '../src/game/dive/Slime';

describe('wet wall impacts', () => {
  it('fans the whole spray into the shaft on both sides', () => {
    const sim = new GameSimulation();
    for (const side of [-1, 1]) {
      resetSlime();
      sim.player.vy = 190;
      wallSplash(sim, side, 1);
      expect(slime.alive).toBeGreaterThan(10);
      for (let i = 0; i < slime.capacity; i++) {
        if (slime.life[i] <= 0) continue;
        expect(slime.x[i]).toBeGreaterThan(SHAFT_L);
        expect(slime.x[i]).toBeLessThan(SHAFT_R);
        expect(slime.vx[i] * side).toBeLessThan(0);
      }
    }
    resetSlime();
  });
});
