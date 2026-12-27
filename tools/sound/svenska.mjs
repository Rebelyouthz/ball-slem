// node tools/sound/svenska.mjs > missing.json: every Swedish line that has no Swedish recording yet, with speaker and number.
import { build } from 'esbuild';
import { existsSync } from 'node:fs';
const src = `
import { EN } from './src/i18n/en.ts';
import { sideTakes } from './src/audio/SideTakes.ts';
import { scenes } from './src/audio/StoryVoices.ts';
const back = new Map(); for (const [sv, en] of Object.entries(EN)) if (!back.has(en)) back.set(en, sv);
const list = [];
for (const s of scenes) s.lines.forEach((l, i) => list.push({ id: s.first + i, who: l[0], sv: back.get(l[1]) ?? l[1], en: l[1] }));
for (const [who, en, id] of sideTakes) list.push({ id, who, sv: back.get(en) ?? null, en });
globalThis.OUT = list;`;
const r = await build({ stdin: { contents: src, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', platform: 'browser', define: { 'import.meta.env.DEV': 'false', 'import.meta.env.BASE_URL': '"/"' }, loader: { '.webp': 'empty', '.css': 'empty' }, logLevel: 'error' });
const store = () => ({ getItem: (k) => (k === 'abyssal_lang' || k === 'abyssal_slime_language' ? 'en' : null), setItem() {}, removeItem() {} });
Object.assign(globalThis, { window: globalThis, localStorage: store(), sessionStorage: store(), location: { search: '?lang=en', href: '' }, document: { documentElement: { lang: 'en' }, addEventListener() {}, createElement: () => ({ getContext: () => null, style: {} }) }, addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) });
new Function(r.outputFiles[0].text)();
const out = globalThis.OUT.filter((l) => !existsSync(`public/audio/lines/sv/talk${l.id}.mp3`));
console.log(JSON.stringify(out, null, 1));
