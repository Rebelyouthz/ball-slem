import '../tools/balance/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { SeededRNG } from '../src/core/SeededRNG';
import { freshTraits, tickTraits, TRAIT, traitCost, traitDodges, traitFlip, traitHit, traitHurt, traitKill, traitMiss, traitParry, traitPull } from '../src/game/dive/Traits';
import type { Projectile } from '../src/game/dive/Types';
import { GameSimulation } from '../src/game/GameSimulation';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { baseGrades } from '../src/rpg/Grade';
import { ELEMENTS, TRAITS } from '../src/rpg/catalog/Traits';
import { modById, type ModId } from '../src/rpg/catalog/WeaponMods';
import { useMod } from '../src/ui/LabEconomy';
import { chunkDirector } from '../src/world/ChunkGenerator';

let sim: GameSimulation;
const wear = (id: string) => { freshTraits(); sim.stats.fit = { trait: `eg_${id}` as ModId }; };
const foe = (dx: number, hp = 1000) => {
  const e = chunkDirector.makeEnemy('spider', sim.player.x + dx, sim.player.y, 60, 'standard', null, new SeededRNG(`e${dx}`));
  Object.assign(e, { elite: 'none', hp, maxHp: 1000, vx: 0 });
  sim.enemies.push(e);
  return e;
};
const shot = (more: Partial<Projectile> = {}) => ({ x: 500, y: 350, vx: 1, vy: 0, r: 4, dmg: 20, life: 1, color: '#fff', kind: 'pellet', fromPlayer: true, bounces: 0, ...more }) as Projectile;
const pull = () => traitPull(sim, sim.stats);
const hit = (e: ReturnType<typeof foe>, n = 1) => { for (let i = 0; i < n; i++) traitHit(sim, e, shot(), sim.stats); };
const tick = (seconds = 1 / 120) => { sim.time += seconds; tickTraits(sim, sim.stats, seconds); };

describe('the thirty-six traits', () => {
  beforeEach(() => {
    wipeDisk();
    saveStore.data = newSave();
    sim = new GameSimulation();
    sim.startRun('TRAIT');
    Object.assign(sim, { enemies: [], projectiles: [], time: 50, mode: 'playing' });
    Object.assign(sim.player, { x: 500, y: 350, vx: 0, vy: 0, onGround: false, drop: 0, dashTimer: 0, fireCdTimer: 0, aimAngle: 0 });
  });

  it('are six for each element, with a grade and a place of their own', () => {
    expect(TRAITS).toHaveLength(36);
    for (const e of ELEMENTS) expect(TRAITS.filter((t) => t.color === e.color)).toHaveLength(6);
    for (const t of TRAITS) {
      expect(modById(t.id)).toBe(t);
      expect(baseGrades.has(t.id), t.id).toBe(true);
    }
  });

  it('are learned once, and only one sits on a weapon', () => {
    saveStore.data.coreShards = 500;
    expect(useMod('eg_static').ok).toBe(false);
    saveStore.data.settlement = { ...saveStore.data.settlement, forge: 3 };
    expect(useMod('eg_static').ok).toBe(true);
    expect(useMod('eg_burst').ok).toBe(true);
    expect(Object.values(saveStore.data.fits)[0].trait).toBe('eg_burst');
    const left = saveStore.data.coreShards;
    useMod('eg_static');
    expect(saveStore.data.coreShards).toBe(left);
  });

  it('change what a pull is worth', () => {
    wear('tired'); expect(pull()).toBe(TRAIT.tired);
    wear('expensive'); expect([pull(), traitCost(sim.stats)]).toEqual([TRAIT.dear, TRAIT.dear]);
    wear('patient'); expect([pull(), pull()]).toEqual([TRAIT.patient, 1]);
    wear('yeast'); pull(); expect(pull()).toBe(1); tick(9); expect(pull()).toBe(1 + TRAIT.yeast);
    wear('boastful'); expect(pull()).toBe(1); traitFlip(sim); expect(pull()).toBe(TRAIT.boast);
    wear('rolling'); sim.player.vx = 5000; expect(pull()).toBeCloseTo(1 + TRAIT.speed);
    wear('heavy'); sim.player.drop = 9999; expect(pull()).toBeCloseTo(1 + TRAIT.fall);
    wear('empty'); rpg.plasma = 1; expect(pull()).toBe(TRAIT.empty);
    wear('hot'); sim.player.fireCdTimer = 1; tick(9); expect(pull()).toBeCloseTo(1 + TRAIT.hot);
    wear('curious'); hit(foe(50), 2); expect(pull()).toBeCloseTo(1 + TRAIT.curious);
  });

  it('do something in the hit', () => {
    const a = foe(0), b = foe(60);
    wear('linked'); hit(a); expect(b.hp).toBeLessThan(1000);
    b.hp = 1000; wear('chained'); hit(a, 2); expect(b.hp).toBe(1000); hit(a); expect(b.hp).toBeLessThan(1000);
    wear('stubborn'); hit(a, 5); expect(a.burn).toBeGreaterThan(0);
    a.flippedTimer = 0; wear('slimy'); hit(a, 6); expect(a.flippedTimer).toBeGreaterThan(0);
    wear('sharp'); hit(a, 6); expect(sim.projectiles).toHaveLength(3);
    a.elite = 'vampiric'; a.hp = 1000; wear('corrosive'); hit(a); expect(a.hp).toBeLessThan(1000);
    for (const id of ['sticky', 'late']) {
      wear(id); a.hp = 1000; hit(a, 4); expect(a.hp).toBe(1000); tick(1.2); expect(a.hp).toBeLessThan(1000);
    }
  });

  it('have something to say about the dead, the missed and the parried', () => {
    const a = foe(0, 0), b = foe(60);
    wear('burst'); a.shots = 1; traitKill(sim, a); expect(b.hp).toBeLessThan(1000);
    wear('contagious'); a.burn = 1; b.burn = 0; traitKill(sim, a); expect(b.burn).toBeGreaterThan(0);
    rpg.hp = 10; wear('toasted'); traitKill(sim, a); expect(rpg.hp).toBe(10 + TRAIT.toast);
    rpg.hp = 10; wear('hungry'); for (let i = 0; i < 10; i++) traitKill(sim, a); expect(rpg.hp).toBe(10 + TRAIT.hungry);
    const gold = rpg.runGoldEarned; wear('glittery'); for (let i = 0; i < 5; i++) traitKill(sim, a); expect(rpg.runGoldEarned).toBeGreaterThan(gold);
    const shards = saveStore.data.coreShards; wear('greedy'); for (let i = 0; i < 400; i++) traitKill(sim, a); expect(saveStore.data.coreShards).toBeGreaterThan(shards);
    sim.projectiles = []; wear('rewound'); traitMiss(sim, shot(), sim.stats); expect(sim.projectiles).toHaveLength(1);
    rpg.plasma = 0; wear('charged'); traitParry(sim); expect(rpg.plasma).toBeGreaterThan(0);
    sim.projectiles = []; wear('static'); traitFlip(sim); expect(sim.projectiles).toHaveLength(TRAIT.sparks);
  });

  it('work by themselves', () => {
    const p = sim.player, e = foe(-60);
    wear('nervous'); tick(); expect(sim.projectiles).toHaveLength(1);
    e.burn = 0; wear('glowing'); tick(1); expect(e.burn).toBeGreaterThan(0);
    e.burn = 0; p.dashTimer = 0.1; wear('smoky'); tick(); expect(e.burn).toBeGreaterThan(0);
    e.vx = 100; const x = e.x; wear('tough'); tick(0.1); expect(e.x).toBeLessThan(x);
    rpg.hp = 1; p.fireCdTimer = 1; wear('awake'); tick(0.1); expect(p.fireCdTimer).toBeLessThan(1);
    p.fireCdTimer = 1; wear('tired'); tick(0.1); expect(p.fireCdTimer).toBeGreaterThan(1);
    sim.projectiles = [shot()]; wear('bouncy'); tick(); tick(); expect(sim.projectiles[0].bounces).toBe(1);
    sim.projectiles = Array.from({ length: 200 }, () => shot()); wear('mirrored'); tick(); expect(sim.projectiles.length).toBeGreaterThan(200);
  });

  it('look after him', () => {
    wear('slippery');
    expect(Array.from({ length: 8 }, () => traitDodges(sim, sim.stats)).filter(Boolean)).toHaveLength(1);
    wear('borrowed');
    rpg.hp = 20; traitHurt(sim, sim.stats, 50); expect(rpg.hp).toBe(50);
    rpg.hp = 20; traitHurt(sim, sim.stats, 50); expect(rpg.hp).toBe(20);
  });
});
