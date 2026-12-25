import { beforeEach,expect,it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { newSave,saveStore } from '../src/rpg/SaveStore';
import { GameSimulation } from '../src/game/GameSimulation';
import { headBounce } from '../src/game/dive/HeadBounce';
import { trackStunt } from '../src/game/dive/Stunts';

let sim:GameSimulation;
beforeEach(()=>{
  wipeDisk();
  saveStore.data=newSave();
  sim=new GameSimulation();
  sim.startRun('stunt');
  sim.checkpointPhase='none';
});
function bounce(target?:object, perfect=true) {
  Object.assign(sim.player,{vx:135,vy:890,jumpBuffer:perfect?sim.stats.timedWindow:0});
  return headBounce(sim,sim.stats,{target,x:320,y:480,r:19,spring:1}).grade;
}
it('crowns two different perfect heads once per flight and respects a tracked goal',()=>{
  trackStunt('crown');
  const boss={};
  expect(bounce(boss)).toBe(3);
  bounce(boss);
  expect(sim.stuntLog.crown).toBeUndefined();
  sim.time=3;
  bounce({});
  expect(sim.tricks.crownAt).toBe(3);
  expect(sim.stuntLog.crown).toMatchObject({count:1,target:true,points:1});
  expect(saveStore.data.stuntTarget).toBeUndefined();
  bounce({});bounce({});
  expect(saveStore.data.stunts?.crown).toBe(1);
  sim.tricks.endFlight();
  bounce({});bounce({});
  expect(sim.stuntLog.crown).toMatchObject({count:2,points:1});
  sim.tricks.reset();
  expect(sim.tricks.crownAt).toBe(-Infinity);
});
it.each(['ordinary','dummy','land','hurt','daily','lab'])('does not count a broken or ineligible pair (%s)',reason=>{
  if(reason==='daily')sim.isDailyRun=true;
  if(reason==='lab')sim.checkpointPhase='lab_intro';
  bounce({});
  if(reason==='ordinary')expect(bounce({},false)).not.toBe(3);
  if(reason==='dummy')bounce();
  if(reason==='land')sim.tricks.endFlight();
  if(reason==='hurt')sim.tricks.hurt();
  bounce({});
  expect(sim.stuntLog.crown).toBeUndefined();
  expect(sim.tricks.crownAt).toBe(-Infinity);
});
