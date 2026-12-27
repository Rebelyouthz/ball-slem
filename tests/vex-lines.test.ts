import '../tools/balance/browser';
import '../src/rpg/SaveStore';
import { expect, it } from 'vitest';
import { scenes } from '../src/audio/StoryVoices';
import { timings } from '../src/audio/Timings';
import { sideTakes } from '../src/audio/SideTakes';
import { sideTakesSv } from '../src/audio/SideTakesSv';
import { vexLine } from '../src/ui/VexLines';

it('directs every recorded Vex line with valid word cues in both languages', () => {
  for (const lang of ['en', 'sv'] as const) {
    const lines = scenes.flatMap(s => s.lines).map(([who], id) => ({ who, id, marks: timings[lang][id] }));
    const side = lang === 'en' ? sideTakes : sideTakesSv;
    lines.push(...side.map(([who, , id, , marks]) => ({ who, id, marks })));
    for (const { who, id, marks } of lines) {
      const acting = vexLine(`talk${id}`);
      expect(acting.pose === 'calm', `${lang} talk${id}`).toBe(who !== 'vex');
      if (acting.lead) {
        expect(acting.lead).not.toBe(acting.pose);
        expect(marks[acting[lang]!], `${lang} talk${id}`).toBeGreaterThan(0);
      }
    }
  }
});

it('times the deadpan punchline with the start of the second sentence', () => {
  const cue = vexLine('talk213');
  expect(cue).toMatchObject({ lead: 'weary', pose: 'smug' });
  for (const [lang, word] of [['en', 'It'], ['sv', 'Det']] as const) {
    const text = (lang === 'en' ? sideTakes : sideTakesSv).find(t => t[2] === 213)![1];
    expect(text.split(' ')[cue[lang]!]).toBe(word);
  }
  expect(vexLine()).toEqual({ pose: 'calm' });
});
