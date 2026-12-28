import '../tools/balance/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SHAFT_L, SHAFT_R } from '../src/core/Constants';
import { SeededRNG } from '../src/core/SeededRNG';
import { fireEquippedCyberWeapon } from '../src/game/dive/Weapons';
import { GameSimulation } from '../src/game/GameSimulation';
import { input } from '../src/input/InputManager';
import { canMix, coreFor, fusionLacks, fusionName, fusionOpen, heartOf, madeFusion, melt } from '../src/rpg/Fusion';
import { type Fit } from '../src/rpg/Mods';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { IMPLANT_CATALOG } from '../src/slimeware/Implants';
import { slimeware } from '../src/slimeware/SlimewareSystem';
import { chunkDirector } from '../src/world/ChunkGenerator';
import { useFusion } from '../src/ui/LabEconomy';
import { BOSS_ROSTER, type Enemy, type Platform } from '../src/world/Entities';

const STEP = 1 / 120;
const GUNS = IMPLANT_CATALOG.filter((i) => i.slot === 'weapon').map((i) => i.id);
const MIXES = GUNS.flatMap((body) => GUNS.filter((heart) => canMix(body, heart)).map((heart) => [body, heart] as const));

function hold(gun: string, fit: Fit): void {
  slimeware.equipped.weapon = gun;
  slimeware.unlocked.add(gun);
  saveStore.data.unlockedImplants = [...slimeware.unlocked];
  saveStore.data.equippedImplants.weapon = gun;
  saveStore.data.fits = { [gun]: fit };
}

function range(): GameSimulation {
  const sim = new GameSimulation();
  sim.startRun('FUSION');
  Object.assign(sim, { worldProps: [], enemies: [], pickups: [], lanterns: [], icicles: [], gears: [], secrets: [], lastSpawnY: 1e6, crusherGraceTimer: 1e6, nextCheckpointDepth: 1e9, nextBossRosterIdx: BOSS_ROSTER.length, passedBestRecordThisRun: true });
  sim.platforms = [{ x: SHAFT_L, y: 320, w: SHAFT_R - SHAFT_L, h: 18, type: 'normal', angle: 0, vx: 0, broken: false, spots: [] } as unknown as Platform];
  Object.assign(sim.player, { x: 460, y: 300, vx: 0, vy: 0, onGround: true, invulnTimer: 1e6 });
  sim.fixedUpdate(STEP);
  return sim;
}

function put(sim: GameSimulation, dx: number, dy: number, hp: number, maxHp = hp): Enemy {
  const e = chunkDirector.makeEnemy('crawler', sim.player.x + dx, sim.player.y + dy, 60, 1, null as never, new SeededRNG('fusion'))!;
  Object.assign(e, { hp, maxHp, vx: 0, vy: 0, elite: 'none' });
  sim.enemies.push(e);
  return e;
}

/** What four volleys take from a small crowd that is half dead already. Nobody moves and nobody dies. */
function harvest(gun: string, fit: Fit): number {
  hold(gun, fit);
  const sim = range();
  // The black hole stops after a while, and it should stop in the middle of them and not at the edge.
  const near = gun === 'wpn_graviton' ? -22 : 0;
  const crowd = [[112, 0], [168, -44], [196, 30], [236, -12]].map(([x, y]) => put(sim, x + near, y, 5e5, 1e6));
  const at = crowd.map((e) => [e.x, e.y] as const);
  for (let t = 0; t < 240; t++) {
    crowd.forEach((e, i) => Object.assign(e, { x: at[i][0], y: at[i][1], vx: 0, vy: 0 }));
    sim.player.aimAngle = 0;
    if (t % 60 === 0) fireEquippedCyberWeapon(sim, rpg.getStats());
    rpg.addPlasma(100);
    sim.fixedUpdate(STEP);
  }
  return crowd.reduce((sum, e) => sum + 5e5 - e.hp, 0);
}

describe('two weapons in one', () => {
  beforeEach(() => {
    saveStore.data = newSave();
    slimeware.levels = {};
    input.moveX = input.moveY = 0;
    input.hasManualAim = input.aimFromStick = false;
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(() => vi.restoreAllMocks());

  it('fires every mix there is, and none is far better or worse than the others on the same weapon', () => {
    expect(MIXES).toHaveLength(91);
    const off: string[] = [];
    for (const body of GUNS) {
      const plain = harvest(body, {});
      const own = MIXES.filter(([b]) => b === body).map(([, heart]) => [heart, harvest(body, { heart }) / plain] as const);
      const mean = own.reduce((s, [, x]) => s + x, 0) / own.length;
      if (process.env.SHOW) console.log(body, Math.round(plain), mean.toFixed(2), own.map(([h, x]) => `${h.slice(4, 9)} ${x.toFixed(2)}`).join('  '));
      for (const [heart, x] of own) if (x < 1.05 || x / mean > 1.15 || x / mean < 0.85) off.push(`${body}+${heart} ${x.toFixed(2)} av ${mean.toFixed(2)}`);
    }
    expect(off).toEqual([]);
  }, 30000);

  it('the harpoon brings somebody home, and the snot gun leaves them blind', () => {
    hold('wpn_harpoon', {});
    let sim = range();
    const far = put(sim, 230, 0, 5e5, 1e6), was = far.x;
    far.plat = sim.platforms[0];
    sim.player.aimAngle = 0;
    fireEquippedCyberWeapon(sim, rpg.getStats());
    for (let t = 0; t < 40; t++) sim.fixedUpdate(STEP);
    expect(was - far.x).toBeGreaterThan(90);
    expect(far.x).toBeGreaterThan(sim.player.x);
    expect(far.flippedTimer).toBeGreaterThan(0);

    hold('wpn_snot', {});
    sim = range();
    const face = put(sim, 130, 0, 5e5, 1e6);
    face.plat = sim.platforms[0];
    sim.player.aimAngle = -0.06;
    fireEquippedCyberWeapon(sim, rpg.getStats());
    for (let t = 0; t < 40; t++) sim.fixedUpdate(STEP);
    expect(face.blind).toBeGreaterThan(0);
    expect(face.soft).toBeGreaterThan(0);
  });

  it('has to be earned: the apprentice first, then stars, and a part from a boss that is used up', () => {
    hold('wpn_shotgun', {});
    slimeware.unlocked.add('wpn_graviton');
    expect(fusionOpen()).toBe(false);
    saveStore.data.bossParts = [2, 0, 0, 1];
    expect(fusionOpen()).toBe(true);
    expect(fusionLacks('wpn_shotgun', 'wpn_graviton')).toContain('MK 3');
    slimeware.levels = { wpn_shotgun: 3, wpn_graviton: 3 };
    saveStore.data.coreShards = 10;
    expect(useFusion('wpn_graviton').ok).toBe(false);
    expect(coreFor()?.tier).toBe(0);
    saveStore.data.coreShards = 100;
    expect(useFusion('wpn_graviton').ok).toBe(true);
    expect([saveStore.data.coreShards, saveStore.data.bossParts, saveStore.data.fits.wpn_shotgun.heart]).toEqual([40, [1, 0, 0, 1], 'wpn_graviton']);
    // Off again and on again for free, and both weapons are still there.
    expect(useFusion('wpn_graviton').ok && saveStore.data.fits.wpn_shotgun.heart).toBeUndefined();
    expect(useFusion('wpn_graviton').ok && saveStore.data.coreShards).toBe(40);
    expect(madeFusion('wpn_graviton', 'wpn_shotgun')).toBe(false);
    expect(slimeware.unlocked.has('wpn_graviton')).toBe(true);
  });

  it('needs a perfect pistol to melt it into itself, and nothing else can', () => {
    saveStore.data.bossParts = [0, 0, 0, 3];
    slimeware.levels = { wpn_pistol: 4 };
    expect(melt('wpn_pistol', 'wpn_pistol')).toBe(false);
    slimeware.levels = { wpn_pistol: 5 };
    expect(melt('wpn_pistol', 'wpn_pistol')).toBe(true);
    expect(canMix('wpn_shotgun', 'wpn_shotgun')).toBe(false);
  });

  it('gives every mix a name of its own', () => {
    const names = MIXES.map(([body, heart]) => fusionName(body, heart));
    expect(new Set(names).size).toBe(names.length);
    expect(MIXES.every(([, heart]) => heartOf(heart)!.does.length > 10)).toBe(true);
  });

  it('sends the dead on through the next one, drags the others in, and leaves nobody hanging', () => {
    hold('wpn_pistol', { heart: 'wpn_coffin' });
    let sim = range();
    put(sim, 112, 0, 1, 40);
    const behind = put(sim, 210, 0, 5e5, 1e6);
    sim.player.aimAngle = 0;
    fireEquippedCyberWeapon(sim, rpg.getStats());
    for (let t = 0; t < 60; t++) {
      Object.assign(behind, { x: sim.player.x + 210, y: 300, vx: 0, vy: 0 });
      sim.fixedUpdate(STEP);
    }
    expect(behind.hp).toBeLessThan(5e5);
    expect(sim.enemies.filter((e) => !e.dead)).toHaveLength(1);

    hold('wpn_pistol', { heart: 'wpn_graviton' });
    sim = range();
    const hit = put(sim, 112, 0, 5e5, 1e6), other = put(sim, 230, 0, 5e5, 1e6);
    other.plat = null as never;
    const gap = other.x - hit.x;
    sim.player.aimAngle = 0;
    fireEquippedCyberWeapon(sim, rpg.getStats());
    for (let t = 0; t < 40; t++) sim.fixedUpdate(STEP);
    expect(other.x - hit.x).toBeLessThan(gap - 8);
  });
});
