import { wipeDisk } from '../tools/balance/browser';
import { beforeEach,expect,it,vi } from 'vitest';
import { GameSimulation } from '../src/game/GameSimulation';
import { newSave,saveStore } from '../src/rpg/SaveStore';
import { buildRoom } from '../src/game/rooms/Rooms';
import { startPassage,updatePassage,slide } from '../src/game/side/Run';
import { sfx } from '../src/audio/AudioEngine';
import { BEAT,playScene,ROOT_DROP } from '../src/game/side/Scene';
import { beatLift } from '../src/game/dive/Heartbeat';
import { bookScene,bookedScene,type Scene } from '../src/rpg/Scenes';
import { chosen } from '../src/rpg/Letters';

let sim:GameSimulation;
beforeEach(()=>{
  wipeDisk();
  saveStore.data=newSave();
  sim=new GameSimulation();
  sim.startRun('stage');
  sim.storyAt=Infinity;
  sim.rooms.nextAt=0;
  sim.nextCheckpointDepth=1000;
  sim.passage=null;
});

function enter(id:Scene,pick:0|1=0){
  saveStore.data.story.decisions={[id]:{pick,progress:0}};
  bookScene(id);
  buildRoom(sim,1200);
  const door=sim.rooms.doors.at(-1)!;
  expect(door.scene).toBe(id);
  startPassage(sim,door,'in');
  updatePassage(sim,.4);
  return sim.side!;
}

it('registers landings once per root, including after scrolling backwards',()=>{
  const t=enter('tale_weight');
  const p=sim.player;
  const gold=saveStore.data.gold;
  for(const x of [986,696,696,406]){
    slide(sim,t,x-260-t.gone);
    p.x=260;p.y=t.floor-p.r;
    p.onGround=false;playScene(sim,t,.1);
    p.onGround=true;playScene(sim,t,.1);
  }
  expect(t.scene?.hits).toEqual([2,1,0]);
  expect(t.scene?.done).toBe(true);
  expect(bookedScene()).toBeUndefined();
  saveStore.load();
  expect(saveStore.data.story.stage?.finished?.tale_weight).toBe(true);
  expect(chosen('tale_weight')?.complete).toBe(true);
  expect(saveStore.data.gold).toBe(gold);
});
for (const pick of [0,1] as const) it('sounds each weight impact once, even after the last landing '+pick,()=>{
  const t=enter('tale_weight',pick);
  const sound=vi.spyOn(sfx,pick?'playRune':'playSquish');
  try {
    for(const x of [986,696,696,406]){
      slide(sim,t,x-260-t.gone);
      Object.assign(sim.player,{x:260,y:t.floor-sim.player.r,onGround:false});
      playScene(sim,t,.03);
      sim.player.onGround=true;
      playScene(sim,t,.03);
    }
    expect(t.scene?.hits).toEqual([2,1,0]);
    expect(t.scene?.done).toBe(true);
    expect(sound).not.toHaveBeenCalled();
    playScene(sim,t,ROOT_DROP+.1);
    expect(sound).toHaveBeenCalledTimes(3);
    playScene(sim,t,2);
    expect(sound).toHaveBeenCalledTimes(3);
  } finally { sound.mockRestore(); }
});
it('requires a continuous nap on the ice',()=>{
  const t=enter('tale_echo',1);
  Object.assign(sim.player,{x:652,y:t.floor-sim.player.r,onGround:true,vx:0});
  playScene(sim,t,1.3);
  sim.player.vx=50;playScene(sim,t,.2);
  sim.player.vx=0;playScene(sim,t,.6);
  expect(t.scene?.done).toBe(false);
  playScene(sim,t,1.1);
  expect(t.scene?.done).toBe(true);
});
for (const pick of [0,1] as const) it('alternates with Nova and counts each beat only once '+pick,()=>{
  const t=enter('tale_answer',pick);
  const s=t.scene!;
  for(const beat of [pick+1,pick+3]){
    s.clock=beat*BEAT-.15;
    expect(beatLift(sim)).toBe(1);
    s.clock+=.1;
    expect(beatLift(sim)).toBe(1.17);
    expect(beatLift(sim)).toBe(1);
    s.clock+=BEAT;
    expect(beatLift(sim)).toBe(1);
    playScene(sim,t,.1);
  }
  expect(s.done).toBe(true);
});
it('cancels the booking, keeps it out of the daily run and makes a missed door retryable',()=>{
  saveStore.data.story.decisions={tale_echo:{pick:1,progress:0}};
  bookScene('tale_echo');bookScene('tale_echo');
  expect(bookedScene()).toBeUndefined();
  bookScene('tale_echo');
  sim.isDailyRun=true;
  sim.rooms.bag=['door'];
  buildRoom(sim,1200);
  expect(sim.rooms.doors.at(-1)?.scene).toBeUndefined();
  expect(bookedScene()).toBe('tale_echo');
});

import { catchable,deliver,deliveries,trolley } from '../src/game/side/Freight';
import { findAnchor,throwRope } from '../src/game/dive/Rope';
import { goHome } from '../src/game/home/Home';

it('fishes for Nova first, preserves the haul across camera movement and then activates the other box',()=>{
  const t=enter('tale_receipt',1);
  const s=t.scene!;
  sim.player.y=t.floor-20;
  sim.player.x=trolley(s,0).x;
  expect(catchable(sim,t)).toBeUndefined();
  for(const index of [1,0]){
    const x=trolley(s,index).x;
    slide(sim,t,x-t.gone-300);
    sim.player.x=300;
    expect(catchable(sim,t)?.index).toBe(index);
    expect(findAnchor(sim)).toBe(true);
    throwRope(sim,sim.stats);
    slide(sim,t,-75);
    playScene(sim,t,.19);
    expect(catchable(sim,t)).toBeUndefined();
    playScene(sim,t,.24);
    expect(s.hits.at(-1)).toBe(index);
  }
  expect(s.done).toBe(true);
});
for (const pick of [0,1] as const) it('keeps the parcel after a reload and delivers it to the correct address once '+pick,()=>{
  const t=enter('tale_parcel',pick);
  sim.player.x=695;sim.player.y=t.floor-25;
  throwRope(sim,sim.stats);
  playScene(sim,t,.5);
  saveStore.data=newSave();saveStore.load();
  expect(saveStore.data.story.stage?.parcel).toBe(pick);
  goHome(sim);sim.player.onGround=true;
  expect(deliver(sim,deliveries[1-pick])).toBeUndefined();
  expect(deliver(sim,deliveries[pick])).toBeTruthy();
  expect(deliver(sim,deliveries[pick])).toBeUndefined();
  expect(saveStore.data.story.stage?.parcel).toBeUndefined();
  expect(saveStore.data.story.stage?.delivered).toBe(pick);
});

it('throws one boot away from the last landing even if the player doubles back',()=>{
  const t=enter('tale_echo');
  const p=sim.player;
  for(const at of [808,426]) {
    slide(sim,t,at-280-t.gone);
    Object.assign(p,{x:300,y:t.floor-p.r,onGround:false});
    playScene(sim,t,.03);
    p.onGround=true;
    playScene(sim,t,.03);
  }
  expect(t.scene?.echo).toEqual({x:426,dir:-1});
  const result=t.scene?.finishedAt;
  slide(sim,t,60);
  playScene(sim,t,1.4);
  expect(t.scene?.finishedAt).toBe(result);
  expect(t.scene?.echo).toEqual({x:426,dir:-1});
  expect(chosen('tale_echo')?.complete).toBe(true);
});

it('tucks Vex in at the actual nap spot and leaves the quilt behind on jump',()=>{
  const t=enter('tale_echo',1);
  const p=sim.player;
  slide(sim,t,300);
  Object.assign(p,{x:430,y:t.floor-p.r,onGround:true,vx:0});
  playScene(sim,t,1.7);
  expect(t.scene?.echo?.x).toBe(730);
  slide(sim,t,75);
  p.x=355;
  playScene(sim,t,.1);
  expect(t.scene?.echo?.left).toBeUndefined();
  p.mood=null;
  playScene(sim,t,2);
  expect(p.mood).toBe('doze');
  p.onGround=false;playScene(sim,t,.1);
  expect(p.mood).toBe('wow');
  const left=t.scene?.echo?.left;
  expect(left).toBe(t.scene?.clock);
  p.onGround=true;playScene(sim,t,2);
  expect(t.scene?.echo?.left).toBe(left);
});

it.each([
  [0,'New scene · +1 profile point'],
  [2,'New frame · Director’s Cut · +1 profile point'],
  [5,'Gold reel · +1 profile point'],
  [6,'Scene complete · Letters from the Rim'],
] as const)('announces the scene reward after %i earlier clears',(n,message)=>{
  const ids=['tale_lift','tale_receipt','tale_parcel','tale_answer','tale_weight','tale_echo'];
  saveStore.data.story.stage={finished:Object.fromEntries(ids.slice(0,n).map(id=>[id,true]))};
  const t=enter('tale_echo',1);
  Object.assign(sim.player,{x:652,y:t.floor-sim.player.r,onGround:true,vx:0});
  playScene(sim,t,1.8);
  expect(t.scene?.done).toBe(true);
  expect(sim.mail).toBe(message);
});
