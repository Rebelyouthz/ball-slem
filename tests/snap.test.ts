import { wipeDisk } from '../tools/balance/browser';
import { beforeEach,expect,it } from 'vitest';
import { GameSimulation } from '../src/game/GameSimulation';
import { newSave,saveStore } from '../src/rpg/SaveStore';
import { rpg } from '../src/rpg/Progression';
import { dash } from '../src/game/dive/Abilities';
import { swing } from '../src/game/dive/Rope';
import { fireSnap,primeSnap,updateSnaps } from '../src/game/dive/PairEffects';
import { saveCheckpointSuspend,resumeSuspendedRun } from '../src/game/dive/Checkpoints';
import type { Enemy } from '../src/world/Entities';
import { equipFrame,profile } from '../src/rpg/Profile';

let sim:GameSimulation;
const foe=(x:number,y=400)=>({x,y,hp:500,r:16,type:'bat'} as Enemy);
beforeEach(()=>{
  wipeDisk();
  saveStore.data=newSave();
  sim=new GameSimulation();
  sim.startRun('snap');
  sim.checkpointPhase='none';
  sim.mode='playing';
  sim.platforms=[];sim.enemies=[];
  rpg.unlockedSkills=new Set(['b1','b10','k1','k6']);
  sim.stats=rpg.getStats();
  Object.assign(sim.player,{x:300,y:400,onGround:false,vx:490,vy:-490,grappleActive:true,
    grappleTimer:1,grappleX:200,grappleY:300,lineLength:142,lineTarget:142});
});

it('primes on a gold swing, consumes once on dash, and keeps the normal slug',()=>{
  swing(sim,1/120,sim.stats,0);
  expect(sim.mutations.snapUntil).toBe(sim.time+2);
  expect(sim.projectiles).toHaveLength(1);
  dash(sim,sim.stats,0,1);
  fireSnap(sim);
  expect(sim.mutations.snaps).toHaveLength(1);
  expect(sim.mutations.snaps[0].angle).toBeCloseTo(Math.PI/2);
  expect(sim.mutations.snapUntil).toBe(-1);
});

it.each([1/30,1/120,.5])('sweeps the first three distinct targets in order at step %f',dt=>{
  const enemies=[foe(585),foe(485),foe(412),foe(340)];
  const dummy=Object.assign(foe(356),{isHoloDummy:true});
  sim.enemies=[dummy,foe(360,435),...enemies];
  const before=profile().merit;
  primeSnap(sim);
  dash(sim,sim.stats,1,0);
  for(let t=0;t<.6;t+=dt)updateSnaps(sim,dt);
  expect(sim.mutations.pairHits.snap).toBe(3);
  expect(dummy.hp).toBe(500);
  expect(enemies[0].hp).toBe(500);
  for(const e of enemies.slice(1))expect(e.hp).toBeCloseTo(500-sim.stats.stompDmg*.75);
  expect(profile().merit).toBe(before+1);
  expect(equipFrame('snap')).toBe(true);
});

it('leaves the charge out of competitive dives and rejects late and incomplete combos',()=>{
  sim.isDailyRun=true;
  primeSnap(sim);
  sim.isDailyRun=false;
  expect(sim.mutations.snapUntil).toBe(-1);
  primeSnap(sim);sim.time+=2;fireSnap(sim);
  rpg.unlockedSkills.delete('k6');
  primeSnap(sim);fireSnap(sim);
  expect(sim.mutations.snaps).toHaveLength(0);
});

it('preserves only remaining charge at an outpost and discards a shot on a room change',()=>{
  primeSnap(sim);
  sim.time+=1.25;sim.depth=240;
  saveCheckpointSuspend(sim);
  expect(resumeSuspendedRun(sim)).toBe(true);
  expect(sim.mutations.snapUntil-sim.time).toBeCloseTo(.75);
  fireSnap(sim);
  expect(sim.mutations.snaps.length).toBe(1);
  sim.mutations.snaps[0].room={} as NonNullable<typeof sim.side>;
  updateSnaps(sim,1/120);
  expect(sim.mutations.snaps.length).toBe(0);
});
