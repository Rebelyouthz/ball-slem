import { defineConfig, type Plugin } from 'vite';
// @ts-expect-error A plain script, shared with the tools that write the plan.
import { planPage } from './tools/plan/page.mjs';

/** The game waits for the language choice, but its code does not have to: the browser fetches it at once. */
const fetchGameEarly: Plugin = {
  name: 'fetch-game-early',
  transformIndexHtml: {
    order: 'post',
    handler: (html, ctx) =>
      ctx.path !== '/index.html' ? [] : Object.values(ctx.bundle ?? {})
        .filter((c) => c.type === 'chunk' && c.facadeModuleId?.endsWith('/src/boot.ts'))
        .flatMap((c) => [c.fileName, ...(c.type === 'chunk' ? c.imports : [])])
        // Shared imports may already have a preload from the entry chunk.
        .filter((file) => !html.includes(`href="./${file}"`))
        .map((file) => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `./${file}` }, injectTo: 'head' as const })),
  },
};

export default defineConfig({
  plugins: [fetchGameEarly, planPage()],
  base: './',
  server: {
    port: 5173,
    strictPort: false,
  },
  build: {
    target: 'es2022',
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    // The same small picture stands in many places on the page of the plan. Written into the HTML it would come every time.
    assetsInlineLimit: (file) => (file.includes('/src/plan/art/') ? false : undefined),
    rollupOptions: {
      input: { index: 'index.html', plan: 'plan/index.html' },
      output: {
        // The renderer rarely changes, so a new version of the game does not download it again.
        manualChunks: (id) => (id.includes('node_modules/pixi.js') ? 'pixi' : undefined),
      },
    },
  },
});
