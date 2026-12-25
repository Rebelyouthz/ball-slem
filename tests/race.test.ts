import { wipeDisk } from '../tools/balance/browser';
import { expect, it } from 'vitest';
import { advance, createRace, metres, opens, replay, week } from '../src/race/Rules';
import { newSave, saveStore } from '../src/rpg/SaveStore';

it('changes shafts on Monday at UTC midnight', () => {
  const t = Date.parse('2026-03-16T00:00:00Z');
  expect(opens(week(t))).toBe(t);
  expect(week(t-1)).toBe(week(t)-1);
});

it('reconstructs the same depth and rejects invalid timelines', () => {
  const r = createRace(12);
  while (!r.end) advance(r, r.step < 36 ? 30 : 15);
  expect(metres(r)).toBeGreaterThan(0);
  expect(replay(12,r.step,[1,30,37,15])).toBe(metres(r));
  expect(replay(12,r.step+1,[1,30,37,15])).toBeNull();
  expect(replay(12,40,[1,30,1,15])).toBeNull();
  expect(replay(12,40,[1,31])).toBeNull();
});

it('keeps the original campaign when a sprint ends', () => {
  wipeDisk();
  const old = saveStore.data = newSave();
  old.gold=175;
  saveStore.borrow();
  expect(saveStore.data.gold).toBe(0);
  saveStore.data.gold=5;
  saveStore.save();
  saveStore.returnCampaign();
  expect(saveStore.data).toBe(old);
  expect(saveStore.data.gold).toBe(175);
});
