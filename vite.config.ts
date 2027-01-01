import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
// @ts-expect-error A plain script, shared with the tools that write the plan.
import { planPage } from './tools/plan/page.mjs';

/** The game waits for the language choice, but its code does not have to: the browser fetches it at once. */
const fetchGameEarly: Plugin = {
  name: 'fetch-game-early',
  transformIndexHtml: {
    order: 'post',
    handler: (_html, ctx) =>
      ctx.path !== '/index.html' ? [] : Object.values(ctx.bundle ?? {})
        .filter((c) => c.type === 'chunk' && c.facadeModuleId?.endsWith('/src/boot.ts'))
        .flatMap((c) => [c.fileName, ...(c.type === 'chunk' ? c.imports : [])])
        .map((file) => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `./${file}` }, injectTo: 'head' as const })),
  },
};

/** Which commit this is, and from which day. It stands at the bottom of the settings, so nobody has to guess what is live. */
const stamp = (): string => {
  const day = new Date().toISOString().slice(0, 10);
  try {
    const run = (c: string): string => execSync(c, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    return `${run('git rev-parse --short HEAD')}${run('git status --porcelain -- src index.html') ? '+' : ''} · ${day}`;
  } catch {
    return day;
  }
};

/** `demo`, `desktop` and `android` are built for itch.io, see src/edition.ts. */
const edition = process.env.VITE_EDITION ?? 'web';
const forItch = edition !== 'web';

/** itch.io takes a thousand files. The voices go in packs, and the pictures that are small are written into the code. */
const VOICES = 'public/audio/lines';
/** What is said further down than the demo goes stays out of it: it is smaller, and nothing is given away. */
const LATER = /^(k(7|8|9|1\d|2\d)|a[2-9]|tale)-/;
const voices = edition === 'demo' ? (['sv', 'en'] as const).flatMap((l) => readdirSync(`${VOICES}/${l}`).filter((f) => f.endsWith('.mp3') && !LATER.test(f)).sort().map((f) => `lines/${l}/${f.slice(0, -4)}`)) : [];
const FAR_BELOW = /^(elva_|miner_|dt-(behind|edge|breakfast|signed|mother|tree|dream)-|zone-(up|nothing|well|vault|well2|vault2|root2|heart2)-)/;
const PACK = 26;
const packs: Record<string, readonly [number, number, number]> = {};
const bytes: Buffer[][] = [];
voices.forEach((key, i) => {
  const n = Math.floor(i / PACK);
  const pack = (bytes[n] ??= []);
  const data = readFileSync(`public/audio/${key}.mp3`);
  packs[key] = [n, pack.reduce((sum, b) => sum + b.length, 0), data.length];
  pack.push(data);
});
const out = forItch ? `dist-${edition}` : 'dist';
const trimForItch: Plugin = {
  name: 'trim-for-itch',
  apply: 'build',
  closeBundle() {
    if (!forItch) return;
    // The films that are shown on other pages, and what only the web page needs.
    for (const f of readdirSync(out)) if (/\.(mp4|vtt)$/.test(f) && !['last-looks.mp4', 'wild-builds.mp4'].includes(f)) rmSync(`${out}/${f}`);
    rmSync(`${out}/plan`, { recursive: true, force: true });
    if (edition !== 'demo') return;
    rmSync(`${out}/audio/lines`, { recursive: true, force: true });
    // The end of the story lies three thousand metres below the end of the demo.
    for (const f of readdirSync(`${out}/assets`)) if (FAR_BELOW.test(f)) rmSync(`${out}/assets/${f}`);
    bytes.forEach((pack, n) => writeFileSync(`${out}/audio/pack-${n}.bin`, Buffer.concat(pack)));
  },
};

export default defineConfig({
  define: { __BUILD__: JSON.stringify(stamp()), __PACKS__: voices.length ? JSON.stringify(packs) : 'null' },
  plugins: [fetchGameEarly, ...(forItch ? [trimForItch] : [planPage()])],
  base: './',
  server: {
    port: 5173,
    strictPort: false,
  },
  build: {
    target: 'es2022',
    outDir: out,
    emptyOutDir: true,
    assetsDir: 'assets',
    sourcemap: false,
    // The same small picture stands in many places on the page of the plan. Written into the HTML it would come every time.
    assetsInlineLimit: (file, content) => (file.includes('/src/plan/art/') ? false : edition === 'demo' && file.endsWith('.webp') ? content.length < 15000 : undefined),
    rollupOptions: {
      input: forItch ? { index: 'index.html' } : { index: 'index.html', plan: 'plan/index.html' },
      output: {
        // The renderer rarely changes, so a new version of the game does not download it again.
        manualChunks: (id) => (id.includes('node_modules/pixi.js') ? 'pixi' : undefined),
      },
    },
  },
});
