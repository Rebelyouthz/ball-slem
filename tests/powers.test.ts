import '../tools/balance/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { SeededRNG } from '../src/core/SeededRNG';
import { freshPower, POWER, power, powerGains, powerReady, tickPower, unleash } from '../src/game/dive/Powers';
import { GameSimulation } from '../src/game/GameSimulation';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { hasPower, POWERS, powerForce, powerWorn } from '../src/rpg/catalog/Powers';
import { chunkDirector } from '../src/world/ChunkGenerator';

let sim: GameSimulation;
const foe = (dx: number, dy = 0, hp = 300) => {
  const e = chunkDirector.makeEnemy('spider', sim.player.x + dx, sim.player.y + dy, 60, 'standard', null, new SeededRNG(`p${dx}`));
  Object.assign(e, { elite: 'none', hp, maxHp: hp });
  sim.enemies.push(e);
  return e;
};
const wear = (id: string) => {
  saveStore.data.power = id;
  freshPower();
  for (let i = 0; i < 40; i++) powerGains(sim, 'flip');
};
const run = (seconds: number) => { for (let t = 0; t < seconds; t += 1 / 120) { sim.time += 1 / 120; tickPower(sim, 1 / 120); } };

describe('the super powers', () => {
  beforeEach(() => {
    wipeDisk();
    saveStore.data = newSave();
    sim = new GameSimulation();
    sim.startRun('POWER');
    Object.assign(sim, { enemies: [], projectiles: [], platforms: sim.platforms.slice(0, 1), time: 50, mode: 'playing' });
    Object.assign(sim.player, { x: 500, y: 350, vx: 0, vy: 0, onGround: false });
    saveStore.data.bossParts = [1, 1, 1, 1, 1, 1];
    saveStore.data.story.step = 11;
  });

  it('belong to whoever has beaten the boss, or come far enough', () => {
    expect(POWERS.every(hasPower)).toBe(true);
    saveStore.data.bossParts = [];
    saveStore.data.story.step = 0;
    expect(powerWorn()).toBeUndefined();
    freshPower();
    powerGains(sim, 'flip');
    expect(power.charge).toBe(0);
    saveStore.data.grafts = [0, 2];
    expect(powerWorn()!.id).toBe('kr_winter');
    expect(powerForce(powerWorn()!)).toBeCloseTo(1.3);
  });

  it('are filled by style only, and let loose once', () => {
    wear('kr_winter');
    expect(powerReady()).toBe(true);
    expect(unleash(sim)).toBe(true);
    expect(power.charge).toBe(0);
    expect(unleash(sim)).toBe(false);
    freshPower();
    run(30);
    expect(powerReady()).toBe(false);
  });

  it('do what they say', () => {
    const near = () => (sim.enemies = [], [foe(40, 40), foe(-60, 90)]);
    let [a, b] = near();
    wear('kr_winter'); unleash(sim);
    expect(a.iced).toBeGreaterThan(3); expect(b.hp).toBeLessThan(60);
    for (const id of ['kr_pot', 'kr_giant', 'kr_anvil'] as const) {
      [a, b] = near(); wear(id); unleash(sim); run(POWER.giant);
      expect(Math.min(a.hp, b.hp), id).toBeLessThan(300);
    }
    [a, b] = near(); sim.projectiles = []; wear('kr_saws'); unleash(sim); run(1);
    expect(sim.projectiles.some((p) => p.kind === 'saw')).toBe(true);
    [a, b] = near(); rpg.hp = 10; sim.projectiles = []; wear('kr_family'); unleash(sim); run(1);
    expect(rpg.hp).toBe(10 + POWER.familyHeal); expect(sim.projectiles.length).toBeGreaterThan(3);
    wear('kr_mirror'); unleash(sim);
    sim.projectiles = [{ x: 500, y: 350, vx: 500, vy: 0, dmg: 10, fromPlayer: true } as never];
    run(0.02);
    expect(sim.projectiles).toHaveLength(5);
  });

  it('drill through floors, but never through the floor of an arena', () => {
    const pl = sim.platforms[0], arena = { ...pl, type: 'arena' as const, y: 420, x: 300, w: 400, broken: false };
    const soft = { ...pl, type: 'normal' as const, y: 400, x: 300, w: 400, broken: false, rock: undefined };
    sim.platforms = [soft, arena] as never;
    wear('kr_drill'); unleash(sim); run(0.05);
    expect(sim.player.vy).toBeGreaterThanOrEqual(POWER.drillSpeed);
    expect(soft.broken).toBe(true);
    expect(arena.broken).toBe(false);
  });
});
