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

it.each([30,60,120])('chains three practice hits on gold only at %i Hz',hz=>{
  for(const slow of [true,false]){
    const drill=new StuntDrill(false,slow,true);
    drill.start();
    for(let i=0;i<3*hz && drill.active;i++){
      drill.advance(1/hz);
      if(drill.gold)drill.letGo();
    }
    expect(drill.arrivals).toHaveLength(3);
    expect(drill.hits).toBe(0);
    const hits=new Set();
    for(let i=0;i<hz;i++){
      drill.advance(1/hz);
      hits.add(drill.hits);
    }
    expect([...hits]).toEqual([0,1,2,3]);
    expect(drill.passenger(1)).toMatchObject({x:306,y:59});
    const tap=new StuntDrill(false,slow,true);
    tap.start();tap.letGo();
    for(let i=0;i<hz;i++)tap.advance(1/hz);
    expect(tap.hits).toBe(0);
  }
});

it.each([30,60,120])('returns a Bank Shot at both speeds at %i Hz', hz => {
  for (const slow of [false, true]) {
    const d = new StuntDrill(true, slow, false, true);
    d.start();
    expect(d.p.vy).toBeLessThan(0);
    for (let i=0; i<hz*3 && d.active; i++) {
      d.advance(1/hz);
      expect(d.gold).toBe(false);
      if (d.incoming) d.parry();
    }
    expect(d.success).toBe(true);
    for (let i=0; i<hz; i++) d.advance(1/hz);
    expect(d.stamp).toBeGreaterThan(0);
    expect(d.shots).toHaveLength(0);
    expect(d.p.y).toBe(229);
  }
});

it('distinguishes an early parry from letting the bat hit Vex', () => {
  for (const early of [false,true]) {
    const d = new StuntDrill(true, false, false, true);
    d.start();
    if (early) d.parry();
    for (let i=0; i<70; i++) d.advance(1/120);
    expect(d.active).toBe(false);
    expect(d.block).toBe(early?'early':'missed');
    expect(d.success).toBe(false);
    expect(d.shots).toHaveLength(0);
  }
});
