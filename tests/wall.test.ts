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

import { moveAndCollide } from '../src/game/dive/Collide';
import { pickMood } from '../src/rendering/vex/pickMood';

describe('wall expressions', () => {
  function slam(side: number, speed: number) {
    const s = new GameSimulation();
    s.startRun('WALL');
    s.platforms = [];
    s.enemies = [];
    s.rooms.dividers = [];
    const p = s.player;
    Object.assign(p, { x: side < 0 ? SHAFT_L + p.r : SHAFT_R - p.r, y: 460, vx: side * speed,
      vy: 150, onGround: false, wallTouchTimer: 0, mood: null, flung: 0, hurtAnim: 0 });
    moveAndCollide(s, 1 / 120, s.stats, 0);
    return s;
  }

  it('mirrors the impact and releases the face without extending wall jump grace', () => {
    for (const side of [-1, 1]) {
      const s = slam(side, 700), p = s.player;
      const state = () => s.slimeStateAt(p.x, p.y);
      expect(state().wallSlap).toBe(side);
      expect(p.wallTouchTimer).toBeCloseTo(.16);
      expect(pickMood(state(), null)).toBe('wince');
      s.time += .16;
      expect(pickMood(state(), null)).toBe('crosseyed');
      s.time += .16;
      expect(pickMood(state(), null)).toBe('phew');
      s.time += .16;
      expect(state().wallSlap).toBe(0);
    }
  });

  it('keeps quiet on gentle contact and preserves damage and firing cues', () => {
    expect(slam(-1, 205).player.wallSlap).toBe(0);
    const s = slam(1, 370), p = s.player;
    s.time += .2;
    const state = s.slimeStateAt(p.x, p.y);
    expect(pickMood(state, null)).toBe('puffed');
    expect(pickMood({ ...state, firing: true }, null)).toBe('aim');
    expect(pickMood({ ...state, hurtAnim: .3 }, null)).toBe('hurt');
  });
});
