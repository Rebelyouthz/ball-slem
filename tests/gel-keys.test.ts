import { expect, it } from 'vitest';
import { touchKeys } from '../src/input/TouchLayout';
import { buttonArt, caps, keyHint, keyNames } from '../src/ui/GelKey';
import { reaction } from '../src/ui/KeyFeedback';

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
  const ids=new Set<string>();
  for(const id of touchKeys){
    for(const editor of [false,true]){
      const html=buttonArt(id,editor);
      expect(html).toContain(keyNames[id].toUpperCase());
      for(const [,key] of html.matchAll(/ id="([^"]+)"/g)){
        expect(ids.has(key)).toBe(false);
        ids.add(key);
      }
      for(const [,ref] of html.matchAll(/url\(#([^)]+)\)/g))expect(html).toContain('id="'+ref+'"');
    }
    expect(keyHint(id)).toContain(caps[id].outline);
  }
  expect(ids.size).toBe(24);
});
