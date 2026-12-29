import '../tools/balance/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { LYING, setStage, SHAFT_L, SHAFT_R } from '../src/core/Constants';
import { SeededRNG } from '../src/core/SeededRNG';
import { PART } from '../src/game/dive/Parts';
import { fireEquippedCyberWeapon } from '../src/game/dive/Weapons';
import { GameSimulation } from '../src/game/GameSimulation';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import type { Fit } from '../src/rpg/Mods';
import { chunkDirector } from '../src/world/ChunkGenerator';
import { BOSS_ROSTER, type Enemy, type Platform } from '../src/world/Entities';

const STEP = 1 / 120;
let sim: GameSimulation;

function range(fit: Fit): void {
  saveStore.data.fits.wpn_pistol = fit;
  sim = new GameSimulation();
  sim.startRun('PARTS');
  const floor = { x: SHAFT_L, y: 470, w: SHAFT_R - SHAFT_L, h: 18, type: 'normal', angle: 0, vx: 0, broken: false, spots: [] } as unknown as Platform;
  Object.assign(sim, { checkpointPhase: 'none', worldProps: [], enemies: [], pickups: [], lanterns: [], icicles: [], gears: [], secrets: [], platforms: [floor], lastSpawnY: 1e6, crusherGraceTimer: 1e6, nextCheckpointDepth: 1e9, nextBossRosterIdx: BOSS_ROSTER.length, passedBestRecordThisRun: true });
  Object.assign(sim.player, { x: 420, y: 470 - sim.player.r, vx: 0, vy: 0, onGround: true, invulnTimer: 1e6, aimAngle: 0 });
  rpg.recalculate?.();
  sim.fixedUpdate(STEP);
  sim.stats.sw.critChance = 0;
}
function put(dx: number, dy = 0): Enemy {
  const e = chunkDirector.makeEnemy('beetle', sim.player.x + dx, sim.player.y + dy, 60, 'standard', sim.platforms[0], new SeededRNG(`p${dx}`));
  Object.assign(e, { elite: 'none', hp: 1e5, maxHp: 1e5, vx: 0, attackTimer: 99, y: sim.player.y + dy });
  sim.enemies.push(e);
  return e;
}
const shoot = (): void => {
  rpg.plasma = 100;
  sim.player.aimAngle = 0;
  fireEquippedCyberWeapon(sim, sim.stats);
};
const wait = (s: number): void => {
  for (let t = 0; t < s; t += STEP) {
    for (const e of sim.enemies) Object.assign(e, { vx: 0 });
    sim.fixedUpdate(STEP);
  }
};

describe('the odder parts', () => {
  beforeEach(() => {
    wipeDisk();
    saveStore.data = newSave();
    setStage(LYING);
  });

  it('the trombone toots every third shot', () => {
    range({ barrel: 'mod_trombone' });
    const dmg = Array.from({ length: 6 }, () => (sim.projectiles.length = 0, shoot(), sim.projectiles[0].dmg));
    const hard = dmg.filter((d) => d > dmg[0] * 1.5 || d > dmg[1] * 1.5);
    expect(hard.length).toBe(2);
    expect(Math.max(...dmg) / Math.min(...dmg)).toBeCloseTo(PART.tromboneHard / PART.tromboneSoft);
  });

  it('the manifold makes three of one, and the one that goes both ways goes both ways', () => {
    range({ barrel: 'mod_fork' });
    shoot();
    expect(sim.projectiles.length).toBe(1);
    wait(0.5);
    expect(sim.projectiles.length).toBe(3);
    range({ barrel: 'mod_both' });
    shoot();
    expect(sim.projectiles.map((p) => Math.sign(p.vx)).sort()).toEqual([-1, 1]);
  });

  it('the corkscrew goes through one more', () => {
    range({ barrel: 'mod_screw' });
    const a = put(110), b = put(200);
    shoot();
    wait(0.6);
    expect(a.hp).toBeLessThan(1e5);
    expect(b.hp).toBeLessThan(1e5);
  });

  it('frost freezes on the third and shatters on the fourth', () => {
    range({ ammo: 'mod_frost' });
    const e = put(110);
    for (let i = 0; i < 3; i++) shoot(), wait(0.25);
    expect(e.iced).toBeGreaterThan(sim.time);
    shoot();
    wait(0.25);
    expect(e.iced).toBe(0);
  });

  it('sparks jump on to two more', () => {
    range({ ammo: 'mod_spark' });
    put(110);
    const more = [put(230), put(350)];
    shoot();
    wait(0.3);
    for (const e of more) expect(e.hp).toBeLessThan(1e5);
  });

  it('an egg hatches a moment later, one on each', () => {
    range({ ammo: 'mod_egg' });
    const e = put(110);
    shoot();
    wait(0.3);
    const before = e.hp;
    wait(PART.eggSeconds + 0.1);
    expect(e.hp).toBeLessThan(before);
  });

  it('cash hits harder for as long as there is any', () => {
    saveStore.data.gold = 1;
    range({ ammo: 'mod_cash' });
    const rich = (shoot(), sim.projectiles[0].dmg);
    sim.projectiles.length = 0;
    const poor = (shoot(), sim.projectiles[0].dmg);
    expect(saveStore.data.gold).toBe(0);
    expect(rich / poor).toBeCloseTo(PART.cash / PART.broke);
  });

  it('the club, the parachute and the skateboard do their part', () => {
    range({ grip: 'mod_club' });
    const e = put(60);
    Object.assign(sim.player, { dashTimer: 0.1, dashAngle: 0, vx: 600 });
    wait(0.05);
    expect(e.hp).toBeLessThan(1e5);
    range({ grip: 'mod_chute' });
    Object.assign(sim.player, { y: 200, vy: 700, onGround: false, aimAngle: Math.PI / 2 });
    fireEquippedCyberWeapon(sim, sim.stats);
    sim.player.vy = 600;
    sim.fixedUpdate(STEP);
    sim.fixedUpdate(STEP);
    expect(sim.player.vy).toBeLessThan(PART.chute + 40);
    range({ grip: 'mod_board' });
    sim.player.vx = 100;
    shoot();
    expect(sim.player.vx).toBe(100 + PART.board);
  });
});
