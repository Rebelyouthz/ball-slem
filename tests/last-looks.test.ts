import { beforeEach,expect,it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { pinLook, recordLook, lookEntry, lastLooks } from '../src/rpg/LastLooks';
import { GameSimulation } from '../src/game/GameSimulation';
import { damagePlayer, type HitKind } from '../src/game/dive/Damage';
import { rpg } from '../src/rpg/Progression';

let sim:GameSimulation;
beforeEach(()=>{
  wipeDisk();
  saveStore.data=newSave();
  sim=new GameSimulation();
  sim.startRun('looks');
  sim.depth=176.65;
  sim.mode='playing';
  sim.checkpointPhase='none';
  rpg.lives=1;
});
function fatal(kind:HitKind) {
  rpg.hp=1;
  sim.player.invulnTimer=0;
  damagePlayer(sim,1000,0,kind);
}

it.each(lastLooks)('records the final $id once even if damage continues',({id})=>{
  const hit:HitKind = id==='saw'?{saw:true}:id==='pancake'?{fall:true,inner:true}:id==='pop'?{}:{look:id};
  fatal(hit);
  expect(sim.mode).toBe('gameover');
  damagePlayer(sim,1000,0,hit);
  expect(saveStore.data.story.stage?.lastFace).toBe(id);
  expect(sim.finalLook).toEqual({id,count:1,depth:176});
  expect(lookEntry(id)?.count).toBe(1);
  sim.startRun('again');
  expect(sim.finalLook).toBeUndefined();
  expect(lookEntry(id)?.count).toBe(1);
});

it('ignores a saved life, the film and a Last Rind rescue',()=>{
  rpg.lives=2;
  rpg.unlockedSkills.add('v12');
  sim.player.invulnTimer=0;
  damagePlayer(sim,1000,0,{saw:true});
  fatal({saw:true});
  fatal({saw:true});
  expect(sim.mode).toBe('playing');
  expect(saveStore.data.looks).toBeUndefined();
});

it('keeps daily misses out of the collection',()=>{
  sim.isDailyRun=true;
  fatal({look:'short'});
  expect(sim.finalLook).toBeUndefined();
  expect(saveStore.data.looks).toBeUndefined();
});

it('cycles jokes by cause, persists a favorite and rejects unknown or missing entries',()=>{
  expect(pinLook('shot')).toBeUndefined();
  expect(pinLook('other')).toBeUndefined();
  const lines=new Set();
  for(let i=1;i<=3;i++) {
    recordLook('shot',i*55);
    lines.add(lookEntry('shot')?.line);
  }
  expect(lines.size).toBe(3);
  pinLook('shot');
  saveStore.data=newSave();
  saveStore.load();
  expect(lookEntry(saveStore.data.favoriteLook)).toMatchObject({depth:165,count:3});
  pinLook('shot');
  expect(saveStore.data.favoriteLook).toBeUndefined();
});
