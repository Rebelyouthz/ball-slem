import { beforeEach, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { GameSimulation } from '../src/game/GameSimulation';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { rpg } from '../src/rpg/Progression';
import { chunkDirector } from '../src/world/ChunkGenerator';

let sim: GameSimulation;
function target(x:number) {
  return chunkDirector.makeEnemy('beetle',x,400,0,'standard',null,sim.rng);
}

beforeEach(()=>{
  wipeDisk();
  saveStore.data=newSave();
  saveStore.data.selectedClass='chronozero';
  sim=new GameSimulation();
  sim.startRun('echo');
  sim.checkpointPhase='none';
  sim.enemies=[];
  rpg.unlockedSkills.add('k8');
  rpg.relics=['rel_chrono_re'];
  Object.assign(sim.player,{x:300,y:400,facing:1});
  sim.chains.shot={angle:0,power:100};
  sim.chains.arm(sim);
  sim.chains.dash(sim);
});

it.each([30,60,120])('uses the exact 0.7s delay at %i Hz, even after turning',fps=>{
  const c=sim.chains;
  c.shot={angle:Math.PI,power:1};
  for(let i=0;i<fps*.7;i++) c.update(sim,1/fps);
  expect(c.ghost?.x).toBeCloseTo(300);
  expect(c.ghost?.power).toBe(45);
  for(let i=0;i<fps*.2;i++) c.update(sim,1/fps);
  expect(c.ghost?.x).toBeCloseTo(460);
});

it('stops at the first contact even when a step spans both enemies',()=>{
  const a=target(385), b=target(640);
  sim.enemies=[b,a];
  sim.chains.update(sim,1.2);
  expect(a.hp).toBe(a.maxHp-45);
  expect(b.hp).toBe(b.maxHp);
  expect(sim.stuntLog.late).toBeUndefined();
  expect(sim.chains.ghost).toBeUndefined();
});

it('awards Late Fee only on a real long shot and leaves Overdrive alone',()=>{
  const e=target(610);
  sim.enemies=[e];
  saveStore.data.stuntTarget='late';
  const fever=rpg.fever;
  for(let i=0;i<140;i++) sim.chains.update(sim,1/120);
  expect(sim.stuntLog.late).toMatchObject({count:1,target:true,first:true});
  expect(rpg.fever).toBe(fever);
  expect(saveStore.data.stuntTarget).toBeUndefined();
  expect(sim.chains.armed).toBe(false);
});

it('cancels the echo without charging combo time across a door',()=>{
  sim.comboTimer=2;
  sim.side={} as NonNullable<GameSimulation['side']>;
  sim.chains.update(sim,.01);
  expect(sim.chains.ghost).toBeUndefined();
  expect(sim.comboTimer).toBe(2);
});
