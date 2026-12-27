/**
 * Tries the whole package against a pretend Google on this computer: node prova.mjs [folder with real PNG files]
 * Nothing here leaves the machine and nothing costs money.
 */
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const HERE = dirname(fileURLToPath(import.meta.url));
const REAL = process.argv[2];
const KEY = 'AIzaProvnyckelSomInteFinns_0123456789ab';
const box = await mkdtemp(join(tmpdir(), 'bildpaket å '));
const node = (args, env = {}) => new Promise((done) => {
  const p = spawn(process.execPath, args, { cwd: tmpdir(), env: { ...process.env, KOR_FORT: '1', ...env } });
  let out = '';
  p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
  p.on('close', (code) => done({ code, out }));
});
const built = await node([join(HERE, 'bygg.mjs'), box]);
if (built.code) throw new Error(built.out);

// ---- a small PNG writer
const table = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (tag, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(tag, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
function png(w, h, on) {
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x / w, y / h)) raw.set([40, 200, 120, 255], y * (w * 4 + 1) + 1 + x * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const discs = (cols, rows, slip = 0) => (x, y) => { const u = (x * cols) % 1 - 0.5 - slip, v = (y * rows) % 1 - 0.5; return u * u + v * v < 0.1; };

// ---- the pretend Google
const text = await readFile(join(box, 'jobb.js'), 'utf8');
const jobs = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)).omgangar.flatMap((b) => b.jobb);
const seen = [], tries = {}, wrong = [];
let mode = 'ok', polls = 0;
const server = createServer(async (req, res) => {
  let body = ''; for await (const d of req) body += d;
  const send = (code, data, head = {}) => { res.writeHead(code, { 'content-type': Buffer.isBuffer(data) ? 'video/mp4' : 'application/json', ...head }); res.end(Buffer.isBuffer(data) ? data : JSON.stringify(data)); };
  if (req.headers['x-goog-api-key'] !== KEY) return send(400, { error: { code: 400, message: 'API key not valid. Please pass a valid API key.', status: 'INVALID_ARGUMENT' } });
  if (req.url.startsWith('/v1beta/models')) return send(200, { models: [{ name: 'models/gemini-4-neon' }, { name: 'models/gemini-nano-banana-3' }] });
  if (req.url === '/v1beta/files/film-1') return send(200, { state: ++polls % 2 ? 'PROCESSING' : 'ACTIVE' });
  if (req.url === '/v1beta/files/film-1:download?alt=media') return send(200, Buffer.from('en film'));
  if (req.url !== '/v1beta/interactions') return send(404, { error: { message: 'no such address ' + req.url } });
  const b = JSON.parse(body), say = b.input.find((i) => i.type === 'text').text, job = jobs.find((j) => say.startsWith(j.text) || (typeof j.staende === 'string' && say.startsWith(j.staende)) || (j.en && say.startsWith(j.en[0])));
  if (b.model !== 'gemini-nano-banana-3' && b.model !== 'gemini-omni-1.2-flash') return send(404, { error: { code: 404, message: `models/${b.model} is not found` } });
  if (!job) { wrong.push('unknown order'); return send(400, { error: { message: 'what?' } }); }
  tries[job.id] = (tries[job.id] ?? 0) + 1;
  seen.push({ id: job.id, model: b.model, refs: b.input.filter((i) => i.type === 'image').length, format: b.response_format, store: b.store, say });
  for (const i of b.input) if (i.type === 'image' && (!i.data || !/^image\/(png|jpeg|webp)$/.test(i.mime_type))) wrong.push(`${job.id}: broken reference`);
  if (req.headers['api-revision'] !== '2026-05-20') wrong.push('revision');
  if (mode === 'poor') return send(429, { error: { code: 429, message: 'Your prepay balance is depleted.' } });
  if (job.id === 'F05a' && tries.F05a < 3) return send(429, { error: { code: 429, message: 'Quota exceeded', details: [{ retryDelay: '2s' }] } });
  if (job.id === 'F06a') return send(200, { status: 'incomplete', steps: [{ type: 'model_output', content: [{ type: 'text', text: 'I cannot paint this.' }] }] });
  if (b.response_format.type === 'video') return send(200, { steps: [{ type: 'model_output', content: [{ type: 'video', uri: `http://127.0.0.1:${server.address().port}/v1beta/files/film-1:download?alt=media` }] }] });
  const [w, h] = b.response_format.aspect_ratio.split(':').map(Number), side = Math.ceil(480 / Math.max(w, h)), square = b.response_format.aspect_ratio === '1:1' && !job.kolumner;
  let data;
  if (job.id === 'B01' && REAL) data = await readFile(join(REAL, 'chest_sheet.png'));
  else if (job.id === 'B02' && tries.B02 === 1) data = png(320, 320, discs(4, 4, 0.3));
  else if (job.id === 'K01') data = Buffer.from([255, 216, 255, 224]);
  else data = png(w * side, h * side, job.kolumner && !square ? discs(job.kolumner, job.rader) : () => true);
  send(200, { steps: [{ type: 'thought' }, { type: 'model_output', content: [{ type: 'image', mime_type: 'image/png', data: data.toString('base64') }] }] });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const bas = `--bas=http://127.0.0.1:${server.address().port}`;
const kor = (...a) => node([join(box, 'kor.mjs'), ...a, bas], { GEMINI_API_KEY: '', GOOGLE_API_KEY: '' });

let bad = 0;
const check = (what, ok, more = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FEL '} ${what}${ok ? '' : '\n' + more}`); };
const has = (f) => existsSync(join(box, 'ut', f));

let r = await kor('prov');
check('utan nyckel: säger vad man ska göra', r.code === 1 && /nyckel\.txt/.test(r.out) && !seen.length, r.out);
await writeFile(join(box, 'nyckel.txt'), Buffer.concat([Buffer.from([255, 254]), Buffer.from(`"${KEY}"\r\n`, 'utf16le')]));
r = await kor('prov');
check('provet: tre filer, jpg känns igen, nyckeln syns aldrig', r.code === 0 && has('F02a.png') && has('B01.png') && has('K01.jpg') && !r.out.includes(KEY), r.out);
check('genomskinligt bara där det ska vara det', seen.find((s) => s.id === 'B01').format.background === 'transparent' && !seen.find((s) => s.id === 'F02a').format.background, JSON.stringify(seen.map((s) => s.format)));
check('ett riktigt ark klarar kontrollen av rutnätet', /B01 .*klar/.test(r.out) && !/B01.*genomskinlig|B01.*tom ruta/.test(r.out), r.out);
r = await kor('1', '2');
check('429 väntas ut', tries.F05a === 3 && has('F05a.png'), r.out);
check('ordningen följer referenserna', seen.findIndex((s) => s.id === 'F02b') > seen.findIndex((s) => s.id === 'F02a') && has('F12b.png'), r.out);
check('en vägrad bild stoppar bara dem som bygger på den', r.code === 1 && !has('F06a.png') && !has('F06b.png') && /F06b/.test(r.out) && has('F07a.png'), r.out);
check('ett dåligt ark görs om en gång av sig självt', tries.B02 === 2 && !/B02.*TITTA/.test(r.out), r.out);
r = await kor('B02', '--om', '--not', 'warmer light');
check('gör om: den gamla sparas och önskemålet kommer med', has('B02.png') && existsSync(join(box, 'ut', 'gammalt', 'B02~1.png')) && seen.at(-1).say.endsWith('warmer light'), r.out);
r = await kor('F02a', 'F02b', '--hoj');
check('stående varianter får egna namn och egna referenser', has('F02a-hoj.png') && has('F02b-hoj.png') && seen.at(-1).format.aspect_ratio === '9:16', r.out);
r = await kor('B03', '--rutor', '--om');
check('ruta för ruta', (await readdir(join(box, 'ut'))).filter((f) => f.startsWith('B03-')).length === 8, r.out);
r = await kor('FILM01', 'FILM02');
const film = seen.filter((s) => s.id.startsWith('FILM'));
check('film: första och sista bilden följer med, filen hämtas', has('FILM01.mp4') && has('FILM02.mp4') && film.find((s) => s.id === 'FILM02').refs === 2 && film.find((s) => s.id === 'FILM01').store === true && film.find((s) => s.id === 'FILM01').format.duration === '9s', r.out);
r = await kor('X01');
check('effekt utan startbild', has('X01.mp4') && seen.at(-1).refs === 0, r.out);
r = await kor('3', '--max', '0.9');
check('pengastoppet håller', r.code === 2 && /Stopp/.test(r.out), r.out);
mode = 'poor'; r = await kor('4', '--max', '99');
check('slut på pengar: säger det, sparar det som är klart', r.code === 2 && /inga pengar/.test(r.out), r.out);
mode = 'ok'; r = await kor('4', '--max', '99', '--modell', 'finns-inte');
check('fel modell: listar dem som finns', r.code === 2 && /gemini-nano-banana-3/.test(r.out), r.out);
r = await kor('bilder', '--max', '99', '--samtidigt', '8');
const pictures = jobs.filter((j) => j.typ !== 'film');
check('alla bilder', pictures.filter((j) => !has(j.id + '.png') && !has(j.id + '.jpg')).map((j) => j.id).join() === 'F06a,F06b', r.out.slice(-900));
check('högst tre referenser, aldrig fel format', seen.every((s) => s.refs <= 3) && !wrong.length, wrong.join());
await writeFile(join(box, 'ut', 'stor-1.jpg'), Buffer.alloc(14e6)); await writeFile(join(box, 'ut', 'stor-2.jpg'), Buffer.alloc(14e6));
r = await kor('packa', '--stora');
const zips = await readdir(join(box, 'skicka'));
const list = await new Promise((done) => { const p = spawn('python3', ['-I', '-c', 'import sys,zipfile\nn=0\nfor f in sys.argv[1:]:\n z=zipfile.ZipFile(f)\n assert z.testzip() is None\n n+=len(z.namelist())\nprint(n)', ...zips.map((f) => join(box, 'skicka', f))]); let o = ''; p.stdout.on('data', (d) => (o += d)); p.stderr.on('data', (d) => (o += d)); p.on('close', () => done(o.trim())); });
const count = (await readdir(join(box, 'ut'))).filter((f) => /\.(png|jpg|mp4)$/.test(f)).length;
check(`packningen: ${zips.length} zip-filer med ${list} filer`, zips.length >= 2 && Number(list) === count + 1, r.out + list);
r = await kor();
check('läget', /16\s+klipp 2\/14/.test(r.out), r.out);
const rapport = await readFile(join(box, 'ut', 'RAPPORT.md'), 'utf8');
check('rapporten', /F06a/.test(rapport) && /Gick inte/.test(rapport) && !rapport.includes(KEY), rapport.slice(0, 500));
server.close();
if (process.env.SPARA) { await cp(box, process.env.SPARA, { recursive: true }); }
await rm(box, { recursive: true, force: true });
console.log(bad ? `\n${bad} fel` : '\nAllt stämmer');
process.exitCode = bad ? 1 : 0;
