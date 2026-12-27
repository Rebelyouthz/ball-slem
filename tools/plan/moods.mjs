/** Which face every recorded line is said with, taken from the script. Run it after new lines: node tools/plan/moods.mjs */
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const script = new Map(JSON.parse(read('docs/masterplan/repliker.json')).map((l) => [`${l.who}|${l.sv}`, l.mood]));
const by = {};
for (const [, id, who, sv] of read('src/story/Act.ts').matchAll(/'([a-z0-9-]+)': \['(\w+)', tr`([^`]*)`/g)) {
  const mood = script.get(`${who}|${sv}`);
  if (mood) (by[mood] ??= []).push(id);
}
const rows = Object.keys(by).sort().map((m) => `  ${m}: '${by[m].join(' ')}',`);
writeFileSync(new URL('src/story/ActMoods.ts', root), `/** Made by tools/plan/moods.mjs out of the script. Do not edit. */
const BY_MOOD: Readonly<Record<string, string>> = {
${rows.join('\n')}
};

const moods = new Map(Object.entries(BY_MOOD).flatMap(([mood, ids]) => ids.split(' ').map((id) => [id, mood] as const)));

/** The face a recorded line was written for. */
export const moodOf = (take: string | undefined): string | undefined => (take ? moods.get(take) : undefined);
`);
console.log(Object.values(by).flat().length, 'lines');
