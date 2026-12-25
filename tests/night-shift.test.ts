import { day, goals } from '../src/rpg/Profile';
import { wipeDisk } from '../tools/balance/browser';
import { beforeEach,expect,it } from 'vitest';
import { GameSimulation } from '../src/game/GameSimulation';
import { newSave,saveStore } from '../src/rpg/SaveStore';
import { goHome } from '../src/game/home/Home';
import { followWorker,greetWorker } from '../src/game/home/NightShift';
import { post } from '../src/game/dive/Letters';
import { chooseWorker,nightShift,shadowIndex,welcomed } from '../src/rpg/NightShift';
import { throwRope } from '../src/game/dive/Rope';

let sim:GameSimulation;
beforeEach(()=>{
  wipeDisk();
  saveStore.data=newSave();
  sim=new GameSimulation();
  goHome(sim);
});

function visit(i:number) {
  const h=sim.home!;
  h.awake+=2;
  sim.player.x=h.left+nightShift[i].lamp;
  post(sim,'jump');
}

it('needs a real Ghost Train hit and three unique visits in any order',()=>{
  visit(1);
  expect(welcomed()).toBe(0);
  saveStore.data.stunts={train:1};
  visit(2);visit(2);
  expect(welcomed()).toBe(1);
  visit(0);
  expect(chooseWorker('mint')).toBeUndefined();
  visit(1);
  expect(welcomed()).toBe(3);
  expect(chooseWorker('fake')).toBeUndefined();
  expect(chooseWorker('mint')?.name).toBe('Mint');
  saveStore.data=newSave();
  saveStore.load();
  expect(shadowIndex()).toBe(0);
  chooseWorker('pip');
  expect(shadowIndex()).toBe(1);
  chooseWorker('pip');
  expect(shadowIndex()).toBe(-1);
});

it('also welcomes by rope, without taking a passenger from a village lamp',()=>{
  saveStore.data.stunts={train:1};
  const h=sim.home!;
  Object.assign(sim.player,{x:h.left+1580,y:h.floor-70,facing:-1});
  throwRope(sim,sim.stats);
  expect(saveStore.data.nights).toEqual({pip:true});
  expect(sim.train.waiting).toBe(0);
  expect(sim.lanterns.some(l=>l.spent)).toBe(false);
  sim.startRun('shaft');
  greetWorker(sim);
  expect(welcomed()).toBe(1);
});

it('tracks village movement independently of the camera and dismisses cleanly',()=>{
  saveStore.data.stunts={train:1};
  visit(0);visit(1);visit(2);chooseWorker('wick');
  const h=sim.home!;
  followWorker(sim,1/120);
  const x=h.companion!.x;
  h.left-=93;
  sim.player.x-=93;
  followWorker(sim,1/120);
  expect(h.companion!.x).toBeCloseTo(x);
  chooseWorker('wick');
  followWorker(sim,1/120);
  expect(h.companion).toBeUndefined();
});

it('can earn the badge visiting an old friend without a second introduction',()=>{
  saveStore.data.stunts={train:1};
  day().slots=[0,0,0];
  visit(1);
  day().slots[2]=3;
  day().counts[0]=8;
  visit(1);visit(1);
  expect(goals()[2]).toMatchObject({event:'night',done:true});
  expect(saveStore.data.badges).toBe(1);
  expect(welcomed()).toBe(1);
});
