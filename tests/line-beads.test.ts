import { expect, it } from 'vitest';
import { LineBeads } from '../src/physics/LineBeads';

it('runs downhill, slows on a flat line and carries some speed over a reversal',()=>{
  const flow=new LineBeads();
  const start=flow.phase;
  flow.update(.2,140,140);
  expect(flow.phase).toBeGreaterThan(start);
  const old=flow.speed;
  flow.update(.01,-140,140);
  expect(flow.speed).toBeGreaterThan(0);
  expect(flow.speed).toBeLessThan(old);
  flow.update(.4,-140,140);
  expect(flow.speed).toBeLessThan(-150);
  flow.update(1,0,140);
  expect(Math.abs(flow.speed)).toBeLessThan(.05);
  flow.reset();
  expect(flow.phase).toBe(start);
  expect(flow.speed).toBe(0);
});

it('keeps the same phase at 30, 60 and 120 Hz, even as the line changes length',()=>{
  function step(hz:number){
    const beads=new LineBeads();
    for(const [dy,len] of [[-120,130],[0,70],[85,85],[0,0],[-60,240]]){
      for(let i=0;i<hz;i++){
        beads.update(1/hz,dy,len);
        expect(beads.phase).toBeGreaterThanOrEqual(0);
        expect(beads.phase).toBeLessThan(1);
      }
    }
    return beads.phase;
  }
  expect(step(30)).toBeCloseTo(step(120),8);
  expect(step(60)).toBeCloseTo(step(120),8);
});
