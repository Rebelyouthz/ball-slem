import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveStore } from '../src/rpg/SaveStore';
import { META_UPGRADES } from '../src/rpg/catalog/MetaUpgrades';
import { BUILDINGS, BUILDING_MAX_LEVEL } from '../src/rpg/Settlement';
import { baseProgress, build, buildingOffer, buyMeta, metaOffer, shortfall, useImplant } from '../src/ui/LabEconomy';
import { slimeware } from '../src/slimeware/SlimewareSystem';
import { navScore } from '../src/ui/FocusNav';

const disk = new Map<string, string>();
let writes = 0;

beforeEach(() => {
  disk.clear();
  writes = 0;
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => disk.get(k) ?? null,
    setItem: (k: string, v: string) => {
      writes++;
      disk.set(k, v);
    },
    removeItem: (k: string) => disk.delete(k),
  });
  vi.stubGlobal('window', {});
  Object.assign(saveStore.data, { gold: 0, coreShards: 0, settlement: {}, metaLevels: {} });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('building the base', () => {
  it('takes the gold, raises the level and stops at the top', () => {
    const id = BUILDINGS[0].id;
    const costs = BUILDINGS[0].costs;
    saveStore.data.gold = costs.reduce((a, b) => a + b, 0) + 5;
    for (let lv = 1; lv <= BUILDING_MAX_LEVEL; lv++) {
      expect(build(id).ok).toBe(true);
      expect(saveStore.getBuildingLevel(id)).toBe(lv);
    }
    expect(saveStore.data.gold).toBe(5);
    expect(buildingOffer(id).action).toBe('none');
    expect(build(id).ok).toBe(false);
    expect(saveStore.data.gold).toBe(5);
    expect(baseProgress().built).toBe(BUILDING_MAX_LEVEL);
  });

  it('refuses without enough gold and says how much is missing', () => {
    saveStore.data.gold = BUILDINGS[0].costs[0] - 1;
    expect(build(BUILDINGS[0].id)).toEqual({ ok: false, reason: 'Saknar 1 guld' });
    expect(saveStore.getBuildingLevel(BUILDINGS[0].id)).toBe(0);
  });

  it('has a price for every level of every house', () => {
    for (const b of BUILDINGS) {
      expect(b.costs).toHaveLength(BUILDING_MAX_LEVEL);
      expect(b.stages).toHaveLength(BUILDING_MAX_LEVEL);
    }
  });
});

describe('shop', () => {
  it('charges exactly the price on the button', () => {
    const def = META_UPGRADES[0];
    const price = metaOffer(def).price!.gold!;
    saveStore.data.gold = price;
    expect(buyMeta(def.id).ok).toBe(true);
    expect(saveStore.data.gold).toBe(0);
    expect(saveStore.getMetaLevel(def.id)).toBe(1);
    expect(buyMeta(def.id).ok).toBe(false);
  });

  it('never trims the pistol past its last level', () => {
    slimeware.levels.wpn_pistol = 1;
    Object.assign(saveStore.data, { gold: 99999, coreShards: 99999 });
    let bought = 0;
    while (useImplant('wpn_pistol').ok && bought < 20) bought++;
    expect(bought).toBe(4);
    slimeware.levels.wpn_pistol = 1;
  });

  it('names what is missing, gold first', () => {
    expect(shortfall({ gold: 3, shards: 2 })).toBe('Saknar 3 guld');
    expect(shortfall({ shards: 2 })).toBe('Saknar 2 skärvor');
    expect(shortfall({})).toBe('');
  });
});

describe('saving', () => {
  it('writes once for a burst of coins and loses none of them', () => {
    vi.useFakeTimers();
    for (let i = 0; i < 200; i++) saveStore.addGold(1);
    expect(writes).toBe(0);
    vi.advanceTimersByTime(2000);
    expect(writes).toBe(1);
    expect(JSON.parse([...disk.values()][0]).gold).toBe(200);
  });

  it('writes what is waiting when the page goes away', () => {
    vi.useFakeTimers();
    saveStore.addGold(7);
    saveStore.flush();
    expect(JSON.parse([...disk.values()][0]).gold).toBe(7);
    const after = writes;
    vi.advanceTimersByTime(5000);
    saveStore.flush();
    expect(writes).toBe(after);
  });

  it('does not write on every tick while a record run goes on', () => {
    vi.useFakeTimers();
    for (let i = 0; i < 1200; i++) {
      saveStore.recordRunStats(1000 + i, 100000 + i, 5);
      vi.advanceTimersByTime(1000 / 120);
    }
    expect(writes).toBeLessThan(20);
  });
});

describe('moving between buttons with keys or gamepad', () => {
  const box = (left: number, top: number, w = 100, h = 40) => ({ left, top, right: left + w, bottom: top + h });
  it('prefers the neighbour in line over a closer one off to the side', () => {
    const from = box(0, 0);
    expect(navScore(from, box(220, 0), 'right')).toBeLessThan(navScore(from, box(110, 90), 'right'));
  });
  it('ignores what lies the other way', () => {
    expect(navScore(box(200, 0), box(0, 0), 'right')).toBe(Infinity);
  });
  it('still finds something when nothing is in line', () => {
    expect(navScore(box(0, 0), box(300, 200), 'down')).toBeLessThan(Infinity);
  });
});
