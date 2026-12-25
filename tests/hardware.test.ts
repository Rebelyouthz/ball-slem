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
