import '../tools/balance/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { LYING, setStage } from '../src/core/Constants';
import { type Aftermath, GAG, GAGS, pickGag, stepAftermath } from '../src/game/dive/Aftermath';
import { burstApart, LAST_LOOK } from '../src/game/dive/Burst';
import { GameSimulation } from '../src/game/GameSimulation';
import { newSave, saveStore } from '../src/rpg/SaveStore';

const DT = 1 / 120;

describe('what happens afterwards', () => {
  beforeEach(() => {
    wipeDisk();
    saveStore.data = newSave();
    setStage(LYING);
  });

  it('is over before the report comes', () => {
    expect(GAG.from + GAG.takes).toBeLessThan(LAST_LOOK);
    for (const g of GAGS) for (const [at] of g.beats) expect(at > 0 && at < 1, g.id).toBe(true);
  });

  it('goes through all of them before one comes back, and the rare one is rare', () => {
    // Whatever is left since last time goes first.
    const all = GAGS.length - 1;
    const seen: string[] = [];
    for (let i = 0; i < all * 3; i++) seen.push(pickGag(false, 0.9));
    expect(new Set(seen.slice(0, all * 2)).size).toBe(all);
    expect(seen).not.toContain('retake');
    expect(pickGag(false, 0)).toBe('retake');
  });

  it('only does what works in the air when there is no floor', () => {
    const air = new Set(GAGS.filter((g) => g.air).map((g) => g.id));
    for (let i = 0; i < 40; i++) expect(air.has(pickGag(true, 0.9))).toBe(true);
  });

  it('plays every one of them to the end with eyes that can still be drawn', () => {
    for (const g of GAGS) {
      const sim = new GameSimulation();
      sim.startRun('AFTER');
      sim.mode = 'gameover';
      burstApart(sim, 'pop', 'lava');
      while (sim.burst!.t < 0.1) sim.fixedUpdate(DT);
      const a: Aftermath = { ...sim.burst!.after!, id: g.id };
      sim.burst!.after = a;
      while (sim.burst!.t < LAST_LOOK) sim.fixedUpdate(DT);
      expect(a.k, g.id).toBe(1);
      for (const e of sim.burst!.eyes) expect(Number.isFinite(e.x) && Number.isFinite(e.y), g.id).toBe(true);
      stepAftermath(sim.burst!, a);
    }
  });
});
