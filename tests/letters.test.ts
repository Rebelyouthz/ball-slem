import { wipeDisk } from '../tools/balance/browser';
import { beforeEach,expect,it } from 'vitest';
import { newSave,saveStore } from '../src/rpg/SaveStore';
import { advanceLetters,answer,chosen,letterLines,letters } from '../src/rpg/Letters';
import { TALES } from '../src/rpg/catalog/Quests';
import { talkHeld } from '../src/rpg/Story';

beforeEach(()=>{wipeDisk();saveStore.data=newSave()});
it('lets earlier saves answer a finished story without duplicating a chest',()=>{
  const d=saveStore.data;
  const id='tale_light';
  expect(answer(id,0)).toBe(false);
  d.claimedQuests.push(id);
  expect(answer(id,0)).toBe(false);
  talkHeld(id);
  expect(answer(id,1)).toBe(true);
  advanceLetters('jump',()=>{throw Error()});
  expect(chosen(id)?.progress).toBe(1);
  expect(answer(id,0)).toBe(true);
  expect(chosen(id)?.progress).toBe(0);
  let completions=0;
  for(let i=0;i<5;i++) advanceLetters('chest',()=>{completions++});
  expect(completions).toBe(1);
  expect(answer(id,1)).toBe(false);
  expect(d.claimedQuests).toEqual([id]);
  expect(d.gold).toBe(0);
  saveStore.data=newSave();
  saveStore.load();
  expect(chosen(id)?.complete).toBe(true);
});
for (const pick of [0,1]) it('finishes every route '+pick,()=>{
  for (const {id} of TALES) {
    saveStore.data.claimedQuests.push(id);
    talkHeld(id);
    expect(answer(id,pick)).toBe(true);
    const goal=letters[id].options[pick];
    for(let i=0;i<goal.target;i++) advanceLetters(goal.event,()=>{});
    expect(chosen(id)?.complete).toBe(true);
  }
});

it('plays only the unlocked parts of a letter and never changes the selected route', () => {
  for (const q of TALES) {
    const letter = letters[q.id];
    const start = [letter.who, q.storyQuote];
    const ask = [letter.who, letter.ask];
    expect(letterLines(q)).toEqual([start]);
    expect(letterLines(q, true)).toEqual([start, ...q.reply!, ask]);
    for (const pick of [0, 1] as const) {
      const d = saveStore.data = newSave();
      d.claimedQuests.push(q.id);
      d.story.told.push(q.id);
      expect(answer(q.id, pick)).toBe(true);
      expect(letterLines(q)).toEqual([start, ...q.reply!, ask]);
      const path = letter.options[pick];
      d.story.decisions![q.id].progress = path.target;
      const snapshot = JSON.stringify(d);
      expect(letterLines(q)).toEqual([start, ...q.reply!, ask, [letter.who, path.reply]]);
      expect(JSON.stringify(d)).toBe(snapshot);
    }
  }
});
