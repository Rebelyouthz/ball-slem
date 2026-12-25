import { day, goals } from '../src/rpg/Profile';
import { wipeDisk } from '../tools/balance/browser';
import { beforeEach,expect,it } from 'vitest';
import { GameSimulation } from '../src/game/GameSimulation';
import { newSave,saveStore } from '../src/rpg/SaveStore';
import { rpg } from '../src/rpg/Progression';
import type { Enemy,Lantern } from '../src/world/Entities';
import { swing,throwRope,findAnchor } from '../src/game/dive/Rope';
import { resumeSuspendedRun,saveCheckpointSuspend } from '../src/game/dive/Checkpoints';

let sim:GameSimulation;
const lamp=():Lantern=>({ax:310,ay:220,angle:0,len:44,angVel:0,color:'#fea'});
const foe=(x:number)=>({x,y:400,hp:500,type:'drone',r:15} as Enemy);
function tick(n=120) {
  for(let i=0;i<n;i++) sim.train.update(sim,1/120);
}
function release(speed=480) {
  Object.assign(sim.player,{onGround:false,x:400,y:400,vx:speed,vy:-speed,grappleX:300,grappleY:300,
    grappleActive:true,grappleTimer:2,anchorTo:null,lineLength:Math.SQRT2*100,lineTarget:Math.SQRT2*100});
  swing(sim,1/120,sim.stats,0);
}
function board() {
  for(let i=0;i<3;i++) sim.train.board(sim,lamp());
}

beforeEach(()=>{
  wipeDisk();
  saveStore.data=newSave();
  sim=new GameSimulation();
  sim.startRun('lanterns');
  sim.checkpointPhase='none';
  sim.stats=rpg.getStats();
  Object.assign(sim.player,{x:400,y:400,onGround:false});
  sim.enemies=[];sim.platforms=[];sim.gears=[];
});

it('boards only on an actual attachment, once per lamp, and never on bare hooks',()=>{
  const l=lamp();
  sim.lanterns=[l];
  expect(findAnchor(sim)).toBe(true);
  expect(l.spent).toBeUndefined();
  throwRope(sim,sim.stats);
  throwRope(sim,sim.stats);
  expect(l.spent).toBe(true);
  sim.lanterns=[{...lamp(),hook:true}];
  throwRope(sim,sim.stats);
  expect(sim.train.waiting).toBe(1);
  board();
  const extra=lamp();
  sim.train.board(sim,extra);
  expect(extra.spent).toBeUndefined();
  expect(sim.train.waiting).toBe(3);
});

it('keeps the train for a real target and a perfect release',()=>{
  board();
  sim.enemies=[{...foe(445),isHoloDummy:true},{...foe(510),type:'gripen'},foe(890)];
  release();
  expect(sim.train.waiting).toBe(3);
  sim.enemies.push(foe(580));
  release(50);
  expect(sim.train.waiting).toBe(3);
  release();
  expect(sim.train.running).toBe(true);
  expect(saveStore.data.stunts).toBeUndefined();
});

it('strikes up to three distinct targets once and scores one stunt on contact',()=>{
  board();
  sim.enemies=[490,585,770,910].map(foe);
  release();
  tick();
  expect(sim.train.stops).toBe(3);
  expect(sim.train.crew).toHaveLength(0);
  for(const e of sim.enemies.slice(0,3)) expect(e.hp).toBeCloseTo(500-.65*sim.stats.stompDmg);
  expect(sim.enemies[3].hp).toBe(500);
  expect(saveStore.data.stunts?.train).toBe(1);
});

it('does not bank a hit if prey disappears or crosses a doorway',()=>{
  board();
  sim.enemies=[foe(640)];
  release();
  sim.enemies=[];
  tick();
  board();
  sim.enemies=[foe(550)];
  release();
  sim.side={} as NonNullable<GameSimulation['side']>;
  tick();
  expect(sim.train.stops).toBe(0);
  expect(sim.enemies[0].hp).toBe(500);
  expect(saveStore.data.stunts).toBeUndefined();
});

it('keeps waiting passengers and hit count over suspension, then clears both on a fresh dive',()=>{
  board();
  sim.enemies=[foe(560)];
  release();tick();
  sim.train.board(sim,lamp());
  sim.depth=240;
  saveCheckpointSuspend(sim);
  expect(resumeSuspendedRun(sim)).toBe(true);
  expect(sim.train.waiting).toBe(1);
  expect(sim.train.stops).toBe(1);
  sim.startRun('fresh');
  expect(sim.train.waiting+sim.train.stops).toBe(0);
});

it('excludes the introduction, daily runs and Depth Rush',()=>{
  sim.checkpointPhase='lab_intro';board();
  sim.checkpointPhase='none';sim.isDailyRun=true;board();
  sim.isDailyRun=false;sim.race={} as NonNullable<GameSimulation['race']>;board();
  expect(sim.train.waiting).toBe(0);
});

it('counts two boardings for Lights Out, ignoring spent lamps, hooks and competition',()=>{
  saveStore.data.bestDepth=80;
  day().slots[0]=4;
  const one=lamp();
  sim.train.board(sim,{...one,hook:true});
  sim.isDailyRun=true;
  sim.train.board(sim,lamp());
  sim.isDailyRun=false;
  sim.train.board(sim,one);
  sim.train.board(sim,one);
  expect(goals()[0]).toMatchObject({event:'lantern',count:1,done:false});
  sim.train.board(sim,lamp());
  expect(goals()[0].done).toBe(true);
});
