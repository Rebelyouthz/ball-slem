/**
 * Builds the picture package that is given to Antigravity (or used by hand): node bygg.mjs <empty folder>
 * Checks every order on the way, so that a mistake shows up here and not after it has been paid for.
 */
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REFS, refFile, refId } from './mall.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const TO = process.argv[2];
if (!TO) throw new Error('node bygg.mjs <folder>');

const files = (await readdir(join(HERE, 'jobb'))).filter((f) => f.endsWith('.mjs')).sort();
const batches = [];
for (const f of files) batches.push((await import(`./jobb/${f}`)).default);

const problems = [], made = new Map(), names = new Map();
const src = (r) => { const f = refFile(r); return f.startsWith('ut/') ? 'ut:' + refId(r).slice(3) : f; };
const one = (r, id) => {
  if (!r) return undefined;
  if (r.startsWith('ut:')) { if (!made.has(r.slice(3))) problems.push(`${id}: ${r} is not made before it`); return r; }
  if (!existsSync(join(HERE, r))) problems.push(`${id}: ${r} does not exist`);
  return r;
};

const omgangar = batches.map((b) => ({
  nr: b.nr, id: b.id, namn: b.name, varfor: b.why,
  jobb: b.jobs.map((j) => {
    if (made.has(j.id)) problems.push(`${j.id}: used twice`);
    if (!/^[A-Z]+\d+[a-z]?$/.test(j.id)) problems.push(`${j.id}: strange id`);
    const film = j.kind === 'film';
    const ref = film ? undefined : j.refs.map((r) => one(src(r), j.id));
    if (ref && ref.length > 3) problems.push(`${j.id}: ${ref.length} references`);
    for (const [cell] of j.cells ?? []) {
      if (!/^[a-z0-9]+([_-][a-z0-9]+)*$/.test(cell)) problems.push(`${j.id}: cell name ${cell}`);
      if (names.has(cell)) problems.push(`${j.id}: ${cell} is also in ${names.get(cell)}`);
      names.set(cell, j.id);
    }
    if (/undefined|\[object|abyssal slime|ball-slem|rebelyouthz/i.test(j.prompt + (j.promptKey ?? '') + (typeof j.tall === 'string' ? j.tall : ''))) problems.push(`${j.id}: a word that must not be there`);
    if (/[åäöÅÄÖ]/.test(j.prompt.replace(/"[^"]*"/g, ''))) problems.push(`${j.id}: Swedish letters in the prompt: ${/.{0,20}[åäöÅÄÖ].{0,20}/.exec(j.prompt.replace(/"[^"]*"/g, ''))[0]}`);
    const out = {
      id: j.id, namn: j.name, typ: film ? 'film' : j.cells ? 'ark' : 'bild', format: j.ratio, storlek: j.size, ref,
      sek: j.sec, res: j.res, start: one(j.start, j.id), slut: one(j.end, j.id), modell: film ? j.model : undefined,
      frilagd: j.cut || undefined, platt: j.flat || undefined, farg: j.key,
      kolumner: j.cols, rader: j.rows, rutor: j.cells, en: j.one,
      text: j.prompt, textfarg: j.promptKey && j.promptKey !== j.prompt ? j.promptKey : undefined,
      staende: j.tall || undefined, staenderef: j.tallRefs || undefined,
      titta: j.check?.length ? j.check : undefined, bruk: j.use,
    };
    made.set(j.id, out);
    return out;
  }),
}));
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }

const all = [...made.values()], pictures = all.filter((j) => j.typ !== 'film'), clips = all.filter((j) => j.typ === 'film');
const price = { '1K': 0.0336, '2K': 0.0504, '4K': 0.113 };
const cost = pictures.reduce((s, j) => s + price[j.storlek] + j.ref.length * 0.002, 0);
const first = clips.filter((j) => j.id.startsWith('FILM')), life = clips.filter((j) => !j.id.startsWith('FILM'));
const sec = (l) => l.reduce((s, j) => s + j.sek, 0);
const facts = {
  referenser: new Set(Object.values(REFS).map((r) => r.file)).size, bilder: pictures.length, rutor: pictures.reduce((s, j) => s + (j.rutor?.length ?? 1), 0), klipp: clips.length,
  film: first.length, filmsek: sec(first), varelser: life.length, varelsesek: sec(life),
  bildkostnad: Number(cost.toFixed(1)), filmkostnad: Number((sec(first) * 0.07).toFixed(1)), varelsekostnad: Number((sec(life) * 0.07).toFixed(1)),
  filmflow: sec(first) * 3, varelseflow: life.length * 10,
};
const data = { prov: ['F02a', 'B01', 'K01'], tal: facts, referenser: Object.fromEntries(Object.values(REFS).map((r) => [r.file, r.sv.replace(', fast hel', '')])), omgangar };

await mkdir(join(TO, 'ref'), { recursive: true });
await mkdir(join(TO, 'ut'), { recursive: true });
await writeFile(join(TO, 'ut', 'klart.js'), 'window.KLART = {};\n');
await cp(join(HERE, 'ref'), join(TO, 'ref'), { recursive: true });
await writeFile(join(TO, 'jobb.js'), 'window.JOBB = ' + JSON.stringify(data) + ';\n');
for (const f of await readdir(join(HERE, 'paket'))) await cp(join(HERE, 'paket', f), join(TO, f), { recursive: true });
// The look of the page comes from the game
const root = join(HERE, '..', '..');
await cp(join(root, 'node_modules/@fontsource/barlow/files/barlow-latin-500-normal.woff2'), join(TO, 'sida/barlow-500.woff2'));
await cp(join(root, 'node_modules/@fontsource/barlow/files/barlow-latin-600-normal.woff2'), join(TO, 'sida/barlow-600.woff2'));
await cp(join(root, 'node_modules/@fontsource-variable/big-shoulders/files/big-shoulders-latin-wght-normal.woff2'), join(TO, 'sida/big-shoulders.woff2'));
await cp(join(root, 'src/assets/art/scenes/cover-fall-wide.webp'), join(TO, 'sida/topp.webp'));
for (const f of ['START.html', 'AGENTS.md']) {
  const path = join(TO, f);
  if (!existsSync(path)) continue;
  const text = (await readFile(path, 'utf8')).replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in facts)) throw new Error(`${f}: ${k}`); return String(facts[k]).replace('.', f.endsWith('.html') ? ',' : '.'); });
  await writeFile(path, text);
}
console.log(facts);
