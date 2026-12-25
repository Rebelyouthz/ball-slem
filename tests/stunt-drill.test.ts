import { expect,it } from 'vitest';
import { StuntDrill } from '../src/game/StuntDrill';

it.each([30,60,120])('has a playable double at %i Hz with either pace',hz=>{
  for(const slow of [true,false]){
    const drill=new StuntDrill(true,slow);
    drill.start();
    let gold=0,parry=0;
    for(let i=0;i<3*hz && drill.active;i++){
      drill.advance(1/hz);
      if(drill.incoming && ++parry>=2)drill.parry();
      if(drill.gold && ++gold>=2)drill.letGo();
    }
    expect(drill.success).toBe(true);
    for(let i=0;i<hz;i++)drill.advance(1/hz);
    expect(drill.stamp).toBeGreaterThan(.55);
    expect(drill.shots).toEqual([]);
  }
});

it('distinguishes a quick tap, a missed window and a clean solo release',()=>{
  const tap=new StuntDrill(false,true);
  tap.start();tap.letGo();
  expect(tap.release).toBe('early');
  const held=new StuntDrill(true,false);
  held.start();
  for(let i=0;i<120;i++)held.advance(1/120);
  expect(held.release).toBe('late');
  expect(held.block).toBe('missed');
  const solo=new StuntDrill(false,false);
  solo.start();
  for(let i=0;i<54;i++)solo.advance(1/120);
  expect(solo.shots).toHaveLength(0);
  solo.letGo();
  expect(solo.success).toBe(true);
});

it('requires a new attempt after a premature parry',()=>{
  const d=new StuntDrill(true,false);
  d.start();d.parry();
  for(let i=0;i<54;i++){d.advance(1/120);d.parry();}
  d.letGo();
  expect(d.release).toBe('perfect');
  expect(d.block).toBe('early');
  expect(d.success).toBe(false);
});
