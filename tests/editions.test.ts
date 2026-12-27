import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { sound } from '../src/audio/Packs';
import { DEMO, DEMO_END, EDITION, HAS_RACE } from '../src/edition';
import { updateDemo } from '../src/game/Demo';
import { GameSimulation } from '../src/game/GameSimulation';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';

beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
  rpg.reset();
});
afterEach(() => vi.unstubAllGlobals());

describe('the editions for itch', () => {
  it('are off on the web', () => {
    expect(EDITION).toBe('web');
    expect(DEMO).toBe(false);
    expect(HAS_RACE).toBe(true);
  });

  it('end the demo at its depth, once, and keep everything', () => {
    const sim = new GameSimulation();
    sim.startRun('demo');
    for (let i = 0; i < 60; i++) sim.fixedUpdate(1 / 120);
    rpg.runGoldEarned = 40;
    sim.depth = DEMO_END - 1;
    updateDemo(sim, true);
    expect(sim.mode).toBe('playing');
    sim.depth = DEMO_END + 0.5;
    updateDemo(sim);
    expect(sim.mode).toBe('playing');
    sim.cart = {} as never;
    updateDemo(sim, true);
    expect(sim.mode).toBe('playing');
    sim.cart = null;
    updateDemo(sim, true);
    expect(sim.mode).toBe('gameover');
    expect(sim.demoOver).toBe(true);
    expect(sim.ending?.left).toBe(0);
    expect(saveStore.data.bestDepth).toBe(DEMO_END);
    expect(saveStore.data.runsPlayed).toBe(1);
    updateDemo(sim, true);
    expect(saveStore.data.runsPlayed).toBe(1);
    sim.startRun('again');
    expect(sim.demoOver).toBe(false);
  });

  it('read a voice out of its pack, and fetch every pack once', async () => {
    const pack = new Uint8Array([1, 2, 3, 4, 5, 6]).buffer;
    const asked: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      asked.push(url);
      return { ok: !url.includes('gone'), status: 404, arrayBuffer: async () => pack };
    });
    const index = { a: [70, 0, 2], b: [70, 2, 4] } as const;
    expect([...new Uint8Array(await sound('a', index))]).toEqual([1, 2]);
    expect([...new Uint8Array(await sound('b', index))]).toEqual([3, 4, 5, 6]);
    expect(asked).toEqual(['./audio/pack-70.bin']);
    await sound('c', index);
    expect(asked.at(-1)).toBe('./audio/c.mp3');
    await expect(sound('gone', null)).rejects.toThrow('404');
  });
});
