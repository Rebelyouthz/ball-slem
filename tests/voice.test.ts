import '../tools/balance/browser';
import '../src/rpg/SaveStore';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { feedback } from '../src/audio/Lines';
import { recording, scenes } from '../src/audio/StoryVoices';
import { timings } from '../src/audio/Timings';
import { newStory } from '../src/rpg/Story';

it('keeps recordings in step with the English subtitles and both language packs', () => {
  const script = scenes.flatMap(s => s.lines);
  const ids = new Set<string>();
  expect(script).toHaveLength(21);
  expect(recording(['vex', 'Unrecorded'])).toBeNull();
  script.forEach((line, i) => {
    const clip = recording(line)!;
    expect(clip.name).toBe(`talk${i}`);
    expect(clip.marks).toHaveLength(line[1].split(/\s+/).length);
  });
  for (const lang of ['en', 'sv'] as const) {
    const dir = `public/audio/lines/${lang}`;
    const {lines} = JSON.parse(readFileSync(dir+'/credits.json','utf8'));
    for (const name of [...Object.keys(feedback), 'up', 'down', ...script.map((_, i) => 'talk'+i)]) {
      expect(readFileSync(`${dir}/${name}.mp3`).length).toBeGreaterThan(800);
      expect(lines[name].seconds).toBeGreaterThan(0.15);
      expect(ids.has(lines[name].generation_id)).toBe(false);
      ids.add(lines[name].generation_id);
    }
    expect(timings[lang]).toHaveLength(script.length);
    for (const marks of timings[lang]) {
      expect(marks[0]).toBe(0);
      expect(marks.every((n,i) => n < 1000 && (!i || n >= marks[i-1]))).toBe(true);
    }
  }
});

it('reveals only the introduction and scenes reached in this save', () => {
  const story = newStory();
  const unlocked = () => scenes.map(s=>s.unlocked(story));
  expect(unlocked()).toEqual([true,false,false,false,false,false,false]);
  story.step=1;
  story.told.push('key');
  expect(unlocked()).toEqual([true,true,true,false,false,false,false]);
  story.told.push('key+');
  expect(unlocked()[3]).toBe(true);
});
