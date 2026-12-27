import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BANK } from '../src/audio/Bank.generated';
import { anyChest, CHEST_KINDS, chestExtra, chestsOf, isClassic, type ChestKind } from '../src/rpg/catalog/ChestKinds';
import { grades } from '../src/rpg/Grade';

const kinds = Object.keys(CHEST_KINDS) as ChestKind[];
const tiers = ['wood', 'gold', 'cyber', 'mythic'] as const;

describe('containers', () => {
  it('has a closed and an open picture of every one', () => {
    for (const k of kinds) for (const end of ['', '_open']) expect(existsSync(`src/assets/art/items/chest_${k}${end}.webp`), k + end).toBe(true);
  });
  it('has a sound of its own for every new one', () => {
    const all = JSON.stringify(BANK);
    for (const k of kinds) if (!isClassic(k)) expect(all, k).toContain(`chest-${k}`);
  });
  it('never gives the same twice in a row, and all of them sooner or later', () => {
    for (const tier of tiers) {
      const seen = new Set<string>();
      let last = '';
      for (let i = 0; i < 400; i++) {
        const k = anyChest(tier);
        expect(k).not.toBe(last);
        expect(CHEST_KINDS[k].tier).toBe(tier);
        seen.add((last = k));
      }
      expect(seen.size).toBe(chestsOf(tier).length);
    }
  });
  it('is finer and pays more the rarer it is', () => {
    let floor = 0;
    for (const tier of tiers) {
      const g = chestsOf(tier).map((k) => CHEST_KINDS[k].grade);
      expect(Math.min(...g)).toBeGreaterThanOrEqual(floor);
      floor = Math.max(...g);
      for (const k of chestsOf(tier)) expect(chestExtra(k)).toBeCloseTo(1 + 0.4 * (CHEST_KINDS[k].grade - Math.min(...g)));
    }
    expect(grades[floor].label).toContain('Mythical');
  });
});
