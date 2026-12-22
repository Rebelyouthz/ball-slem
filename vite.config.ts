import { defineConfig } from 'vite';

export default defineConfig({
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
