import { beforeEach, describe, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { bus } from '../src/core/EventBus';
import { LYING, setStage } from '../src/core/Constants';
import { GameSimulation } from '../src/game/GameSimulation';
import { fetchTruant, missed, TRUANT } from '../src/game/school/Truant';
import { newSave, saveStore } from '../src/rpg/SaveStore';

describe('the school that comes looking', () => {
  beforeEach(() => {
    wipeDisk();
    saveStore.data = newSave();
    setStage(LYING);
  });

  it('only wants whoever carries a move about that he has never tried', () => {
    expect(missed(900)).toBeNull();
    saveStore.data.limbs = ['hop', 'shoot'];
    expect(missed(TRUANT.from - 1)).toBeNull();
    expect(missed(900)).toBe('hop');
    saveStore.data.school = { hop: 1, shoot: 3 };
    expect(missed(900)).toBeNull();
  });

  it('waits until nothing bites, and comes once in a dive', () => {
    saveStore.data.limbs = ['hop'];
    const sim = new GameSimulation();
    sim.startRun('TRUANT');
    sim.mode = 'playing';
    let came = 0;
    const off = bus.on('limb:found', () => void came++);
    Object.assign(sim, { depth: 400, enemies: [], projectiles: [], limb: null });
    Object.assign(sim.player, { onGround: false, y: 400 });
    fetchTruant(sim);
    expect(came).toBe(0);
    sim.player.onGround = true;
    fetchTruant(sim);
    expect([came, sim.limb?.id]).toEqual([1, 'hop']);
    sim.limb = null;
    fetchTruant(sim);
    expect(came).toBe(1);
    if (typeof off === 'function') off();
  });
});
