import '../tools/balance/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { SeededRNG } from '../src/core/SeededRNG';
import { GameSimulation } from '../src/game/GameSimulation';
import { DIFFICULTY_MODES } from '../src/rpg/catalog/Difficulty';
import { applies, CLAUSES, contractPay, FOR_GOOD, sign, signedCount, terms, work } from '../src/rpg/Contract';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { storyRewards } from '../src/rpg/StoryAndRewards';
import { makePlatform } from '../src/world/ChunkGenerator';

describe('the contract of employment', () => {
  beforeEach(() => {
    wipeDisk();
    saveStore.data = newSave();
    work.on = true;
  });

  it('changes nothing until something has been signed', () => {
    expect(storyRewards.getDifficulty()).toBe(DIFFICULTY_MODES.standard);
    expect(contractPay()).toBe(0);
  });

  it('makes the dive worse and the pay better, clause by clause, and can be torn up', () => {
    const base = DIFFICULTY_MODES.standard;
    expect(sign('zero')).toBe(true);
    const t = terms('standard');
    expect(t.enemyDmgMult).toBe(base.enemyDmgMult * 2);
    expect(t.goldMult).toBeCloseTo(1.4);
    expect(terms('standard')).toBe(t);
    sign('overtime');
    expect(terms('standard').scrollSpeedMult).toBeCloseTo(1.25);
    sign('zero');
    expect(terms('standard').enemyDmgMult).toBe(1);
    sign('overtime');
    expect(terms('standard')).toBe(base);
  });

  it('pays extra for all of them', () => {
    for (const c of CLAUSES) sign(c.id);
    expect(signedCount()).toBe(8);
    expect(contractPay()).toBe(CLAUSES.reduce((n, c) => n + c.pay, 0) + FOR_GOOD);
  });

  it('ices the floors, and leaves the dive of the day alone', () => {
    sign('slip');
    const floor = () => makePlatform(new SeededRNG('i'), 100, 300, 200, 'normal', 200).type;
    expect(floor()).toBe('ice');
    const sim = new GameSimulation();
    sim.startRun(undefined, true);
    expect(applies('slip')).toBe(false);
    expect(floor()).toBe('normal');
    sim.startRun();
    expect(applies('slip')).toBe(true);
  });
});
