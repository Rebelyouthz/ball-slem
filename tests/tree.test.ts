import '../tools/balance/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { SHAFT_L, SHAFT_R } from '../src/core/Constants';
import { damagePlayer } from '../src/game/dive/Damage';
import { fireEquippedCyberWeapon } from '../src/game/dive/Weapons';
import { GameSimulation } from '../src/game/GameSimulation';
import { crashShare, DROP, dropDanger } from '../src/game/Landing';
import { anchorCost } from '../src/game/Swing';
import { releaseIsPerfect } from '../src/game/Tricks';
import { input } from '../src/input/InputManager';
import { rpg } from '../src/rpg/Progression';
import { leaveLump } from '../src/rpg/Remains';
import { saveStore } from '../src/rpg/SaveStore';
import { BRANCHES, META_UPGRADES, upgradeById } from '../src/rpg/catalog/MetaUpgrades';
import { buyMeta, metaMissing, metaOffer } from '../src/ui/LabEconomy';
import { BOSS_ROSTER, type Enemy, type Platform } from '../src/world/Entities';

const STEP = 1 / 120;
const keys = input as unknown as { held: Record<string, boolean>; justPressedFrame: Record<string, boolean> };
const deck = (x: number, y: number, w: number): Platform => ({ x, y, w, h: 18, type: 'normal', angle: 0, vx: 0, broken: false, spots: [] }) as unknown as Platform;

/** Grows what is asked for, and turns on the tips among it. */
function grow(levels: Record<string, number>): void {
  saveStore.data.metaLevels = levels;
  saveStore.data.modes = {};
  for (const id in levels) {
    const def = upgradeById(id)!;
    if (def.mode) saveStore.data.modes[def.branch] = id;
  }
}

/** A dive with nothing in it but a floor, and Vex above it. */
function above(floor: number, y: number): GameSimulation {
  const sim = new GameSimulation();
  sim.startRun('TREE');
  sim.platforms = [deck(SHAFT_L, floor, SHAFT_R - SHAFT_L)];
  sim.worldProps = [];
  sim.enemies = [];
  sim.pickups = [];
  sim.lanterns = [];
  sim.icicles = [];
  sim.gears = [];
  sim.secrets = [];
  sim.lastSpawnY = 1e6;
  sim.crusherGraceTimer = 1e6;
  sim.nextCheckpointDepth = 1e9;
  sim.nextBossRosterIdx = BOSS_ROSTER.length;
  sim.passedBestRecordThisRun = true;
  Object.assign(sim.player, { x: 600, y, vx: 0, vy: 0, onGround: false, invulnTimer: 0 });
  return sim;
}

function run(sim: GameSimulation, seconds: number, each: () => void = () => {}): void {
  for (let t = 0; t < seconds; t += STEP) {
    each();
    sim.fixedUpdate(STEP);
  }
}

/** What a landing without a press costs, in HP. */
function missed(levels: Record<string, number>, from = 120): number {
  grow(levels);
  const sim = above(660, from);
  rpg.maxHp = rpg.hp = 400;
  run(sim, 1.4);
  return 400 - rpg.hp;
}

beforeEach(() => {
  input.moveX = input.moveY = 0;
  input.hasManualAim = input.aimFromStick = false;
  input.clearPresses();
  for (const k in keys.held) keys.held[k] = false;
  grow({});
  // The first falls go slower while the tips are on.
  saveStore.data.settings.tutorialEnabled = false;
});

describe('the tree', () => {
  it('has a root, a way to everything and three tips in every branch', () => {
    for (const b of BRANCHES) {
      const all = META_UPGRADES.filter((m) => m.branch === b.id);
      expect(all.filter((m) => !m.needs.length).length, b.id).toBe(1);
      expect(all.filter((m) => m.mode).map((m) => m.at[1]), b.id).toEqual([-1, 0, 1]);
      for (const m of all)
        for (const [id, level] of m.needs) {
          const need = upgradeById(id)!;
          expect(need.branch, m.id).toBe(m.branch);
          expect(need.at[0], m.id).toBeLessThan(m.at[0]);
          expect(level, m.id).toBeLessThanOrEqual(need.maxLevel);
        }
      const spots = all.map((m) => m.at.join());
      expect(new Set(spots).size).toBe(spots.length);
    }
  });

  it('opens the next pod when the one before it has grown, and says what is missing', () => {
    saveStore.data.gold = 5000;
    const far = upgradeById('fall_far')!;
    expect(metaOffer(far).action).toBe('blocked');
    expect(buyMeta('fall_far')).toEqual({ ok: false, reason: 'Needs Soft landing level 1' });
    expect(saveStore.data.gold).toBe(5000);
    expect(buyMeta('fall_soft').ok).toBe(true);
    expect(metaMissing(far)).toBe('');
    expect(buyMeta('fall_far').ok).toBe(true);
  });

  it('keeps what somebody bought before there was a tree', () => {
    grow({ meta_air: 3, meta_magnet: 2, meta_lives: 1 });
    saveStore.data.gold = 5000;
    expect(saveStore.getMetaLevel('meta_air')).toBe(3);
    expect(rpg.getStats().moveSpeed).toBeGreaterThan(0);
    // Growing on asks for the root first, but what was there still works.
    expect(metaOffer(upgradeById('meta_air')!).action).toBe('blocked');
    expect(buyMeta('meta_jump').ok).toBe(true);
    expect(buyMeta('meta_air').ok).toBe(true);
  });

  it('has one tip on in each branch, switches for free and turns off', () => {
    grow({ fall_soft: 1, fall_far: 1, fall_time: 1, fall_bag: 1 });
    saveStore.data.gold = 5000;
    expect(buyMeta('fm_anchor').ok).toBe(true);
    expect(rpg.getStats().perks.mode.fall).toBe('fm_anchor');
    expect(buyMeta('fm_ball').ok).toBe(true);
    expect(rpg.getStats().perks.mode.fall).toBe('fm_ball');
    const { gold } = saveStore.data;
    expect(buyMeta('fm_anchor').ok).toBe(true);
    expect(rpg.getStats().perks.mode.fall).toBe('fm_anchor');
    expect(buyMeta('fm_anchor').ok).toBe(true);
    expect(rpg.getStats().perks.mode.fall).toBe('');
    expect(saveStore.data.gold).toBe(gold);
  });
});

describe('the shape of the tree', () => {
  it('is the same in every branch: a root, two sides, one that gathers them, three tips, two more and a great one', () => {
    for (const b of BRANCHES) {
      const at = META_UPGRADES.filter((m) => m.branch === b.id).map((m) => m.at.join()).sort();
      expect([b.id, at]).toEqual([b.id, ['0,0', '1,-0.62', '1,0.62', '2,0', '3,-1', '3,0', '3,1', '4,-0.62', '4,0.62', '5,0']]);
    }
  });
});

describe('falling with the branch grown', () => {
  it('hurts less, starts later and gives more time', () => {
    const bare = missed({});
    expect(bare).toBeGreaterThan(30);
    expect(missed({ fall_soft: 3 }) / bare).toBeCloseTo(0.7, 1);
    // Just past the limit it stings without a thicker sole, and is nothing with one.
    expect(missed({}, 275)).toBeGreaterThan(15);
    expect(missed({ fall_far: 2 }, 275)).toBe(0);
    expect(crashShare(DROP.soft * 1.4, 1.4)).toBe(0);
    expect(dropDanger(DROP.soft, 1.4)).toBeLessThan(1);
    const before = rpg.getStats();
    grow({ fall_time: 3 });
    const after = rpg.getStats();
    expect(after.landWindow).toBeCloseTo(before.landWindow * 1.36);
    expect(after.timedWindow).toBe(before.timedWindow);
  });

  it('lets the airbag take the first crash and no other', () => {
    grow({ fall_bag: 1 });
    const sim = above(660, 80);
    rpg.maxHp = rpg.hp = 400;
    run(sim, 1.3);
    expect(rpg.hp).toBe(400);
    expect(sim.player.bags).toBe(0);
    Object.assign(sim.player, { y: 80, vy: 0, onGround: false, invulnTimer: 0, drop: 0 });
    run(sim, 1.3);
    expect(rpg.hp).toBeLessThan(400);
  });

  it('bounces on after a near miss with the ball', () => {
    grow({ fm_ball: 1 });
    const sim = above(660, 220);
    rpg.maxHp = rpg.hp = 400;
    let up = 0;
    run(sim, 1.4, () => (up = Math.max(up, -sim.player.vy)));
    expect(up).toBeGreaterThan(400);
    expect(400 - rpg.hp).toBeLessThan(missed({}, 220) * 0.6);
  });

  it('floats like a feather for as long as the plasma lasts', () => {
    const speed = (levels: Record<string, number>) => {
      grow(levels);
      const sim = above(5000, 120);
      rpg.plasma = 100;
      keys.held.jump = true;
      run(sim, 0.9);
      return [sim.player.vy, rpg.plasma];
    };
    const [fast] = speed({});
    const [slow, left] = speed({ fm_feather: 1 });
    expect(slow).toBeLessThan(DROP.calm);
    expect(fast).toBeGreaterThan(slow * 2);
    expect(left).toBeLessThan(90);
  });
});

describe('the other branches', () => {
  it('jumps once more in the air, and higher off a good landing', () => {
    expect(rpg.getStats().airJumps).toBe(0);
    grow({ jm_double: 1, jump_spring: 4 });
    expect(rpg.getStats()).toMatchObject({ airJumps: 1, airJump: 0.78 });
    expect(rpg.getStats().perks.spring).toBeCloseTo(1.24);
  });

  it('gets higher for every hop in step', () => {
    grow({ jm_bounce: 1 });
    const sim = above(660, 620);
    const tops: number[] = [];
    run(sim, 6, () => {
      const p = sim.player;
      if (p.onGround) keys.justPressedFrame.jump = true;
      if (p.vy < -100 && sim.time - p.landedAt < 0.03) tops[p.steps] = Math.max(tops[p.steps] ?? 0, -p.vy);
    });
    expect(tops.length).toBe(5);
    expect(tops[4]).toBeGreaterThan(tops[1] * 1.12);
  });

  it('reaches further with the line and forgives more', () => {
    const p = { x: 0, y: 400 };
    expect(anchorCost(p as never, { x: 60, y: 20 }, 1)).toBe(Infinity);
    expect(anchorCost(p as never, { x: 60, y: 20 }, 1, 340 * 1.4)).toBeLessThan(Infinity);
    expect(releaseIsPerfect(-60, 200, -270, -80)).toBe(false);
    expect(releaseIsPerfect(-60, 200, -270, -80, 0.4)).toBe(true);
  });

  it('pulls Vex to a head with the hook', () => {
    grow({ rm_hook: 1 });
    const sim = above(5000, 500);
    const e = { x: 780, y: 420, r: 18, vx: 0, vy: 0, hp: 5000, maxHp: 5000, dead: false, type: 'crawler', animTime: 0 } as unknown as Enemy;
    sim.enemies = [e];
    input.hasManualAim = input.aimFromStick = true;
    input.aimX = 0.9;
    input.aimY = -0.4;
    keys.justPressedFrame.grapple = true;
    sim.fixedUpdate(STEP);
    expect(sim.player.hooked).toBe(e);
    let near = Infinity;
    run(sim, 0.5, () => (near = Math.min(near, Math.hypot(e.x - sim.player.x, e.y - sim.player.y))));
    expect(near).toBeLessThan(70);
  });

  it('takes the edge off burns and hits, but not off the saws', () => {
    const hit = (levels: Record<string, number>, saw = false) => {
      grow(levels);
      const sim = above(5000, 300);
      sim.fixedUpdate(STEP);
      rpg.maxHp = rpg.hp = 400;
      damagePlayer(sim, 200, 0, { inner: true, saw, by: 'test' });
      return 400 - rpg.hp;
    };
    expect(hit({ bm_tough: 1 }) / hit({})).toBeCloseTo(0.82, 1);
    expect(hit({ bm_tough: 1 }, true)).toBe(hit({}, true));
    expect(rpg.getStats().hazardRes).toBe(0);
    grow({ body_hard: 4 });
    expect(rpg.getStats().hazardRes).toBeCloseTo(0.48);
  });

  it('heals the flesh in peace, but only to a point', () => {
    grow({ bm_heal: 1 });
    const sim = above(660, 640);
    rpg.maxHp = 100;
    rpg.hp = 40;
    run(sim, 4);
    expect(rpg.hp).toBe(40);
    run(sim, 30);
    expect(rpg.hp).toBeGreaterThan(55);
    expect(rpg.hp).toBeLessThan(62);
  });

  it('shoots harder, faster or around corners', () => {
    const base = rpg.getStats();
    grow({ sm_heavy: 1 });
    const heavy = rpg.getStats();
    expect(heavy.weaponDmg).toBeGreaterThan(base.weaponDmg * 1.3);
    expect(heavy.fireInterval).toBeGreaterThan(base.fireInterval * 1.2);
    grow({ sm_fast: 1 });
    expect(rpg.getStats().fireInterval).toBeLessThan(base.fireInterval * 0.8);
    grow({ sm_bounce: 1 });
    const sim = above(5000, 300);
    sim.fixedUpdate(STEP);
    fireEquippedCyberWeapon(sim, sim.stats);
    expect(sim.projectiles.some((s) => s.fromPlayer && s.bounces >= 2)).toBe(true);
    grow({ shot_pierce: 2 });
    const line = above(5000, 300);
    line.fixedUpdate(STEP);
    fireEquippedCyberWeapon(line, line.stats);
    expect(line.projectiles.filter((s) => s.fromPlayer).every((s) => s.pierce === 2)).toBe(true);
    grow({ rope_fly: 4, rope_reel: 2 });
    expect(rpg.getStats().perks).toMatchObject({ flight: 1.6, reel: 24 });
    grow({ shot_crit: 5 });
    expect(rpg.getStats().sw.critChance - base.sw.critChance).toBeCloseTo(0.2);
  });

  it('leaves less behind with a safe in the pocket', () => {
    Object.assign(saveStore.data, { gold: 1000, remains: null });
    const open = leaveLump(200, 100);
    grow({ pm_safe: 1 });
    Object.assign(saveStore.data, { gold: 1000, remains: null });
    expect(open).toBe(30);
    expect(leaveLump(200, 100)).toBe(10);
  });
});
