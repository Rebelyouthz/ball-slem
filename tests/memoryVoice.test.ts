import { wipeDisk } from '../tools/balance/browser';
import { beforeEach, expect, it } from 'vitest';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { memoryLines } from '../src/rpg/Memories';
import { ASIDES, MEMORIES } from '../src/rpg/catalog/Memories';
import { recording } from '../src/audio/StoryVoices';
import { scenes } from '../src/rpg/Scenes';
import { letters } from '../src/rpg/Letters';

beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
});

it('does not disclose conversations just because a memory was collected', () => {
  const d = saveStore.data;
  const sample = MEMORIES.find(m => m.id === 'sample')!;
  expect(memoryLines('all')).toEqual([]);
  expect(memoryLines(sample.id)).toEqual([]);
  d.memories.push(sample.id);
  expect(memoryLines(sample.id)).toEqual([['vex', sample.text]]);
  d.story.told.push('a_sample');
  expect(memoryLines(sample.id)).toEqual([['vex', sample.text], ...ASIDES.find(a => a.id === 'a_sample')!.lines]);
  expect(memoryLines('all')).toEqual(memoryLines(sample.id));
});

it('orders the recovered story and plays each unlocked aside once without changing progress', () => {
  const d = saveStore.data;
  d.memories = MEMORIES.map(m => m.id).reverse();
  d.story.told.push(...ASIDES.map(a => a.id));
  const snapshot = JSON.stringify(d);
  const all = memoryLines('all');
  expect(all[0]).toEqual(['vex', MEMORIES[0].text]);
  expect(all).toHaveLength(MEMORIES.length + ASIDES.flatMap(a => a.lines).length);
  for (const line of all) if (line[1] !== '…') expect(recording(line), line[1]).toBeTruthy();
  expect(JSON.stringify(d)).toBe(snapshot);
});

it('records both routes through each side room in the voice of its author', () => {
  for (const [id, scene] of Object.entries(scenes)) {
    for (const text of scene.tips) expect(recording([letters[id].who, text]), text).toBeTruthy();
  }
});
