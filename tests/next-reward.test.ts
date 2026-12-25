import { wipeDisk } from '../tools/balance/browser';
import { beforeEach, expect, it } from 'vitest';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { nextReward } from '../src/rpg/NextReward';
import { MILESTONE_CHEST_NODES } from '../src/rpg/catalog/Chests';
import { IMPLANT_CATALOG } from '../src/slimeware/Implants';
import { slimeware } from '../src/slimeware/SlimewareSystem';

beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
  slimeware.loadPersistentState(saveStore.data);
});

it('tracks every depth boundary without claiming chests or rolling their contents', () => {
  for (const chest of MILESTONE_CHEST_NODES) {
    saveStore.data.bestDepth = chest.depthReq - 1;
    const before = JSON.stringify(saveStore.data);
    const known = [...slimeware.blueprints];
    expect(nextReward()).toMatchObject({ chest, left: 1 });
    expect([...slimeware.blueprints]).toEqual(known);
    expect(JSON.stringify(saveStore.data)).toBe(before);
    saveStore.data.bestDepth++;
    expect(nextReward()?.progress).toBe(0);
  }
});

it('shows five metres and an available blueprint at 345, even with old unopened chests', () => {
  saveStore.data.bestDepth = 345;
  expect(nextReward()).toMatchObject({left:5, blueprint:true, chest:{gold:24,shards:6}});
  for (const item of IMPLANT_CATALOG) if (item.id !== 'wet_eulogy') slimeware.blueprints.add(item.id);
  expect(nextReward()?.blueprint).toBe(false);
  saveStore.data.bestDepth = 350;
  expect(nextReward()?.appearance).toBeTruthy();
});

it('switches from the final chest to the four permanent depth prizes and stops', () => {
  for (const [i, depth] of [4350, 4500, 5000, 6000].entries()) {
    saveStore.data.bestDepth = depth;
    expect(nextReward()?.at).toBe([4500, 5000, 6000, 7500][i]);
    expect(nextReward()?.chest).toBeUndefined();
  }
  saveStore.data.bestDepth = 7500;
  expect(nextReward()).toBeUndefined();
});
