import { SUPREME } from '../src/rpg/Emblems';
import { EMBLEM_SETS } from '../src/rpg/catalog/Emblems';
import { STORY } from '../src/rpg/catalog/Story';
import '../tools/balance/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { SHAFT_L, SHAFT_R } from '../src/core/Constants';
import { SeededRNG } from '../src/core/SeededRNG';
import { AMMO } from '../src/game/dive/Ammo';
import { fireEquippedCyberWeapon } from '../src/game/dive/Weapons';
import { GameSimulation } from '../src/game/GameSimulation';
import { input } from '../src/input/InputManager';
import { ownsLook } from '../src/rpg/Looks';
import { type Fit, withFit } from '../src/rpg/Mods';
import { rpg } from '../src/rpg/Progression';
import { saveStore } from '../src/rpg/SaveStore';
import { storyRewards } from '../src/rpg/StoryAndRewards';
import { DAILY_LOGIN_REWARDS, MILESTONE_CHEST_NODES } from '../src/rpg/catalog/Chests';
import { PAINTS, SKINS } from '../src/rpg/catalog/Looks';
import { WEAPON_MODS } from '../src/rpg/catalog/WeaponMods';
import { IMPLANT_CATALOG } from '../src/slimeware/Implants';
import { slimeware } from '../src/slimeware/SlimewareSystem';
import { modOffer, paintOffer, skinOffer, useMod, usePaint, useSkin } from '../src/ui/LabEconomy';
import { chunkDirector } from '../src/world/ChunkGenerator';
import { BOSS_ROSTER, type Enemy, type EnemyType, type Platform } from '../src/world/Entities';

const STEP = 1 / 120;
const PISTOL = 'wpn_pistol';
const GUNS = IMPLANT_CATALOG.filter((i) => i.slot === 'weapon');

function hold(gun: string, fit: Fit): void {
  slimeware.equipped.weapon = gun;
  slimeware.unlocked.add(gun);
  saveStore.data.unlockedImplants = [...slimeware.unlocked];
  saveStore.data.equippedImplants.weapon = gun;
  saveStore.data.fits = { [gun]: fit };
}

/** Vex on a shelf so high up that the shaft stands still, with the weapon out to the right. */
function range(): GameSimulation {
  const sim = new GameSimulation();
  sim.startRun('MODS');
  Object.assign(sim, { worldProps: [], enemies: [], pickups: [], lanterns: [], icicles: [], gears: [], secrets: [], lastSpawnY: 1e6, crusherGraceTimer: 1e6, nextCheckpointDepth: 1e9, nextBossRosterIdx: BOSS_ROSTER.length, passedBestRecordThisRun: true });
  sim.platforms = [{ x: SHAFT_L, y: 320, w: SHAFT_R - SHAFT_L, h: 18, type: 'normal', angle: 0, vx: 0, broken: false, spots: [] } as unknown as Platform];
  Object.assign(sim.player, { x: 460, y: 300, vx: 0, vy: 0, onGround: true, invulnTimer: 1e6 });
  sim.fixedUpdate(STEP);
  return sim;
}

function put(sim: GameSimulation, x: number, y: number, hp: number, type: EnemyType = 'crawler'): Enemy {
  const e = chunkDirector.makeEnemy(type, x, y, 60, 1, null as never, new SeededRNG('mods'))!;
  Object.assign(e, { hp, maxHp: hp, vx: 0, vy: 0 });
  sim.enemies.push(e);
  return e;
}

function shot(sim: GameSimulation, x: number, y: number): void {
  sim.projectiles.push({ x: x - 40, y, vx: 900, vy: 0, r: 5, dmg: 40, color: '#fff', life: 1, fromPlayer: true, kind: 'pellet', bounces: 0, ammo: saveStore.data.fits[slimeware.equipped.weapon]?.ammo } as never);
}

/** Runs with everything standing where it was put, so only the shot matters. */
function run(sim: GameSimulation, seconds: number, each: () => void = () => {}): void {
  const still = sim.enemies.map((e) => [e, e.x, e.y] as const);
  for (let t = 0; t < seconds; t += STEP) {
    for (const [e, x, y] of still) Object.assign(e, { x, y, vx: 0, vy: 0 });
    each();
    sim.fixedUpdate(STEP);
  }
}

beforeEach(() => {
  input.moveX = input.moveY = 0;
  input.hasManualAim = input.aimFromStick = false;
  input.clearPresses();
  Object.assign(saveStore.data, { metaLevels: {}, modes: {}, mods: [], fits: {}, paints: [], skins: [], skin: '', weeks: 0, settlement: {}, gold: 0, coreShards: 0, runsPlayed: 5, claimedLoginDays: [], claimedMilestones: [], unlockedLoginDays: 1, bestDepth: 0 });
  hold(PISTOL, {});
});

describe('parts on a weapon', () => {
  it('change the numbers they say they change', () => {
    const base = rpg.getStats();
    const stats = (fit: Fit) => withFit(PISTOL, fit, () => rpg.getStats());
    expect(stats({ barrel: 'mod_long' }).weaponDmg / base.weaponDmg).toBeCloseTo(1.15, 1);
    expect(stats({ barrel: 'mod_cool' }).fireInterval).toBeLessThan(base.fireInterval * 0.9);
    expect(stats({ grip: 'mod_steady' }).sw.critChance - base.sw.critChance).toBeCloseTo(0.1);
    expect(rpg.getStats().weaponDmg).toBe(base.weaponDmg);
  });

  it('fire to the sides with the funnel, whatever the weapon', () => {
    // The wire has no barrel to widen. It gets longer instead.
    for (const g of GUNS.filter((w) => w.weaponKind !== 'monowire')) {
      const count = (fit: Fit) => {
        hold(g.id, fit);
        const sim = range();
        sim.player.aimAngle = 0;
        sim.projectiles = [];
        sim.beams = [];
        fireEquippedCyberWeapon(sim, rpg.getStats());
        return sim.projectiles.length + sim.beams.length;
      };
      expect(count({ barrel: 'mod_flare' }), g.name).toBeGreaterThan(count({}));
    }
  });

  it('let out more wire', () => {
    const cut = (fit: Fit) => {
      hold(GUNS.find((w) => w.weaponKind === 'monowire')!.id, fit);
      const sim = range();
      const e = put(sim, sim.player.x + 170, sim.player.y, 1e5);
      fireEquippedCyberWeapon(sim, rpg.getStats());
      return e.hp < 1e5;
    };
    expect(cut({})).toBe(false);
    expect(cut({ barrel: 'mod_flare' })).toBe(true);
    expect(cut({ barrel: 'mod_long' })).toBe(true);
  });

  it('set the target on fire, and the fire jumps when it dies', () => {
    hold(PISTOL, { ammo: 'mod_fire' });
    const sim = range();
    const a = put(sim, 640, 200, 50);
    const b = put(sim, 640 + AMMO.leap * 0.7, 200, 1e5);
    shot(sim, a.x, a.y);
    run(sim, 0.2);
    expect(a.burn).toBeGreaterThan(0);
    expect(b.burn ?? 0).toBe(0);
    run(sim, 2.4);
    expect(a.dead).toBe(true);
    expect(b.hp).toBeLessThan(1e5);
  });

  it('make the target soft with acid, so the next shot bites deeper', () => {
    const second = (ammo?: 'mod_acid') => {
      hold(PISTOL, { ammo });
      const sim = range();
      const e = put(sim, 640, 200, 1e5);
      shot(sim, e.x, e.y);
      run(sim, 0.15);
      const before = e.hp;
      shot(sim, e.x, e.y);
      run(sim, 0.15);
      return before - e.hp;
    };
    expect(second('mod_acid') / second()).toBeCloseTo(AMMO.softMul, 1);
  });

  it('burst into splinters that hit what stands behind', () => {
    hold(PISTOL, { ammo: 'mod_shard' });
    const sim = range();
    const a = put(sim, 640, 200, 1e5);
    const b = put(sim, 720, 200, 1e5);
    shot(sim, a.x, a.y);
    run(sim, 0.5);
    expect(a.hp).toBeLessThan(1e5);
    expect(b.hp).toBeLessThan(1e5);
    // Splinters do not splinter.
    run(sim, 1);
    expect(sim.projectiles.filter((p) => p.shard).length).toBe(0);
  });

  it('survive a long fight on every weapon with every ammo', () => {
    for (const g of GUNS)
      for (const ammo of ['mod_fire', 'mod_acid', 'mod_shard'] as const) {
        hold(g.id, { barrel: 'mod_flare', ammo, grip: 'mod_kick' });
        const sim = range();
        const ill: Enemy[] = [];
        for (let i = 0; i < 5; i++) ill.push(put(sim, 560 + i * 60, 280 + (i % 2) * 30, 160, i % 2 ? 'mech' : 'crawler'));
        let most = 0;
        run(sim, 3, () => {
          rpg.hp = rpg.maxHp = 400;
          rpg.plasma = rpg.maxPlasma;
          Object.assign(sim.player, { x: 460, y: 290, vy: 0, aimAngle: 0 });
          if (Math.random() < 0.06) fireEquippedCyberWeapon(sim, rpg.getStats());
          most = Math.max(most, sim.projectiles.length);
        });
        expect(ill.some((e) => e.dead || e.hp < 160), `${g.name} ${ammo}`).toBe(true);
        expect(most, `${g.name} ${ammo}`).toBeLessThan(220);
        expect(sim.projectiles.every((p) => Number.isFinite(p.x + p.y))).toBe(true);
      }
  });
});

describe('the shelves in the forge and the pods', () => {
  it('sell a part once, and only when the forge is big enough', () => {
    const fire = WEAPON_MODS.find((m) => m.id === 'mod_fire')!;
    saveStore.data.coreShards = 100;
    saveStore.data.settlement = { forge: 1 };
    expect(modOffer(fire).action).toBe('blocked');
    expect(useMod(fire.id).ok).toBe(false);
    saveStore.data.settlement = { forge: 2 };
    expect(useMod(fire.id).ok).toBe(true);
    expect(saveStore.data.coreShards).toBe(100 - fire.shards);
    expect(saveStore.data.fits[PISTOL].ammo).toBe('mod_fire');
    useMod(fire.id);
    expect(saveStore.data.fits[PISTOL].ammo).toBeUndefined();
    useMod(fire.id);
    expect(saveStore.data.coreShards).toBe(100 - fire.shards);
    expect(saveStore.data.fits[PISTOL].ammo).toBe('mod_fire');
  });

  it('never sell what has to be won', () => {
    saveStore.data.gold = 1e6;
    for (const s of SKINS) expect(useSkin(s.id).ok, s.name).toBe(!s.from);
    for (const p of PAINTS) expect(usePaint(p.id).ok, p.name).toBe(!p.from);
    expect(saveStore.data.gold).toBe(1e6 - [...SKINS, ...PAINTS].reduce((sum, l) => sum + (l.gold ?? 0), 0));
    useSkin('skin_none');
    expect(saveStore.data.skin).toBe('');
    expect(skinOffer(SKINS[0]).action).toBe('equip');
    expect(paintOffer(PAINTS[0]).action).toBe('equip');
  });
});

describe('prizes', () => {
  const week = () => DAILY_LOGIN_REWARDS.forEach((c) => {
    saveStore.data.unlockedLoginDays = c.day;
    storyRewards.claimLoginDay(c.day);
  });

  it('are all somewhere to be won', () => {
    const inChests = [...DAILY_LOGIN_REWARDS, ...MILESTONE_CHEST_NODES].flatMap((c) => c.looks ?? []).concat(STORY.flatMap((s) => s.look ?? []), EMBLEM_SETS.map((s) => s.gift.skin), SUPREME);
    expect(inChests.sort()).toEqual([...SKINS, ...PAINTS].filter((l) => l.from).map((l) => l.id).sort());
  });

  it('go on at once, and the second week has another one', () => {
    week();
    expect(saveStore.data.skin).toBe('skin_galaxy');
    expect(saveStore.data.fits[PISTOL].paint).toBe('paint_night');
    saveStore.data.lastLoginDateKey = '2000-01-01';
    storyRewards.syncLoginDay();
    expect(saveStore.data.weeks).toBe(1);
    expect(saveStore.data.claimedLoginDays).toEqual([]);
    // Coming home again on the same day changes nothing.
    storyRewards.syncLoginDay();
    expect(saveStore.data.unlockedLoginDays).toBe(1);
    week();
    expect(saveStore.data.skin).toBe('skin_aurora');
  });

  it('find their way to whoever opened the chest before they were in it', () => {
    Object.assign(saveStore.data, { claimedLoginDays: [1, 2, 3], claimedMilestones: ['ms_60', 'ms_550', 'ms_800'] });
    expect(storyRewards.collectOwedLooks()).toEqual(['paint_night', 'paint_blood', 'skin_gold']);
    expect(ownsLook('skin_gold')).toBe(true);
    expect(storyRewards.collectOwedLooks()).toEqual([]);
  });

  it('do not hand out next week’s colour for a week that is over', () => {
    week();
    expect(storyRewards.collectOwedLooks()).toEqual([]);
    expect(saveStore.data.skins).toEqual(['skin_galaxy']);
  });
});

import { readSheet } from '../src/rpg/VexSheet';
import { baseGrades } from '../src/rpg/Grade';

it('assigns a grade to every implant and part without overwriting existing IDs', () => {
  expect(baseGrades.size).toBeGreaterThanOrEqual(203);
  for (const def of [...IMPLANT_CATALOG, ...WEAPON_MODS]) expect(baseGrades.has(def.id)).toBe(true);
});

it.each([1, 2, 3, 4, 5])('matches actual MK %i volleys for all nine fittings', (mk) => {
  const sim = range();
  const old = slimeware.getLevel(PISTOL);
  try {
    slimeware.levels[PISTOL] = mk;
    saveStore.data.gold = 99;
    // Every third toot is another matter, and what goes out backwards hits nobody in front.
    for (const part of [undefined, ...WEAPON_MODS.filter((m) => !['mod_trombone', 'mod_both', 'mod_last', 'mod_eye', 'mod_bell', 'mod_scope', 'mod_spare'].includes(m.id))]) {
      hold(PISTOL, part ? { [part.slot]: part.id } : {});
      sim.projectiles.length = 0;
      rpg.plasma = 100;
      const sheet = readSheet();
      sheet.stats.sw.critChance = 0;
      fireEquippedCyberWeapon(sim, sheet.stats);
      const total = sim.projectiles.reduce((n, p) => n + p.dmg, 0);
      expect(total).toBeGreaterThan(0);
      expect(sheet.damage).toBeCloseTo(total);
      expect(sheet.dps).toBeCloseTo(total / sheet.stats.fireInterval);
    }
  } finally { slimeware.levels[PISTOL] = old; }
});
