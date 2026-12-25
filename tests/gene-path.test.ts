import '../tools/balance/browser';
import { it, expect } from 'vitest';
import { genePath } from '../src/rpg/GenePath';
import { META_UPGRADES, upgradeById } from '../src/rpg/catalog/MetaUpgrades';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { buyMeta } from '../src/ui/LabEconomy';

it('lists the common root once, omits existing ranks and never mutates the save',()=>{
  const hook=upgradeById('rm_hook')!;
  const owned={rope_fly:1,rope_long:3};
  expect(genePath(hook,{}).cost).toBe(1025);
  const path=genePath(hook,owned);
  expect(path.steps.map(s=>s.id)).toEqual(['rope_swing','rope_reel','rm_hook']);
  expect(path.cost).toBe(865);
  expect(owned).toEqual({rope_fly:1,rope_long:3});
  expect(genePath(hook,{rm_hook:1}).cost).toBe(0);
});

it('counts additional ranks at the correct price',()=>{
  const path=genePath(upgradeById('pm_safe')!,{pocket_luck:1});
  expect(path.steps).toContainEqual({id:'pocket_luck',rank:2});
  const owned={meta_gold:1,meta_magnet:1,meta_startkey:1,pocket_luck:1};
  expect(genePath(upgradeById('pm_safe')!,owned).cost).toBe(180+520);
});

it.each(META_UPGRADES.filter(m=>m.mode))('unlocks $id using exactly the quoted amount',goal=>{
  const d=saveStore.data=newSave();
  const path=genePath(goal,d.metaLevels);
  d.gold=path.cost;
  for (const {id,rank} of path.steps) {
    for(let i=saveStore.getMetaLevel(id);i<rank;i++) {
      expect(buyMeta(id).ok).toBe(true);
      expect(genePath(goal,d.metaLevels).cost).toBe(d.gold);
    }
  }
  expect(d.gold).toBe(0);
  expect(saveStore.modeOf(goal.branch)).toBe(goal.id);
});
