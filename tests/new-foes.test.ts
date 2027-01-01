import '../tools/balance/browser';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { LYING, setStage, SHAFT_L, SHAFT_R } from '../src/core/Constants';
import { SeededRNG } from '../src/core/SeededRNG';
import { guest } from '../src/game/dive/Guests';
import { NEW_FOES, TAX } from '../src/game/dive/NewFoes';
import { fireProjectile } from '../src/game/dive/Weapons';
import { GameSimulation } from '../src/game/GameSimulation';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { chunkDirector } from '../src/world/ChunkGenerator';
import { BOSS_ROSTER, type Enemy, type EnemyType, type Platform } from '../src/world/Entities';

const DT = 1 / 120;

/** Vex on a wide floor that does not move, with one of them on it or above it. */
function meet(type: EnemyType, dx: number, dy = 0): { sim: GameSimulation; e: Enemy } {
  const sim = new GameSimulation();
  sim.startRun('GUESTS');
  Object.assign(sim, { worldProps: [], enemies: [], pickups: [], lanterns: [], icicles: [], gears: [], secrets: [], lastSpawnY: 1e6, crusherGraceTimer: 1e6, nextCheckpointDepth: 1e9, nextBossRosterIdx: BOSS_ROSTER.length, passedBestRecordThisRun: true });
  const pl = { x: SHAFT_L, y: 420, w: SHAFT_R - SHAFT_L, h: 18, type: 'normal', angle: 0, vx: 0, broken: false, spots: [] } as unknown as Platform;
  sim.platforms = [pl];
  Object.assign(sim.player, { x: 460, y: 420 - sim.player.r, vx: 0, vy: 0, onGround: true, invulnTimer: 1e6 });
  sim.fixedUpdate(DT);
  const e = chunkDirector.makeEnemy(type, sim.player.x + dx, sim.player.y + dy, 60, 'standard', dy ? null : pl, new SeededRNG('g'));
  Object.assign(e, { elite: 'none', attackTimer: 0, baseY: e.y });
  sim.enemies = [e];
  return { sim, e };
}
const run = (sim: GameSimulation, s: number, each: () => void = () => {}): void => {
  for (let t = 0; t < s; t += DT) {
    each();
    sim.fixedUpdate(DT);
  }
};

describe('the eight late arrivals', () => {
  beforeEach(() => {
    wipeDisk();
    saveStore.data = newSave();
    setStage(LYING);
  });
  afterEach(() => setStage(LYING));

  it('live through ten seconds each without a single number going wrong', () => {
    for (const type of NEW_FOES) {
      const air = type === 'scissor' || type === 'worm' || type === 'hush';
      const { sim, e } = meet(type, 150, air ? -80 : 0);
      run(sim, 10, () => (rpg.hp = rpg.maxHp));
      expect([e.x, e.y, e.vx, e.hp].every(Number.isFinite), type).toBe(true);
      expect(e.x > SHAFT_L - 90 && e.x < SHAFT_R + 90, type).toBe(true);
    }
  });

  it('come to an ordinary dive as deep as they should, and never to a race', () => {
    const seen = new Set<EnemyType>();
    for (let r = 0; r < 1; r += 0.0007) {
      seen.add(guest('spider', 120, r, false));
      expect(guest('spider', 120, r, false)).toBe('spider');
      seen.add(guest('spider', 3500, r, false));
      seen.add(guest('bat', 3500, r, true));
    }
    for (const t of NEW_FOES) expect(seen.has(t), t).toBe(true);
    let many = 0;
    for (let r = 0; r < 1; r += 0.001) if (guest('spider', 2500, r, false) !== 'spider') many++;
    expect(many / 1000).toBeGreaterThan(0.18);
    expect(many / 1000).toBeLessThan(0.3);
  });

  it('the stamp gets over to where Vex stands', () => {
    const { sim, e } = meet('stamp', 200);
    let top = 0;
    const from = e.x;
    run(sim, 2.2, () => (top = Math.max(top, 399 - e.y)));
    expect(top).toBeGreaterThan(50);
    expect(from - e.x).toBeGreaterThan(60);
  });

  it('the frog eats what is shot at its throat, and gives it back', () => {
    const { sim, e } = meet('frog', 170);
    fireProjectile(sim, sim.player.x + 40, e.y, 0, 20, 'pellet', '#fff', 700);
    const hp = e.hp;
    run(sim, 0.3);
    expect([e.meal, e.hp]).toEqual([1, hp]);
    run(sim, 0.7);
    expect(sim.projectiles.some((q) => !q.fromPlayer)).toBe(true);
  });

  it('the bookkeeper takes gold without hurting, and pays interest when it is caught', () => {
    saveStore.data.gold = 200;
    const { sim, e } = meet('clerk', 30);
    sim.player.invulnTimer = 0;
    const hp = rpg.hp;
    run(sim, 0.4);
    expect(rpg.hp).toBe(hp);
    expect(saveStore.data.gold).toBe(200 - Math.floor(200 * TAX.share));
    e.hp = 1;
    fireProjectile(sim, e.x - 30, e.y, 0, 50, 'pellet', '#fff', 900);
    run(sim, 0.2);
    expect(e.dead).toBe(true);
    expect(saveStore.data.gold).toBeGreaterThan(200);
  });

  it('the clipper cuts the rope', () => {
    const { sim, e } = meet('scissor', 90, -120);
    const p = sim.player;
    run(sim, 1.4, () => Object.assign(p, { grappleX: p.x + 60, grappleY: p.y - 210 }) && void (e.attackTimer < 2 && (p.grappleActive = true)));
    expect(e.attackTimer).toBeGreaterThan(1);
  });
});
