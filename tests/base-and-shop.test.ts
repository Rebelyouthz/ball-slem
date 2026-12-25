import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveStore } from '../src/rpg/SaveStore';
import { STORY } from '../src/rpg/catalog/Story';
import { META_UPGRADES } from '../src/rpg/catalog/MetaUpgrades';
import { BUILDINGS, BUILDING_MAX_LEVEL } from '../src/rpg/Settlement';
import { build, buildingOffer, layGold, buyMeta, metaOffer, roomOpen, shortfall, useImplant } from '../src/ui/LabEconomy';
import { slimeware } from '../src/slimeware/SlimewareSystem';
import { FocusNav, navScore } from '../src/ui/FocusNav';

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
  Object.assign(saveStore.data, { gold: 0, coreShards: 0, settlement: {}, laid: {}, metaLevels: {}, story: { step: STORY.length, told: [], chats: {} } });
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
    expect(roomOpen(BUILDINGS[0].room!)).toBe(true);
  });

  it('refuses without enough gold and says how much is missing', () => {
    saveStore.data.gold = BUILDINGS[0].costs[0] - 1;
    expect(build(BUILDINGS[0].id)).toEqual({ ok: false, reason: '1 gold short' });
    expect(saveStore.getBuildingLevel(BUILDINGS[0].id)).toBe(0);
  });

  it('takes what there is, dive by dive, and never more than the price', () => {
    const { id, costs } = BUILDINGS[0];
    saveStore.data.gold = costs[0] - 10;
    expect(layGold(id).ok).toBe(true);
    expect(saveStore.data.gold).toBe(0);
    expect(saveStore.getBuildingDone(id)).toBeCloseTo(1 - 10 / costs[0]);
    expect(buildingOffer(id).price).toEqual({ gold: 10 });
    expect(layGold(id).ok).toBe(false);
    saveStore.data.gold = 25;
    // Enough for the rest of it: that is building, not laying down.
    expect(layGold(id).ok).toBe(false);
    expect(build(id).ok).toBe(true);
    expect(saveStore.data.gold).toBe(15);
    expect(saveStore.getBuildingDone(id)).toBe(0);
    expect(buildingOffer(id).price).toEqual({ gold: costs[1] });
  });

  it('waits for whoever lives there, but never takes back what stands', () => {
    saveStore.data.gold = 9999;
    saveStore.data.story.step = 0;
    expect(buildingOffer('forge').action).toBe('blocked');
    expect(build('forge').ok).toBe(false);
    expect(layGold('forge').ok).toBe(false);
    expect(roomOpen('armory')).toBe(false);
    expect(build('genelab').ok).toBe(true);
    saveStore.data.settlement = { forge: 1 };
    expect(build('forge').ok).toBe(true);
    expect(roomOpen('armory')).toBe(true);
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
    expect(shortfall({ gold: 3, shards: 2 })).toBe('3 gold short');
    expect(shortfall({ shards: 2 })).toBe('2 shards short');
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

it('skips cards in a closed disclosure even when they report layout boxes',()=>{
  let open = false;
  const shelf = { closest:()=>open ? null : shelf, parentElement:null };
  const entry = (tagName:string,nav:string)=>({
    tagName, dataset:{nav}, getClientRects:()=>[{}], parentElement:shelf, isConnected:true,
    classList:{add(){},remove(){}},
  });
  const title = entry('SUMMARY','pairs');
  const card = entry('BUTTON','pair-rain');
  const root = {querySelectorAll:()=>[title,card]} as unknown as HTMLElement;
  const nav = new FocusNav();
  nav.enter(root,'pair-rain');
  expect(nav.focused).toBe(title);
  open=true;
  nav.focusKey('pair-rain');
  expect(nav.focused).toBe(card);
  open=false;
  nav.refresh();
  expect(nav.focused).toBe(title);
});

it('holds the demo destination through synthetic hover until the mouse actually moves',()=>{
  const listeners:Record<string,(e:Partial<PointerEvent>)=>void>={};
  const addEventListener=(type:string,handler:typeof listeners[string])=>{listeners[type]=handler;};
  vi.stubGlobal('window',{addEventListener});
  vi.stubGlobal('document',{addEventListener,documentElement:{classList:{contains:()=>false,remove(){}}}});
  const entry=(nav:string)=>({
    tagName:'BUTTON',dataset:{nav},getClientRects:()=>[{}],isConnected:true,
    classList:{add(){},remove(){}},
  });
  const demo=entry('demo-toll'),looks=entry('looks');
  const root={querySelectorAll:()=>[looks,demo],contains:()=>true} as unknown as HTMLElement;
  const nav=new FocusNav();
  nav.init();
  nav.enter(root,'demo-toll',true);
  const target={closest:()=>looks} as unknown as HTMLElement;
  listeners.pointerover({target,pointerType:'mouse'});
  listeners.pointermove({type:'pointermove',target,pointerType:'mouse',movementX:0,movementY:0});
  expect(nav.focused).toBe(demo);
  listeners.pointermove({type:'pointermove',target,pointerType:'mouse',movementX:1,movementY:0});
  expect(nav.focused).toBe(looks);
});
