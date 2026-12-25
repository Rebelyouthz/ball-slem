import { bookScene, completeScene, sceneIds } from '../src/rpg/Scenes';
import { beforeEach,expect,it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { achievements } from '../src/platform/Achievements';
import { newSave,saveStore } from '../src/rpg/SaveStore';
import { diveProgress, meritSources, resumeMerits, profile, equipFrame, frameOf } from '../src/rpg/Profile';
import { GameSimulation } from '../src/game/GameSimulation';
import { resumeSuspendedRun, saveCheckpointSuspend } from '../src/game/dive/Checkpoints';

beforeEach(()=>{
  wipeDisk();
  saveStore.data=newSave();
  achievements.unlocked.clear();
});

it('explains only first discoveries and shows level and pose gains',()=>{
  const d=saveStore.data;
  d.story.step=2;
  d.completedContracts=['one'];
  const start=meritSources();
  d.completedContracts.push('one','two');
  d.tricks={front:12};
  d.stunts={haul:3};
  d.pairs={rain:true,stitch:true};
  const summary=diveProgress(start);
  expect(summary).toMatchObject({merit:14,earned:5,oldLevel:3,level:4,poseGained:true,rankGained:false});
  expect(summary.gains).toMatchObject({contracts:1,chapters:0,tricks:1,stunts:1,pairs:2});
  expect(diveProgress(start)).toEqual(summary);
  expect(profile().merit).toBe(14);
});

it('reports the earned rank even with a cosmetic title selected',()=>{
  const d=saveStore.data;
  d.story.step=7;
  d.displayRank=0;
  const start=meritSources();
  d.story.step++;
  const s=diveProgress(start);
  expect(s.rankGained).toBe(true);
  expect(s.name).not.toBe(s.rank);
  expect(s.gains.chapters).toBe(4);
});

it('rebases gains on resume so the village does not count towards this dive',()=>{
  const sim=new GameSimulation();
  sim.startRun('profile');
  const d=saveStore.data;
  d.pairs={rain:true};
  sim.depth=240;
  saveCheckpointSuspend(sim);
  d.claimedQuests.push('while-away');
  expect(resumeSuspendedRun(sim)).toBe(true);
  expect(diveProgress(sim.meritStart!).gains).toMatchObject({pairs:1,quests:0});
  d.stunts={twins:2};
  saveCheckpointSuspend(sim);
  expect(resumeSuspendedRun(sim)).toBe(true);
  expect(diveProgress(sim.meritStart!).gains).toMatchObject({pairs:1,quests:0,stunts:1});
  sim.startRun('daily',true);
  expect(sim.meritStart).toBeUndefined();
});

it('does not recreate profile points when loading legacy or invalid checkpoint fields',()=>{
  saveStore.data.memories=['x'];
  const now=meritSources();
  for (const saved of [undefined,{}, {memories:-3}, {memories:NaN}]) {
    expect(resumeMerits(saved)).toEqual(now);
  }
});

it('unlocks frames from existing pair discoveries and keeps them cosmetic across reloads',()=>{
  const d=saveStore.data;
  d.pairs={rain:true,stitch:true};
  const before=profile();
  expect(frameOf()).toBe('classic');
  expect(equipFrame('retired')).toBe(false);
  expect(equipFrame('shark')).toBe(false);
  expect(equipFrame('rain')).toBe(true);
  expect(equipFrame('stitch')).toBe(true);
  saveStore.data=newSave();
  saveStore.load();
  expect(frameOf()).toBe('stitch');
  expect(profile()).toEqual(before);
  expect(equipFrame('classic')).toBe(true);
  expect(frameOf()).toBe('classic');
  saveStore.data.profileFrame='shark';
  expect(frameOf()).toBe('classic');
});

it('unlocks Rest in Pieces only for six distinct recovered faces, and preserves it on reload',()=>{
  const d=saveStore.data;
  d.reunions={saw:99,pop:1,short:2,shot:1,soup:1};
  for(const id of ['saw','pop','short','shot','soup','pancake'] as const) {
    (d.looks??={})[id]={count:100,depth:220};
  }
  expect(equipFrame('wake')).toBe(false);
  d.reunions.pancake=1;
  expect(equipFrame('wake')).toBe(true);
  saveStore.data=newSave();saveStore.load();
  expect(frameOf()).toBe('wake');
  delete saveStore.data.looks!.saw;
  expect(frameOf()).toBe('classic');
});

it('counts distinct playable letters across old saves, checkpoints and replays',()=>{
  const story=saveStore.data.story;
  story.decisions={tale_echo:{pick:1,progress:99}};
  story.stage={finished:{tale_receipt:true,tale_weight:true,tale_lift:false}};
  Object.assign(story.stage.finished!,{retired:true,tale_parcel:'no'});
  const start=meritSources();
  expect(start.scenes).toBe(2);
  expect(equipFrame('director')).toBe(false);
  expect(resumeMerits({quests:0}).scenes).toBe(2);
  bookScene('tale_echo');
  expect(completeScene('tale_echo',0)).toBeUndefined();
  expect(meritSources().scenes).toBe(2);
  expect(completeScene('tale_echo',1)).toBeTruthy();
  expect(diveProgress(start).gains.scenes).toBe(1);
  expect(equipFrame('director')).toBe(true);
  saveStore.data=newSave(); saveStore.load();
  expect(frameOf()).toBe('director');
  expect(resumeMerits({scenes:1}).scenes).toBe(2);
  const replay=meritSources();
  bookScene('tale_echo');
  expect(completeScene('tale_echo',1)).toBeTruthy();
  expect(diveProgress(replay).gains.scenes).toBe(0);
  for(const id of sceneIds)saveStore.data.story.stage!.finished![id]=true;
  expect(meritSources().scenes).toBe(6);
  expect(frameOf()).toBe('director');
});
