import '../tools/balance/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { SeededRNG } from '../src/core/SeededRNG';
import { awake, RECIPE, recipeFlip, recipeHit, recipeKill, recipePull, tickRecipe, wakeRecipe } from '../src/game/dive/Recipes';
import { GameSimulation } from '../src/game/GameSimulation';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { baseGrades } from '../src/rpg/Grade';
import { foundRecipe, recipeOf, RECIPES } from '../src/rpg/catalog/Recipes';
import { modById, WEAPON_MODS } from '../src/rpg/catalog/WeaponMods';
import { chunkDirector } from '../src/world/ChunkGenerator';

let sim: GameSimulation;
const brew = (id: string) => { sim.stats.fit = { ...RECIPES.find((r) => r.id === `rc_${id}`)!.fit }; wakeRecipe(sim); };
const foe = (dx: number, hp = 1000) => {
  const e = chunkDirector.makeEnemy('spider', sim.player.x + dx, sim.player.y, 60, 'standard', null, new SeededRNG(`q${dx}`));
  Object.assign(e, { elite: 'none', hp, maxHp: 1000 });
  sim.enemies.push(e);
  return e;
};
const wait = (s: number) => { sim.time += s; tickRecipe(sim); };

describe('the twelve secret recipes', () => {
  beforeEach(() => {
    wipeDisk();
    saveStore.data = newSave();
    sim = new GameSimulation();
    sim.startRun('SOUP');
    Object.assign(sim, { enemies: [], projectiles: [], time: 50, mode: 'playing' });
    Object.assign(sim.player, { x: 500, y: 350, vx: 0, vy: 0, onGround: false, fireCdTimer: 0 });
  });

  it('can all be put on one weapon, and no two of them are the same', () => {
    expect(RECIPES).toHaveLength(12);
    for (const r of RECIPES) {
      expect(baseGrades.has(r.id), r.id).toBe(true);
      for (const [slot, id] of Object.entries(r.fit)) expect(modById(id as string)?.slot, `${r.id} ${id}`).toBe(slot);
      if (Object.keys(r.fit).length) expect(recipeOf('wpn_shotgun', { ...r.fit })).toBe(r);
    }
  });

  it('are discovered once, in a dive', () => {
    const { coreShards } = saveStore.data;
    brew('band'); brew('band');
    expect(foundRecipe('rc_band')).toBe(true);
    expect(saveStore.data.coreShards).toBe(coreShards + RECIPE.shards);
    sim.stats.fit = {}; wakeRecipe(sim); expect(awake()).toBe('');
    saveStore.data.mods = WEAPON_MODS.slice(0, 12).map((m) => m.id);
    expect(recipeOf('wpn_pistol', {})?.id).toBe('rc_eleven');
    expect(recipeOf('wpn_shotgun', {})).toBeUndefined();
  });

  it('make shots stronger', () => {
    brew('band'); expect([1, 2, 3, 4].map(() => recipePull(sim))).toEqual([1, 1, 1, 2]);
    brew('eye'); expect(recipePull(sim)).toBe(RECIPE.sees);
    brew('soup'); expect(recipePull(sim)).toBe(RECIPE.soup); sim.time += 61; expect(recipePull(sim)).toBe(1);
  });

  it('do odd things to the enemies', () => {
    const e = foe(60);
    brew('rabbit'); wait(0.1); expect(e.hp).toBeLessThan(1000);
    brew('army'); wait(0.1); expect(sim.projectiles).toHaveLength(3);
    brew('winter'); recipeFlip(sim); expect(e.iced).toBe(RECIPE.frozen);
    brew('stamp'); recipeHit(sim, e); expect(e.stamped).toBeGreaterThan(sim.time); wait(3.1); expect(e.dead).toBe(true);
    sim.projectiles = [{ x: 510, y: 350, fromPlayer: false, life: 1 } as never];
    brew('teeth'); wait(0.1); expect(sim.projectiles[0].life).toBe(0);
  });

  it('look after him', () => {
    const e = foe(60), gold = rpg.runGoldEarned;
    brew('calf'); recipeKill(sim, e); expect(rpg.runGoldEarned).toBeGreaterThan(gold);
    rpg.hp = 10; brew('omelette'); for (let i = 0; i < 8; i++) recipeKill(sim, e); expect(rpg.hp).toBe(13);
    sim.player.vy = 900; sim.player.fireCdTimer = 1; brew('chair'); wait(0.01); expect(sim.player.vy).toBe(RECIPE.fall);
  });
});
