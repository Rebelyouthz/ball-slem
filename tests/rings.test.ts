import '../tools/balance/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { SeededRNG } from '../src/core/SeededRNG';
import { freshRings, RING, ringBlow, ringBounce, ringCost, ringCrate, ringCrit, ringHit, ringKill, ringPain, ringPrice, ringShield, ringSoup, tickRings } from '../src/game/dive/Rings';
import type { Projectile } from '../src/game/dive/Types';
import { GameSimulation } from '../src/game/GameSimulation';
import { rpg } from '../src/rpg/Progression';
import { leaveLump } from '../src/rpg/Remains';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { META_UPGRADES } from '../src/rpg/catalog/MetaUpgrades';
import { startingHp } from '../src/rpg/Vitality';
import { buyMeta } from '../src/ui/LabEconomy';
import { chunkDirector } from '../src/world/ChunkGenerator';

let sim: GameSimulation;
const grow = (...ids: string[]) => { for (const id of ids) saveStore.data.metaLevels[id] = 1; };
const great = (id?: string) => { if (id) grow(id); saveStore.data.great = id; };

describe('the outer rings of the tree', () => {
  beforeEach(() => {
    wipeDisk();
    saveStore.data = newSave();
    sim = new GameSimulation();
    sim.startRun('RINGS');
    Object.assign(sim, { enemies: [], projectiles: [], time: 50, mode: 'playing' });
    Object.assign(sim.player, { x: 500, y: 350, vx: 0, vy: 0, onGround: false, drop: 0, grappleActive: false });
    freshRings();
  });

  it('have one great branch on at a time, out of all six', () => {
    expect(META_UPGRADES.filter((m) => m.great)).toHaveLength(6);
    for (const m of META_UPGRADES) if (!m.great) saveStore.data.metaLevels[m.id] = m.maxLevel;
    saveStore.data.gold = 9000;
    expect(buyMeta('gr_shot').ok && buyMeta('gr_fall').ok).toBe(true);
    expect([saveStore.great('gr_shot'), saveStore.great('gr_fall')]).toEqual([false, true]);
    const { gold } = saveStore.data;
    buyMeta('gr_shot');
    expect([saveStore.great('gr_shot'), saveStore.data.gold]).toEqual([true, gold]);
    buyMeta('gr_shot');
    expect(saveStore.data.great).toBeUndefined();
  });

  it('change everything', () => {
    const bare = rpg.getStats(), hp = startingHp(), load = saveStore.baseSafeLoad();
    great('gr_fall'); expect(startingHp()).toBe(Math.round(hp / 2)); expect(ringPain(false)).toBe(0);
    great('gr_jump'); expect(rpg.getStats().jumpVel).toBeCloseTo(bare.jumpVel * 1.12); expect(rpg.getStats().airJumps).toBe(bare.airJumps + 1); expect(ringShield()).toBeCloseTo(1.1);
    great('gr_rope'); expect(rpg.getStats().perks.reach).toBeCloseTo(bare.perks.reach + 0.3); expect(rpg.getStats().moveSpeed).toBeLessThan(bare.moveSpeed);
    great('gr_body'); expect(saveStore.baseSafeLoad()).toBe(load + 60);
    great('gr_shot'); expect(rpg.getStats().weaponDmg).toBeCloseTo(bare.weaponDmg * 4); expect(rpg.getStats().fireInterval).toBeCloseTo(bare.fireInterval * 3);
    great('gr_pocket'); saveStore.data.gold = 500; expect(leaveLump(300, 200)).toBe(200);
  });

  it('do nothing until they have grown, and then what they say', () => {
    const p = sim.player;
    expect([ringBlow(900), ringPain(true), ringSoup(), ringPrice(), ringShield(), ringCrit(sim), ringCost(sim)]).toEqual([1, 1, 1, 1, 1, 1, 1]);
    grow('fall_head', 'fall_pillow', 'jump_dash', 'jump_hang', 'rope_wet', 'rope_free', 'body_soup', 'body_stub', 'shot_echo', 'shot_refill', 'pocket_shop', 'pocket_crate');
    expect([ringBlow(100), ringBlow(900), ringPain(false), ringPain(true)]).toEqual([1, 2, 1, RING.pillow]);
    p.dashCdTimer = 1; ringBounce(sim); expect(p.dashCdTimer).toBe(0);
    expect(ringCrit(sim)).toBe(2);
    rpg.hp = 10; expect(ringShield()).toBe(RING.stub);
    expect([ringSoup(), ringPrice()]).toEqual([RING.soup, RING.shop]);
    rpg.plasma = 0; ringKill(); expect(rpg.plasma).toBe(RING.refill);
    const { coreShards } = saveStore.data; for (let i = 0; i < 10; i++) ringCrate(0, 0); expect(saveStore.data.coreShards).toBe(coreShards + 1);
    const e = chunkDirector.makeEnemy('spider', 510, 350, 60, 'standard', null, new SeededRNG('r')); Object.assign(e, { hp: 900, maxHp: 900 }); sim.enemies = [e];
    for (let i = 0; i < 5; i++) ringHit(sim, e, { dmg: 10 } as Projectile); expect(e.bite?.dmg).toBe(10);
    p.grappleActive = true; tickRings(sim, sim.stats, 0.1); expect(ringCost(sim)).toBe(0); expect(e.hp).toBeLessThan(900);
    tickRings(sim, sim.stats, 3); expect(ringCost(sim)).toBe(1);
  });
});
