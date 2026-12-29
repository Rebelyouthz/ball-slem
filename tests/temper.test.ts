import '../tools/balance/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { fx } from '../src/core/ParticlePool';
import { calmDown, inRow, LADDERS, note, temper, type Turn } from '../src/game/dive/Temper';
import { GameSimulation } from '../src/game/GameSimulation';
import { newSave, saveStore } from '../src/rpg/SaveStore';

let sim: GameSimulation, said: string[];
const show = (at: number, turn: Turn): string | null => {
  sim.time = at;
  sim.player.mood = null;
  note(sim, turn);
  temper(sim);
  return sim.player.mood;
};

describe('his temper', () => {
  beforeEach(() => {
    wipeDisk();
    saveStore.data = newSave();
    sim = new GameSimulation();
    sim.startRun('MOOD');
    sim.checkpointPhase = 'none';
    calmDown();
    said = [];
    fx.spawnText = (_x: number, _y: number, t: string) => void said.push(t);
  });

  it('goes one step further each time the same thing happens', () => {
    const faces = Array.from({ length: 8 }, (_, i) => show(10 + i * 9, 'perfect'));
    expect(new Set(faces).size).toBe(5);
    expect([faces[0], faces[7]]).toEqual([LADDERS.perfect.faces[0], LADDERS.perfect.faces[4]]);
    // From the third on, and not every time.
    expect(said.length).toBe(3);
  });

  it('forgets a row that has gone cold, and ends one mood with another', () => {
    show(10, 'kill');
    show(12, 'kill');
    expect(inRow('kill')).toBe(2);
    show(40, 'kill');
    expect(inRow('kill')).toBe(1);
    show(41, 'blow');
    expect(inRow('kill')).toBe(0);
  });

  it('calls it revenge when one sits after three on the nose', () => {
    for (let i = 0; i < 3; i++) show(10 + i * 20, 'clumsy');
    said = [];
    expect(show(80, 'perfect')).toBe('evil');
    expect(said.length).toBe(1);
    expect(inRow('clumsy')).toBe(0);
  });

  it('has a full ladder for everything', () => {
    for (const l of Object.values(LADDERS)) expect([l.faces.length, l.words.length]).toEqual([5, 3]);
  });
});
