import { wipeDisk } from '../tools/balance/browser';
import { beforeEach,expect,it,vi } from 'vitest';
import { GameSimulation } from '../src/game/GameSimulation';
import { newSave,saveStore } from '../src/rpg/SaveStore';
import { slimeware } from '../src/slimeware/SlimewareSystem';
import { sfx } from '../src/audio/AudioEngine';
import { killEnemy,finishEnemy,updateEnemiesAndBoss } from '../src/game/dive/Enemies';
import type { Enemy } from '../src/world/Entities';

let sim:GameSimulation;
let target:Enemy;
const dt=1/120;
beforeEach(()=>{
  wipeDisk();
  saveStore.data=newSave();
  slimeware.loadPersistentState(saveStore.data);
  sim=new GameSimulation();
  sim.startRun('finale');
  target={type:'crawler',x:500,y:400,baseY:400,vx:0,vy:0,r:20,hp:1,maxHp:1,plat:null,elite:'none',
    attackTimer:1,stateTimer:0,telegraphTimer:0,flippedTimer:0,hurtTimer:0,deadTimer:0,
    latched:false,hijacked:false,dead:false};
  sim.enemies=[target];
  Object.assign(sim.player,{x:500,y:370,vy:450});
});

it.each(['saw','press','bite','normal'] as const)('uses the lethal contact for %s and awards the kill only once',kind=>{
  const stats={...sim.stats,sw:{...sim.stats.sw}};
  if(kind==='saw')stats.sw.weaponKind='saw';
  if(kind==='press')sim.player.meteorSlamActive=true;
  if(kind==='bite')sim.player.jumpBuffer=.13;
  target.hp=.01;
  updateEnemiesAndBoss(sim,dt,dt,stats);
  expect(target.dead).toBe(true);
  expect(target.finish?.kind??'normal').toBe(kind);
  expect(target.deadTimer).toBe(.55);
  const score=sim.score;
  finishEnemy(sim,target,true,'saw');
  expect(target.finish?.kind??'normal').toBe(kind);
  expect(sim.kills).toBe(1);
  expect(sim.score).toBe(score);
  for(let i=0;i<70;i++)updateEnemiesAndBoss(sim,dt,dt,stats);
  expect(sim.enemies).not.toContain(target);
});
it('keeps the practice dummy intact',()=>{
  target.isHoloDummy=true;
  finishEnemy(sim,target,true,'press');
  expect(target.finish).toBeUndefined();
  expect(target.dead).toBe(false);
  expect(sim.kills).toBe(0);
});

it('stamps a Bank Shot letter once and sends it off along the reflected round', () => {
  finishEnemy(sim,target,false,'letter',860);
  Object.assign(target.finish!, { banked:true, dir:-1 });
  const score = sim.score;
  for (let i = 0; i < 29; i++) updateEnemiesAndBoss(sim,dt,dt,sim.stats);
  expect(target.vy).toBeGreaterThan(0);
  updateEnemiesAndBoss(sim,dt,dt,sim.stats);
  expect(target.vy).toBeLessThan(-300);
  expect(target.vx).toBeLessThan(0);
  const launch = target.vy;
  for (let i = 0; i < 40; i++) updateEnemiesAndBoss(sim,dt,dt,sim.stats);
  expect(target.vy).toBeGreaterThan(launch);
  expect(sim.enemies).not.toContain(target);
  expect(sim.score).toBe(score);
  expect(sim.kills).toBe(1);
});

it.each(['plain', 'press', 'saw', 'bite'] as const)('evicts a Noise Complaint victim on a %s kill', kind => {
  target.knock = { at: sim.time, dir: -1 };
  target.flippedTimer = .05; // Expires well before the suitcase closes.
  if (kind === 'plain') killEnemy(sim, target, false);
  else finishEnemy(sim, target, false, kind);
  expect(target.finish).toMatchObject({ kind: 'eviction', dir: -1 });
  expect(target.deadTimer).toBe(.55);
  const score = sim.score;
  const latch = vi.spyOn(sfx, 'playChomp');
  try {
    for (let i = 0; i < 26; i++) updateEnemiesAndBoss(sim, dt, dt, sim.stats);
    expect(target.knock).toBeUndefined();
    expect(latch).not.toHaveBeenCalled();
    updateEnemiesAndBoss(sim, dt, dt, sim.stats);
    expect(latch).toHaveBeenCalledOnce();
    finishEnemy(sim, target, false, 'letter');
    expect(target.finish?.kind).toBe('eviction');
    for (let i = 0; i < 43; i++) updateEnemiesAndBoss(sim, dt, dt, sim.stats);
    expect(latch).toHaveBeenCalledOnce();
    expect(sim.enemies).not.toContain(target);
    expect(sim.score).toBe(score);
    expect(sim.kills).toBe(1);
  } finally { latch.mockRestore(); }
});

it('preserves a lethal reflection on a flipped neighbour', () => {
  target.knock = { at: sim.time, dir: -1 };
  target.flippedTimer = 2;
  finishEnemy(sim, target, false, 'letter', 860);
  expect(target.finish).toMatchObject({ kind:'letter', speed:1 });
});

it.each(['ordinary flip', 'recovered'] as const)('requires the noise impact and active stun, excluding %s', reason => {
  if (reason === 'ordinary flip') target.flippedTimer = 3.2;
  else target.knock = { at: sim.time, dir: -1 };
  killEnemy(sim, target, false);
  expect(target.finish).toBeUndefined();
});
