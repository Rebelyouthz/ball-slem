import { expect, it } from 'vitest';
import { ceilingSaw, tunnelSaw } from '../src/rendering/VisibleSaws';

it('keeps the warning lights with the active blades',()=>{
  const shaft={checkpointPhase:'none',home:null,side:null,school:null,cart:null} as const;
  expect(ceilingSaw(shaft)).toBe(true);
  expect(ceilingSaw({...shaft,checkpointPhase:'lab_intro'})).toBe(false);
  for(const key of ['school','cart','home','side']) expect(ceilingSaw({...shaft,[key]:{}})).toBe(false);
  type Tunnel=Parameters<typeof tunnelSaw>[0];
  expect(tunnelSaw({} as Tunnel)).toBe(true);
  expect(tunnelSaw({slide:{chase:false}} as Tunnel)).toBe(false);
  expect(tunnelSaw({slide:{chase:true}} as Tunnel)).toBe(true);
});
