import { beforeEach,expect,it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { GameSimulation } from '../src/game/GameSimulation';
import { goHome } from '../src/game/home/Home';
import { deliver, deliveries } from '../src/game/side/Freight';
import { parcelPose } from '../src/rendering/world/ParcelArt';
import { newSave, saveStore } from '../src/rpg/SaveStore';

beforeEach(()=>{
  wipeDisk();
  saveStore.data=newSave();
});

for (const pick of [0,1] as const) {
  it('only plays the hand-off at the right address and keeps its resting place on reload '+pick,()=>{
    const sim=new GameSimulation();
    goHome(sim);
    const h=sim.home!;
    const dest=deliveries[pick];
    saveStore.data.story.stage={parcel:pick};
    Object.assign(sim.player,{x:h.left+dest-60,y:h.floor-24,onGround:true,facing:1});
    h.awake=10;
    expect(deliver(sim,deliveries[1-pick])).toBeUndefined();
    expect(h.parcelAt).toBeUndefined();
    expect(deliver(sim,dest-60)).toBeTruthy();
    expect(parcelPose(h,pick)).toMatchObject({x:dest-104,y:-56,tell:0});
    h.awake+=.18;
    expect(parcelPose(h,pick).y).toBeLessThan(-100);
    h.awake=10.4;
    const target=parcelPose(h,pick).x;
    expect(target).toBeGreaterThan(dest);
    h.awake=11.8;
    expect(parcelPose(h,pick).tell).toBe(1);
    expect(parcelPose(h,pick).kick>0).toBe(!!pick);
    expect(deliver(sim,dest)).toBeUndefined();
    expect(h.parcelAt).toBe(10);
    saveStore.data=newSave(); saveStore.load();
    goHome(sim);
    expect(saveStore.data.story.stage?.delivered).toBe(pick);
    expect(sim.home!.parcelAt).toBeUndefined();
    expect(parcelPose(sim.home!,pick)).toMatchObject({x:target,u:1,tell:0});
  });
}
