import '../tools/balance/browser';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LYING, setStage } from '../src/core/Constants';
import { GameSimulation } from '../src/game/GameSimulation';
import { capChests } from '../src/game/dive/Hoard';
import { findAnchor, ropeLevel, ropesOut } from '../src/game/dive/Rope';
import { LADLE } from '../src/game/boss/Ladle';
import { buildVault } from '../src/game/rooms/Vault';
import { input } from '../src/input/InputManager';
import { ceiling, gradeOf, under } from '../src/rpg/Ceiling';
import { rpg } from '../src/rpg/Progression';
import { rollGrade } from '../src/rpg/Variants';
import { RELIC_CATALOG } from '../src/rpg/catalog/Relics';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { makePlatform } from '../src/world/ChunkGenerator';
import { BOSS_ROSTER } from '../src/world/Entities';

const DT = 1 / 120;
function dive(): GameSimulation {
  const sim = new GameSimulation();
  sim.startRun('two');
  sim.mode = 'playing';
  Object.assign(sim, { enemies: [], gears: [], icicles: [], platforms: [], lanterns: [], worldProps: [], crusherGraceTimer: 1e6, nextCheckpointDepth: 1e9, storyAt: Infinity, limb: null, limbFrom: 1e9, lastSpawnY: 1e6 });
  sim.rooms.nextAt = 1e9;
  sim.gripen.at = 1e9;
  return sim;
}
beforeEach(() => {
  setStage(LYING);
  saveStore.data = newSave();
});
afterEach(() => {
  input.puppet = null;
  input.moveX = input.moveY = 0;
});

describe('the rope grows', () => {
  const lamp = (sim: GameSimulation, away: number): boolean => {
    sim.lanterns = [{ ax: sim.player.x + away * 0.94, ay: sim.player.y - away * 0.34 - 46, len: 46, angle: 0, angVel: 0, color: '#fff' }];
    return findAnchor(sim);
  };
  it('reaches further with the elbow, and as far as always with the shoulder or an old save', () => {
    const sim = dive();
    sim.player.onGround = false;
    expect(ropeLevel(sim)).toBe(3);
    expect(lamp(sim, 330)).toBe(true);
    saveStore.data.limbs = ['rope'];
    expect(ropeLevel(sim)).toBe(1);
    expect([lamp(sim, 225), lamp(sim, 270)]).toEqual([true, false]);
    saveStore.data.limbs.push('rope2');
    expect([lamp(sim, 270), lamp(sim, 330)]).toEqual([true, false]);
    saveStore.data.limbs.push('rope3');
    expect(lamp(sim, 330)).toBe(true);
  });
  it('gives one line in every jump, then two, and is ready again on the ground', () => {
    const sim = dive();
    saveStore.data.limbs = ['hop', 'rope'];
    sim.player.onGround = false;
    sim.player.throws = 1;
    expect(ropesOut(sim)).toBe(true);
    expect(lamp(sim, 200)).toBe(false);
    saveStore.data.limbs.push('rope2');
    expect(lamp(sim, 200)).toBe(true);
    const pl = makePlatform(sim.rng, sim.player.x - 150, sim.player.y + 30, 300, 'normal', 0, 'standard');
    sim.platforms = [pl];
    for (let i = 0; i < 60; i++) sim.fixedUpdate(DT);
    expect(sim.player.throws).toBe(0);
  });
  it('takes nothing away from somebody who had the arm before it came in three pieces', () => {
    localStorage.setItem('abyssal_slime_roguelite_v5', JSON.stringify({ limbs: ['hop', 'land', 'rope'], story: { step: 2, told: [], chats: {} } }));
    saveStore.load();
    expect(saveStore.data.limbs).toEqual(expect.arrayContaining(['rope2', 'rope3']));
    localStorage.setItem('abyssal_slime_roguelite_v5', JSON.stringify({ limbs: ['hop', 'land', 'rope'], longArms: true, story: { step: 2, told: [], chats: {} } }));
    saveStore.load();
    expect(saveStore.data.limbs).not.toContain('rope2');
  });
});

describe('the ceiling', () => {
  it('goes up with the bosses, and an old save has none', () => {
    expect(ceiling()).toBe(5);
    saveStore.data.limbs = [];
    const seen = [0, 1, 2, 3, 4, 5, 6].map((n) => ((saveStore.data.highestBossCleared = n), ceiling()));
    expect(seen).toEqual([1, 2, 2, 3, 3, 4, 5]);
  });
  it('holds for cards, relics and chests', () => {
    saveStore.data.limbs = [];
    saveStore.data.highestBossCleared = 2;
    for (let i = 0; i < 200; i++) expect(rollGrade(1200, true, 0, () => i / 200, 0, ceiling())).toBeLessThanOrEqual(2);
    expect(under(RELIC_CATALOG).every((r) => gradeOf(r.id) <= 2)).toBe(true);
    const sim = dive();
    const box = (type: string) => ({ type, x: 0, y: 0, plat: null, broken: false, fuse: 0, lit: false }) as never;
    sim.worldProps = [box('chest_mythic'), box('chest_cyber'), box('chest_wood')];
    capChests(sim, sim.worldProps);
    expect(sim.worldProps.map((o) => o.type)).toEqual(['chest_gold', 'chest_gold', 'chest_wood']);
    sim.isDailyRun = true;
    sim.worldProps = [box('chest_mythic')];
    capChests(sim, sim.worldProps);
    expect(sim.worldProps[0].type).toBe('chest_mythic');
  });
});

describe('the bars in the shaft', () => {
  it.each([true, false])('let in a puddle and nobody else (puddle: %s)', (flat) => {
    const sim = dive();
    saveStore.data.limbs = flat ? ['hop', 'dash', 'puddle'] : ['hop', 'dash'];
    buildVault(sim, sim.rng, 250, 1201, 'standard');
    const [v] = sim.rooms.vaults;
    expect(v.bars).toBe(true);
    const p = sim.player;
    const into = v.side;
    Object.assign(p, { x: v.door.x - into * 150, y: v.floor.y - p.r - 1, vx: 0, vy: 0, onGround: true, groundPlat: v.floor });
    p.prevX = p.x;
    p.prevY = p.y;
    for (let i = 0; i < 300; i++) {
      const near = (p.x - v.door.x) * into > -70 && (p.x - v.door.x) * into < 0;
      input.moveX = into;
      input.moveY = near ? 1 : 0;
      input.puppet = { press: new Set(near && p.puddle <= 0 && flat ? ['dash'] : []), hold: new Set() } as never;
      sim.fixedUpdate(DT);
    }
    expect(v.state).toBe(flat ? 'open' : 'closed');
    expect((p.x - v.door.x) * into > 0).toBe(flat);
  });
});

/** A dive that has come to a boss, once the fight has begun. */
function startArena(tier: number): GameSimulation {
  const sim = new GameSimulation();
  sim.startRun('pot');
  sim.depth = BOSS_ROSTER[tier].depth;
  sim.nextBossRosterIdx = tier;
  sim.nextCheckpointDepth = 1e9;
  sim.storyAt = Infinity;
  for (let i = 0; i < 120 * 30 && sim.arena?.stage !== 'fight'; i++) {
    sim.mode = 'playing';
    sim.player.invulnTimer = 1;
    rpg.hp = rpg.maxHp;
    sim.fixedUpdate(DT);
  }
  return sim;
}

describe('the ladle', () => {
  it('comes round in the last third, and goes back where it came from when it is hit', () => {
    const sim = startArena(2);
    const b = sim.activeBoss!;
    b.hp = b.maxHp * 0.3;
    let seen = false;
    for (let i = 0; i < 120 * 14 && !b.ladle?.back; i++) {
      sim.mode = 'playing';
      sim.player.invulnTimer = 1;
      sim.fixedUpdate(DT);
      if (b.move !== 'stir' || !b.ladle || b.actionState !== 'attack') continue;
      seen = true;
      if (b.ladle.front > 0.7) b.ladle.hits = LADLE.shots;
    }
    expect(seen).toBe(true);
    const before = b.hp;
    for (let i = 0; i < 90; i++) {
      sim.mode = 'playing';
      sim.player.invulnTimer = 1;
      sim.fixedUpdate(DT);
    }
    expect(b.actionState).toBe('stunned');
    expect(b.hp).toBeLessThan(before - b.maxHp * 0.05);
    expect(b.ladle).toBeUndefined();
    expect(sim.arena!.wind).toBe(0);
  });
});
