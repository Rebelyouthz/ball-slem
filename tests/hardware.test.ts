import { wipeDisk } from '../tools/balance/browser';
import { beforeEach,expect,it } from 'vitest';
import { GameSimulation } from '../src/game/GameSimulation';
import { newSave,saveStore } from '../src/rpg/SaveStore';
import { rpg } from '../src/rpg/Progression';
import { slimeware } from '../src/slimeware/SlimewareSystem';
import { IMPLANT_CATALOG } from '../src/slimeware/Implants';
import { fireEquippedCyberWeapon,fireProjectile } from '../src/game/dive/Weapons';
import { updateProjectilesAndPickups } from '../src/game/dive/Projectiles';
import { SHAFT_L } from '../src/core/Constants';
import type { Enemy } from '../src/world/Entities';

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

it('requires a clean fall, a release and three individual heads for Eulogy',()=>{
  const g=sim.gear, a={} as Enemy;
  for (const def of IMPLANT_CATALOG) if (def.id!=='wet_eulogy') slimeware.blueprints.add(def.id);
  expect(slimeware.discoverRandomBlueprint()).toBeNull();
  g.stunt(sim,'land');g.stunt(sim,'rope');g.stunt(sim,a);g.stunt(sim,a);g.stunt(sim,{} as Enemy);
  expect(g.totalHeads).toBe(2);
  expect(slimeware.hasBlueprint('wet_eulogy')).toBe(false);
  sim.isDailyRun=true;
  g.stunt(sim,{} as Enemy);
  expect(g.totalHeads).toBe(2);
  sim.isDailyRun=false;
  g.stunt(sim,{} as Enemy);g.stunt(sim,{} as Enemy);
  expect(slimeware.hasBlueprint('wet_eulogy')).toBe(true);
  expect(rpg.runBlueprintsFound).toHaveLength(1);
});

it('takes acid from the original explosion only while the urn is empty',()=>{
  slimeware.equipped.wetware='wet_eulogy';
  expect(sim.gear.bank(sim,53,false)).toBe(53);
  expect(sim.gear.bank(sim,18,true)).toBe(18);
  expect(sim.gear.bank(sim,53,true)).toBe(35);
  expect(sim.gear.bank(sim,53,true)).toBe(53);
  expect(saveStore.data.wild).toBeUndefined();
  expect(sim.gear.spill(sim, 100, 100)).toBe(18);
  expect(sim.gear.spill(sim, 100, 100)).toBe(0);
  expect(saveStore.data.wild).toEqual({ will: 1 });
});

it('cushions one fall and reels only once per hold',()=>{
  slimeware.equipped.membrane='mem_panic';
  slimeware.equipped.thrusters='thr_winch';
  const g=sim.gear;
  g.wallDamage(1,false,true);
  expect(g.wallDamage(4,true,false)).toBe(.65);
  expect(g.wallDamage(4,true,false)).toBe(1);
  sim.player.lineLength=300;
  rpg.plasma=100;
  for(let i=0;i<120;i++)g.windLine(sim,1/120);
  expect(rpg.plasma).toBe(91);
  expect(sim.player.lineLength).toBeCloseTo(240);
});

it('fires a single charged round on the fourth paid volley',()=>{
  slimeware.equipped.weapon='wpn_coffin';
  const stats=rpg.getStats();
  for(let i=0;i<5;i++) fireEquippedCyberWeapon(sim,stats);
  expect(sim.projectiles.map(p=>!!p.coffin)).toEqual([false,false,false,true,false]);
});

it('can bounce a wrapped projectile off a wall once',()=>{
  sim.stats=rpg.getStats();
  sim.stats.fit={ammo:'mod_wrap'};
  fireProjectile(sim,SHAFT_L+5,400,Math.PI,100,'pellet','#fff',600);
  const p=sim.projectiles[0];
  const step=()=>updateProjectilesAndPickups(sim,1/120,1/120,sim.stats);
  step();
  expect(p.vx).toBeGreaterThan(0);
  expect(p.dmg).toBeCloseTo(45);
  p.vx=-600;
  step();
  expect(sim.projectiles).toHaveLength(0);
});

it('uses up one clone bounce without awarding plasma, kills or XP',()=>{
  rpg.unlockedSkills.add('e6');
  sim.stats.sw.wetwareKind='mitosis';
  Object.assign(sim.player,{x:300,y:480,cloneX:300,cloneY:510,vy:350,onGround:false,mitosisTimer:3,nova:false});
  const chain=sim.chains;
  chain.babysitter=true;
  const before=[rpg.plasma,rpg.xp,sim.kills];
  chain.bounce(sim);
  expect(sim.player.vy).toBeLessThan(0);
  expect([rpg.plasma,rpg.xp,sim.kills]).toEqual(before);
  expect(chain.muteUntil).toBe(sim.time+1);
  sim.player.vy=350;
  chain.bounce(sim);
  expect(sim.player.vy).toBe(350);
  expect(saveStore.data.wild).toEqual({ custody: 1 });
});

it('catches a saw after hitting the same target once in each direction',()=>{
  saveStore.data.selectedClass='volt9';
  rpg.unlockedSkills.add('k6');
  slimeware.equipped.weapon='wpn_orbitalsaw';
  Object.assign(sim.player,{x:300,y:400,vx:440,vy:0});
  sim.enemies=[{x:430,y:400,r:20,hp:5000} as Enemy];
  sim.chains.throwBlade(sim);
  const blade=sim.chains.blade!;
  sim.chains.throwBlade(sim);
  expect(sim.chains.blade).toBe(blade);
  for(let i=0;i<100;i++)sim.chains.update(sim,1/120);
  expect(sim.enemies[0].hp).toBeCloseTo(5000-2*blade.power);
  expect(saveStore.data.stunts?.blade).toBe(1);
  expect(sim.chains.blade).toBeUndefined();
  expect(saveStore.data.wild).toEqual({ dentist: 1 });
});

it('fires the stored shot after the delay and charges one second for a miss',()=>{
  const chain=sim.chains;
  saveStore.data.selectedClass='chronozero';
  rpg.relics=['rel_chrono_re'];rpg.unlockedSkills.add('k8');
  sim.comboTimer=2;
  chain.shot={angle:0,power:100};chain.arm();chain.dash(sim);
  expect(chain.ghost?.power).toBe(45);
  for(let i=0;i<80;i++)chain.update(sim,1/120);
  expect(chain.ghost?.x).toBe(sim.player.x);
  for(let i=0;i<160;i++)chain.update(sim,1/120);
  expect(chain.ghost).toBeUndefined();
  expect(saveStore.data.wild).toEqual({ future: 1 });
  expect(sim.comboTimer).toBeCloseTo(1);
});

it('delivers the delayed acid exactly once',()=>{
  Object.assign(sim.player,{x:300,y:400,facing:1});
  sim.chains.deliver(sim);
  sim.enemies=[{x:466,y:400,hp:100} as Enemy,{x:300,y:400,hp:100} as Enemy];
  for(let i=0;i<150;i++)sim.chains.update(sim,1/120);
  expect(sim.enemies.map(e=>e.hp)).toEqual([82,100]);
  expect(saveStore.data.wild).toEqual({ organs: 1 });
});

import { testBurst } from '../src/rpg/Salvo';
import { burnAndRecharge } from '../src/game/dive/Vitals';
it('matches a five-second burst at 120 Hz without spending ammo in the preview',()=>{
  const stats=rpg.getStats();
  sim.player.onGround=true;
  const capacity=rpg.maxPlasma;
  rpg.plasma=capacity;
  const preview=testBurst(stats,capacity,false);
  expect(rpg.plasma).toBe(capacity);
  expect(sim.gear.shots).toBe(0);
  for(let i=0;i<600;i++){
    burnAndRecharge(sim,1/120,stats.sw);
    if(sim.player.fireCdTimer>0) sim.player.fireCdTimer-=1/120;
    if(sim.player.fireCdTimer<=0) fireEquippedCyberWeapon(sim,stats);
  }
  expect(preview.shots).toHaveLength(sim.gear.shots);
  expect(preview.plasma).toBeCloseTo(rpg.plasma);
});
it('shows warm-start short circuits and respects the plasma limit',()=>{
  const stats=rpg.getStats();
  stats.sw.overclockPct=.25;
  stats.sw.plasmaRegenMult=0;
  const warm=testBurst(stats,10,false,90);
  expect(warm.shorts).toBe(1);
  expect(warm.shots.length).toBeLessThan(testBurst(stats,100,false).shots.length);
});

it('empties the urn once, halves the boss hit and expires at six seconds',()=>{
  slimeware.equipped.wetware='wet_eulogy';
  const g=sim.gear;
  g.bank(sim,53,true);
  for(let n=0;n<719;n++) g.tickUrn(1/120);
  expect(g.urn).toBe(true);
  g.tickUrn(1/120);
  expect(g.spill(sim,0,0)).toBe(0);
  g.bank(sim,53,true);
  expect(g.spill(sim,0,0,true)).toBe(9);
  expect(g.spill(sim,0,0)).toBe(0);
  g.bank(sim,53,true);
  expect(g.spill(sim,0,0)).toBe(18);
  expect(g.priest).toBeDefined();
  g.tickUrn(.6);
  expect(g.priest).toBeUndefined();
});

import { discoverBuild } from '../src/game/dive/WildBuilds';
import { wildBuilds } from '../src/rpg/WildBuilds';
import { meritSources } from '../src/rpg/Profile';

it('keeps six discoveries after reload and counts repetitions without awarding extra points', () => {
  for (const w of wildBuilds) {
    discoverBuild(sim, w.id);
    discoverBuild(sim, w.id);
  }
  saveStore.save();
  saveStore.data = newSave();
  saveStore.load();
  expect(meritSources().wild).toBe(6);
  expect(saveStore.data.wild?.hearse).toBe(2);
});

it('does not count builds at home, in the lab intro or during challenges', () => {
  for (const state of [{ home:true }, { isDailyRun:true }, { race:{} }, { checkpointPhase:'lab_intro' }]) {
    discoverBuild(state as GameSimulation, 'will');
  }
  expect(saveStore.data.wild).toBeUndefined();
});

function bounceOnClone() {
  rpg.unlockedSkills.add('e6');
  sim.stats.sw.wetwareKind='mitosis';
  Object.assign(sim.player,{x:300,y:480,cloneX:300,cloneY:510,vy:350,onGround:false,mitosisTimer:3,nova:false});
  sim.chains.babysitter=true;
  sim.chains.bounce(sim);
}

it('only stamps a released bill once and keeps the full firing penalty',()=>{
  const {chains:c,player:p}=sim;
  const before=[rpg.xp,rpg.plasma,rpg.gems];
  bounceOnClone();
  p.x=c.bill!.x; p.y=c.bill!.y;
  c.update(sim,.2);
  expect(sim.stuntLog.sitter).toBeUndefined();
  p.x=40;
  for(let i=0;i<24;i++)c.update(sim,1/120);
  p.x=c.bill!.x; p.y=c.bill!.y;
  for(let i=0;i<65;i++)c.update(sim,1/120);
  expect(sim.stuntLog.sitter?.count).toBe(1);
  expect(c.bill).toBeUndefined();
  expect(c.muteUntil).toBe(sim.time+1);
  expect([rpg.xp,rpg.plasma,rpg.gems]).toEqual(before);
});

it('cancels the unpaid bill on landing and never asks Nova for a receipt',()=>{
  bounceOnClone();
  sim.player.onGround=true;
  sim.chains.update(sim,.01);
  expect(sim.chains.bill).toBeUndefined();
  Object.assign(sim.player,{onGround:false,nova:true,vy:350});
  sim.chains.babysitter=true;
  sim.chains.bounce(sim);
  expect(sim.chains.bill).toBeUndefined();
  expect(sim.player.vy).toBe(350);
});

it('requires a target in the final second of Last Will and honours the boss damage cap',()=>{
  const g=sim.gear;
  g.urnLeft=1.01;
  expect(g.spill(sim,300,400,false,true)).toBe(18);
  g.urnLeft=.9;
  expect(g.spill(sim,300,400)).toBe(18);
  expect(sim.stuntLog.rites).toBeUndefined();
  g.urnLeft=.1;
  saveStore.data.stuntTarget='rites';
  expect(g.spill(sim,300,400,true)).toBe(9);
  expect(sim.stuntLog.rites).toMatchObject({count:1,target:true});
  sim.scrolled=11;
  g.tickUrn(.05,sim);
  expect(g.priest?.y).toBe(389);
  sim.side={} as NonNullable<GameSimulation['side']>;
  g.tickUrn(.05,sim);
  expect(g.priest).toBeUndefined();
});

it('takes the blade back to the moving player and only awards one return stunt',()=>{
  saveStore.data.selectedClass='volt9';
  rpg.unlockedSkills.add('k6');
  slimeware.equipped.weapon='wpn_orbitalsaw';
  Object.assign(sim.player,{x:300,y:400,vx:440,vy:0});
  sim.chains.throwBlade(sim);
  const blade=sim.chains.blade!;
  sim.chains.update(sim,.4);
  expect(blade.x).toBeCloseTo(608);
  sim.player.y=470;
  sim.enemies=[{x:570,y:398,r:20,hp:500,isHoloDummy:true},
    {x:445,y:414,r:20,hp:500},{x:348,y:449,r:20,hp:500}] as Enemy[];
  for(let i=0;i<50;i++)sim.chains.update(sim,1/120);
  expect(sim.chains.blade).toBeUndefined();
  expect(blade.x).toBeCloseTo(300);
  expect(blade.y).toBeCloseTo(470);
  expect(sim.stuntLog.blade?.count).toBe(1);
  expect(blade.tail.length).toBeLessThanOrEqual(10);
  expect(sim.enemies.map(e=>e.hp)).toEqual(Array(3).fill(500-blade.power));
});

it('cancels the detached blade when the player enters a different room',()=>{
  saveStore.data.selectedClass='volt9';
  rpg.unlockedSkills.add('k6');
  slimeware.equipped.weapon='wpn_orbitalsaw';
  sim.chains.throwBlade(sim);
  expect(sim.chains.blade).toBeDefined();
  sim.side={} as NonNullable<GameSimulation['side']>;
  sim.chains.update(sim,.01);
  expect(sim.chains.blade).toBeUndefined();
});
