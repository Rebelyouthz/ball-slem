import { beforeEach, describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { wipeDisk } from '../tools/balance/browser';
import { bus } from '../src/core/EventBus';
import { openArena } from '../src/game/boss/Arena';
import { beatBoss } from '../src/game/boss/Defeat';
import { GameSimulation } from '../src/game/GameSimulation';
import { anyParts, fitGraft, graft, GRAFT_MAX, GRAFTS, graftLevel, partsNeeded, partsOf, takePart } from '../src/rpg/BossParts';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { graftOffer, useGraft } from '../src/ui/LabEconomy';
import type { BossVictory } from '../src/ui/BossWin';
import { BOSS_ROSTER } from '../src/world/Entities';

beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
  rpg.reset();
});

describe('what is left of a boss', () => {
  it('is one part for each of them, with a picture, and a heart for it to burst out of', () => {
    expect(GRAFTS.map((g) => g.tier)).toEqual(BOSS_ROSTER.map((_, i) => i));
    for (const g of GRAFTS) for (const id of [g.id, `bh_${g.tier}`]) expect(existsSync(`src/assets/art/items/${id}.webp`), id).toBe(true);
  });

  it('takes one, two and three of them to build all of it, and costs nothing else', () => {
    expect(anyParts()).toBe(false);
    expect(useGraft(GRAFTS[0]).ok).toBe(false);
    const gold = saveStore.data.gold;
    for (let level = 1; level <= GRAFT_MAX; level++) {
      expect(partsNeeded(0)).toBe(level);
      for (let i = 0; i < level; i++) {
        expect(graftOffer(GRAFTS[0]).affordable).toBe(false);
        takePart(0);
      }
      const res = useGraft(GRAFTS[0]);
      expect(res.ok && res.better?.level).toBe(level);
      expect(graftLevel(0)).toBe(level);
      expect(partsOf(0)).toBe(0);
    }
    expect(graft(0)).toBe(30);
    takePart(0, 9);
    expect(fitGraft(0)).toBe(false);
    expect(graftOffer(GRAFTS[0]).action).toBe('none');
    expect(saveStore.data.gold).toBe(gold);
  });

  it('is felt: every one of them changes its own number', () => {
    const read = () => {
      const s = rpg.getStats();
      return [s.stompDmg, rpg.maxPlasma, -s.sw.damageTakenMult, s.weaponDmg, -s.dashCd, s.sw.critChance];
    };
    rpg.reset();
    const before = read();
    for (const g of GRAFTS) {
      saveStore.data.grafts = [];
      saveStore.data.grafts[g.tier] = 1;
      rpg.reset();
      read().forEach((v, i) => (i === g.tier ? expect(v, g.name).toBeGreaterThan(before[i]) : expect(v, g.name).toBeCloseTo(before[i], 6)));
    }
  });

  it('survives a save with holes in it', () => {
    takePart(3, 2);
    saveStore.data = { ...newSave(), ...JSON.parse(JSON.stringify(saveStore.data)) };
    expect([0, 1, 2, 3, 4, 5].map(partsOf)).toEqual([0, 0, 0, 2, 0, 0]);
  });

  it('is torn off when the wreck blows up, and says how the fight went', () => {
    const sim = new GameSimulation();
    sim.startRun('boss');
    sim.nextCheckpointDepth = 1e9;
    openArena(sim, 0);
    for (let i = 0; i < 120 * 40 && sim.arena?.stage !== 'fight'; i++) {
      rpg.hp = rpg.maxHp;
      sim.fixedUpdate(1 / 120);
    }
    expect(sim.arena?.stage).toBe('fight');
    const seen: BossVictory[] = [];
    const off = bus.on('boss:won', (v) => seen.push(v)) as unknown as (() => void) | undefined;
    sim.arena!.timer = 42;
    sim.arena!.hits = 2;
    sim.arena!.mult = 4;
    beatBoss(sim, sim.activeBoss!);
    expect(partsOf(0)).toBe(1);
    for (let i = 0; i < 120 * 20 && !seen.length; i++) {
      rpg.hp = rpg.maxHp;
      sim.fixedUpdate(1 / 120);
    }
    off?.();
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({ time: 42, hits: 2, mult: 4, got: 1, have: 1, need: 1, level: 0, first: true });
    expect(seen[0].part?.id).toBe('bp_0');
  });
});
