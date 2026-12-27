import { sideTakes } from './SideTakes';
import { sideTakesSv } from './SideTakesSv';
import { lang, tr } from '../i18n';
import { INTRO, STORY, type Line } from '../rpg/catalog/Story';
import type { StorySave } from '../rpg/Story';
import { ACT, type ActLine } from '../story/Act';
import { ACT_SECONDS } from '../story/ActSeconds';
import { timings } from './Timings';

// Recording IDs are permanent. Adding dialogue in a later chapter must not move existing takes.
const chapters = [
  { id: 'key', first: 6, home: tr`En arm kort`, built: tr`Första stygnet` },
  { id: 'smith', first: 13, home: tr`Tillbaka vid ässjan`, built: tr`Slipstenen` },
  { id: 'radio', first: 21, home: tr`Smaken av grus`, built: tr`Tolv dagar kvar` },
  { id: 'engineer', first: 30, home: tr`Hämta en stol`, built: tr`Något i kapseln` },
  { id: 'nova', first: 40, home: tr`Ett rum åt Nova`, built: tr`Min lilla bit` },
  { id: 'seal', first: 49, home: tr`Bara en dörr`, built: tr`Kartan i valvet` },
  { id: 'code', first: 57, home: tr`Lovar du?` },
  { id: 'overseer', first: 64, home: tr`Tystnaden efteråt` },
  { id: 'roots', first: 73, home: tr`Tre slag, sedan två` },
  { id: 'song', first: 79, home: tr`Kvarnens gata` },
  { id: 'mother', first: 86, home: tr`Den öppna vägen` },
];

interface Scene {
  title: string;
  chapter: number;
  first: number;
  lines: readonly Line[];
  unlocked(save: StorySave): boolean;
}

export const scenes: Scene[] = [
  { title: tr`Välkommen till Randen`, chapter: 0, first: 0, lines: INTRO, unlocked: () => true },
];
for (const part of chapters) {
  if (part.first >= timings[lang].length) continue;
  const i = STORY.findIndex(s => s.id === part.id);
  const step = STORY[i];
  const chapter = i + 1;
  const first = part.first;
  scenes.push(
    { title: step.title, first, chapter, lines: step.found, unlocked: d => d.step > i },
    { title: part.home, first: first + step.found.length, chapter, lines: step.home, unlocked: d => d.told.includes(step.id) },
  );
  if (step.built && part.built) {
    scenes.push({
      title: part.built, first: first + step.found.length + step.home.length, chapter,
      lines: step.built, unlocked: d => d.told.includes(step.id + '+'),
    });
  }
}

const takes = new Map<Line, number>();
for (const scene of scenes) scene.lines.forEach((line, i) => takes.set(line, scene.first + i));

// Chats, wake lines and radio exchanges are composed at runtime, so identity alone won't match.
export function sideRecording([who, text]: Line) {
  const take = (lang === 'en' ? sideTakes : sideTakesSv).find(t => t[0] === who && t[1] === text);
  if (!take) return null;
  const [, , id, seconds, marks] = take;
  return { name: `talk${id}` as const, seconds, marks };
}

/** The lines of the new acts are known by name. Their words are timed by how long they are. */
const acted = new Map<Line, ActLine>(Object.entries(ACT).map(([id, line]) => [line, id as ActLine]));

function actRecording(line: Line) {
  const name = acted.get(line);
  if (!name || !ACT_SECONDS[lang][name]) return null;
  const words = line[1].split(/\s+/);
  const all = words.reduce((n, w) => n + w.length + 1, 0);
  let at = 0;
  const marks = words.map((w) => {
    const from = Math.round((at / all) * 1000);
    at += w.length + 1;
    return from;
  });
  return { name, seconds: ACT_SECONDS[lang][name], marks };
}

export function recording(line: Line) {
  const act = actRecording(line);
  if (act) return act;
  const index = takes.get(line);
  if (index === undefined) return sideRecording(line);
  const marks = timings[lang][index];
  return marks ? { name: `talk${index}` as const, marks } : null;
}

/** Only return scenes the player has actually reached, even midway through a chapter. */
export function episodes(save: StorySave) {
  const chapters = new Map<number, number[]>();
  scenes.forEach((s, index) => {
    if (!s.unlocked(save)) return;
    if (!chapters.has(s.chapter)) chapters.set(s.chapter, []);
    chapters.get(s.chapter)!.push(index);
  });
  return [...chapters.values()];
}

export function replayLines(index: number, save: StorySave, continuous: boolean) {
  const scene = scenes[index];
  if (!scene?.unlocked(save)) return [];
  if (!continuous) return [...scene.lines];
  return scenes.filter(s => s.chapter === scene.chapter && s.unlocked(save)).flatMap(s => s.lines);
}
