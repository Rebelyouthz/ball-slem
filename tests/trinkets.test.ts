import '../tools/balance/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { SeededRNG } from '../src/core/SeededRNG';
import { killEnemy } from '../src/game/dive/Enemies';
import { executes, pay, tickTrinkets, trinketFlip, trinketPull, TRINKET } from '../src/game/dive/Trinkets';
import { GameSimulation } from '../src/game/GameSimulation';
import { rpg } from '../src/rpg/Progression';
import { modNumbers, type Fit } from '../src/rpg/Mods';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { MOD_SLOTS, WEAPON_MODS } from '../src/rpg/catalog/WeaponMods';
import { chunkDirector } from '../src/world/ChunkGenerator';

let sim: GameSimulation;
const wear = (fit: Fit): void => {
  sim.stats.fit = fit;
};
const foe = (dx: number, hp = 1000) => {
  const e = chunkDirector.makeEnemy('spider', sim.player.x + dx, sim.player.y, 60, 'standard', null, new SeededRNG(`t${dx}`));
  Object.assign(e, { elite: 'none', hp, maxHp: 1000 });
  sim.enemies.push(e);
  return e;
};
const pulls = (n: number): number[] => Array.from({ length: n }, () => (sim.gear.shots++, trinketPull(sim, sim.stats)));

describe('sights, magazines and charms', () => {
  beforeEach(() => {
    wipeDisk();
    saveStore.data = newSave();
    sim = new GameSimulation();
    sim.startRun('TRINKET');
    sim.checkpointPhase = 'none';
    Object.assign(sim, { enemies: [], projectiles: [], time: 50 });
    Object.assign(sim.player, { x: 500, y: 350, onGround: false, sinceHurt: 0 });
    sim.gear.shots = 0;
  });

  it('are forty-eight in six places, and every place has its share', () => {
    expect(WEAPON_MODS.length).toBe(48);
    for (const s of MOD_SLOTS.filter((m) => m.id !== 'trait')) expect(WEAPON_MODS.filter((m) => m.slot === s.id).length, s.id).toBeGreaterThanOrEqual(8);
  });

  it('count their shots', () => {
    wear({ mag: 'mod_last' });
    expect(pulls(6)).toEqual([0.9, 0.9, 0.9, 0.9, 0.9, TRINKET.last]);
    sim.gear.shots = 0;
    wear({ charm: 'mod_bell' });
    expect(pulls(4).at(-1)).toBe(TRINKET.bell);
    sim.gear.shots = 0;
    wear({ sight: 'mod_eye' });
    foe(0).y -= 200;
    expect(pulls(10).at(-1)).toBe(TRINKET.eye);
    expect(sim.player.aimAngle).toBeCloseTo(-Math.PI / 2);
  });

  it('have their own ideas about an empty tank', () => {
    const empty = (fit: Fit): boolean => (wear(fit), (rpg.plasma = 0), pay(sim, sim.stats, 5));
    expect(empty({})).toBe(false);
    rpg.hp = 30;
    expect(empty({ mag: 'mod_heart' })).toBe(true);
    expect(rpg.hp).toBe(29);
    expect(empty({ mag: 'mod_spare' })).toBe(true);
    expect(trinketPull(sim, sim.stats)).toBe(TRINKET.spare);
  });

  it('finish off, freeze, heal and look after him', () => {
    wear({ sight: 'mod_skull' });
    expect([executes(sim.stats, foe(300, 900)), executes(sim.stats, foe(320, 100))]).toEqual([1, TRINKET.skull]);
    sim.enemies = [];
    wear({ charm: 'mod_globe' });
    const near = foe(60);
    trinketFlip(sim);
    expect(near.flippedTimer).toBeGreaterThan(1);
    wear({ charm: 'mod_milk' });
    rpg.hp = 10;
    for (let i = 0; i < 3; i++) killEnemy(sim, foe(80 + i), false);
    expect(rpg.hp).toBeGreaterThanOrEqual(10 + TRINKET.milk);
    wear({ charm: 'mod_mini' });
    sim.projectiles = [];
    sim.time += 5;
    tickTrinkets(sim, sim.stats, 0.01);
    expect(sim.projectiles.length).toBe(1);
    wear({ charm: 'mod_tag' });
    sim.player.sinceHurt = 999;
    expect(trinketPull(sim, sim.stats)).toBeCloseTo(1 + TRINKET.tagMost);
  });

  it('show in the numbers', () => {
    expect(modNumbers({ mag: 'mod_drum' }).interval).toBeCloseTo(0.8);
    expect(modNumbers({ mag: 'mod_bucket' }).plasma).toBeCloseTo(0.4);
    expect(modNumbers({ sight: 'mod_xray' }).crit).toBeCloseTo(0.12);
    expect(modNumbers({ grip: 'mod_steady', sight: 'mod_dot' }).steady).toBeCloseTo(1.7 * 1.35);
  });
});
