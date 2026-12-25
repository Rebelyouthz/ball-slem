import { wipeDisk } from '../tools/balance/browser';
import { beforeEach,expect,it } from 'vitest';
import { GameSimulation } from '../src/game/GameSimulation';
import { newSave,saveStore } from '../src/rpg/SaveStore';
import { chosen } from '../src/rpg/Letters';
import { homeJump,schedule,targets } from '../src/game/home/Festival';
import { BOARD_X,CRATE_X,TANK_X } from '../src/game/home/Layout';
import { TRICKS } from '../src/game/Tricks';

let sim:GameSimulation;
beforeEach(()=>{
  wipeDisk();
  saveStore.data=newSave();
  saveStore.data.story.decisions={tale_light:{pick:1,progress:0},tale_party:{pick:0,progress:0}};
  sim=new GameSimulation();
  sim.goHome();
});

function hop(x:number) {
  sim.player.x=x+sim.home!.left;
  homeJump(sim,sim.home!);
}

it('keeps the bulb through a reload and fits it only by the lift',()=>{
  schedule('tale_light');
  hop(CRATE_X);
  expect(saveStore.data.story.stage?.bulb).toBe(false);
  hop(TANK_X);
  saveStore.data=newSave();saveStore.load();
  expect(targets()[0].x).toBe(CRATE_X);
  hop(CRATE_X);
  expect(chosen('tale_light')?.complete).toBe(true);
  expect(saveStore.data.story.stage?.lamp).toBe(true);
  expect(targets()).toEqual([]);
});
it('lights three different houses in any order and performs the favourite without paying again',()=>{
  const d=saveStore.data;
  d.settlement={clinic:1,pods:1,mast:1};
  d.tricks[TRICKS[3].id]=11;
  schedule('tale_party');
  const spots=targets();
  expect(spots).toHaveLength(3);
  for (const i of [1,1,2,0])hop(spots[i].x);
  expect(d.story.stage?.lit).toHaveLength(3);
  expect(targets()[0].x).toBe(BOARD_X);
  const gold=d.gold,score=sim.score;
  hop(BOARD_X);
  expect(sim.tricks.current?.id).toBe(TRICKS[3].id);
  expect(d.story.stage?.encore).toBe(TRICKS[3].id);
  expect(chosen('tale_party')?.complete).toBe(true);
  expect(d.tricks[TRICKS[3].id]).toBe(11);
  expect(sim.score).toBe(score);
  expect(d.gold).toBe(gold);
});
