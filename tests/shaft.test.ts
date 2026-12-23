import '../tools/balance/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { SHAFT_L, SHAFT_R } from '../src/core/Constants';
import { SeededRNG } from '../src/core/SeededRNG';
import { LINES } from '../src/game/Tricks';
import { GameSimulation } from '../src/game/GameSimulation';
import { crashDamage, DROP, dropDanger, gradeLanding } from '../src/game/Landing';
import { anchorCost, stepSwing, throwLine, type Swinger } from '../src/game/Swing';
import { input } from '../src/input/InputManager';
import { rpg } from '../src/rpg/Progression';
import { chunkDirector } from '../src/world/ChunkGenerator';
import { BOSS_ROSTER, type Platform } from '../src/world/Entities';
import { GEARS_FROM, holeIn, railGear } from '../src/world/Gears';
import { addPatch, burns, coverWith, makePatch, MIXES, onPatch, pickGround, sharp, SPIKE_WARN, spikeRise } from '../src/world/Ground';

const STEP = 1 / 120;

const deck = (x: number, y: number, w: number, extra: Partial<Platform> = {}): Platform =>
  ({ x, y, w, h: 18, type: 'normal', angle: 0, vx: 0, broken: false, spots: [], ...extra }) as unknown as Platform;

/** A dive with nothing in it, so only what the test puts there matters. */
function empty(): GameSimulation {
  const sim = new GameSimulation();
  sim.startRun('SHAFT');
  sim.platforms = [];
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
  const p = sim.player;
  p.invulnTimer = 0;
  p.vx = p.vy = 0;
  return sim;
}

/** Runs the dive with buttons held, `each` is called before every step. */
function run(sim: GameSimulation, seconds: number, each: (t: number) => void = () => {}): void {
  for (let t = 0; t < seconds; t += STEP) {
    each(t);
    sim.fixedUpdate(STEP);
  }
}

const keys = input as unknown as { held: Record<string, boolean>; justPressedFrame: Record<string, boolean> };

beforeEach(() => {
  input.moveX = input.moveY = 0;
  input.clearPresses();
  for (const k in keys.held) keys.held[k] = false;
});

describe('falling', () => {
  it('costs nothing for three rows, stings after that and kills from far up', () => {
    expect(crashDamage(DROP.soft, 100)).toBe(0);
    expect(crashDamage(DROP.soft + 10, 0)).toBeGreaterThan(20);
    expect(crashDamage(DROP.soft + 200, 0)).toBeGreaterThan(100);
    expect(dropDanger(DROP.warn)).toBe(0);
    expect(dropDanger(DROP.soft)).toBe(1);
  });

  it('is taken by a press at the last moment and by no other', () => {
    expect(gradeLanding(0, 0.14)).toBe(0);
    expect(gradeLanding(0.14, 0.14)).toBe(3);
    expect(gradeLanding(0.03, 0.14)).toBe(2);
    for (const timed of [false, true]) {
      const sim = empty();
      const floor = deck(SHAFT_L, 660, SHAFT_R - SHAFT_L);
      sim.platforms.push(floor);
      Object.assign(sim.player, { x: 600, y: 120, onGround: false });
      const before = rpg.hp;
      run(sim, 1.4, () => {
        const p = sim.player;
        const gap = floor.y - p.y - p.r;
        if (timed && !p.onGround && p.vy > 0 && gap / p.vy < 0.05 && p.sinceJump > 0.4) keys.justPressedFrame.jump = true;
      });
      expect(sim.landings).toBe(timed ? 1 : 0);
      if (timed) expect(rpg.hp).toBeGreaterThanOrEqual(before);
      else expect(rpg.hp).toBeLessThan(before);
    }
  });
});

describe('a landing on time', () => {
  /** Falls five rows with the stick held, presses on time, and tells how it went on. */
  const land = (moveX: number, moveY: number, aimY = 0) => {
    const sim = empty();
    const floor = deck(SHAFT_L, 700, SHAFT_R - SHAFT_L);
    sim.platforms.push(floor);
    Object.assign(sim.player, { x: 500, y: 130, onGround: false });
    input.aimFromStick = aimY !== 0;
    input.aimY = aimY;
    let up = 0;
    let rolled = false;
    run(sim, 1.5, () => {
      const p = sim.player;
      const gap = floor.y - p.y - p.r;
      if (sim.landings === 0 && !p.onGround && p.vy > 0 && gap / p.vy < 0.05 && p.sinceJump > 0.4) {
        input.moveX = moveX;
        input.moveY = moveY;
        keys.justPressedFrame.jump = true;
      }
      if (sim.landings > 0) up = Math.max(up, -p.vy);
      if (sim.tricks.current?.on.includes('roll')) rolled = true;
    });
    input.aimFromStick = false;
    expect(sim.landings).toBe(1);
    return { up, rolled };
  };

  it('jumps on with the stick up, higher with both, and rolls with it to the side', () => {
    const one = land(0, -1);
    const both = land(0, -1, -1);
    const side = land(0.9, -0.4);
    expect(one.rolled).toBe(false);
    expect(one.up).toBeGreaterThan(500);
    expect(both.up).toBeGreaterThan(one.up * 1.1);
    expect(side.rolled).toBe(true);
    expect(side.up).toBeLessThan(60);
  });
});

describe('shooting all around', () => {
  it('hits every enemy near Vex, wherever they are, and has to rest after', () => {
    for (const weapon of ['wpn_pistol']) {
      const sim = empty();
      const spots = Array.from({ length: 9 }, (_, i) => (i / 9) * Math.PI * 2 + 0.17);
      sim.platforms.push(deck(SHAFT_L, 2000, SHAFT_R - SHAFT_L));
      Object.assign(sim.player, { x: (SHAFT_L + SHAFT_R) / 2, y: 420, onGround: false });
      sim.enemies = spots.map((a) => ({ x: sim.player.x + Math.cos(a) * 170, y: 420 + Math.sin(a) * 170, r: 16, vx: 0, vy: 0, hp: 1e4, maxHp: 1e4, type: 'drone', dead: false, hurtTimer: 0, t: 0 }) as unknown as GameSimulation['enemies'][number]);
      const before = sim.enemies.map((e) => e.hp);
      const at = sim.enemies.map((e) => ({ x: e.x, y: e.y }));
      rpg.plasma = rpg.maxPlasma;
      input.whirlDir = 1;
      keys.justPressedFrame.whirl = true;
      run(sim, 0.9, () => {
        sim.enemies.forEach((e, i) => Object.assign(e, at[i], { vx: 0, vy: 0 }));
        Object.assign(sim.player, { y: 420, vy: 0, vx: 0, invulnTimer: 1 });
      });
      sim.enemies.forEach((e, i) => expect(e.hp, `${weapon} ${i}`).toBeLessThan(before[i]));
      expect(sim.player.whirlCd).toBeGreaterThan(1);
      const { serial } = sim.tricks;
      keys.justPressedFrame.whirl = true;
      sim.fixedUpdate(STEP);
      expect(sim.tricks.serial).toBe(serial);
    }
  });
});

describe('a move in the air', () => {
  const leap = (press: (sim: GameSimulation) => boolean, height: number, push = 0) => {
    const sim = empty();
    input.moveX = push;
    const floor = deck(SHAFT_L, 700, SHAFT_R - SHAFT_L);
    sim.platforms.push(floor);
    sim.player.doubleJumpsLeft = 0;
    Object.assign(sim.player, { x: 600, y: 700 - height, onGround: false });
    sim.score = 0;
    sim.tricks.flow = 40;
    let asked = 0;
    run(sim, 1.4, () => {
      sim.player.doubleJumpsLeft = 0;
      if (!sim.player.onGround && press(sim)) {
        keys.justPressedFrame.jump = true;
        asked++;
      }
    });
    return { sim, asked, flow: sim.tricks.flow };
  };

  it('pays when it is landed, and costs flow when the ground comes first', () => {
    const good = leap((s) => s.tricks.air.count === 0 && s.player.vy > 60 && s.player.vy < 90, 190);
    expect(good.asked).toBe(1);
    expect(good.sim.score).toBeGreaterThan(30);
    // Fast already, so there is time to begin the move but not to finish it.
    const bad = leap((s) => s.tricks.air.count === 0 && s.player.vy > 480, 260, 0.9);
    expect(bad.asked).toBeGreaterThan(0);
    expect(bad.sim.tricks.air.count).toBe(0);
    expect(bad.flow).toBeLessThan(good.flow * 0.75);
  });
});

describe('the stick picks the move', () => {
  it('always, whichever way it points and however Vex is flying', () => {
    const ways = [
      [0, 0, 'spin'],
      [0, -1, 'grab'],
      [0, 1, 'back'],
      [1, 0, 'front'],
      [-1, 0, 'back'],
    ] as const;
    for (const [mx, my, line] of ways) {
      for (const vy of [-520, -260, 0, 180, 420]) {
        const sim = empty();
        sim.platforms.push(deck(SHAFT_L, 1500, SHAFT_R - SHAFT_L));
        Object.assign(sim.player, { x: 600, y: 420, vx: 190, vy, onGround: false, doubleJumpsLeft: 0 });
        input.moveX = mx;
        input.moveY = my;
        keys.justPressedFrame.jump = true;
        sim.fixedUpdate(STEP);
        const name = `${line} at ${vy}`;
        expect(sim.tricks.air.count, name).toBe(1);
        expect(LINES[line], name).toContain(sim.tricks.current?.id);
      }
    }
    input.moveX = input.moveY = 0;
  });
});

describe('the ground pound', () => {
  it('is there from the start, and only a stronger one goes through floors', () => {
    const sim = empty();
    const floor = deck(SHAFT_L, 600, SHAFT_R - SHAFT_L, { type: 'crumble' } as Partial<Platform>);
    sim.platforms.push(floor);
    Object.assign(sim.player, { x: 600, y: 400, onGround: false });
    keys.justPressedFrame.slam = true;
    run(sim, STEP * 2);
    expect(sim.player.meteorSlamActive).toBe(true);
    run(sim, 0.3);
    expect(sim.player.onGround).toBe(true);
    expect(floor.broken).toBe(false);
  });
});

describe('gears', () => {
  it('leave a way past, whatever the hole', () => {
    const rng = new SeededRNG('GEAR');
    for (let i = 0; i < 400; i++) {
      const left = rng.range(SHAFT_L, 700);
      const hole: [number, number] = [left, left + rng.range(60, 420)];
      const g = railGear(rng, hole, 400, 600);
      if (!g) continue;
      const width = hole[1] - hole[0];
      // At one end of its run there is room for Vex at the other.
      expect(width - (g.r * 2 + 38)).toBeGreaterThan(40);
      expect(g.midX - g.reach).toBeGreaterThanOrEqual(hole[0]);
      expect(g.midX + g.reach).toBeLessThanOrEqual(hole[1]);
    }
  });

  it('finds the widest hole of a row', () => {
    expect(holeIn([deck(SHAFT_L, 0, 200), deck(700, 0, SHAFT_R - 700)])).toEqual([SHAFT_L + 200, 700]);
  });

  it('take one touch, and the next one is the last', () => {
    const sim = empty();
    rpg.lives = 1;
    const touch = () => {
      const p = sim.player;
      Object.assign(p, { x: 600, y: 400, vx: 0, vy: 0, invulnTimer: 0 });
      sim.gears = [{ kind: 'rail', x: 600, y: 400, r: 30, spin: 1, angle: 0, midX: 600, midY: 400, reach: 0, phase: 0, pace: 0, chain: 0, heat: 0 }];
      sim.hitstop = 0;
      sim.fixedUpdate(STEP);
    };
    touch();
    expect(rpg.hp).toBeGreaterThan(0);
    expect(sim.mode).toBe('playing');
    touch();
    expect(rpg.lives <= 0 || sim.mode !== 'playing').toBe(true);
  });
});

describe('the ground', () => {
  it('has hardly any pads that throw, and every new kind somewhere', () => {
    const rng = new SeededRNG('MIX');
    const seen: Record<string, number> = {};
    const n = 6000;
    for (let i = 0; i < n; i++) {
      const g = pickGround(rng, (i / n) * 2600, false);
      const k = g.cover ?? (g.tilts ? 'icetilt' : g.type);
      seen[k] = (seen[k] ?? 0) + 1;
    }
    expect(seen.bounce / n).toBeLessThan(0.025);
    for (const k of ['spikes', 'water', 'lava', 'poison', 'icetilt', 'tipping', 'crumble', 'moving']) expect(seen[k], k).toBeGreaterThan(n * 0.03);
    for (let i = 0; i < 400; i++) expect(burns(pickGround(rng, i * 9, true))).toBe(false);
    expect(MIXES[MIXES.length - 1].until).toBe(Infinity);
  });

  it('always leaves room to stand beside a patch', () => {
    const rng = new SeededRNG('PATCH');
    for (let i = 0; i < 300; i++) {
      const pl = deck(300, 400, rng.range(110, 420));
      const side = addPatch(rng, pl, rng.range(0, 3000));
      if (side === null) continue;
      const p = pl.patch!;
      expect(Math.max(p.rx, pl.w - p.rx - p.w)).toBeGreaterThanOrEqual(70);
      expect(onPatch(pl, pl.x + p.rx + p.w / 2)).toBe(true);
      expect(onPatch(pl, side === 0 ? pl.x + pl.w - 20 : pl.x + 20)).toBe(false);
    }
  });

  it('shows the points before spikes come out, and lets them rest long enough to cross', () => {
    const rng = new SeededRNG('SPIKE');
    const p = makePatch(rng, 'spikes', 10, 200, true, 9000);
    let peek = 0;
    let calm = 0;
    let last = false;
    p.t = 0.2;
    for (let t = 0; t < p.rest + SPIKE_WARN + p.out; t += STEP, p.t += STEP) {
      const out = sharp(p);
      if (out && !last) expect(peek).toBeGreaterThan(0.38);
      if (!out && spikeRise(p) > 0) peek += STEP;
      if (!out) calm += STEP;
      last = out;
    }
    expect(calm).toBeGreaterThan(1);
  });

  it('water takes a fall that would have hurt, and is slow to run in', () => {
    const sim = empty();
    const pool = deck(SHAFT_L, 660, SHAFT_R - SHAFT_L);
    coverWith(new SeededRNG('W'), pool, 'water', 500);
    sim.platforms.push(pool);
    Object.assign(sim.player, { x: 600, y: 120, onGround: false });
    const before = rpg.hp;
    run(sim, 1.6);
    expect(rpg.hp).toBeGreaterThanOrEqual(before);
    expect(sim.player.wet).toBe(true);
    input.moveX = 1;
    run(sim, 0.5);
    const wet = sim.player.vx;
    pool.patch = undefined;
    run(sim, 0.5);
    expect(wet).toBeGreaterThan(20);
    expect(sim.player.vx).toBeGreaterThan(wet * 1.8);
  });

  it('never has two rows after each other without anything to stand on', () => {
    for (const seed of ['A', 'B', 'C', 'D']) {
      const rng = new SeededRNG(seed);
      chunkDirector.reset();
      const rows: Platform[][] = [];
      let y = 0;
      for (let i = 0; i < 160; i++) {
        const list: Platform[] = [];
        const next = chunkDirector.spawnNextChunk(rng, y, i * 14, 'standard', list, [], [], [], [], [], [], []);
        if (list.length) rows.push(list);
        y = next;
      }
      const good = (row: Platform[]) => row.some((o) => !burns(o) && o.type !== 'bounce');
      for (let i = 1; i < rows.length; i++) expect(good(rows[i - 1]) || good(rows[i]), `${seed} ${i}`).toBe(true);
    }
  });
});

describe('the rope', () => {
  const start = (): Swinger => ({ x: 480, y: 420, vx: 0, vy: 520, grappleX: 0, grappleY: 0, lineLength: 0, lineTarget: 0 });

  it('turns a fall into a swing instead of eating it', () => {
    const p = start();
    p.x = 455;
    p.y = 330;
    throwLine(p, 600, 300);
    p.lineTarget = p.lineLength;
    let top = 0;
    for (let t = 0; t < 0.4; t += STEP) {
      top = Math.max(top, Math.abs(stepSwing(p, STEP, 0)));
      p.x += p.vx * STEP;
      p.y += p.vy * STEP;
    }
    expect(top).toBeGreaterThan(520);
  });

  it('goes all the way around the anchor when it is pushed on', () => {
    const p = start();
    throwLine(p, 600, 300);
    let turned = 0;
    let last = Math.atan2(p.x - 600, p.y - 300);
    let most = 0;
    for (let t = 0; t < 3; t += STEP) {
      // The stick follows the swing, the way a thumb does.
      const along = (p.x - 600) * p.vy - (p.y - 300) * p.vx;
      stepSwing(p, STEP, along > 0 ? -1 : 1);
      p.x += p.vx * STEP;
      p.y += p.vy * STEP;
      const a = Math.atan2(p.x - 600, p.y - 300);
      let d = a - last;
      d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
      turned += d;
      last = a;
      most = Math.max(most, Math.abs(turned));
    }
    expect(most).toBeGreaterThan(Math.PI * 2);
  });

  it('is thrown ahead rather than behind, and never down', () => {
    const p = { x: 600, y: 500 };
    const ahead = anchorCost(p, { x: 720, y: 380 }, 1);
    expect(ahead).toBeLessThan(anchorCost(p, { x: 480, y: 380 }, 1));
    expect(anchorCost(p, { x: 700, y: 560 }, 1)).toBe(Infinity);
    expect(anchorCost(p, { x: 600, y: 100 }, 1)).toBe(Infinity);
  });
});

describe('the hands', () => {
  /** Vex on a floor with a ledge `gap` px over the head. */
  function under(gap: number): { sim: GameSimulation; roof: Platform } {
    const sim = empty();
    const floor = deck(SHAFT_L, 620, SHAFT_R - SHAFT_L);
    const p = sim.player;
    const roof = deck(400, 620 - p.r * 2 - gap - 18, 400);
    sim.platforms.push(floor, roof);
    Object.assign(p, { x: 600, y: 620 - p.r - 1, onGround: true, groundPlat: floor });
    run(sim, 0.1);
    return { sim, roof };
  }

  it('hold on under a ledge for as long as the button is held, but not forever', () => {
    const { sim, roof } = under(40);
    keys.justPressedFrame.jump = true;
    keys.held.jump = true;
    run(sim, 0.35);
    const p = sim.player;
    expect(p.cling).toBeGreaterThan(0);
    expect(p.y - p.r).toBeGreaterThan(roof.y);
    expect(p.y).toBeLessThan(roof.y + roof.h + p.r);
    run(sim, 1.4);
    expect(p.cling).toBe(0);
    expect(p.onGround).toBe(true);
  });

  it('let whatever throws harder than a hop go through', () => {
    const { sim, roof } = under(30);
    keys.held.jump = true;
    sim.player.vy = -760;
    sim.player.hop = false;
    let top = 1e9;
    run(sim, 0.4, () => (top = Math.min(top, sim.player.y - roof.y)));
    expect(top).toBeLessThan(0);
  });
});

it('gears wait until the shaft has been learned', () => {
  expect(GEARS_FROM.rail).toBeGreaterThanOrEqual(90);
});
