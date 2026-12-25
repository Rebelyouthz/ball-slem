import { cueWindow } from '../src/game/home/Window';
import { CRATE_X } from '../src/game/home/Layout';
import { rpg } from '../src/rpg/Progression';
import { wipeDisk } from '../tools/balance/browser';
import { beforeEach, expect, it } from 'vitest';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { countGoal, day, goals, swapGoal } from '../src/rpg/Profile';
import { GameSimulation } from '../src/game/GameSimulation';
import { headBounce } from '../src/game/dive/HeadBounce';
import { rideHijacked,parry } from '../src/game/dive/Abilities';
import { throwRope } from '../src/game/dive/Rope';

beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
});

function unlock() {
  const d = saveStore.data;
  d.runsPlayed = 3;
  d.bestDepth = 250;
  d.equippedImplants.wetware = 'wet_parasite';
  d.settlement = { clinic: 1 };
}

it('only deals or swaps in jobs that can be performed', () => {
  for (const ready of [false, true]) {
    const seen = new Set<string>();
    for (let i = 0; i < 15; i++) {
      saveStore.data = newSave();
      if (ready) unlock();
      const board = day(new Date(2027, 0, i+1));
      goals(board).forEach(j => seen.add(j.event));
      expect(swapGoal(i % 3)).toBe(true);
      goals(board).forEach(j => seen.add(j.event));
    }
    for (const id of ['visit','escape','hats']) expect(seen.has(id)).toBe(ready);
  }
});

it('keeps older slots, replaces an unequipped job for free and keeps completed jobs', () => {
  const board = day();
  board.slots = [2, 1, 0];
  expect(goals().map(g => g.event)).toEqual(['trick','rope','chat']);
  unlock();
  board.slots = [3, 3, 2];
  saveStore.data.equippedImplants.wetware = 'wet_none';
  expect(goals().map(g => g.event)).toEqual(['hats','chest','visit']);
  expect(board.changed).toBe(false);
  unlock();
  board.slots[1] = 3;
  countGoal('escape');
  saveStore.data.equippedImplants.wetware = 'wet_none';
  expect(countGoal('visit')).toBe(true);
  expect(goals()[1]).toMatchObject({event:'escape', done:true});
  countGoal('hats');
  expect(saveStore.data.badges).toBe(1);
});

it('requires three distinct contacts in one flight and a real post-hijack anchor', () => {
  const sim = new GameSimulation();
  sim.startRun('errands');
  sim.checkpointPhase = 'none';
  unlock();
  day().slots=[3,3,2];
  const hit = (target: object) => headBounce(sim, sim.stats, {target, x:240,y:455,r:18,spring:1});
  const first = {};
  hit(first); hit(first); hit({});
  expect(goals()[0].done).toBe(false);
  hit({});
  expect(goals()[0].done).toBe(true);
  Object.assign(sim.player, { x:280, y:440, hijackTimer:.004, hijackFireCd:1 });
  sim.lanterns = []; sim.platforms = []; sim.enemies = [];
  rideHijacked(sim, 1/120, sim.stats);
  throwRope(sim, sim.stats);
  expect(goals()[1].done).toBe(false);
  sim.lanterns.push({ax:310, ay:282, angle:0, len:12, angVel:0, color:'#ffffff'});
  throwRope(sim, sim.stats);
  expect(sim.player.grappleActive).toBe(true);
  expect(goals()[1].done).toBe(true);
  expect(saveStore.data.badges).toBe(1);
});

it('unlocks new jobs separately and preserves finished wetware jobs',()=>{
  day().slots=[4,4,3];
  expect(goals().map(g=>g.event)).toEqual(['jump','chest','chat']);
  const d=saveStore.data;
  d.bestDepth=60;
  d.stunts={train:1};
  d.equippedImplants.wetware='wet_chatter';
  day().slots=[4,4,3];
  expect(goals().map(g=>g.event)).toEqual(['lantern','chatter','night']);
  d.equippedImplants.wetware='wet_none';
  expect(goals()[1].event).toBe('chest');
  expect(day().changed).toBe(false);
  d.equippedImplants.wetware='wet_chatter';
  day().slots[1]=4;
  countGoal('chatter');
  d.equippedImplants.wetware='wet_none';
  expect(goals()[1]).toMatchObject({event:'chatter',done:true});
});

it('offers the three new jobs only after their prerequisites',()=>{
  day().slots=[5,5,4];
  expect(goals().map(g=>g.event)).toEqual(['jump','chest','chat']);
  saveStore.data.bestDepth=119;
  saveStore.data.story.decisions={tale_light:{pick:1,progress:4}};
  day().slots=[5,5,4];
  expect(goals().map(g=>g.event)).toEqual(['slam','chest','chat']);
  saveStore.data.bestDepth=120;
  saveStore.data.story.decisions.tale_light.progress=5;
  day().slots=[5,5,4];
  expect(goals().map(g=>g.event)).toEqual(['slam','parry','window']);
});

it('pays one full shift on the final task even across a reload and keeps the badge separate',()=>{
  const d=saveStore.data;
  d.bestDepth=325;
  d.story.decisions={tale_light:{pick:0,progress:1}};
  const before=d.coreShards;
  day().slots=[5,5,4];
  countGoal('slam');countGoal('slam');
  const sim=new GameSimulation();
  sim.startRun('shift');
  sim.checkpointPhase='none';
  sim.mode='playing';
  sim.projectiles=[];
  rpg.plasma=100;
  parry(sim,sim.stats);
  expect(goals()[1].count).toBe(0);
  const {x,y}=sim.player;
  sim.projectiles.push({x,y,vx:50,vy:0,r:4,dmg:8,fromPlayer:false,kind:'pellet',color:'#fff',life:.8,bounces:0});
  sim.isDailyRun=true;
  parry(sim,sim.stats);
  expect(goals()[1].count).toBe(0);
  sim.isDailyRun=false;
  sim.projectiles[0].fromPlayer=false;
  parry(sim,sim.stats);
  expect(d.badges).toBe(1);
  expect(d.coreShards).toBe(before);
  saveStore.data=newSave();saveStore.load();
  sim.goHome();
  sim.player.x=sim.home!.left+CRATE_X;
  cueWindow(sim);
  expect(day().paid).toBe(true);
  saveStore.data=newSave();saveStore.load();
  countGoal('window');countGoal('parry');
  expect(saveStore.data.coreShards).toBe(before+3);
  expect(saveStore.data.badges).toBe(1);
  expect(saveStore.data.fullShifts).toBe(1);
  const tomorrow=new Date();
  tomorrow.setDate(tomorrow.getDate()+1);
  expect(day(tomorrow).paid).toBeFalsy();
});

it('credits an existing completed board on upgrade exactly once',()=>{
  const before=saveStore.data.coreShards;
  Object.assign(day(),{slots:[0,0,0],counts:[8,2,1],earned:true});
  expect(day().paid).toBe(true);
  saveStore.data=newSave();saveStore.load();
  goals();
  expect(saveStore.data.fullShifts).toBe(1);
  expect(saveStore.data.coreShards).toBe(before+3);
});
