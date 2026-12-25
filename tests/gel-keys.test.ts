import { letGo } from '../src/game/Swing';
import { nearestIncoming, PARRY_RANGE } from '../src/game/Parry';
import { DROP } from '../src/game/Landing';
import { jumpFace, ropeFace, shieldFace } from '../src/ui/KeyCues';
import { expect, it } from 'vitest';
import { touchKeys } from '../src/input/TouchLayout';
import { buttonArt, caps, chargeLength, keyHint, keyNames } from '../src/ui/GelKey';
import { idleFace, reaction } from '../src/ui/KeyFeedback';

it('keeps a short tap visible and gives every key a press, hold and release face',()=>{
  for(const id of touchKeys){
    const first=reaction(id,.05,false,false,false);
    expect(first).toBe(caps[id].tap);
    expect(reaction(id,.05,false,false,true)).not.toBe(first);
    const held=reaction(id,2,true,false,false);
    expect(held).toBe(caps[id].hold);
    expect(reaction(id,.19,false,false,false)).not.toBe(held);
    expect(reaction(id,.6,false,false,false)).toBe(caps[id].rest);
  }
});

it('shows a tired face when an action is still charging',()=>{
  for(const id of ['dash','chrono'] as const){
    expect(reaction(id,.05,true,true,false)).toBe('tired');
    expect(reaction(id,.32,false,true,true)).toBe('tired');
    expect(reaction(id,.6,false,true,false)).toBe(caps[id].rest);
  }
});

it('renders localised labels and separate paint references for live controls and the editor',()=>{
  expect(new Set(touchKeys.map(id => caps[id].image)).size).toBe(4);
  const ids=new Set<string>();
  for(const id of touchKeys){
    for(const editor of [false,true]){
      const html=buttonArt(id,editor);
      expect(html).toContain(`class="gel-brass" src="${caps[id].image}"`);
      expect(html).toContain(`class="gel-cap"><img src="${caps[id].image}"`);
      expect(html).toContain('draggable="false"');
      const radius = html.match(/class="gel-charge"[^>]+ r="([\d.]+)"/)?.[1];
      expect(Number(radius) * Math.PI * 2).toBeCloseTo(chargeLength);
      expect(html).toContain(`stroke-dasharray="${chargeLength}"`);
      expect(html).toContain(keyNames[id].toUpperCase());
      for(const [,key] of html.matchAll(/ id="([^"]+)"/g)){
        expect(ids.has(key)).toBe(false);
        ids.add(key);
      }
      for(const [,ref] of html.matchAll(/url\(#([^)]+)\)/g))expect(html).toContain('id="'+ref+'"');
    }
    expect(keyHint(id)).toContain(caps[id].image);
  }
  expect(ids.size).toBe(touchKeys.length * 2);
});

it('matches the actual swing verdict in both directions, including timing upgrades',()=>{
  const base={grappleActive:true,grappleX:0,grappleY:0,y:100,vy:-40,lineLength:150,lineTarget:150};
  for(const x of [-100,-20,0,20,100]){
    for(const vx of [-450,-250,250,450]){
      for(const ease of [0,.5]){
        const p={...base,x,vx};
        expect(ropeFace(p,ease,Infinity)==='stars').toBe(letGo({...p},400,300,ease));
      }
    }
  }
  const flying={...base,x:100,vx:600,grappleActive:false};
  expect(ropeFace(flying,0,.1)).toBe('smitten');
  expect(ropeFace(flying,0,.66)).toBeUndefined();
});

it('reacts only to approaching live enemy shots in reflection range when ready',()=>{
  const p={x:100,y:100};
  const shot={x:100+PARRY_RANGE-1,y:100,fromPlayer:false,vx:-150,vy:0,life:1};
  expect(nearestIncoming([shot],p.x,p.y)).toBe(shot);
  expect(shieldFace(true,Infinity)).toBe('alert');
  expect(shieldFace(true,.15)).toBe('alert');
  expect(shieldFace(false,Infinity)).toBeUndefined();
  for(const change of [{x:100+PARRY_RANGE},{vx:1},{vx:0,vy:5},{life:0},{fromPlayer:true}]){
    expect(nearestIncoming([{...shot,...change}],p.x,p.y)).toBeUndefined();
  }
  expect(shieldFace(false,.1)).toBe('shades');
  expect(shieldFace(false,.76)).toBeUndefined();
});

it('uses the upgraded drop limit and prioritises a dangerous fall over the trick',()=>{
  const p={onGround:false,drop:0,flipTimer:1};
  expect(jumpFace(p,1)).toBe('spin');
  p.drop=DROP.soft;
  expect(jumpFace(p,1)).toBe('panic');
  expect(jumpFace(p,1.01)).toBe('gulp');
  expect(jumpFace(p,2)).not.toBe('panic');
  p.onGround=true;
  expect(jumpFace(p,1)).toBeUndefined();
});

it('lets each idle key do a short double take and return to rest',()=>{
  for(const key of touchKeys){
    expect(idleFace(key,-1,true)).toBeUndefined();
    expect(idleFace(key,.05,false)).toBe('blink');
    expect(idleFace(key,.2,false)).toBeUndefined();
    expect(idleFace(key,.2,true)).not.toBe(idleFace(key,.45,true));
    expect(idleFace(key,.7,true)).toBeUndefined();
  }
});
