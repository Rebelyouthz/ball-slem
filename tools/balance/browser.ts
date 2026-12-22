/**
 * The few browser parts the rules of the game touch, for running a dive in Node. Import this before
 * anything from `src`. Saves live in memory and are gone when the process ends.
 */
const disk = new Map<string, string>();
const store = {
  getItem: (k: string) => disk.get(k) ?? null,
  setItem: (k: string, v: string) => void disk.set(k, v),
  removeItem: (k: string) => void disk.delete(k),
};

const g = globalThis as unknown as Record<string, unknown>;
g.localStorage = store;
g.window = { setInterval: () => 0, setTimeout: () => 0 };
g.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] };

export const wipeDisk = (): void => disk.clear();
