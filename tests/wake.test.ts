import { wipeDisk } from '../tools/balance/browser';
import { beforeEach,expect,it } from 'vitest';
import { GameSimulation } from '../src/game/GameSimulation';
import { newSave,saveStore } from '../src/rpg/SaveStore';
import { recordLook } from '../src/rpg/LastLooks';
import { rpg } from '../src/rpg/Progression';
import { dash } from '../src/game/dive/Abilities';
import { sweepLump, takeLump } from '../src/game/dive/Lump';
import type { Enemy,WorldProp } from '../src/world/Entities';

let sim:GameSimulation, pr:WorldProp;
const foe=(x:number)=>({x,y:400,hp:500,r:16,type:'bat'} as Enemy);
beforeEach(()=>{
  wipeDisk();
  saveStore.data=newSave();
  saveStore.data.remains={gold:120,depth:200,face:'saw'};
  recordLook('saw',200);
  sim=new GameSimulation();
  sim.startRun('wake');
  sim.checkpointPhase='none';
  sim.mode='playing';
  sim.stats=rpg.getStats();
  pr=sim.lump!.prop={type:'remains',x:370,y:400,broken:false,fuse:0,lit:false,plat:null};
  sim.worldProps=[pr];
  sim.enemies=[foe(470),foe(570),Object.assign(foe(390),{isHoloDummy:true})];
  sim.projectiles=[390,410,590].map(x=>({x,y:400,vx:-330,vy:0,r:5,dmg:2,color:'#ff0000',life:.35,kind:'pellet',fromPlayer:x===410,bounces:0}));
  Object.assign(sim.player,{x:245,y:400,onGround:false});
});

it('catches a crossing between frames once, spares friendly shots, distant enemies and dummies',()=>{
  saveStore.data.stuntTarget='wake';
  dash(sim,sim.stats,1,0);
  sim.player.x=490;
  sweepLump(sim,245,400);
  sweepLump(sim,245,400);
  takeLump(sim,pr);
  expect(sim.stuntLog.wake).toMatchObject({target:true,count:1});
  expect(saveStore.data.stuntTarget).toBeUndefined();
  expect(saveStore.data.gold).toBe(120);
  expect(saveStore.data.reunions).toEqual({saw:1});
  expect(sim.enemies.map(e=>e.hp)).toEqual([500-2*sim.stats.stompDmg,500,500]);
  expect(sim.projectiles.map(p=>p.x)).toEqual([410,590]);
});

it('sweeps the instant blink even though no dash timer is running',()=>{
  sim.stats.sw.thrusterMode='blink';
  sim.stats.dashSpeed=1550;
  dash(sim,sim.stats,1,0);
  expect(sim.player.x).toBeGreaterThan(370);
  sweepLump(sim,245,400);
  expect(sim.stuntLog.wake?.count).toBe(1);
});

it('never upgrades a rope reel, a near miss or a later pickup into a dash',()=>{
  sim.player.dashTimer=.05;
  sweepLump(sim,450,400);
  expect(pr.broken).toBe(false);
  sim.player.y=510;
  dash(sim,sim.stats,1,0);
  sim.player.x=490;sim.player.dashTimer=0;
  sweepLump(sim,245,510);
  expect(pr.broken).toBe(false);
  sim.player.y=400;
  sweepLump(sim,245,400);
  takeLump(sim,pr);
  expect(sim.stuntLog.wake).toBeUndefined();
  expect(sim.enemies[0].hp).toBe(500);
  expect(saveStore.data.gold).toBe(120);
});
