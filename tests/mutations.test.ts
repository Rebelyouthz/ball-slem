import { wipeDisk } from '../tools/balance/browser';
import { beforeEach, expect, it } from 'vitest';
import { GameSimulation } from '../src/game/GameSimulation';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { rpg } from '../src/rpg/Progression';
import { fireEquippedCyberWeapon } from '../src/game/dive/Weapons';
import { grown, TRAITS } from '../src/rpg/Growth';
import type { Enemy } from '../src/world/Entities';

let sim:GameSimulation;
beforeEach(()=>{
  wipeDisk();
  saveStore.data=newSave();
  saveStore.data.growth.ranks={ear:10,drop:10,word:10,dry:10};
  sim=new GameSimulation();
  sim.startRun('cards');
});

it('limits resource gains by pool, time and dive',()=>{
  const m=sim.mutations, pool={};
  expect(TRAITS.length).toBe(23);
  expect(grown('word')).toBe(400);
  expect([m.water(pool),m.water(pool),m.water({})]).toEqual([10,0,10]);
  expect([m.cool(0),m.cool(.99),m.cool(1)]).toEqual([5,0,5]);
  rpg.plasma=1;
  expect([m.refund(10),m.refund(10)]).toEqual([20,0]);
  sim.startRun('new');
  expect(sim.mutations.reserve).toBe(true);
});

it('only grants one kick for each near miss',()=>{
  const m=sim.mutations, saw={};
  rpg.unlockedSkills.add('k9');
  m.graze(saw,1);
  expect(m.kick(1.59)).toBe(true);
  m.graze(saw,2);
  expect(m.kick(2.2)).toBe(false);
  m.graze({},3);
  expect(m.kick(3.61)).toBe(false);
});

it('does not consume an echo on a dry trigger or duplicate it with a clone',()=>{
  sim.mutations.echo=true;
  sim.player.aimAngle=0;
  sim.player.mitosisTimer=1;
  rpg.plasma=0;
  fireEquippedCyberWeapon(sim,sim.stats);
  expect(sim.mutations.echo).toBe(true);
  rpg.plasma=100;
  fireEquippedCyberWeapon(sim,sim.stats);
  fireEquippedCyberWeapon(sim,sim.stats);
  expect(sim.projectiles.filter(p=>p.vx<0)).toHaveLength(1);
  expect(sim.mutations.echo).toBe(false);
});

it('marks two safe heads and avoids saws',()=>{
  rpg.unlockedSkills.add('e9');
  const [a,b,c]=sim.enemies=[0,1,2].map(n=>({x:300+n*85,y:420+n*64,r:13} as Enemy));
  sim.gears=[];
  expect(sim.mutations.follow(sim,a)).toBe(1);
  expect(sim.mutations.follow(sim,b)).toBe(1.12);
  expect(sim.mutations.follow(sim,c)).toBe(1.12);
  expect(sim.mutations.eye).toBeUndefined();
  sim.gears=[{x:b.x,y:b.y,r:48} as typeof sim.gears[number]];
  sim.mutations.follow(sim,a);
  expect(sim.mutations.eye).toBeUndefined();
});

it('sheds one decoy per zone without healing',()=>{
  rpg.unlockedSkills.add('v9');
  rpg.hp=1;
  sim.mutations.shed(sim,rpg.maxHp);
  expect(sim.mutations.husk?.until).toBe(sim.time+2);
  sim.mutations.husk=undefined;
  sim.mutations.shed(sim,rpg.maxHp);
  expect(sim.mutations.husk).toBeUndefined();
  sim.zoneIdx++;
  sim.mutations.shed(sim,rpg.maxHp);
  expect(sim.mutations.husk).toBeDefined();
  expect(rpg.hp).toBe(1);
});
