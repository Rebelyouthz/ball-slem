import '../tools/balance/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { LYING, setStage } from '../src/core/Constants';
import { catchReward, TOSS } from '../src/game/dive/Toss';
import { PUMP, passBottom, pumped, throwing, touchDown } from '../src/game/dive/Pump';
import { GameSimulation } from '../src/game/GameSimulation';
import { stepSwing, throwLine } from '../src/game/Swing';
import { newSave, saveStore } from '../src/rpg/SaveStore';

const STEP = 1 / 120;
function dive(): GameSimulation {
  const sim = new GameSimulation();
  sim.startRun('PUMP');
  Object.assign(sim, { enemies: [], platforms: [] });
  return sim;
}

describe('swinging like on a playground', () => {
  beforeEach(() => {
    wipeDisk();
    saveStore.data = newSave();
    setStage(LYING);
  });

  it('gets faster when he leans along in time, and slower when he leans against it', () => {
    const run = (stick: (along: number) => number): { top: number; pumps: number } => {
      const sim = dive(), p = sim.player;
      Object.assign(p, { x: 500, y: 400, vx: 0, vy: 0, grappleActive: true, pumps: 0, grappleTimer: 9 });
      throwLine(p, 560, 220);
      let top = 0;
      for (let t = 0; t < 4; t += STEP) {
        const before = p.x - p.grappleX, along = stepSwing(p, STEP, stick(p.vx));
        p.x += p.vx * STEP;
        p.y += p.vy * STEP;
        if (Math.sign(before) !== Math.sign(p.x - p.grappleX) && p.y > p.grappleY) passBottom(sim, stick(p.vx), Math.sign(along), 3);
        top = Math.max(top, Math.abs(along));
      }
      return { top, pumps: p.pumps };
    };
    const along = run((v) => Math.sign(v) || 1), against = run((v) => -Math.sign(v) || 1);
    expect(along.pumps).toBeGreaterThan(1);
    expect(against.pumps).toBe(0);
    expect(along.top).toBeGreaterThan(against.top + 80);
  });

  it('has room for more pushes the more of the arm he has, and throws harder for each', () => {
    for (const level of [1, 2, 3] as const) {
      const sim = dive();
      Object.assign(sim.player, { vx: 400, vy: 0 });
      for (let i = 0; i < 9; i++) passBottom(sim, 1, 1, level);
      expect(sim.player.pumps).toBe(PUMP.most[level]);
      expect(throwing(sim)).toBeCloseTo(pumped(PUMP.most[level]));
    }
  });

  it('tells about a long flight, and remembers the longest', () => {
    const sim = dive(), { score } = sim;
    sim.player.flown = 26 * 30;
    touchDown(sim);
    expect([sim.farthest, sim.player.flown]).toEqual([30, 0]);
    expect(sim.score).toBeGreaterThan(score);
    sim.player.flown = 26 * 5;
    touchDown(sim);
    expect(sim.farthest).toBe(30);
  });
});

describe('a gun that is thrown', () => {
  it('fires by itself on the way, and pays when it is caught and fired at once', () => {
    const sim = dive(), p = sim.player;
    Object.assign(p, { x: 500, y: 300, vy: -300, onGround: false, invulnTimer: 9 });
    Object.assign(sim, { lastSpawnY: 1e6 });
    let shots = 0;
    sim.tricks.room = 2;
    for (let i = 0; i < 12 && sim.tricks.current?.gun !== 'toss'; i++) {
      sim.tricks.current = null;
      sim.tricks.ask('grab', 1);
    }
    expect(sim.tricks.current?.gun).toBe('toss');
    for (let t = 0; t < 1.4 && sim.tricks.current; t += STEP) {
      const before = sim.projectiles.length;
      p.vy = Math.min(p.vy, 0);
      p.y = Math.max(p.y, 260);
      sim.fixedUpdate(STEP);
      if (sim.projectiles.length > before) shots++;
    }
    expect(shots).toBe(TOSS.shots.toss);
    expect(catchReward(sim, 0.6)).toBe(TOSS.reward);
    expect(catchReward(sim, 0.2)).toBe(1);
  });
});
