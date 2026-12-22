import { beforeEach, describe, expect, it } from 'vitest';
import { rpg } from '../src/rpg/Progression';
import { saveStore } from '../src/rpg/SaveStore';
import { getSkillStatLines } from '../src/rpg/StatLines';
import { DIFFICULTY_MODES } from '../src/rpg/catalog/Difficulty';
import { RELIC_CATALOG } from '../src/rpg/catalog/Relics';
import { SKILL_NODES } from '../src/rpg/catalog/Skills';
import { readSheet } from '../src/rpg/VexSheet';
import { ceilingDamage, HP, MAX_LIVES, startingHp } from '../src/rpg/Vitality';

/** What the saws did before: 48 and up to 36 more with depth. */
const before = (depth: number) => 48 + Math.min(36, Math.floor(depth / 130) * 5);

describe('health', () => {
  beforeEach(() => {
    saveStore.data.selectedClass = 'vex01';
    saveStore.data.metaLevels = {};
    saveStore.data.settlement = {};
    rpg.reset();
  });

  it('starts well below what it was, and the sheet at home says the same', () => {
    expect(rpg.maxHp).toBe(HP.base);
    expect(rpg.maxHp).toBeLessThanOrEqual(75);
    expect(rpg.hp).toBe(rpg.maxHp);
    expect(readSheet().hp).toBe(rpg.maxHp);
    saveStore.data.selectedClass = 'obsidian';
    saveStore.data.metaLevels = { meta_hp: 3 };
    rpg.reset();
    expect(rpg.maxHp).toBe(HP.obsidian + 3 * HP.gene);
    expect(readSheet().hp).toBe(rpg.maxHp);
  });

  it('never heals past the top', () => {
    rpg.hp = 1;
    rpg.heal(HP.pickup);
    expect(rpg.hp).toBe(1 + HP.pickup);
    rpg.heal(9999);
    expect(rpg.hp).toBe(rpg.maxHp);
  });

  it('carries a few lives at most, the next one heals instead', () => {
    rpg.lives = 1;
    for (let i = 1; i < MAX_LIVES; i++) expect(rpg.gainLife()).toBe(true);
    rpg.hp = 5;
    expect(rpg.gainLife()).toBe(false);
    expect(rpg.lives).toBe(MAX_LIVES);
    expect(rpg.hp).toBe(rpg.maxHp);
  });

  it('promises on the card what the dive gives', () => {
    const v1 = SKILL_NODES.find((n) => n.id === 'v1')!;
    expect(getSkillStatLines(v1).map((l) => l.text).join()).toContain(`+${HP.membrane} max HP`);
  });
});

describe('the ceiling', () => {
  it('hurts at least four times as much as it did, at every depth', () => {
    for (let depth = 0; depth <= 4000; depth += 10) expect(ceilingDamage(depth)).toBeGreaterThanOrEqual(before(depth) * 4);
  });

  it('takes a life from the strongest Vex a dive can start with, on every difficulty', () => {
    const most = startingHp('obsidian', 8) + 12;
    for (const d of Object.values(DIFFICULTY_MODES)) expect(ceilingDamage(0) * d.ceilingDmgMult).toBeGreaterThan(most);
    expect(Math.max(...RELIC_CATALOG.map((r) => r.statMod?.maxHp ?? 0))).toBeLessThanOrEqual(25);
  });
});
