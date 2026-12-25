import { wipeDisk } from '../tools/balance/browser';
import { beforeEach,expect,it } from 'vitest';
import { GameSimulation } from '../src/game/GameSimulation';
import { newSave,saveStore } from '../src/rpg/SaveStore';
import { rpg } from '../src/rpg/Progression';
import { sendFairy } from '../src/game/dive/PairEffects';
import { updateProjectilesAndPickups } from '../src/game/dive/Projectiles';
import type { Pickup } from '../src/world/Entities';
import { equipFrame,profile } from '../src/rpg/Profile';

let sim:GameSimulation;
const loot=(x:number,kind:Pickup['kind']='gold'):Pickup=>({x,y:350,kind,anim:0});
beforeEach(()=>{
  wipeDisk();
  saveStore.data=newSave();
  sim=new GameSimulation();
  sim.startRun('wings');
  sim.checkpointPhase='none';
  sim.mode='playing';
  sim.projectiles=[];
  sim.pickups=[loot(600)];
  rpg.unlockedSkills=new Set(['v2','e11']);
  sim.stats=rpg.getStats();
  Object.assign(sim.player,{x:200,y:350});
  rpg.plasma=10;
});
function fly(seconds:number) {
  for(let n=0;n<seconds*120;n++)updateProjectilesAndPickups(sim,1/120,1/120,sim.stats);
}

it('only targets loose treasure and favours the farthest in reach',()=>{
  sim.pickups=[loot(580),loot(701),loot(650,'shard'),loot(642,'gem'),loot(665,'heal'),loot(680,'key'),{...loot(695),reeled:{landed:0}}];
  sendFairy(sim);
  expect(sim.pickups.filter(p=>p.fairy).map(p=>p.kind)).toEqual(['shard']);
  sendFairy(sim);
  expect(sim.pickups.filter(p=>p.fairy).map(p=>p.kind)).toEqual(['shard','gem']);
});

it('pays on return once, with no free magnet shield, rope combo or duplicate merit',()=>{
  const before=profile().merit;
  sendFairy(sim);
  fly(.32);
  expect(sim.pickups.length).toBe(1);
  expect(profile().merit).toBe(before);
  fly(.9);
  expect(rpg.plasma).toBe(15);
  expect(sim.mutations.toll).toBe(0);
  expect(sim.mutations.tally.reeled).toBe(0);
  expect(sim.mutations.pairHits.fairy).toBe(1);
  expect(sim.pickups.length).toBe(0);
  const gold=saveStore.data.gold;
  expect(gold).toBeGreaterThan(0);
  expect(equipFrame('fairy')).toBe(true);
  sim.pickups.push(loot(600));
  sendFairy(sim);
  fly(1.2);
  expect(saveStore.data.gold).toBe(gold*2);
  expect(sim.mutations.pairHits.fairy).toBe(2);
  expect(profile().merit).toBe(before+1);
});

it('leaves normal dives with missing cards, daily and tutorial alone',()=>{
  sim.isDailyRun=true;
  sendFairy(sim);
  sim.isDailyRun=false;
  sim.checkpointPhase='lab_intro';
  sendFairy(sim);
  sim.checkpointPhase='none';
  rpg.unlockedSkills.delete('v2');
  sendFairy(sim);
  expect(sim.pickups[0].fairy).toBeUndefined();
});
