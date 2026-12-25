import { wipeDisk } from '../tools/balance/browser';
import { beforeEach,expect,it } from 'vitest';
import { GameSimulation } from '../src/game/GameSimulation';
import { newSave,saveStore } from '../src/rpg/SaveStore';
import { rpg } from '../src/rpg/Progression';
import { dash,parry } from '../src/game/dive/Abilities';
import { updateProjectilesAndPickups } from '../src/game/dive/Projectiles';
import { saveCheckpointSuspend,resumeSuspendedRun } from '../src/game/dive/Checkpoints';
import type { Enemy } from '../src/world/Entities';
import { equipFrame } from '../src/rpg/Profile';

let sim:GameSimulation;
beforeEach(()=>{
  wipeDisk();
  saveStore.data=newSave();
  sim=new GameSimulation();
  sim.startRun('coin');
  sim.checkpointPhase='none';
  sim.mode='playing';
  sim.enemies=[];sim.projectiles=[];sim.worldProps=[];sim.pickups=[];
  rpg.unlockedSkills=new Set(['v1','v2','v8','k1','k11']);
  sim.stats=rpg.getStats();
  Object.assign(sim.player,{x:380,y:400,onGround:false,invulnTimer:0});
});
function step(n=1) {
  for(let i=0;i<n;i++){
    sim.time+=1/120;
    updateProjectilesAndPickups(sim,1/120,1/120,sim.stats);
  }
}
function coins(n:number,dx=0){
  for(let i=0;i<n;i++)sim.pickups.push({x:380+dx,y:400,kind:'gold',anim:0});
  step();
}
function load(n=3) {
  dash(sim,sim.stats,1,0);
  coins(n);
  sim.player.invulnTimer=0;
}
function shot(dx=20){
  sim.projectiles.push({x:380+dx,y:400,vx:-330,vy:0,r:5,dmg:2,color:'#ff0000',life:.35,kind:'pellet',fromPlayer:false,bounces:0});
}
it('charges only from dash coins, including a late arrival, and never spends gold',()=>{
  coins(2);
  expect(sim.mutations.toll).toBe(0);
  const gold=rpg.runGoldEarned;
  dash(sim,sim.stats,1,0);
  sim.time+=.68;
  coins(2,88);
  expect(sim.mutations.toll).toBe(0);
  step(40);
  expect(sim.mutations.toll).toBe(2);
  expect(rpg.runGoldEarned).toBe(gold*2);
  coins(1);
  expect(sim.mutations.toll).toBe(2);
});
it('returns exactly one shot per full guard, with no parry credit',()=>{
  load(5);
  expect(sim.mutations.toll).toBe(3);
  const hp=rpg.hp, gold=rpg.runGoldEarned;
  shot();step();
  expect(sim.projectiles[0]).toMatchObject({fromPlayer:true,dmg:sim.stats.weaponDmg});
  expect(sim.projectiles[0].reflected).toBeFalsy();
  expect(sim.projectiles[0].vx).toBeGreaterThan(0);
  expect(rpg.hp).toBe(hp);
  expect(sim.mutations.toll).toBe(0);
  expect(sim.mutations.pairHits.toll).toBe(1);
  expect(rpg.runGoldEarned).toBe(gold);
  expect(equipFrame('toll')).toBe(true);
  const e={x:489,y:400,r:14,hp:500,type:'bat'} as Enemy;
  sim.enemies=[e];step(25);
  expect(e.hp).toBeCloseTo(500-sim.stats.weaponDmg);
  shot();step();
  expect(rpg.hp).toBeLessThan(hp);
});
it('keeps the guard through invulnerability, manual parries and ice bounces',()=>{
  load();
  sim.player.invulnTimer=.18;
  shot();step();
  sim.player.invulnTimer=0;
  shot(50);rpg.plasma=100;
  parry(sim,sim.stats);
  expect(sim.projectiles[0].reflected).toBe(true);
  sim.projectiles=[];
  shot();
  sim.projectiles[0].kind='cryo';
  sim.player.vy=160;
  step();
  expect(sim.mutations.toll).toBe(3);
  expect(saveStore.data.pairs?.toll).toBeFalsy();
});
it('restores partial charge across an outpost and clears it on a fresh dive',()=>{
  load(2);sim.depth=240;saveCheckpointSuspend(sim);
  expect(resumeSuspendedRun(sim)).toBe(true);
  expect(sim.mutations.toll).toBe(2);
  sim.startRun('another');
  expect(sim.mutations.toll).toBe(0);
});
it('rejects daily runs, partial builds and non-gold pickups',()=>{
  sim.isDailyRun=true;
  load();sim.isDailyRun=false;
  sim.pickups=[{kind:'gem',x:380,y:400,anim:0}];step();
  rpg.unlockedSkills.delete('v8');
  load();
  expect(sim.mutations.toll).toBe(0);
});
