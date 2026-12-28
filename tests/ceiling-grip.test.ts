import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setStage, LYING } from '../src/core/Constants';
import { GameSimulation } from '../src/game/GameSimulation';
import { HOLD, PALM } from '../src/game/CeilingRules';
import type { Beat } from '../src/game/side/Beats';
import { input } from '../src/input/InputManager';
import { MOVES } from '../src/rpg/Mastery';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { wipeDisk } from '../tools/balance/browser';

const STEP = 1 / 120;
const hands = (jump: boolean, press = false): void => {
  input.puppet = { press: new Set(press ? ['jump'] : []), hold: new Set(jump ? ['jump'] : []) } as never;
};

function crypt(palms: boolean, beats: readonly Beat[] = ['rails']): GameSimulation {
  saveStore.data.limbs = [...MOVES.map((m) => m.id), ...(palms ? (['palms'] as const) : [])];
  const sim = new GameSimulation();
  sim.startRun('CRYPT');
  sim.nextBossRosterIdx = 99;
  rpg.xp = -1e9;
  sim.passage = { t: 0, way: 'in', door: { floor: sim.platforms[0], side: -1, name: 'Test', item: 'st_key', beats, push: 1, used: true, calm: 0 }, swapped: false };
  for (let i = 0; i < 100; i++) sim.fixedUpdate(STEP);
  sim.enemies = [];
  return sim;
}

beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
  setStage(LYING);
});
afterEach(() => {
  input.puppet = null;
  input.moveX = 0;
  setStage(LYING);
});

describe('the ceiling grip', () => {
  /** Walks to the edge, jumps up under the rib and goes on hand over hand. */
  const cross = (sim: GameSimulation): { hung: number; over: boolean } => {
    const p = sim.player;
    let hung = 0;
    for (let i = 0; i < 120 * 14; i++) {
      p.invulnTimer = 1;
      rpg.hp = rpg.maxHp;
      const here = sim.side!.pits[0];
      if (p.x > here.x + here.w + 10 && p.onGround) return { hung, over: true };
      input.moveX = 1;
      const near = p.onGround && p.x > here.x - 34;
      hands(near || !p.onGround, near);
      sim.fixedUpdate(STEP);
      if (p.cling > 0) hung += STEP;
      if (p.y > sim.side!.floor + 2) return { hung, over: false };
    }
    return { hung, over: false };
  };

  it('takes him over a pit with nothing in it but a roof', () => {
    const sim = crypt(true);
    expect(sim.side!.pits).toHaveLength(1);
    const { hung, over } = cross(sim);
    expect(hung).toBeGreaterThan(HOLD * 1.5);
    expect(over).toBe(true);
  });

  it('is a chasm with lines to swing in for whoever has no palms', () => {
    const sim = crypt(false);
    expect(sim.lanterns.filter((l) => l.hook).length).toBeGreaterThanOrEqual(3);
  });

  it('holds three times as long, and what he lands on has not heard him', () => {
    expect(PALM.hold).toBe(3);
    const sim = crypt(true);
    sim.player.ambush = 0.5;
    sim.player.onGround = false;
    sim.fixedUpdate(STEP);
    expect(sim.player.ambush).toBeLessThan(0.5);
  });
});
