import { day, goals } from '../src/rpg/Profile';
import { awardStunt, stompStunts, trackStunt } from '../src/game/dive/Stunts';
import { wipeDisk } from '../tools/balance/browser';
import { beforeEach,expect,it } from 'vitest';
import { GameSimulation } from '../src/game/GameSimulation';
import { newSave,saveStore } from '../src/rpg/SaveStore';
import { rpg } from '../src/rpg/Progression';
import { slimeware } from '../src/slimeware/SlimewareSystem';
import type { Enemy } from '../src/world/Entities';
import { swing } from '../src/game/dive/Rope';
import { flingTeeth, updateTeeth } from '../src/game/dive/Chatterbox';

let sim:GameSimulation;
beforeEach(()=>{
  wipeDisk();
  saveStore.data=newSave();
  slimeware.loadPersistentState(saveStore.data);
  sim=new GameSimulation();
  sim.startRun('parts');
  sim.checkpointPhase='none';
  sim.enemies=[];sim.worldProps=[];sim.gears=[];
});

function setup(mk=1) {
  slimeware.equipped.wetware='wet_chatter';
  slimeware.levels.wet_chatter=mk;
  sim.stats=rpg.getStats();
  Object.assign(sim.player,{x:420,y:400,onGround:false,grappleActive:true,grappleTimer:1,
    grappleX:300,grappleY:240,vx:560,vy:-420,lineLength:200,lineTarget:200});
  const e={type:'drone',x:620,y:400,hp:500,r:18} as Enemy;
  sim.enemies=[e];
  rpg.plasma=40;
  return e;
}

function advance(n:number) {
  for(let i=0;i<n;i++) updateTeeth(sim,1/120);
}

it.each([[1,.7,6],[3,.9,8],[5,1.1,10]])('bites only once on golden release then refunds on catch at MK %i',(mk,factor,gain)=>{
  const e=setup(mk);
  swing(sim,1/120,sim.stats,0);
  expect(sim.gear.jaw?.target).toBe(e);
  advance(26);
  expect(e.hp).toBeCloseTo(500-sim.stats.stompDmg*factor);
  expect(rpg.plasma).toBe(40);
  advance(120);
  expect(e.hp).toBeCloseTo(500-sim.stats.stompDmg*factor);
  expect(sim.gear.jaw).toBeUndefined();
  expect(rpg.plasma).toBe(40+gain);
});

it('needs a perfect swing and the right implant',()=>{
  setup();
  sim.player.vx=sim.player.vy=0;
  swing(sim,1/120,sim.stats,0);
  expect(sim.gear.jaw).toBeUndefined();
  sim.stats.sw.wetwareKind='none';
  flingTeeth(sim);
  expect(sim.gear.jaw).toBeUndefined();
});

it('ignores a dummy, Gripper, distant enemies and competitive runs',()=>{
  const e=setup();
  sim.enemies=[{...e,isHoloDummy:true},{...e,type:'gripen'},{...e,x:741}];
  flingTeeth(sim);
  expect(sim.gear.jaw).toBeUndefined();
  sim.enemies.push(e);
  sim.isDailyRun=true;
  flingTeeth(sim);
  expect(sim.gear.jaw).toBeUndefined();
});

it('drops vanished targets and cannot hit across side room transitions',()=>{
  const e=setup();
  flingTeeth(sim);
  sim.enemies=[];
  advance(2);
  expect(sim.gear.jaw).toBeUndefined();
  sim.enemies=[e];
  flingTeeth(sim);
  sim.side={} as NonNullable<GameSimulation['side']>;
  advance(60);
  expect(e.hp).toBe(500);
  expect(rpg.plasma).toBe(40);
  expect(sim.gear.jaw).toBeUndefined();
});

it('expires without a refund if the player misses the catch',()=>{
  const e=setup();
  flingTeeth(sim);
  advance(26);
  expect(e.hp).toBeLessThan(500);
  sim.player.y+=900;
  advance(130);
  expect(rpg.plasma).toBe(40);
  expect(sim.gear.jaw).toBeUndefined();
});

it('grants the blueprint once from Dental floss, even without tracking',()=>{
  const e=setup();
  const air=sim.tricks.flight;
  Object.assign(air,{hooked:e,hookUntil:sim.time+1});
  stompStunts(sim,e,e.x,e.y);
  expect(slimeware.hasBlueprint('wet_chatter')).toBe(true);
  awardStunt(sim,'hook',0,0);
  expect(rpg.runBlueprintsFound.filter(name=>name===slimeware.getImplant('wet_chatter').name)).toHaveLength(1);
});

it('recognizes Dental floss from an earlier save without charging or auto-equipping',()=>{
  const old=newSave();
  old.stunts={hook:2};
  slimeware.loadPersistentState(old);
  expect(slimeware.hasBlueprint('wet_chatter')).toBe(true);
  expect(slimeware.unlocked.has('wet_chatter')).toBe(false);
  expect(slimeware.equipped.wetware).toBe('wet_none');
  slimeware.loadPersistentState(newSave());
  expect(slimeware.hasBlueprint('wet_chatter')).toBe(false);
});

it('does not grant a blueprint in daily play',()=>{
  sim.isDailyRun=true;
  awardStunt(sim,'hook',0,0);
  expect(slimeware.hasBlueprint('wet_chatter')).toBe(false);
});

it('only awards Open Wide on an uninterrupted airborne catch, even with full plasma',()=>{
  setup();
  trackStunt('grin');
  swing(sim,1/120,sim.stats,0);
  advance(26);
  sim.tricks.endFlight();
  advance(100);
  expect(saveStore.data.stuntTarget).toBe('grin');
  setup();
  rpg.plasma=rpg.maxPlasma;
  swing(sim,1/120,sim.stats,0);
  advance(100);
  expect(sim.player.mood).toBe('cheeky');
  expect(saveStore.data.stuntTarget).toBeUndefined();
  expect(saveStore.data.stunts?.grin).toBe(1);
});

it('completes Return to Sender on the catch even with full plasma',()=>{
  setup();
  saveStore.data.equippedImplants.wetware='wet_chatter';
  day().slots[1]=4;
  rpg.addPlasma(999);
  const full=rpg.plasma;
  flingTeeth(sim);
  advance(26);
  expect(goals()[1].done).toBe(false);
  expect(sim.gear.jaw?.bittenAt).toBeDefined();
  advance(120);
  expect(goals()[1]).toMatchObject({event:'chatter',done:true});
  expect(rpg.plasma).toBe(full);
});
