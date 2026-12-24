import { defineConfig, type Plugin } from 'vite';

/** The game waits for the language choice, but its code does not have to: the browser fetches it at once. */
const fetchGameEarly: Plugin = {
  name: 'fetch-game-early',
  transformIndexHtml: {
    order: 'post',
    handler: (_html, ctx) =>
      Object.values(ctx.bundle ?? {})
        .filter((c) => c.type === 'chunk' && c.facadeModuleId?.endsWith('/src/boot.ts'))
        .flatMap((c) => [c.fileName, ...(c.type === 'chunk' ? c.imports : [])])
        .map((file) => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `./${file}` }, injectTo: 'head' as const })),
  },
};

export default defineConfig({
  plugins: [fetchGameEarly],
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
    rollupOptions: {
      output: {
        // The renderer rarely changes, so a new version of the game does not download it again.
        manualChunks: (id) => (id.includes('node_modules/pixi.js') ? 'pixi' : undefined),
      },
    },
  },
});
