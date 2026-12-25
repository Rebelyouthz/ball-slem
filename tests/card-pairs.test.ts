import { beforeEach, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { GameSimulation } from '../src/game/GameSimulation';
import { resumeSuspendedRun, saveCheckpointSuspend } from '../src/game/dive/Checkpoints';
import { updateQuakes } from '../src/game/dive/Enemies';
import { rain, updatePearls } from '../src/game/dive/PairEffects';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { profile } from '../src/rpg/Profile';
import { buildPath } from '../src/rpg/Build';
import { completesPair, pairs } from '../src/rpg/CardPairs';
import type { Enemy, Platform } from '../src/world/Entities';

let sim: GameSimulation;
beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
  sim = new GameSimulation();
  sim.startRun('pairs');
  sim.checkpointPhase = 'none';
  sim.mode = 'playing';
  sim.platforms = [];
  sim.enemies = [];
  rpg.unlockedSkills = new Set(['b2','e12']);
});

const tick = (frames:number) => {
  for (let i=0;i<frames;i++) updatePearls(sim,1/120);
};
const ledge = (y:number) => ({x:100,y,w:600,type:'tipping',angle:0} as Platform);
const target = (x:number,y:number) => ({x,y,hp:1000,r:15} as Enemy);

it('tracks both prerequisites regardless of pick order',()=>{
  for (const pair of pairs) {
    const [a,b] = pair.cards;
    expect(completesPair(a,new Set())).toBeUndefined();
    expect(completesPair(a,new Set([b]))).toBe(pair);
    expect(completesPair(b,new Set([a]))).toBe(pair);
    expect(buildPath(pair.cards).length).toBe(4);
  }
});

it('requires both mutations and a regular dive before a delayed pulse can spray',()=>{
  rpg.unlockedSkills.delete('b2');
  rain(sim,360,340);
  rpg.unlockedSkills.add('b2');
  sim.isDailyRun = true;
  rain(sim,360,340);
  expect(sim.mutations.pearls).toHaveLength(0);
  sim.isDailyRun = false;
  sim.mutations.quakes.push({x:360,y:340,delay:.18,damage:12,room:sim.side});
  updateQuakes(sim,.17);
  expect(sim.mutations.pearls).toHaveLength(0);
  updateQuakes(sim,.02);
  expect(sim.mutations.pearls).toHaveLength(3);
  expect(saveStore.data.pairs).toBeUndefined();
  sim.side = {gone:1} as NonNullable<GameSimulation['side']>;
  tick(1);
  expect(sim.mutations.pearls).toHaveLength(0);
});

it('follows a moving sloped ledge, then releases the reference when it breaks',()=>{
  const top = ledge(400);
  sim.platforms = [ledge(401),top];
  rain(sim,360,340);
  tick(120);
  const drops = sim.mutations.pearls;
  expect(drops.map(d=>d.floor)).toEqual([top,top,top]);
  top.x += 60;
  top.angle = .12;
  top.y -= 30;
  sim.travel += 30;
  tick(1);
  expect(drops[1].x).toBeCloseTo(420);
  expect(drops[1].y).toBeCloseTo(400-40*Math.tan(.12));
  top.broken = true;
  tick(1);
  expect(drops).toHaveLength(0);
});

it('counts one acid hit per target per wave and one profile point across dives',()=>{
  const start = profile().merit;
  sim.platforms = [ledge(400)];
  rain(sim,360,340);
  tick(120);
  const real = target(360,385);
  sim.enemies = [real,{...real,isHoloDummy:true},{...real,type:'gripen'},target(360,407)];
  tick(50);
  expect(sim.enemies.map(e=>e.hp)).toEqual([1000-.3*sim.stats.stompDmg,1000,1000,1000]);
  expect(sim.mutations.pairHits.rain).toBe(1);
  rain(sim,360,340);
  tick(120);
  expect(sim.mutations.pairHits.rain).toBe(2);
  expect(profile().merit).toBe(start+1);
  sim.depth = 240;
  saveCheckpointSuspend(sim);
  expect(resumeSuspendedRun(sim)).toBe(true);
  expect(sim.mutations.pairHits.rain).toBe(2);
  expect(sim.mutations.pearls).toHaveLength(0);
  sim.startRun('fresh');
  expect(sim.mutations.pairHits).toEqual({});
  expect(profile().merit).toBe(start+1);
});

it('hits airborne targets, caps rapid casts and evaporates all unclaimed puddles',()=>{
  sim.platforms = [ledge(400)];
  for(let i=0;i<12;i++) rain(sim,360,340);
  expect(sim.mutations.pearls.length).toBe(18);
  sim.enemies = [target(360,290)];
  tick(36);
  expect(sim.mutations.pairHits.rain).toBe(6);
  tick(400);
  expect(sim.mutations.pearls).toHaveLength(0);
});
