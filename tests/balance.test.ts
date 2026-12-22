import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { scrollAt } from '../src/game/dive/Scroll';
import { saveStore } from '../src/rpg/SaveStore';
import { GOLD, levelPrice, SHARDS } from '../src/rpg/Economy';
import { hitDamage, HP } from '../src/rpg/Vitality';
import { MILESTONE_CHEST_NODES } from '../src/rpg/catalog/Chests';
import { CONTRACT_CHAIN } from '../src/rpg/catalog/Contracts';
import { META_UPGRADES } from '../src/rpg/catalog/MetaUpgrades';
import { MAIN_STORY_QUESTS } from '../src/rpg/catalog/Quests';
import { BUILDINGS } from '../src/rpg/Settlement';
import { BOSS_ROSTER } from '../src/world/Entities';

/** The numbers behind the pace of the game. `npm run balance` measures what they add up to. */
const genes = META_UPGRADES.map((m) => Array.from({ length: m.maxLevel }, (_, i) => levelPrice(m.baseCostGold, m.costGrowth, i)));
const houses = BUILDINGS.map((b) => [...b.costs]);
const sum = (a: readonly number[]) => a.reduce((x, y) => x + y, 0);
const rising = (a: readonly number[]) => a.every((v, i) => i === 0 || v > a[i - 1]);

beforeEach(() => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
  saveStore.data.metaLevels = {};
});
afterEach(() => vi.unstubAllGlobals());

describe('prices', () => {
  it('rise for every level of every gene and house', () => {
    for (const row of [...genes, ...houses]) expect(rising(row)).toBe(true);
  });

  it('are what the shop asks for', () => {
    for (const [i, m] of META_UPGRADES.entries())
      for (let lvl = 0; lvl < m.maxLevel; lvl++) {
        saveStore.data.metaLevels[m.id] = lvl;
        expect(saveStore.getMetaCost(m)).toBe(genes[i][lvl]);
      }
  });

  it('start low enough for something new after the first dive, but not for everything', () => {
    const first = genes.map((g) => g[0]);
    expect(Math.min(...first)).toBeLessThanOrEqual(55);
    expect(sum(first)).toBeGreaterThan(900);
  });

  it('leave something to want for a long time', () => {
    const everything = sum(genes.flat()) + sum(houses.flat());
    const handedOut = sum(MAIN_STORY_QUESTS.map((q) => q.rewardGold)) + sum(MILESTONE_CHEST_NODES.map((n) => n.gold)) + sum(CONTRACT_CHAIN.map((c) => c.rewardGold));
    expect(everything).toBeGreaterThan(20000);
    // Most of it has to come from diving, not from pressing collect.
    expect(handedOut).toBeLessThan(everything * 0.2);
  });
});

describe('rewards', () => {
  it('pay better the deeper they lie', () => {
    for (const pay of [GOLD.coin, GOLD.woodChest, GOLD.goldChest]) expect(pay(2700)).toBeGreaterThan(pay(0));
    expect(rising(BOSS_ROSTER.map((_, i) => SHARDS.boss(i)))).toBe(true);
    expect(rising(MILESTONE_CHEST_NODES.map((n) => n.gold))).toBe(true);
    expect(rising(MAIN_STORY_QUESTS.map((q) => q.rewardGold))).toBe(true);
  });
});

describe('danger', () => {
  it('grows all the way down', () => {
    const depths = [0, 300, 800, 1350, 1950, 2550, 3000];
    expect(rising(depths.slice(0, 5).map(scrollAt))).toBe(true);
    // The saws reach their top speed in the last stretch, where the enemies take over.
    expect(scrollAt(3000)).toBeGreaterThanOrEqual(scrollAt(1950));
    expect(scrollAt(9000)).toBe(scrollAt(3000));
    expect(rising(depths.slice(0, 5).map((d) => hitDamage(30, d)))).toBe(true);
  });

  it('never lets one ordinary hit near the surface end a dive', () => {
    expect(hitDamage(38, 350)).toBeLessThan(HP.base);
  });
});
