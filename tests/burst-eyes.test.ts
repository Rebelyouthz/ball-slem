import { beforeEach,expect,it } from 'vitest';
import { type Burst,stepEyes } from '../src/game/dive/Burst';
import { slime,sheetOffset,sheetY } from '../src/core/SlimeDrops';
import { SlimeSheet } from '../src/world/SlimeSheet';
import type { Platform } from '../src/world/Entities';
import { wipeDisk } from '../tools/balance/browser';

const eye=(x:number,y:number,vx=0,vy=0)=>({x,y,vx,vy,roll:0,still:false});
const floor=(y:number,angle=0)=>({x:200,y,w:220,h:30,angle,broken:false} as Platform);
let b:Burst;
beforeEach(()=>{
  wipeDisk();
  b={x:300,y:400,t:.65,cause:'pop',eyes:[eye(310,389,0,320),eye(505,175)],snapped:.42};
});

it('catches the first ledge crossed instead of the first ledge in the array',()=>{
  const broken=floor(399);broken.broken=true;
  stepEyes(b,[floor(403),broken,floor(400)],1/60);
  expect(b.eyes[0].y).toBe(391);
  expect(b.eyes[0].vy).toBeLessThan(0);
  expect(b.eyes[0].squash).toBeGreaterThan(.5);
});

it('settles on the local slime surface and drops when it breaks',()=>{
  const pl=floor(400,.14);
  pl.sheet=new SlimeSheet().lay(pl.w);
  pl.sheet.height.fill(10);
  const x=260;
  const top=sheetY(pl,sheetOffset(pl,x))-9-7.2;
  b.eyes[0]=eye(x,top-.2,0,60);
  stepEyes(b,[pl],1/120);
  expect(b.eyes[0].still).toBe(true);
  expect(b.eyes[0].y).toBeCloseTo(top);
  pl.broken=true;
  stepEyes(b,[pl],1/120);
  expect(b.eyes[0].still).toBe(false);
  expect(b.eyes[0].y).toBeGreaterThan(top);
});

it('loses more rebound in thick gel than on dry stone',()=>{
  const ledge=floor(400);
  stepEyes(b,[ledge],1/120);
  const dry=b.eyes[0].vy;
  ledge.sheet=new SlimeSheet().lay(ledge.w);
  ledge.sheet.height.fill(10);
  b.eyes[0]=eye(310,382,0,320);
  stepEyes(b,[ledge],1/120);
  expect(b.eyes[0].vy).toBeGreaterThan(dry);
  expect(b.eyes[0].vy).toBeLessThan(0);
});

it('bumps apart and tears the elastic strand only once',()=>{
  b.snapped=undefined;
  b.t=.12;
  b.eyes=[eye(300,220,110),eye(318,220,-110)];
  stepEyes(b,[],1/120);
  expect(b.eyes[0].vx).toBeLessThan(0);
  expect(b.eyes[1].vx).toBeGreaterThan(0);
  expect(b.eyes[1].x-b.eyes[0].x).toBeCloseTo(18);
  expect(b.snapped).toBeUndefined();
  b.eyes[1].x=430;
  const count=slime.alive;
  stepEyes(b,[],1/120);
  expect(b.snapped).toBe(.12);
  b.t=.7;
  stepEyes(b,[],1/120);
  expect(slime.alive).toBe(count+5);
});
