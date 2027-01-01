import '../tools/balance/browser';
import { describe, expect, it } from 'vitest';
import { Beacon } from '../src/game/Beacon';
import { GameSimulation } from '../src/game/GameSimulation';
import { damagePlayer } from '../src/game/dive/Damage';
import { rpg } from '../src/rpg/Progression';

describe('the emergency relay', () => {
  it('starts disconnected and every board can be completed using only the hint', () => {
    for (let seed = 0; seed < 100; seed++) {
      const relay = new Beacon(seed);
      expect(relay.trace().done).toBe(false);
      for (let i = 0; i < 27 && !relay.trace().done; i++) relay.turn(relay.hint);
      expect(relay.trace().done).toBe(true);
    }
  });
  it('only fires on the last heart, once per dive', () => {
    const sim = new GameSimulation();
    sim.startRun('RELAY');
    sim.checkpointPhase = 'retracting';
    rpg.beacon = 'ready';
    rpg.lives = 2;
    const hit = () => {
      rpg.hp = 1;
      sim.player.invulnTimer = 0;
      damagePlayer(sim, 999);
    };
    hit();
    expect(rpg.beacon).toBe('ready');
    hit();
    expect(rpg.beacon).toBe('spent');
    expect(rpg.hp).toBe(Math.ceil(rpg.maxHp * .3));
    hit();
    expect(sim.mode).toBe('gameover');
    sim.startRun('NEXT');
    expect(rpg.beacon).toBe('idle');
  });
});
