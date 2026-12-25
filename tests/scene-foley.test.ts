import { afterEach, expect, it, vi } from 'vitest';
import { sfx } from '../src/audio/AudioEngine';
import { parcelFoley } from '../src/audio/SceneFoley';
import { W } from '../src/core/Constants';
import { playScene, type SceneRun } from '../src/game/side/Scene';
import type { GameSimulation } from '../src/game/GameSimulation';
import type { Tunnel } from '../src/game/side/Tunnel';

afterEach(()=>vi.restoreAllMocks());

function ending(id:SceneRun['id'],pick:number) {
  const scene:SceneRun={id,pick,clock:7.7,finishedAt:7.7,pads:[],hits:[],struck:[],done:true,
    still:0,last:0,grounded:true};
  return (dt:number)=>playScene({player:{}} as GameSimulation,{scene} as Tunnel,dt);
}

it.each([
  ['tale_lift',0,['land','button','button','button','arc']],
  ['tale_lift',1,['land','wood','tear','drip']],
  ['tale_answer',0,['land','land','pulse','splash']],
  ['tale_answer',1,['glass','glass']],
  ['tale_receipt',0,['metal','splash']],
  ['tale_receipt',1,['tear','burst']],
  ['tale_parcel',0,[]],
  ['tale_parcel',1,[]],
] as const)('plays %s route %i once per cue across pauses and dropped frames',(id,pick,expected)=>{
  const spy=vi.spyOn(sfx,'playFoley');
  for(const hz of [30,60,120,2]) {
    const tick=ending(id,pick);
    for(let i=0;i<4*hz;i++) {tick(1/hz);tick(0)}
    tick(25);
    expect(spy.mock.calls.map(call=>call[0])).toEqual(expected);
    spy.mockClear();
  }
});

it('puts the first two landings on opposite sides and keeps the heavy hit on the third beat',()=>{
  const spy=vi.spyOn(sfx,'playFoley');
  const tick=ending('tale_answer',0);
  tick(.44);
  expect(spy).not.toHaveBeenCalled();
  tick(.02);tick(.4);
  expect(spy.mock.calls[0][1]).toBeLessThan(W/2);
  expect(spy.mock.calls[1][1]).toBeGreaterThan(W/2);
  tick(1.23);
  expect(spy).toHaveBeenCalledTimes(2);
  tick(.02);
  expect(spy.mock.calls[2].slice(0,2)).toEqual(['pulse',W/2]);
});

it.each([0,1] as const)('keeps parcel route %i silent on arrival in a new visit and off camera',route=>{
  const spy=vi.spyOn(sfx,'playFoley');
  const visit={awake:6,left:-1900};
  parcelFoley(visit,0,route,2000);
  parcelFoley({...visit,parcelAt:3,left:W+60},3,route,2000);
  expect(spy).not.toHaveBeenCalled();
  parcelFoley({...visit,parcelAt:3},3,route,2000);
  expect(spy.mock.calls.map(call=>call[0])).toEqual(route?['wood','strain','wow']:['land','snore','glass']);
  expect(spy.mock.calls[0][1]).toBe(route?224:200);
});
