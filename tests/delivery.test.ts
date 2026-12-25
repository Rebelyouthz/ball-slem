import { beforeEach, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { GameSimulation } from '../src/game/GameSimulation';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { rpg } from '../src/rpg/Progression';
import { input } from '../src/input/InputManager';
import { throwRope } from '../src/game/dive/Rope';
import { hijack, updateEnemiesAndBoss } from '../src/game/dive/Enemies';
import { rideHijacked } from '../src/game/dive/Abilities';
import { deliveryX } from '../src/game/dive/Chains';
import { chunkDirector } from '../src/world/ChunkGenerator';

const keys = input as unknown as {justPressedFrame: Record<string,boolean>};
let sim: GameSimulation;
function enemy(x:number) {
  return chunkDirector.makeEnemy('beetle',x,400,0,'standard',null,sim.rng);
}

beforeEach(()=>{
  wipeDisk();
  saveStore.data=newSave();
  saveStore.data.selectedClass='myco';
  sim=new GameSimulation();
  sim.startRun('courier');
  sim.checkpointPhase='none';
  sim.stats.sw.wetwareKind='parasite';
  sim.enemies=[];
  rpg.unlockedSkills.add('b7');
  Object.assign(sim.player,{x:300,y:400,facing:1});
  keys.justPressedFrame.jump=false;
});

it.each(['rope','dash'])('reserves the acid on %s and delivers it once at the crosshair',method=>{
  const host=enemy(300), near=enemy(350), far=enemy(deliveryX(300,1));
  sim.enemies=[host,near,far];
  if(method==='rope')throwRope(sim,sim.stats);
  else {
    sim.player.dashTimer=.1;
    updateEnemiesAndBoss(sim,1/120,1/120,sim.stats);
  }
  expect(sim.chains.acidHeld).toBe(true);
  expect(near.hp).toBe(near.maxHp);
  expect(host.dead).toBe(true);
  Object.assign(sim.player,{hijackTimer:.455,hijackFireCd:1});
  keys.justPressedFrame.jump=true;
  rideHijacked(sim,.01,sim.stats);
  expect(sim.player.hijackTimer).toBe(0);
  expect(sim.chains.acidHeld).toBe(false);
  sim.chains.update(sim,.63);
  expect(far.hp).toBe(far.maxHp);
  sim.chains.update(sim,.03);
  sim.chains.update(sim,.7);
  expect(near.hp).toBe(near.maxHp);
  expect(far.hp).toBe(far.maxHp-18);
  expect(saveStore.data.wild?.organs).toBe(1);
});

it('returns a missed charge to the regular exit blast',()=>{
  const e=enemy(312);
  e.hp=500;
  sim.enemies=[enemy(300),e];
  throwRope(sim,sim.stats);
  sim.player.hijackTimer=.002;
  rideHijacked(sim,.01,sim.stats);
  expect(e.hp).toBe(500-160-18);
  expect(sim.chains.runner).toBeUndefined();
  expect(saveStore.data.wild).toBeUndefined();
});

it('rejects dummies, repeated possession and a courier crossing rooms',()=>{
  const dummy=enemy(300);
  dummy.isHoloDummy=true;
  expect(hijack(sim,dummy,'rope')).toBe(false);
  expect(hijack(sim,enemy(300),'dash')).toBe(true);
  expect(hijack(sim,enemy(300),'dash')).toBe(false);
  sim.chains.deliver(sim);
  sim.side={} as NonNullable<GameSimulation['side']>;
  sim.chains.update(sim,.01);
  expect(sim.chains.runner).toBeUndefined();
});
