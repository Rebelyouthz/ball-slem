import { recordPhoto, setPhotoTarget } from '../src/rpg/EyeAlbum';
import { wipeDisk } from '../tools/balance/browser';
import { beforeEach,expect,it } from 'vitest';
import { newSave,saveStore } from '../src/rpg/SaveStore';
import { countGoal,cycleRank,day,goals,profile,portraitOptions,swapGoal } from '../src/rpg/Profile';
import { achievements } from '../src/platform/Achievements';

beforeEach(()=>{wipeDisk();saveStore.data=newSave();achievements.unlocked.clear()});
it('rolls one unfinished goal and awards one badge for two goals',()=>{
  const first=goals();
  countGoal(first[0].event);
  expect(swapGoal(0)).toBe(true);
  expect(goals()[0].event).not.toBe(first[0].event);
  expect(goals()[0].count).toBe(0);
  expect(swapGoal(1)).toBe(false);
  for (const [i,g] of goals().entries()) {
    for(let n=0;n<g.target+1;n++) countGoal(g.event);
    expect(saveStore.data.badges??0).toBe(i===0?0:1);
    expect(goals()[i].count).toBe(g.target);
  }
  saveStore.data=newSave();
  saveStore.load();
  expect(day().earned).toBe(true);
  const next=new Date();
  next.setDate(next.getDate()+1);
  expect(day(next).counts).toEqual([0,0,0]);
  expect(day().changed).toBe(false);
  expect(saveStore.data.badges).toBe(1);
});
it('keeps title cosmetic and unique merits separate from run level',()=>{
  const d=saveStore.data;
  d.story.step=7;
  d.completedContracts=['one','one'];
  d.tricks={first:19,second:1};
  d.memories=['x'];
  expect(profile()).toMatchObject({merit:32,level:9,tier:1,shown:1});
  cycleRank();
  expect(profile()).toMatchObject({merit:32,level:9,tier:1,shown:0});
  cycleRank();
  expect(profile().shown).toBe(1);
});

it('unlocks a pose every four levels and ignores a locked selection',()=>{
  saveStore.data.profilePose=1;
  expect(portraitOptions(3)).toMatchObject({index:0,count:1,next:4});
  expect(portraitOptions(4)).toMatchObject({index:1,count:2,next:8});
  expect(portraitOptions(48)).toMatchObject({count:13,next:0});
});
it('grants cosmetic prizes retroactively without paying the old milestones again',()=>{
  const d=saveStore.data;
  const gold=d.gold;
  for(const [prizes,best] of [4499,4500,5000,6000,7500].entries()){
    d.bestDepth=best;
    expect(portraitOptions(1)).toMatchObject({prizes,helmet:prizes>=2});
  }
  d.hideHelmet=true;
  saveStore.save();
  saveStore.data=newSave();
  saveStore.load();
  expect(portraitOptions(1)).toMatchObject({prizes:4,helmet:false});
  expect(saveStore.data.gold).toBe(gold);
});

it('records all six outtakes across reloads and gives the profile exactly one level', async () => {
  const { collectFace, foundFaces, outtakes } = await import('../src/rpg/Outtakes');
  const start = profile();
  const gold = saveStore.data.gold;
  for (const [i, face] of outtakes.entries()) {
    expect(profile().level).toBe(start.level);
    expect(collectFace(0)).toEqual({ face, discovered: true, count: i+1 });
    saveStore.data = newSave();
    saveStore.load();
    expect(foundFaces()).toBe(i + 1);
  }
  expect(profile().level).toBe(start.level + 1);
  for (let i=0; i<24; i++) expect(collectFace(i).discovered).toBe(false);
  expect(profile().merit).toBe(start.merit + 4);
  expect(saveStore.data.gold).toBe(gold);
  saveStore.data.outtakes = 900;
  expect(foundFaces()).toBe(0);
  expect(profile().level).toBe(start.level);
});

it('keeps a targeted photo across misses and rewards a full album only once, including old saves', () => {
  const d = saveStore.data;
  const before = profile();
  setPhotoTarget(d, 'catch');
  expect(recordPhoto(d,'return').fresh).toBe(true);
  expect(d.replayEye).toBe(true);
  expect(recordPhoto(d,'return').fresh).toBe(false);
  expect(recordPhoto(d,'swallow').complete).toBe(false);
  expect(d.eyeTarget).toBe('catch');
  expect(profile().level).toBe(before.level);
  expect(recordPhoto(d,'catch').complete).toBe(true);
  expect(d.replayEye).toBe(false);
  expect(d.eyeTarget).toBeUndefined();
  expect(recordPhoto(d,'catch').complete).toBe(false);
  expect(profile().merit).toBe(before.merit + 4);
  saveStore.save();
  saveStore.data = newSave();
  saveStore.load();
  expect(profile().level).toBe(before.level + 1);
});

it('cancels the shot after one untargeted replay and ignores duplicate poses', () => {
  const d = saveStore.data;
  d.replayEye = true;
  d.eyePhotos = ['catch','catch','return'];
  expect(recordPhoto(d,'return').complete).toBe(false);
  expect(d.replayEye).toBe(false);
  expect(profile().merit).toBe(0);
});
