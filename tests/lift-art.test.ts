import { expect, it } from 'vitest';
import { shiftAt } from '../src/rendering/world/LiftArt';

it('docks the recruit and stows the platform after either first shift',()=>{
  for(const pick of [0,1]) {
    expect(shiftAt(0,pick).stage).toBe(0);
    expect(shiftAt(.25,pick).stage).toBeCloseTo(.5);
    expect(shiftAt(.5,pick).stage).toBe(1);
    expect(shiftAt(4.05,pick).stage).toBeCloseTo(.5);
    expect(shiftAt(4.3,pick).stage).toBe(0);
    expect(shiftAt(25,pick).stage).toBe(0);
  }
});

it('presses each of eight buttons once before the overload',()=>{
  for(let i=0;i<8;i++){
    const at=.86+i*.15;
    expect(shiftAt(at-.001,0).presses).toBe(i);
    expect(shiftAt(at,0).presses).toBe(i+1);
  }
  expect(shiftAt(2.2,0)).toMatchObject({presses:8,short:0,load:0,drip:0});
  expect(shiftAt(2.5,0).short).toBeGreaterThan(0);
});

it('lands the parcel before its stamp sweats and drops hit the platform',()=>{
  expect(shiftAt(.56,1).load).toBe(0);
  expect(shiftAt(1.03,1)).toMatchObject({presses:0,short:0,load:1,drip:0});
  expect(shiftAt(2.1,1).drip).toBeCloseTo(.5);
  expect(shiftAt(2.37,1)).toMatchObject({presses:0,short:0,load:1,drip:1});
});
