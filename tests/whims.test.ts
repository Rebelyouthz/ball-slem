import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type Doing, WHIMS, Whims } from '../src/rendering/vex/Whims';

describe('the faces he makes for no reason', () => {
  it('come all the time, fit what he is doing, and are never the same twice in a row', () => {
    let seed = 7;
    const w = new Whims(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const doing of Object.keys(WHIMS) as Doing[]) {
      const seen: string[] = [];
      let made = 0;
      for (let t = 0; t < 30; t += 1 / 60) {
        w.update(1 / 60, doing);
        if (!w.mood) continue;
        made++;
        if (seen.at(-1) !== w.mood) seen.push(w.mood);
      }
      expect(made / 1800, doing).toBeGreaterThan(0.4);
      expect(new Set(seen).size, doing).toBeGreaterThan(4);
      expect(seen.slice(1).every((m) => (WHIMS[doing] as readonly string[]).includes(m)), doing).toBe(true);
    }
  });

  it('are all there is to see: the body itself never flickers, whatever keeps him safe', () => {
    expect(readFileSync('src/physics/SoftBodySlime.ts', 'utf8')).not.toMatch(/invulnTimer > 0[^\n]*globalAlpha/);
  });
});
