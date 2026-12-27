#!/usr/bin/env node
/**
 * Gör bilderna och klippen i jobb.js med Googles modeller och lägger dem i mappen "ut".
 * Behöver Node 18 eller nyare. Inga paket behöver installeras.
 *
 *   node kor.mjs                    visar läget, gör ingenting och kostar ingenting
 *   node kor.mjs prov               tre provbilder
 *   node kor.mjs bilder             alla bilder som saknas
 *   node kor.mjs 4                  bara omgång 4
 *   node kor.mjs K01 K02            bara de beställningarna
 *   node kor.mjs film               introfilmens klipp
 *   node kor.mjs varelser           klippen där varelserna rör sig
 *   node kor.mjs packa              lägger allt i zip-filer i mappen "skicka"
 *   node kor.mjs visa K01           skriver ut beställningen
 *   node kor.mjs nasta 5            de fem nästa som saknas och går att göra nu
 *
 *   --torr                          räknar bara ut vad det skulle kosta
 *   --max 20                        stannar när allt sammanlagt har kostat 20 dollar (annars 15)
 *   --om                            gör om, även om bilden finns (den gamla sparas i ut/gammalt)
 *   --not "mörkare bakgrund"        en rad till modellen om vad som ska bli annorlunda
 *   --hoj                           den stående varianten, för de bilder som har en
 *   --rutor                         gör ett ark ruta för ruta i stället för allt på en gång
 *   --samtidigt 4                   hur många som görs på samma gång
 */
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rename, stat, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, 'ut');
const OLD = join(OUT, 'gammalt');
const LOG = join(OUT, 'logg.json');
const PER_PICTURE = { 512: 0.017, '1K': 0.0336, '2K': 0.0504, '4K': 0.113, '8K': 0.3402 };
const PER_REFERENCE = 0.002;
const PER_SECOND = { '360p': 0.023, '720p': 0.07, '1080p': 0.104, '4k': 0.209 };

// ---------------------------------------------------------------- arguments
const words = [];
const flag = {};
const argv = process.argv.slice(2);
const takesValue = new Set(['max', 'not', 'samtidigt', 'modell', 'filmmodell', 'bas', 'upplosning']);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith('--')) { words.push(a); continue; }
  const [name, inline] = a.slice(2).split(/=(.*)/s);
  flag[name] = takesValue.has(name) ? inline ?? argv[++i] : true;
}
const BASE = (flag.bas ?? process.env.GEMINI_BASE_URL ?? 'https://generativelanguage.googleapis.com').replace(/\/$/, '');
const PICTURE_MODEL = flag.modell ?? 'gemini-nano-banana-3';
const FILM_MODEL = flag.filmmodell ?? 'gemini-omni-1.2-flash';
const CAP = Number(flag.max ?? 15);
const LANES = Math.max(1, Math.min(8, Number(flag.samtidigt ?? 4)));

const stop = (text, code = 1) => { console.error('\n' + text); process.exit(code); };
const kr = (d) => d.toFixed(2).replace('.', ',') + ' dollar';
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000 * (process.env.KOR_FORT ? 0.01 : 1)));

if (typeof fetch !== 'function') stop('Din Node är för gammal. Hämta den senaste på https://nodejs.org och försök igen.');

// ---------------------------------------------------------------- the orders
const source = await readFile(join(HERE, 'jobb.js'), 'utf8');
const DATA = JSON.parse(source.slice(source.indexOf('{'), source.lastIndexOf('}') + 1));
const jobs = DATA.omgangar.flatMap((b) => b.jobb.map((j) => ({ ...j, omgang: b.nr })));
const byId = new Map(jobs.map((j) => [j.id.toLowerCase(), j]));

const log = existsSync(LOG) ? JSON.parse(await readFile(LOG, 'utf8')) : { kostat: 0, klart: {} };
let saving = Promise.resolve();
function save() {
  saving = saving.then(async () => {
    await mkdir(OUT, { recursive: true });
    await writeFile(LOG, JSON.stringify(log, null, 1));
    await writeFile(join(OUT, 'klart.js'), 'window.KLART = ' + JSON.stringify(log.klart) + ';\n');
    await writeFile(join(OUT, 'RAPPORT.md'), report());
  });
  return saving;
}

function report() {
  const rows = Object.entries(log.klart).map(([name, k]) => `| ${name} | ${k.namn} | ${k.fil} | ${k.titta?.length ? k.titta.join('; ') : 'ser rätt ut för datorn'} |`);
  const failed = Object.entries(log.fel ?? {}).map(([name, why]) => `| ${name} | ${why.replace(/[|\n]/g, ' ')} |`);
  return [
    '# Rapport', '',
    `${rows.length} filer klara. Ungefärlig kostnad: ${kr(log.kostat)}.`, '',
    '| Beställning | Namn | Fil | Att titta på |', '| --- | --- | --- | --- |', ...rows, '',
    ...(failed.length ? ['## Gick inte', '', '| Beställning | Varför |', '| --- | --- |', ...failed, ''] : []),
  ].join('\n');
}

/** A finished file, whatever kind of picture the model answered with. */
const found = (name) => ['png', 'jpg', 'webp', 'mp4'].map((e) => join(OUT, `${name}.${e}`)).find((p) => existsSync(p));
const mime = (path) => ({ '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' })[extname(path).toLowerCase()];

/** One thing to make. A sheet can become many of these with --rutor. */
function tasksFor(job) {
  const tall = Boolean(flag.hoj && job.staende);
  const end = tall ? '-hoj' : '';
  const pick = (r) => (r.startsWith('ut:') ? r.slice(3) + (tall && (job.typ === 'film' || job.staenderef) ? '-hoj' : '') : r);
  const base = { job, tall, refs: (job.ref ?? []).map(pick), needs: [], name: job.id + end };
  if (job.typ === 'film') base.refs = [job.start, job.slut].filter(Boolean).map(pick);
  base.needs = base.refs.filter((r) => !r.startsWith('ref/'));
  if (flag.rutor && job.rutor) {
    return job.rutor.map(([cell, text]) => ({ ...base, name: `${job.id}-${cell}`, cell: text, square: true }));
  }
  return [base];
}

function price(t) {
  const { job } = t;
  if (job.typ === 'film') return job.sek * (PER_SECOND[flag.upplosning ?? job.res] ?? 0.07) + t.refs.length * PER_REFERENCE;
  return (PER_PICTURE[t.square ? '1K' : job.storlek] ?? 0.0504) + t.refs.length * PER_REFERENCE;
}

const choose = (list) => {
  const out = new Map();
  const add = (job) => { if (job && !out.has(job.id)) { for (const r of job.ref ?? []) if (r.startsWith('ut:')) add(byId.get(r.slice(3).toLowerCase())); for (const r of [job.start, job.slut]) if (r?.startsWith('ut:')) add(byId.get(r.slice(3).toLowerCase())); out.set(job.id, job); } };
  for (const w of list) {
    const x = w.toLowerCase();
    if (x === 'prov') DATA.prov.forEach((id) => add(byId.get(id.toLowerCase())));
    else if (x === 'bilder' || x === 'alla') jobs.filter((j) => j.typ !== 'film').forEach(add);
    else if (x === 'film') jobs.filter((j) => j.typ === 'film' && j.omgang === 1).forEach(add);
    else if (x === 'varelser') jobs.filter((j) => j.typ === 'film' && j.omgang !== 1).forEach(add);
    else if (/^\d+$/.test(x)) jobs.filter((j) => j.omgang === Number(x) && j.typ !== 'film').forEach(add);
    else if (byId.has(x)) add(byId.get(x));
    else stop(`Jag hittar ingen beställning som heter ${w}. Skriv bara "node kor.mjs" för att se vad som finns.`);
  }
  return [...out.values()];
};

// ---------------------------------------------------------------- the key
async function readKey() {
  const env = process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY;
  if (env?.trim()) return env.trim();
  for (const name of ['nyckel.txt', 'nyckel.txt.txt']) {
    const path = join(HERE, name);
    if (!existsSync(path)) continue;
    const raw = await readFile(path);
    const text = raw[0] === 0xff && raw[1] === 0xfe ? raw.toString('utf16le') : raw.toString('utf8');
    const key = text.split(/\s+/).map((s) => s.replace(/^[\uFEFF"'=]+|["']+$/g, '')).find((s) => /^[A-Za-z0-9_.-]{30,}$/.test(s));
    if (key) return key;
  }
  return stop('Jag hittar ingen nyckel. Öppna nyckel.txt i den här mappen, klistra in nyckeln från AI Studio, spara och kör igen.');
}
let KEY = '';

class Halt extends Error {}
class Refused extends Error {}

async function call(path, body) {
  let last = '';
  for (let turn = 0; turn < 6; turn++) {
    let res;
    try {
      res = await fetch(path.startsWith('http') ? path : BASE + path, {
        method: body ? 'POST' : 'GET',
        headers: { 'x-goog-api-key': KEY, 'Api-Revision': '2026-05-20', ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(290_000),
      });
    } catch (e) {
      last = 'ingen kontakt med Google (' + (e.cause?.code ?? e.name) + ')';
      await wait(5 * 2 ** turn);
      continue;
    }
    if (res.ok) return res;
    const text = await res.text();
    let error = {};
    try { const j = JSON.parse(text); error = (Array.isArray(j) ? j[0] : j).error ?? {}; } catch { /* not JSON */ }
    const message = String(error.message ?? text).slice(0, 400);
    last = `${res.status} ${message}`;
    if (res.status === 401 || res.status === 403 || /api key not valid|api_key_invalid/i.test(message)) throw new Halt(`Google säger nej till nyckeln: ${message}`);
    if (/prepay|billing|balance|credit/i.test(message) && [400, 402, 429].includes(res.status)) throw new Halt(`Det finns inga pengar kvar på nyckeln, eller så är betalningen inte påslagen i AI Studio: ${message}`);
    if (res.status === 404) throw new Halt(`Modellen finns inte för din nyckel. ${await candidates()}`);
    if (res.status === 429 || res.status >= 500) {
      const told = Number(res.headers.get('retry-after')) || Number(/"retryDelay":\s*"(\d+)/.exec(text)?.[1]);
      await wait(Math.min(180, told || 8 * 2 ** turn));
      continue;
    }
    throw new Refused(last);
  }
  throw new Refused(last);
}

async function candidates() {
  try {
    const res = await fetch(`${BASE}/v1beta/models?pageSize=200`, { headers: { 'x-goog-api-key': KEY } });
    const names = ((await res.json()).models ?? []).map((m) => m.name.replace('models/', '')).filter((n) => /banana|image|omni|veo/i.test(n));
    return names.length ? `De här finns: ${names.join(', ')}. Välj med --modell eller --filmmodell.` : '';
  } catch { return ''; }
}

const answer = (data, type) => (data.steps ?? []).filter((s) => s.type === 'model_output').flatMap((s) => s.content ?? []).filter((c) => c.type === type).at(-1);
const said = (data) => (answer(data, 'text')?.text ?? data.error?.message ?? data.status ?? 'tomt svar').toString().slice(0, 200);

async function reference(r) {
  const path = r.startsWith('ref/') ? join(HERE, r) : found(r);
  if (!path) throw new Refused(`referensen ${r} saknas`);
  return { type: 'image', mime_type: mime(path), data: (await readFile(path)).toString('base64') };
}

function promptOf(t, keyed = false) {
  const { job } = t;
  let text = t.cell ? job.en[0] + t.cell + (keyed && job.en[2] ? job.en[2] : job.en[1]) : (t.tall && job.staende !== true ? job.staende : keyed && job.textfarg ? job.textfarg : job.text);
  if (flag.not) text += `\n\nImportant this time: ${flag.not}`;
  return text;
}

async function makePicture(t) {
  const { job } = t;
  const see = job.frilagd && !job.platt;
  const res = await call('/v1beta/interactions', {
    model: PICTURE_MODEL,
    store: false,
    input: [{ type: 'text', text: promptOf(t) }, ...(await Promise.all(t.refs.map(reference)))],
    response_format: {
      type: 'image', mime_type: 'image/png',
      aspect_ratio: t.square ? '1:1' : t.tall ? '9:16' : job.format,
      image_size: t.square ? '1K' : job.storlek,
      ...(see ? { background: 'transparent' } : {}),
    },
  });
  const data = await res.json();
  const img = answer(data, 'image');
  if (!img?.data) throw new Refused(`modellen svarade utan bild (${said(data)})`);
  const bytes = Buffer.from(img.data, 'base64');
  const kind = bytes[0] === 0xff ? 'jpg' : bytes.subarray(8, 12).toString() === 'WEBP' ? 'webp' : 'png';
  return { bytes, kind, notes: kind === 'png' ? inspect(bytes, t) : [] };
}

async function makeFilm(t) {
  const { job } = t;
  const res = await call('/v1beta/interactions', {
    model: FILM_MODEL,
    store: true,
    input: [...(await Promise.all(t.refs.map(reference))), { type: 'text', text: promptOf(t) }],
    response_format: { type: 'video', duration: `${job.sek}s`, aspect_ratio: t.tall ? '9:16' : '16:9', resolution: flag.upplosning ?? job.res, delivery: 'uri' },
  });
  const data = await res.json();
  const film = answer(data, 'video');
  if (film?.data) return { bytes: Buffer.from(film.data, 'base64'), kind: 'mp4', notes: [] };
  const id = /files\/([\w-]+)/.exec(film?.uri ?? '')?.[1];
  if (!id) throw new Refused(`modellen svarade utan film (${said(data)})`);
  for (let i = 0; i < 90; i++) {
    const file = await (await call(`/v1beta/files/${id}`)).json();
    const state = file.state ?? file.file?.state;
    if (state === 'ACTIVE') return { bytes: Buffer.from(await (await call(`/v1beta/files/${id}:download?alt=media`)).arrayBuffer()), kind: 'mp4', notes: [] };
    if (state === 'FAILED') throw new Refused('filmen blev inte klar hos Google');
    await wait(5);
  }
  throw new Refused('filmen blev aldrig klar hos Google');
}

// ---------------------------------------------------------------- a first look at the picture
/** Reads an ordinary 8-bit PNG. Enough to see whether the background is gone and the grid is right. */
function pixels(b) {
  let at = 8, w = 0, h = 0, type = 0, depth = 0, lace = 0;
  const parts = [];
  while (at < b.length) {
    const len = b.readUInt32BE(at), tag = b.toString('latin1', at + 4, at + 8), body = b.subarray(at + 8, at + 8 + len);
    if (tag === 'IHDR') { w = body.readUInt32BE(0); h = body.readUInt32BE(4); depth = body[8]; type = body[9]; lace = body[12]; }
    if (tag === 'IDAT') parts.push(body);
    if (tag === 'IEND') break;
    at += 12 + len;
  }
  const n = { 0: 1, 2: 3, 4: 2, 6: 4 }[type];
  if (depth !== 8 || lace || !n) return { w, h };
  const raw = inflateSync(Buffer.concat(parts)), row = w * n, px = Buffer.alloc(row * h);
  for (let y = 0, i = 0; y < h; y++) {
    const f = raw[i++], o = y * row;
    for (let x = 0; x < row; x++, i++) {
      const a = x >= n ? px[o + x - n] : 0, up = y ? px[o + x - row] : 0;
      let add = 0;
      if (f === 1) add = a;
      else if (f === 2) add = up;
      else if (f === 3) add = (a + up) >> 1;
      else if (f === 4) {
        const c = x >= n && y ? px[o + x - row - n] : 0, p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c);
        add = pa <= pb && pa <= pc ? a : pb <= pc ? up : c;
      }
      px[o + x] = raw[i] + add;
    }
  }
  return { w, h, n, px };
}

function inspect(bytes, t) {
  const { job } = t, notes = [];
  let p;
  try { p = pixels(bytes); } catch { return ['filen går inte att läsa']; }
  const [a, b] = (t.square ? '1:1' : t.tall ? '9:16' : job.format).split(':').map(Number);
  if (Math.abs(p.w / p.h / (a / b) - 1) > 0.04) notes.push(`fel format, ${p.w} x ${p.h}`);
  if (!p.px || !job.frilagd || job.platt) return notes;
  const solid = (x, y) => p.n !== 4 || p.px[(y * p.w + x) * 4 + 3] > 24;
  const share = (x0, y0, x1, y1) => { let on = 0, all = 0; for (let y = Math.round(y0); y < y1; y += 2) for (let x = Math.round(x0); x < x1; x += 2) { all++; if (solid(x, y)) on++; } return on / Math.max(1, all); };
  if (share(0, 0, p.w, p.h) > 0.94) return [...notes, 'bakgrunden är inte genomskinlig'];
  if (t.square || !job.kolumner) return notes;
  const cw = p.w / job.kolumner, ch = p.h / job.rader;
  const empty = [], cross = [];
  for (let r = 0; r < job.rader; r++) for (let c = 0; c < job.kolumner; c++) {
    if (share(c * cw, r * ch, (c + 1) * cw, (r + 1) * ch) < 0.015) empty.push(r * job.kolumner + c + 1);
    if (c && share(c * cw - 2, r * ch, c * cw + 2, (r + 1) * ch) > 0.04) cross.push(`${r * job.kolumner + c}/${r * job.kolumner + c + 1}`);
    if (r && share(c * cw, r * ch - 2, (c + 1) * cw, r * ch + 2) > 0.04) cross.push(`${(r - 1) * job.kolumner + c + 1}/${r * job.kolumner + c + 1}`);
  }
  if (empty.length) notes.push(`tom ruta: ${empty.join(', ')}`);
  if (cross.length) notes.push(`något går över kanten mellan ruta ${cross.slice(0, 6).join(', ')}`);
  return notes;
}

// ---------------------------------------------------------------- making things
async function make(t) {
  const began = Date.now();
  const cost = price(t);
  let best;
  for (let turn = 0; turn < 2; turn++) {
    if (log.kostat + cost > CAP) throw new Halt(`Stopp: nästa bild skulle ta summan över ${kr(CAP)}. Kör igen med --max ${Math.ceil(CAP + 10)} om du vill fortsätta.`);
    const got = t.job.typ === 'film' ? await makeFilm(t) : await makePicture(t);
    log.kostat += cost;
    if (!best || got.notes.length < best.notes.length) best = got;
    if (!best.notes.length) break;
  }
  const before = found(t.name);
  if (before) {
    await mkdir(OLD, { recursive: true });
    const n = (await readdir(OLD)).filter((f) => f.startsWith(t.name + '~')).length + 1;
    await rename(before, join(OLD, `${t.name}~${n}${extname(before)}`));
  }
  const file = `${t.name}.${best.kind}`;
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, file), best.bytes);
  log.klart[t.name] = { namn: t.job.namn, fil: 'ut/' + file, titta: best.notes, nar: new Date().toISOString().slice(0, 16) };
  delete log.fel?.[t.name];
  await save();
  return { seconds: Math.round((Date.now() - began) / 1000), notes: best.notes };
}

async function run(list) {
  const todo = list.flatMap(tasksFor).filter((t, i) => (flag.om && words.some((w) => w.toLowerCase() === t.job.id.toLowerCase())) || !found(t.name));
  const total = todo.reduce((s, t) => s + price(t), 0);
  console.log(todo.length ? `${todo.length} att göra, ungefär ${kr(total)}. Hittills har allt kostat ${kr(log.kostat)}, och jag stannar vid ${kr(CAP)}.` : 'Allt i den omgången finns redan.');
  if (flag.torr || !todo.length) { for (const t of flag.torr ? todo : []) console.log(`  ${t.name.padEnd(12)} ${t.job.namn}`); return; }
  KEY = await readKey();
  const waiting = new Set(todo), busy = new Map(), lost = new Set();
  let done = 0, halted = null;
  while (waiting.size || busy.size) {
    if (!halted) for (const t of waiting) {
      if (busy.size >= LANES) break;
      if (t.needs.some((n) => lost.has(n))) { waiting.delete(t); lost.add(t.name); (log.fel ??= {})[t.name] = 'bilden den bygger på blev inte av'; console.log(`      ${t.name}: hoppas över, bilden den bygger på saknas`); continue; }
      if (!t.needs.every((n) => found(n)) || [...busy.keys()].some((b) => t.needs.includes(b.name))) continue;
      waiting.delete(t);
      busy.set(t, make(t).then((r) => {
        done++;
        console.log(`[${done}/${todo.length}] ${t.name} ${t.job.namn}: klar på ${r.seconds} s, ${kr(log.kostat)} hittills${r.notes.length ? '. TITTA: ' + r.notes.join('; ') : ''}`);
      }).catch(async (e) => {
        if (e instanceof Halt) { halted = e; waiting.add(t); return; }
        lost.add(t.name);
        (log.fel ??= {})[t.name] = e.message;
        console.log(`      ${t.name} ${t.job.namn}: gick inte. ${e.message}`);
        await save();
      }).finally(() => busy.delete(t)));
    }
    if (halted && !busy.size) break;
    if (!busy.size) { if (waiting.size) { for (const t of waiting) console.log(`      ${t.name}: väntar på ${t.needs.filter((n) => !found(n)).join(', ')}`); } break; }
    await Promise.race(busy.values());
  }
  await save();
  if (halted) stop(halted.message + `\n${done} av ${todo.length} blev klara. Det som är klart är sparat, och nästa körning fortsätter där den här slutade.`, 2);
  console.log(`\nKlart: ${done} av ${todo.length}. Bilderna ligger i mappen "ut", och listan står i ut/RAPPORT.md.`);
  if (lost.size) { console.log(`De här blev inte av: ${[...lost].join(', ')}`); process.exitCode = 1; }
}

// ---------------------------------------------------------------- showing
function show(id) {
  const job = byId.get(String(id).toLowerCase());
  if (!job) stop(`Jag hittar ingen beställning som heter ${id}.`);
  for (const t of tasksFor(job).slice(0, flag.rutor ? 99 : 1)) {
    console.log(`JOB: ${t.name} (${job.namn})\nSAVE AS: ut/${t.name}.${job.typ === 'film' ? 'mp4' : 'png'}`);
    console.log(job.typ === 'film' ? `FORMAT: ${t.tall ? '9:16' : '16:9'}, ${job.sek} seconds, ${job.res}` : `FORMAT: ${t.square ? '1:1' : t.tall ? '9:16' : job.format}, ${t.square ? '1K' : job.storlek}${job.frilagd && !job.platt ? ', transparent background' : ''}`);
    console.log(job.typ === 'film' ? `FIRST FRAME: ${t.refs[0] ? where(t.refs[0]) : 'none'}\nLAST FRAME: ${t.refs[1] ? where(t.refs[1]) : 'none'}` : 'REFERENCE IMAGES, IN THIS ORDER:\n' + t.refs.map((r, i) => `  ${i + 1}. ${where(r)}`).join('\n'));
    console.log(`LOOK FOR: ${job.titta?.join('; ') || '-'}\nPROMPT:\n${promptOf(t, flag.farg)}\n`);
  }
}
const where = (r) => (r.startsWith('ref/') ? r : `ut/${r}.png` + (found(r) ? '' : ' (not made yet)'));

function status() {
  console.log('Bildpaketet\n');
  for (const b of DATA.omgangar) {
    const p = b.jobb.filter((j) => j.typ !== 'film'), f = b.jobb.filter((j) => j.typ === 'film');
    const n = (l) => l.filter((j) => found(j.id)).length;
    const left = p.filter((j) => !found(j.id)).flatMap(tasksFor).reduce((s, t) => s + price(t), 0);
    console.log(`${String(b.nr).padStart(2)}. ${b.namn.padEnd(34)} bilder ${String(n(p)).padStart(2)}/${String(p.length).padEnd(3)}${f.length ? ` klipp ${n(f)}/${f.length}` : ''}${left ? `  kvar för ${kr(left)}` : ''}`);
  }
  console.log(`\nHittills har det kostat ungefär ${kr(log.kostat)}.\n\nVanligast:\n  node kor.mjs prov      tre provbilder\n  node kor.mjs bilder    alla bilder som saknas\n  node kor.mjs film      introfilmens klipp\n  node kor.mjs packa     zip-filer att skicka tillbaka`);
}

// ---------------------------------------------------------------- packing
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
/** Pictures and film do not get smaller by zipping, so they are stored as they are. */
function zip(files) {
  const body = [], list = [];
  let at = 0;
  for (const { name, data } of files) {
    const n = Buffer.from(name), sum = crc(data), head = Buffer.alloc(30), dir = Buffer.alloc(46);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x0800, 6); head.writeUInt16LE(0x5c21, 12);
    head.writeUInt32LE(sum, 14); head.writeUInt32LE(data.length, 18); head.writeUInt32LE(data.length, 22); head.writeUInt16LE(n.length, 26);
    dir.writeUInt32LE(0x02014b50, 0); dir.writeUInt16LE(20, 4); dir.writeUInt16LE(20, 6); dir.writeUInt16LE(0x0800, 8); dir.writeUInt16LE(0x5c21, 14);
    dir.writeUInt32LE(sum, 16); dir.writeUInt32LE(data.length, 20); dir.writeUInt32LE(data.length, 24); dir.writeUInt16LE(n.length, 28); dir.writeUInt32LE(at, 42);
    body.push(head, n, data); list.push(dir, n); at += 30 + n.length + data.length;
  }
  const size = list.reduce((s, b) => s + b.length, 0), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(size, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...body, ...list, end]);
}

async function pack() {
  const names = existsSync(OUT) ? (await readdir(OUT)).filter((f) => /\.(png|jpg|webp|mp4)$/i.test(f)).sort() : [];
  if (!names.length) stop('Det finns inget i mappen "ut" att packa än.');
  let sharp;
  const load = async () => { try { sharp = (await import('sharp')).default; } catch { /* not installed */ } };
  await load();
  if (!sharp && !flag.stora) {
    console.log('Hämtar ett litet bildverktyg som krymper filerna ...');
    spawnSync('npm', ['install', '--no-save', '--no-audit', '--no-fund', 'sharp'], { cwd: HERE, shell: true, stdio: 'inherit' });
    await load();
  }
  if (!sharp) console.log('Jag kunde inte krympa bilderna, så zip-filerna blir fler. Det gör inget.');
  const limit = 25 * 1024 * 1024, dir = join(HERE, 'skicka');
  await mkdir(dir, { recursive: true });
  let part = [], size = 0, count = 0;
  const close = async () => { if (part.length) await writeFile(join(dir, `bilder-${++count}.zip`), zip(part)); part = []; size = 0; };
  for (const f of names) {
    let data = await readFile(join(OUT, f)), name = f;
    if (sharp && /\.png$/i.test(f)) { data = await sharp(data).webp({ quality: 92, alphaQuality: 100, smartSubsample: true }).toBuffer(); name = f.replace(/\.png$/i, '.webp'); }
    if (size + data.length > limit) await close();
    part.push({ name, data }); size += data.length;
  }
  if (existsSync(LOG)) part.push({ name: 'logg.json', data: await readFile(LOG) });
  await close();
  console.log(`${names.length} filer ligger nu i ${count} zip-fil${count > 1 ? 'er' : ''} i mappen "skicka". Ladda upp dem i chatten med Claude.`);
}

// ---------------------------------------------------------------- start
const [first, ...rest] = words;
if (!first) status();
else if (first === 'visa') show(rest[0]);
else if (first === 'nasta') {
  const ready = jobs.filter((j) => (flag.film ? true : j.typ !== 'film') && !found(j.id) && tasksFor(j)[0].needs.every((n) => found(n)));
  for (const j of ready.slice(0, Number(rest[0] ?? 5))) console.log(`${j.id.padEnd(8)} ${j.namn}`);
} else if (first === 'packa') await pack();
else await run(choose(words));
if (first && existsSync(OUT)) await stat(OUT);
