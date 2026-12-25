import {describe,expect,it} from 'vitest';
import {LooseEye} from '../src/game/dive/LooseEye';

const dt=1/120;
function start(){
  const p={x:280,y:225,r:21.4};
  const e=new LooseEye(p,270);
  p.y=248.6;
  function play(){
    const cues:string[]=[];
    for(let i=0;i<240;i++){
      const cue=e.update(p,dt,0);
      if(!cue)continue;
      cues.push(cue);
      if(cue==='return'||cue==='swallow'||cue==='catch')break;
    }
    return cues;
  }
  return {e,p,play};
}
describe('first shelf photo album',()=>{
  it('returns on the second bounce without giving an idle player the jumping photo',()=>{
    expect(start().play()).toEqual(['bounce','bounce','return']);
  });
  it('tracks a catch on the first upward arc',()=>{
    const {e,p,play}=start();
    for(let i=0;i<21;i++)e.update(p,dt,0);
    Object.assign(p,{x:e.x,y:e.y+10});
    expect(play()).toEqual(['catch']);
    expect(e.x).toBeCloseTo(p.x+8);
  });
  it('swallows then spits the eye back while Vex keeps moving',()=>{
    const {e,p,play}=start();
    p.x=e.ring;
    e.update(p,dt,0);
    p.x+=155;
    expect(play()).toEqual(['gulp','spit','swallow']);
    expect(e.x).toBeCloseTo(p.x+8);
    expect(e.y).toBeCloseTo(p.y-6);
  });
  it('follows rotation during the return arc and keeps the wreath on the shelf',()=>{
    const {e,p,play}=start();
    p.x=e.ring;
    e.update(p,dt,0);
    const across=(x:number)=>x*1.6+10;
    const eyeX=e.x;
    e.reshape(across,260,1.6);
    p.x=across(p.x);
    p.y+=260;
    expect(e.ring).toBeCloseTo(p.x);
    expect(e.floor).toBe(530);
    e.update(p,dt,0);
    expect(Math.abs(e.x-across(eyeX))).toBeLessThan(6);
    expect(play()).toEqual(['gulp','spit','swallow']);
  });
});
