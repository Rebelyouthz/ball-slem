import '../tools/balance/browser';
import '../src/rpg/SaveStore';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { feedback } from '../src/audio/Lines';
import { episodes, recording, replayLines, scenes } from '../src/audio/StoryVoices';
import { timings } from '../src/audio/Timings';
import { INTRO, STORY } from '../src/rpg/catalog/Story';
import { newStory } from '../src/rpg/Story';

it('keeps recordings in step with the English subtitles and both language packs', () => {
  const script = scenes.flatMap(s => s.lines);
  const ids = new Set<string>();
  expect(script).toHaveLength(95);
  expect(script).toEqual([...INTRO, ...STORY.flatMap(s => [...s.found, ...s.home, ...(s.built ?? [])])]);
  expect(recording(['vex', 'Unrecorded'])).toBeNull();
  script.forEach((line, i) => {
    const clip = recording(line)!;
    expect(clip.name).toBe(`talk${i}`);
    expect(clip.marks).toHaveLength(line[1].split(/\s+/).length);
  });
  for (const lang of ['en', 'sv'] as const) {
    const dir = `public/audio/lines/${lang}`;
    const {lines} = JSON.parse(readFileSync(dir+'/credits.json','utf8'));
    const count = lang === 'en' ? script.length : 21;
    for (const name of [...Object.keys(feedback), 'up', 'down', ...script.slice(0, count).map((_, i) => 'talk'+i)]) {
      expect(readFileSync(`${dir}/${name}.mp3`).length).toBeGreaterThan(800);
      expect(lines[name].seconds).toBeGreaterThan(0.15);
      if (name.startsWith('talk')) expect(lines[name].speaker).toBe(script[Number(name.slice(4))][0]);
      expect(ids.has(lines[name].generation_id)).toBe(false);
      ids.add(lines[name].generation_id);
    }
    expect(timings[lang]).toHaveLength(count);
    for (const marks of timings[lang]) {
      expect(marks[0]).toBe(0);
      expect(marks.every((n,i) => n < 1000 && (!i || n >= marks[i-1]))).toBe(true);
    }
  }
});

it('reveals only the introduction and scenes reached in this save', () => {
  const story = newStory();
  const unlocked = () => scenes.filter(s => s.unlocked(story)).map(s => s.first);
  expect(unlocked()).toEqual([0]);
  story.step=1;
  story.told.push('key');
  expect(unlocked()).toEqual([0,6,8]);
  story.told.push('key+');
  expect(unlocked()).toEqual([0,6,8,10]);
  story.step = 3;
  expect(unlocked()).toContain(21);
  expect(unlocked()).not.toContain(24);
  story.told.push('radio');
  expect(unlocked()).toContain(24);
  expect(unlocked()).not.toContain(27);
  story.told.push('radio+');
  expect(unlocked()).toContain(27);
  expect(unlocked()).not.toContain(30);
});

it('unlocks every scene once and never previews the ending ahead of the campaign', () => {
  const d = newStory();
  const unlocked = () => scenes.filter(s => s.unlocked(d));
  expect(unlocked()).toHaveLength(1);
  for (const [index, step] of STORY.entries()) {
    const n = unlocked().length;
    d.step = index + 1;
    expect(unlocked()).toHaveLength(n + 1);
    expect(unlocked().at(-1)?.lines).toBe(step.found);
    d.told.push(step.id);
    expect(unlocked()).toHaveLength(n + 2);
    expect(unlocked().at(-1)?.lines).toBe(step.home);
    if (step.built) {
      d.told.push(step.id + '+');
      expect(unlocked().at(-1)?.lines).toBe(step.built);
    }
  }
  expect(unlocked()).toHaveLength(29);
});

it('plays only the unlocked part of a chapter and cannot request locked scenes by index', () => {
  const d = newStory();
  expect(episodes(d)).toEqual([[0]]);
  expect(replayLines(1, d, true)).toEqual([]);
  expect(replayLines(999, d, false)).toEqual([]);
  d.step = 1;
  expect(episodes(d)).toEqual([[0], [1]]);
  expect(replayLines(1, d, true)).toEqual(STORY[0].found);
  d.told.push('key');
  const snapshot = JSON.stringify(d);
  expect(episodes(d)).toEqual([[0], [1, 2]]);
  expect(replayLines(2, d, false)).toEqual(STORY[0].home);
  expect(replayLines(1, d, true)).toEqual([...STORY[0].found, ...STORY[0].home]);
  expect(replayLines(3, d, true)).toEqual([]);
  expect(JSON.stringify(d)).toBe(snapshot);
});
