import { describe, expect, it } from 'vitest';
import { reelAt } from '../src/rendering/world/ReceiptArt';

describe('the four seconds on the recovered film',()=>{
  it('only plays within the scene window, including on a replay',()=>{
    for(const choice of [0,1]){
      expect(reelAt(-.01,choice)).toBeUndefined();
      expect(reelAt(0,choice)?.opacity).toBe(0);
      expect(reelAt(3.9,choice)?.opacity).toBeCloseTo(.25);
      expect(reelAt(4,choice)).toBeUndefined();
    }
  });
  it('lets Kaelen catch both first words before the microphone disappears',()=>{
    expect(reelAt(.36,0)).toMatchObject({caption:'Da…',bite:0});
    expect(reelAt(1.08,0)).toMatchObject({caption:'Da!',bite:0});
    expect(reelAt(2.1,0)!.open).toBeGreaterThan(.9);
    expect(reelAt(2.6,0)).toMatchObject({caption:'CHOMP!',bite:1,open:0,split:0});
  });
  it('keeps Nova’s balloons together until the scream, then apart after it',()=>{
    expect(reelAt(.6,1)).toMatchObject({yell:0,split:0});
    expect(reelAt(1.35,1)).toMatchObject({yell:1,split:0});
    expect(reelAt(2.4,1)).toMatchObject({yell:1,split:1,bite:0});
    expect(reelAt(3.35,1)).toMatchObject({yell:0,split:1,bite:0});
  });
});
