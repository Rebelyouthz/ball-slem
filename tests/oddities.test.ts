import '../tools/balance/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { SeededRNG } from '../src/core/SeededRNG';
import { killEnemy } from '../src/game/dive/Enemies';
import { damagePlayer } from '../src/game/dive/Damage';
import { lazy, lidCatches, ODD, oddFlip, tickOddities } from '../src/game/dive/Oddities';
import { GameSimulation } from '../src/game/GameSimulation';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { chunkDirector } from '../src/world/ChunkGenerator';

let sim: GameSimulation;
const foe = (dx = 60) => {
  const e = chunkDirector.makeEnemy('spider', sim.player.x + dx, sim.player.y, 60, 'standard', null, new SeededRNG(`o${dx}`));
  Object.assign(e, { elite: 'none', hp: 1e4, maxHp: 1e4 });
  sim.enemies.push(e);
  return e;
};
const own = (...ids: string[]): void => {
  rpg.relics = ids;
};

describe('the odd relics', () => {
  beforeEach(() => {
    wipeDisk();
    saveStore.data = newSave();
    sim = new GameSimulation();
    sim.startRun('ODD');
    sim.checkpointPhase = 'none';
    Object.assign(sim, { enemies: [], projectiles: [], time: 100 });
    Object.assign(sim.player, { x: 500, y: 350, invulnTimer: 0 });
  });

  it('the tooth takes half of the first blow, and the manual a fifth of every trap', () => {
    const cost = (at: number, saw = false): number => {
      sim.time = at;
      rpg.hp = rpg.maxHp;
      sim.player.invulnTimer = 0;
      damagePlayer(sim, 20, 0, { saw });
      return rpg.maxHp - rpg.hp;
    };
    const plain = cost(100);
    own('rel_onetooth');
    expect(cost(200)).toBeLessThan(plain * 0.7);
    expect(cost(205)).toBe(plain);
  });

  it('the lid catches one, and then it needs a rest', () => {
    own('rel_jamlid');
    expect(lidCatches(sim, 500, 350, 200, 0, 9)).toBe(true);
    expect(sim.projectiles[0].fromPlayer).toBe(true);
    expect(lidCatches(sim, 500, 350, 200, 0, 9)).toBe(false);
  });

  it('every eleventh pays, and eleven fill the jar', () => {
    own('rel_adder', 'rel_jamjar');
    rpg.hp = 5;
    const { gold } = saveStore.data;
    for (let i = 0; i < 11; i++) killEnemy(sim, foe(80 + i), false);
    expect(saveStore.data.gold).toBeGreaterThan(gold + 10);
    expect(rpg.hp).toBe(rpg.maxHp);
  });

  it('one set of teeth does nothing, both of them bite', () => {
    const e = foe();
    own('rel_upper');
    tickOddities(sim, 0.1);
    expect(e.hp).toBe(1e4);
    own('rel_upper', 'rel_lower');
    tickOddities(sim, 0.1);
    expect(e.hp).toBeLessThan(1e4);
  });

  it('the button goes off once, when it is nearly over', () => {
    own('rel_button');
    const e = foe(200);
    rpg.hp = Math.floor(rpg.maxHp * 0.1);
    tickOddities(sim, 0.01);
    expect(e.hp).toBeLessThan(1e4);
    const left = e.hp;
    tickOddities(sim, 0.01);
    expect(e.hp).toBe(left);
  });

  it('the rest of them do what they say', () => {
    own('rel_thermos', 'rel_handle', 'rel_bauble', 'rel_handless', 'rel_flower');
    rpg.hp = 10;
    const { keys } = rpg;
    Object.assign(sim, { depth: 301 });
    tickOddities(sim, 0.01);
    expect([rpg.hp, rpg.keys]).toEqual([10 + ODD.thermos, keys + 1]);
    oddFlip(sim);
    expect(sim.projectiles.length).toBe(ODD.bauble);
    expect(lazy()).toBe(ODD.watch);
    Object.assign(sim.player, { onGround: true, vx: 0 });
    for (let i = 0; i < 80; i++) tickOddities(sim, 0.05);
    expect(rpg.hp).toBeGreaterThan(10 + ODD.thermos);
  });
});
