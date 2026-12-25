import { beforeEach, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { bus, type GameEvents } from '../src/core/EventBus';
import { GameSimulation } from '../src/game/GameSimulation';
import { resumeSuspendedRun, saveCheckpointSuspend } from '../src/game/dive/Checkpoints';
import { awardStunt, stuntRecap, trackStunt } from '../src/game/dive/Stunts';
import { diveProgress, meritSources } from '../src/rpg/Profile';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { stuntGoal, stuntMerit } from '../src/rpg/StuntMastery';

function run() {
  const sim = new GameSimulation();
  sim.startRun('mastery');
  sim.checkpointPhase = 'none';
  return sim;
}

beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
});

it('derives ranks and the next goal from lifetime hits, including existing saves', () => {
  saveStore.data.stunts = { bank: 4, hats: 5, letter: 27 };
  saveStore.save();
  saveStore.data = newSave();
  saveStore.load();
  expect(meritSources().stunts).toBe(6);
  expect(stuntGoal(0)).toMatchObject({ earned: 0, progress: 0, label: '0/1 → Bronze' });
  expect(stuntGoal(4)).toMatchObject({ earned: 1, progress: .8, label: '4/5 → Silver' });
  expect(stuntGoal(14)).toMatchObject({ earned: 2, label: '14/15 → Gold' });
  expect(stuntGoal(27)).toMatchObject({ earned: 3, progress: 1, label: 'Gold earned' });
  for (const n of [-1, NaN, 1.4, Infinity, undefined]) expect(stuntMerit(n)).toBe(0);
  expect(diveProgress(run().meritStart!).gains.stunts).toBe(0);
});

it('matches the stunt report and profile gain across multiple ranks in one dive', () => {
  const sim = run(), notices: GameEvents['stunt:done'][] = [];
  const off = bus.on('stunt:done', detail => notices.push(detail));
  try {
    for (let i=1; i<=17; i++) {
      if (i===5) trackStunt('bank');
      awardStunt(sim,'bank',120,350);
    }
    expect(notices).toHaveLength(3);
    expect(notices[1]).toMatchObject({ rank:'Silver', target:true, first:false });
    expect(notices[2]).toMatchObject({ rank:'Gold', target:false, first:false });
    expect(saveStore.data.stuntTarget).toBeUndefined();
    expect(stuntRecap(sim.stuntLog)).toMatchObject({ total:17, points:3 });
    expect(diveProgress(sim.meritStart!).gains.stunts).toBe(3);
    expect(stuntRecap(run().stuntLog).points).toBe(0);
  } finally { off(); }
});

it('keeps silver after a checkpoint without duplicating an older discovery', () => {
  const sim = run();
  sim.depth = 240;
  awardStunt(sim,'wall',100,300);
  delete sim.stuntLog.wall!.points;
  expect(stuntRecap(sim.stuntLog).points).toBe(1);
  for (let i=0; i<4; i++) awardStunt(sim,'wall',100,300);
  saveCheckpointSuspend(sim);
  sim.stuntLog = {};
  expect(resumeSuspendedRun(sim)).toBe(true);
  awardStunt(sim,'wall',100,300);
  expect(stuntRecap(sim.stuntLog)).toMatchObject({ points:2, total:6 });
  expect(diveProgress(sim.meritStart!).gains.stunts).toBe(2);
  expect(saveStore.data.stunts?.wall).toBe(6);
});

it('keeps daily, ranked, village and introductory attempts out of every tier', () => {
  saveStore.data.stunts = { train: 14 };
  const sim = run();
  for (const mode of [{isDailyRun:true},{race:{}},{home:{}},{checkpointPhase:'lab_intro'}]) {
    const other = Object.assign(Object.create(sim), mode);
    expect(awardStunt(other,'train',150,340)).toBeUndefined();
  }
  expect(meritSources().stunts).toBe(2);
  expect(saveStore.data.stunts?.train).toBe(14);
  expect(stuntRecap(sim.stuntLog).points).toBe(0);
  awardStunt(sim,'train',150,340);
  expect(stuntRecap(sim.stuntLog).points).toBe(1);
  expect(meritSources().stunts).toBe(3);
});
