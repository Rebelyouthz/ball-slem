import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { LYING, setStage } from '../src/core/Constants';
import { BAND, Polska } from '../src/game/detours/Polska';
import { dizzyHere, GULP, spit, swallow } from '../src/game/dive/Swallow';
import { GameSimulation } from '../src/game/GameSimulation';
import { hear } from '../src/game/Moments';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { chunkDirector, makePlatform } from '../src/world/ChunkGenerator';

const DT = 1 / 120;

describe('the last night', () => {
  const play = (tap: (d: Polska) => boolean): Polska => {
    const d = new Polska();
    for (let i = 0; i < 120 * 60 && !d.over; i++) {
      if (tap(d)) d.tap();
      d.update(DT);
    }
    return d;
  };

  it('gets everybody up for whoever finds the beat, and lasts well under a minute', () => {
    const d = play((o) => o.notes.some((n) => !n.hit && Math.abs(n.at - o.t) < DT));
    expect(d.over).toBe(true);
    expect(d.joined).toBe(BAND);
    expect(d.misses).toBe(0);
    expect(d.length).toBeLessThan(45);
  });

  it('ends just the same for whoever sits still, and can be left to Rust', () => {
    const still = play(() => false);
    expect([still.over, still.joined]).toEqual([true, 0]);
    const rust = new Polska();
    rust.auto = true;
    for (let i = 0; i < 120 * 60 && !rust.over; i++) rust.update(DT);
    expect(rust.joined).toBe(BAND);
  });
});

describe('swallowing', () => {
  beforeEach(() => {
    wipeDisk();
    saveStore.data = newSave();
    delete saveStore.data.limbs;
    setStage(LYING);
  });
  afterEach(() => setStage(LYING));

  const meal = (): GameSimulation => {
    const sim = new GameSimulation();
    sim.startRun('GULP');
    sim.mode = 'playing';
    const p = sim.player;
    Object.assign(sim, { platforms: [makePlatform(sim.rng, 100, p.y + p.r + 1, 1000, 'normal', 0, 'standard')], enemies: [], pickups: [], gears: [], lastSpawnY: 1e6, crusherGraceTimer: 1e6, nextCheckpointDepth: 1e9, nextBossRosterIdx: 6 });
    const near = chunkDirector.makeEnemy('beetle', p.x + 60, p.y, 0, 'standard', null, sim.rng), far = chunkDirector.makeEnemy('beetle', p.x + 330, p.y - 10, 0, 'standard', null, sim.rng);
    sim.enemies.push(near, far);
    return sim;
  };

  it('takes somebody who sees stars, and nobody else, once there is a mouth', () => {
    const sim = meal(), [near] = sim.enemies;
    near.flippedTimer = 3;
    expect(dizzyHere(sim)).toBeNull();
    hear('echoed');
    expect(dizzyHere(sim)).toBe(near);
    near.flippedTimer = 0;
    expect(dizzyHere(sim)).toBeNull();
  });

  it('spits them at the next one, and both have had enough', () => {
    hear('echoed');
    const sim = meal(), [near, far] = sim.enemies;
    near.flippedTimer = 3;
    swallow(sim, near);
    expect(sim.enemies).toEqual([far]);
    sim.player.aimAngle = 0;
    const before = far.hp;
    expect(spit(sim)).toBe(true);
    for (let i = 0; i < 120 && sim.spat; i++) sim.fixedUpdate(DT);
    expect(sim.spat).toBeNull();
    expect(near.dead).toBe(true);
    expect(far.hp).toBeLessThan(before);
  });

  it('is lunch in the end', () => {
    hear('echoed');
    const sim = meal(), [near] = sim.enemies;
    near.flippedTimer = 3;
    swallow(sim, near);
    sim.enemies = [];
    rpg.hp = rpg.maxHp - 20;
    const hp = rpg.hp;
    for (let i = 0; i < (GULP.keep + 0.5) / DT && sim.belly; i++) sim.fixedUpdate(DT);
    expect(sim.belly).toBeNull();
    expect(rpg.hp).toBeGreaterThanOrEqual(hp + GULP.heal);
  });
});
