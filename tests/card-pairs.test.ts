import { damagePlayer } from '../src/game/dive/Damage';
import { parry } from '../src/game/dive/Abilities';
import { fireEquippedCyberWeapon } from '../src/game/dive/Weapons';
import { updateProjectilesAndPickups } from '../src/game/dive/Projectiles';
import { reelBait, updateSharks } from '../src/game/dive/PairEffects';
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
import { completedPairs, pairs } from '../src/rpg/CardPairs';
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
    expect(completedPairs(a,new Set())).toHaveLength(0);
    expect(completedPairs(a,new Set([b]))).toEqual([pair]);
    expect(completedPairs(b,new Set([a]))).toEqual([pair]);
    const route = buildPath(pair.cards);
    expect(route.map(n=>n.id)).toContain(a);
    expect(route.map(n=>n.id)).toContain(b);
    expect(route.length).toBe(pair.id === 'stitch' ? 3 : pair.id === 'toll' ? 5 : 4);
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

function bait() {
  rpg.unlockedSkills = new Set(['k12','b12']);
  Object.assign(sim.player,{x:360,y:420,aimAngle:0});
  sim.pickups = [{x:360,y:420,kind:'gem',anim:0}];
  updateProjectilesAndPickups(sim,.01,.01,sim.stats);
  expect(sim.mutations.bait).toBe(false);
  sim.pickups = [{x:360,y:420,kind:'gem',anim:0,reeled:{landed:0}}];
  updateProjectilesAndPickups(sim,.01,.01,sim.stats);
  expect(sim.mutations.bait).toBe(true);
  for (const id of ['one','two','three']) sim.mutations.addTrick(sim,id);
}
function shoot() {
  rpg.plasma = 100;
  fireEquippedCyberWeapon(sim,sim.stats);
}
function hunt(n=160) {
  for (let i=0;i<n;i++) updateSharks(sim,1/120);
}

it('keeps the bait on dry shots, bonus shots and ordinary fire',()=>{
  bait();
  rpg.plasma = 0;
  fireEquippedCyberWeapon(sim,sim.stats);
  fireEquippedCyberWeapon(sim,sim.stats,{damage:.5,loud:false});
  expect(sim.mutations.bait).toBe(true);
  expect(sim.mutations.sharks).toHaveLength(0);
  shoot();
  expect(sim.mutations.sharks).toHaveLength(1);
  expect(sim.mutations.bait).toBe(false);
  reelBait(sim);
  shoot();
  expect(sim.mutations.bait).toBe(true);
  hunt();
  expect(sim.mutations.sharks).toHaveLength(0);
  expect(saveStore.data.pairs).toBeUndefined();
});

it('hunts only real targets and snaps at just one even after a target disappears',()=>{
  bait();
  const decoy = target(501,420);
  sim.enemies = [{...target(390,420),isHoloDummy:true},{...target(410,420),type:'gripen'},decoy,target(520,510),target(520,510)];
  shoot();
  hunt(4);
  expect(sim.mutations.sharks[0].target).toBe(decoy);
  decoy.dead = true;
  hunt();
  expect(sim.enemies.map(e=>e.hp)).toEqual([1000,1000,1000,1000-sim.stats.weaponDmg*.75,1000]);
  expect(sim.mutations.pairHits.shark).toBe(1);
  expect(saveStore.data.pairs?.shark).toBe(true);
});

it('can turn around for a bite finish and preserves only unspent bait at checkpoints',()=>{
  bait();
  sim.depth=240;
  saveCheckpointSuspend(sim);
  expect(resumeSuspendedRun(sim)).toBe(true);
  expect(sim.mutations.bait).toBe(true);
  sim.checkpointPhase='none';
  Object.assign(sim.player,{x:360,y:420,aimAngle:0});
  sim.enemies=[{...target(310,420),hp:1,type:'bat',elite:'none'}];
  shoot();
  hunt();
  expect(sim.enemies[0].finish?.kind).toBe('bite');
  expect(sim.mutations.bait).toBe(false);
  sim.startRun('clean');
  expect(sim.mutations.bait).toBe(false);
});

it('never carries sharks through doors or earns bait in a daily run',()=>{
  bait();
  shoot();
  sim.side = {gone:42} as NonNullable<GameSimulation['side']>;
  hunt(1);
  expect(sim.mutations.sharks).toHaveLength(0);
  sim.isDailyRun=true;
  reelBait(sim);
  expect(sim.mutations.bait).toBe(false);
});

function shatter() {
  rpg.unlockedSkills = new Set(['v1','v10','v12']);
  sim.player.invulnTimer=0;
  sim.time=15;
  rpg.hp=1;
  damagePlayer(sim,1000,0,{saw:true});
  expect(sim.mutations.rindUsed).toBe(true);
}
function reflect() {
  const {x,y}=sim.player;
  rpg.plasma=100;
  sim.projectiles=[30,50].map(dx=>({x:x+dx,y,vx:-330,vy:0,r:5,dmg:2,color:'#ff0000',life:1,kind:'pellet',fromPlayer:false,bounces:0}));
  parry(sim,sim.stats);
}

it('only mends on a real reflection before the timer expires and consumes the shield once',()=>{
  shatter();
  sim.projectiles=[];
  rpg.plasma=100;
  parry(sim,sim.stats);
  expect(sim.mutations.stitched).toBe(false);
  sim.time+=4.99;
  reflect();
  expect(sim.mutations.stitched).toBe(true);
  expect(sim.mutations.pairHits.stitch).toBe(1);
  const before=rpg.hp;
  sim.player.invulnTimer=0;
  damagePlayer(sim,5);
  expect(rpg.hp).toBe(before);
  expect(sim.mutations.stitched).toBe(false);
  sim.player.invulnTimer=0;
  damagePlayer(sim,5);
  expect(rpg.hp).toBeLessThan(before);
  reflect();
  expect(sim.mutations.stitched).toBe(false);
});

it.each([{saw:true},{inner:true},{fall:true}])('leaves the heart alone for %o', kind=>{
  shatter();
  reflect();
  const before=rpg.hp;
  sim.player.invulnTimer=0;
  damagePlayer(sim,4,0,kind);
  expect(rpg.hp).toBeLessThan(before);
  expect(sim.mutations.stitched).toBe(true);
});

it('preserves the unexpired window and later the mended heart at a checkpoint',()=>{
  shatter();
  sim.time+=3;
  sim.depth=240;
  saveCheckpointSuspend(sim);
  expect(resumeSuspendedRun(sim)).toBe(true);
  expect(sim.mutations.comebackUntil-sim.time).toBeCloseTo(2);
  sim.checkpointPhase='none';
  sim.mode='playing';
  reflect();
  expect(sim.mutations.stitched).toBe(true);
  saveCheckpointSuspend(sim);
  expect(resumeSuspendedRun(sim)).toBe(true);
  expect(sim.mutations.stitched).toBe(true);
  expect(sim.mutations.comebackUntil).toBe(-1);
  sim.startRun('next');
  expect(sim.mutations.stitched).toBe(false);
});

it('does not mend on late reflections, daily dives or with a missing partner',()=>{
  shatter();
  sim.time+=5.01;
  reflect();
  expect(sim.mutations.stitched).toBe(false);
  sim.mutations.comebackUntil=sim.time+1;
  sim.isDailyRun=true;
  reflect();
  expect(sim.mutations.stitched).toBe(false);
  sim.isDailyRun=false;
  sim.mutations.comebackUntil=sim.time+1;
  rpg.unlockedSkills.delete('v10');
  reflect();
  expect(sim.mutations.stitched).toBe(false);
});
