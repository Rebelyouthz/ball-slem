import { mergeConfig } from 'vite';
import { defineConfig } from 'vitest/config';
import game from './vite.config';

/** Some tests play whole dives. On a machine that does other things at the same time that takes a while. */
export default mergeConfig(game, defineConfig({ test: { testTimeout: 20_000 } }));
