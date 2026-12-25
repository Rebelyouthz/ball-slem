import '../tools/balance/browser';
import '../src/rpg/SaveStore';
import { TALES } from '../src/rpg/catalog/Quests';
import { letters } from '../src/rpg/Letters';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { recording } from '../src/audio/StoryVoices';
import { sideTakes } from '../src/audio/SideTakes';
import { ASIDES } from '../src/rpg/catalog/Memories';
import { CHATS, NOT_YET, WAKE, type Line } from '../src/rpg/catalog/Story';

const chats: Line[] = [
  ...ASIDES.flatMap(s => s.lines),
  ...NOT_YET,
  ...CHATS.map(({who, text}): Line => [who, text]),
  ...WAKE.flatMap(w => w.texts.map((text): Line => ['kaelen', text])),
];

it('matches freshly composed lines, leaves deliberate silence alone and requires the right speaker', () => {
  for (const [who, text] of chats) {
    const take = recording([who, text]);
    if (text === '…') expect(take).toBeNull();
    else expect(take?.name, text).toBeTruthy();
    expect(recording([who === 'vex' ? 'nova' : 'vex', text])).toBeNull();
  }
});

it('ships unique English performances with complete word timings', () => {
  const root = 'public/audio/lines/en/';
  const { lines } = JSON.parse(readFileSync(root+'credits.json', 'utf8'));
  const unique = new Set(Object.values<{generation_id: string}>(lines).map(l => l.generation_id));
  expect(unique.size).toBe(Object.keys(lines).length);
  sideTakes.forEach(([who, text, id, duration, marks], index) => {
    const name = 'talk'+id;
    expect(id).toBe(95 + index);
    expect(recording([who, text])?.name).toBe(name);
    expect(lines[name]).toMatchObject({ speaker: who, seconds: duration });
    expect(readFileSync(root+name+'.mp3').length).toBeGreaterThan(800);
    expect(marks).toHaveLength(text.split(/\s+/).length);
    expect(marks[0]).toBe(0);
    expect(marks.every((t, i) => t < 1000 && (!i || t >= marks[i-1]))).toBe(true);
  });
});

it('voices each letter, its conversation, question and both possible endings', () => {
  for (const q of TALES) {
    const {who, ask, options} = letters[q.id];
    for (const text of [q.storyQuote, ask, ...options.map(o => o.reply)]) {
      expect(recording([who, text]), text).toBeTruthy();
    }
    for (const line of q.reply!) expect(recording(line), line[1]).toBeTruthy();
  }
});
