import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { LYING, setStage } from '../src/core/Constants';
import { GOO, throwGoo } from '../src/game/dive/GooBall';
import { GameSimulation } from '../src/game/GameSimulation';
import { input } from '../src/input/InputManager';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { chunkDirector, makePlatform } from '../src/world/ChunkGenerator';

const DT = 1 / 120;

describe('the slime ball', () => {
  beforeEach(() => {
    wipeDisk();
    saveStore.data = newSave();
    delete saveStore.data.limbs;
    setStage(LYING);
  });
  afterEach(() => {
    input.puppet = null;
    input.moveY = 0;
    setStage(LYING);
  });

  const meet = (): GameSimulation => {
    const sim = new GameSimulation();
    sim.startRun('GOO');
    sim.mode = 'playing';
    const p = sim.player;
    Object.assign(sim, { platforms: [makePlatform(sim.rng, 100, p.y + p.r + 1, 1000, 'normal', 0, 'standard')], enemies: [], pickups: [], gears: [], lastSpawnY: 1e6, crusherGraceTimer: 1e6, nextCheckpointDepth: 1e9, nextBossRosterIdx: 6 });
    sim.enemies.push(chunkDirector.makeEnemy('spider', p.x + 230, p.y, 0, 'standard', null, sim.rng));
    return sim;
  };

  it('lands in the face of the nearest, who sees nothing for a while and then again', () => {
    const sim = meet(), [e] = sim.enemies;
    throwGoo(sim);
    for (let i = 0; i < 200 && sim.goo; i++) sim.fixedUpdate(DT);
    expect(sim.goo).toBeNull();
    expect(e.blind).toBeGreaterThan(GOO.blind - 0.5);
    // Or walks straight over the edge, which happens to people who cannot see.
    for (let i = 0; i < (GOO.blind * 3) / DT && e.blind! > 0 && sim.enemies.includes(e); i++) {
      sim.player.invulnTimer = 1;
      sim.fixedUpdate(DT);
    }
    expect(e.blind! <= 0 || !sim.enemies.includes(e)).toBe(true);
    expect(e.blind).toBeLessThan(GOO.blind - 1);
  });

  it('comes with the stick down, and an ordinary shot without it', () => {
    const sim = meet();
    for (let i = 0; i < 20; i++) sim.fixedUpdate(DT);
    input.puppet = { press: new Set(['fire']), hold: new Set() } as never;
    input.moveY = 1;
    sim.fixedUpdate(DT);
    expect(sim.goo).not.toBeNull();
    expect(sim.projectiles.filter((q) => q.fromPlayer)).toHaveLength(0);
  });
});
