import { wipeDisk } from '../tools/balance/browser';
import { expect, it, afterEach, beforeEach } from 'vitest';
import { FIXED_DT as dt } from '../src/core/FixedLoop';
import { fx } from '../src/core/ParticlePool';
import { GameSimulation } from '../src/game/GameSimulation';
import { input } from '../src/input/InputManager';
import { softSlime } from '../src/physics/SoftBodySlime';
import { updatePlayer } from '../src/game/dive/Player';
import { updateProjectilesAndPickups } from '../src/game/dive/Projectiles';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { slimeware } from '../src/slimeware/SlimewareSystem';
import type { Enemy } from '../src/world/Entities';

const held = (input as unknown as { held: { fire: boolean } }).held;
let sim: GameSimulation;
beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
  slimeware.loadPersistentState(saveStore.data);
  sim = new GameSimulation();
  sim.startRun('SHOT-PATH');
  sim.checkpointPhase = 'none';
  sim.platforms = [];
  sim.enemies = [];
  sim.worldProps = [];
  sim.gears = [];
  input.hasManualAim = true;
  held.fire = true;
});
afterEach(() => {
  held.fire = input.hasManualAim = false;
  input.aimX = input.aimY = 0;
  fx.clearAll();
});

// Keep Vex in open air. Exercise the actual trigger, cooldown, membrane and projectile lifecycle.
function tick(a: number) {
  const p = sim.player;
  Object.assign(p, { x: 500, y: 380, vx: 0, vy: 0, onGround: false });
  input.aimX = Math.cos(a);
  input.aimY = Math.sin(a);
  sim.time += dt;
  const before = sim.projectiles.length;
  updatePlayer(sim, dt, sim.stats);
  const added = sim.projectiles.length - before;
  const invalid = added && !Number.isFinite(sim.projectiles[before].x + sim.projectiles[before].y);
  updateProjectilesAndPickups(sim, dt, dt, sim.stats);
  softSlime.updateMembrane(dt, sim.slimeStateAt(p.x, p.y));
  return { added, invalid, removed: before + added - sim.projectiles.length };
}

it('keeps shots in the world through many turns, a pause and full particle storage', () => {
  let spawned = 0, removed = 0, invalid = 0, peak = 0;
  fx.spawnParticles(500, 380, fx.plife.length, '#ffffff');
  expect(fx.plife.every(life => life > 0)).toBe(true);
  const seconds = 120;
  for (let i = 0; i < seconds * 120; i++) {
    if (i === 1800) {
      sim.mode = 'paused';
      const cd = sim.player.fireCdTimer;
      const shots = sim.gear.shots;
      for (let j = 0; j < 120; j++) sim.fixedUpdate(dt);
      expect([sim.player.fireCdTimer, sim.gear.shots]).toEqual([cd, shots]);
      sim.mode = 'playing';
    }
    rpg.addPlasma(1);
    const shot = tick(-i * .06);
    spawned += shot.added;
    removed += shot.removed;
    if (shot.invalid) invalid++;
    peak = Math.max(peak, sim.projectiles.length);
  }
  held.fire = false;
  for (let i = 0; i < 180; i++) removed += tick(0).removed;
  // No projectile can survive past its lifetime even while the trigger stays held.
  expect(peak).toBeLessThanOrEqual(Math.ceil(1.1 * sim.stats.mods.reach / sim.stats.fireInterval) + 1);
  expect(spawned).toBeGreaterThan(300);
  expect(spawned).toBe(sim.gear.shots);
  expect(invalid).toBe(0);
  expect(removed).toBe(spawned);
  expect(sim.projectiles).toHaveLength(0);
});

it('does not recoil when dry, then hits a target after the muzzle has turned repeatedly', () => {
  rpg.plasma = 0;
  for (let i = 0; i < 1200; i++) tick(-i * .06);
  for (let i = 0; i < 90; i++) tick(0);
  expect([sim.player.weaponRecoil, sim.gear.shots, sim.projectiles.length]).toEqual([0, 0, 0]);
  const target = { x: 630, y: 380, r: 20, hp: 1000 } as Enemy;
  sim.enemies.push(target);
  rpg.addPlasma(20);
  expect(tick(0).added).toBe(1);
  expect(sim.player.weaponRecoil).toBe(1);
  expect(tick(0).added).toBe(0);
  held.fire = false;
  for (let i = 0; i < 30; i++) tick(0);
  expect(target.hp).toBeLessThan(1000);
  expect(sim.projectiles).toHaveLength(0);
});
