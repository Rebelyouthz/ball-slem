/**
 * Builds the script from tools/plan/manus/{a,b,c,d}.txt:
 *
 *   node tools/plan/manus.mjs
 *
 * writes docs/masterplan/02-manus.md for people and docs/masterplan/repliker.json for the game.
 *
 *   # P1|svensk rubrik|English heading
 *   ~ what the picture shows
 *   K:warm|svensk replik|English line      who, with which face
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { FACES, VEX_FACES, WHO } from './faces.mjs';

const here = new URL('./manus/', import.meta.url);
const docs = new URL('../../docs/masterplan/', import.meta.url);

const FACELESS = 'HTBCDG';

const LABEL = { EP: 'Epilog', BO: 'Efter slutet' };
const lines = [];
const out = [
  `# Manuset

![Skolans trappa](../../src/assets/art/scenes/scene-steps.webp)

Alla nya repliker på båda språken. De gamla, inspelade replikerna ligger kvar i spelet som de är och nämns bara där de kommer in.

- **Fet** är den som talar. Raden under är engelskan.
- *Kursivt* är vad som syns i bild.
- \`{dödar}\` byts mot ditt riktiga antal döda dyk.
- Inget av det här är inspelat. Rösterna spelas in först när du har sagt ja till handlingen.
`,
];

let scene = '';
let n = 0;
for (const part of 'abcd') {
  for (const line of readFileSync(new URL(`${part}.txt`, here), 'utf8').split('\n')) {
    if (!line.trim()) continue;
    if (line[0] === '#') {
      const [id, sv, en] = line.slice(2).split('|');
      scene = id;
      n = 0;
      out.push(`\n## ${LABEL[id] ?? (id[0] === 'X' ? 'Överallt' : id)}. ${sv}\n\n${en}\n`);
    } else if (line[0] === '~') out.push(`\n*${line.slice(2)}*\n`);
    else {
      const [head, sv, en] = line.split('|');
      const [who, mood] = head.split(':');
      const id = `${scene}-${String(++n).padStart(2, '0')}`;
      const known = who === 'V' ? VEX_FACES : FACES;
      if (!WHO[who] || !sv || !en) throw new Error(`${id}: ${line}`);
      if (FACELESS.includes(who) ? mood : !known.includes(mood)) throw new Error(`${id}: ${WHO[who][0]} has no face "${mood}"`);
      lines.push({ id, who: WHO[who][1], ...(mood && { mood }), sv, en });
      out.push(`- **${WHO[who][0]}:** ${sv}\n  > ${en}`);
    }
  }
}

writeFileSync(new URL('02-manus.md', docs), out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n');
writeFileSync(new URL('repliker.json', docs), JSON.stringify(lines, null, 0).replaceAll('},{', '},\n{') + '\n');

const spoken = lines.filter((l) => l.who !== 'hr' && l.who !== 'text');
const letters = spoken.reduce((sum, l) => sum + l.sv.length + l.en.length, 0);
console.log(`${lines.length} lines, ${spoken.length} spoken, about ${Math.round(letters / 2)} credits for both languages`);
