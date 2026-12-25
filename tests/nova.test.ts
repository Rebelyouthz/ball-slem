import { wipeDisk } from '../tools/balance/browser';
import { beforeEach,expect,it } from 'vitest';
import { GameSimulation } from '../src/game/GameSimulation';
import { newSave,saveStore } from '../src/rpg/SaveStore';
import { buildRoom } from '../src/game/rooms/Rooms';
import { startPassage,updatePassage } from '../src/game/side/Run';
import { balloon,playTake,stop } from '../src/game/side/Nova';
import { nextFilm,requestFilm } from '../src/rpg/Nova';

let sim:GameSimulation;
beforeEach(()=>{
  wipeDisk();
  saveStore.data=newSave();
  sim=new GameSimulation();
  sim.startRun('cinema');
  sim.storyAt=Infinity;
  sim.rooms.nextAt=0;
  sim.nextCheckpointDepth=1000;
  sim.passage=null;
  saveStore.data.story.decisions={tale_twins:{pick:0,progress:0}};
});

function enter(){
  buildRoom(sim,1200);
  const door=sim.rooms.doors.at(-1)!;
  expect(door.film).toBe(nextFilm());
  startPassage(sim,door,'in');
  updatePassage(sim,.4);
  return sim.side!;
}
it('plays a safe take, saves the film and accepts a replay without farming currency',()=>{
  const t=enter();
  const gold=saveStore.data.gold;
  expect(t.calm).toBe(true);
  expect(sim.worldProps).toHaveLength(0);
  expect(nextFilm()).toBe(0);
  Object.assign(sim.player,{x:balloon,vy:90,y:t.floor-105});
  playTake(sim,t);
  expect(sim.player.vy).toBeLessThan(0);
  expect(nextFilm()).toBeUndefined();
  saveStore.data=newSave();
  saveStore.load();
  expect(saveStore.data.story.cinema?.films[0]).toMatchObject({perfect:true,miss:false});
  expect(saveStore.data.gold).toBe(gold);
  requestFilm(1);
  expect(nextFilm()).toBe(1);
});
it('allows a swing to land on the emergency stop',()=>{
  requestFilm(1);
  const t=enter();
  Object.assign(sim.player,{x:650,y:t.roof+70,grappleActive:true});
  playTake(sim,t);
  Object.assign(sim.player,{x:stop,y:t.floor-20,grappleActive:false,onGround:true});
  playTake(sim,t);
  expect(saveStore.data.story.cinema?.films[1]?.miss).toBe(false);
});
it('leaves the daily tunnel selection alone',()=>{
  sim.isDailyRun=true;
  sim.rooms.bag=['door'];
  buildRoom(sim,1200);
  expect(sim.rooms.doors.at(-1)?.film).toBeUndefined();
  expect(nextFilm()).toBe(0);
});
