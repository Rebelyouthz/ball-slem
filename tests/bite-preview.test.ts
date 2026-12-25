import '../tools/balance/browser';
import { afterEach, expect, it, vi } from 'vitest';
import { BitePreview } from '../src/ui/BitePreview';
import { sfx } from '../src/audio/AudioEngine';
import type { SlimeActor } from '../src/rendering/SlimeActor';

afterEach(()=>{
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function demo(reduced=false) {
  vi.stubGlobal('matchMedia',()=>({matches:reduced}));
  const bite=new BitePreview();
  const vex={poke:vi.fn(),feel:vi.fn(),lookAt:vi.fn()} as unknown as SlimeActor;
  const events:string[]=[];
  vi.spyOn(sfx,'playTear').mockImplementation(()=>{events.push('throw')});
  vi.spyOn(sfx,'playChomp').mockImplementation(()=>{events.push('bite')});
  vi.spyOn(sfx,'playSquish').mockImplementation(()=>{events.push('catch')});
  function tick(frames:number) {
    for(let i=0;i<frames;i++) bite.update(1/60,vex);
  }
  bite.select(true);
  return {bite,vex,tick,events};
}

it('keeps idle cycles quiet and plays one ordered sequence on request',()=>{
  const {bite,tick,events}=demo();
  tick(450);
  expect(events).toEqual([]);
  expect(bite.replay()).toBe(true);
  tick(450);
  expect(events).toEqual(['throw','bite','catch']);
});

it('cancels the bite and catch when another implant is selected',()=>{
  const {bite,tick,events}=demo();
  bite.replay();
  tick(24);
  bite.select(false);
  tick(120);
  bite.select(true);
  tick(120);
  expect(events).toEqual(['throw']);
});

it('keeps a still preview with reduced motion',()=>{
  const {bite,vex,tick,events}=demo(true);
  expect(bite.replay()).toBe(false);
  tick(120);
  expect(vex.poke).not.toHaveBeenCalled();
  expect(events).toEqual([]);
});
