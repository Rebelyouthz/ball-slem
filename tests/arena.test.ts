import '../tools/balance/browser';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import * as stage from '../src/core/Constants';
import { LYING, setStage } from '../src/core/Constants';
import { uprightShape } from '../src/core/StageFit';
import { GameSimulation } from '../src/game/GameSimulation';
import { DEVICES, firstMirror, reflect, shootDevice } from '../src/game/boss/Devices';
import { damageBoss, updateFight } from '../src/game/boss/Fight';
import { reshapeStage } from '../src/game/dive/Reshape';
import { rpg } from '../src/rpg/Progression';
import { BOSS_ROSTER } from '../src/world/Entities';
import { HABITS, Pilot } from '../tools/balance/Pilot';
import { mulberry } from '../tools/balance/Campaign';

const STEP = 1 / 120;
const UP = uprightShape(390, 844);
const real = Math.random;

/** A dive that has just reached the depth of a boss. */
function reach(tier: number, seed = `B${tier}`): GameSimulation {
  Math.random = mulberry(tier * 77 + 5);
  const sim = new GameSimulation();
  // A previous arena can end with fire or a direction still held.
  new Pilot(sim, HABITS.skilled, mulberry(tier + 1)).rest();
  sim.startRun(seed);
  sim.depth = BOSS_ROSTER[tier].depth;
  sim.nextBossRosterIdx = tier;
  sim.nextCheckpointDepth = 1e9;
  sim.passedBestRecordThisRun = true;
  // This pilot knows bosses, not tunnels.
  sim.storyAt = Infinity;
  return sim;
}

/** Runs on until something is true. Vex cannot die in the meantime unless `mortal`. */
function until(sim: GameSimulation, done: () => boolean, seconds: number, step?: () => void): void {
  for (let i = 0; i < seconds * 120; i++) {
    if (done()) return;
    rpg.hp = Math.max(rpg.hp, rpg.maxHp * 0.5);
    rpg.lives = 3;
    step?.();
    sim.fixedUpdate(STEP);
  }
  throw new Error(`gave up after ${seconds} s in stage ${sim.arena?.stage}, ${sim.mode}, ${sim.side ? 'in a tunnel' : 'in the shaft'}, ${Math.round(sim.depth)} m`);
}

describe('boss arenas', () => {
  afterEach(() => {
    Math.random = real;
    setStage(LYING);
  });
  afterAll(() => setStage(LYING));

  it('leave no merchant, vault or wall hanging in the air above the floor', () => {
    for (const shape of [LYING, UP]) {
      for (const kind of ['stall', 'vault', 'fork'] as const) {
        setStage(shape);
        const sim = reach(1, `R${kind}`);
        sim.nextBossRosterIdx = 99;
        sim.nextEndlessBossDepth = 1e9;
        sim.rooms.bag = [kind];
        sim.rooms.nextAt = 0;
        const built = () => sim.rooms.stalls[0]?.floor.y ?? sim.rooms.vaults[0]?.floor.y ?? sim.rooms.forks[0]?.y;
        until(sim, () => built() < stage.CLEAR_H * 0.75, 40);
        sim.rooms.nextAt = 1e9;
        sim.nextBossRosterIdx = 1;
        until(sim, () => sim.arena?.stage === 'fight', 40);
        const { stalls, vaults, forks, dividers } = sim.rooms;
        expect([stalls, vaults, forks, dividers].map((l) => l.length)).toEqual([0, 0, 0, 0]);
      }
    }
  }, 60000);

  it('put Vex on a floor that covers the whole shaft, with nothing left from above', () => {
    for (const shape of [LYING, UP]) {
      for (let tier = 0; tier < BOSS_ROSTER.length; tier++) {
        setStage(shape);
        const sim = reach(tier);
        until(sim, () => sim.arena?.stage === 'fight', 40);
        const a = sim.arena!;
        expect(a.floor.x).toBeLessThanOrEqual(stage.SHAFT_L);
        expect(a.floor.x + a.floor.w).toBeGreaterThanOrEqual(stage.SHAFT_R);
        expect(a.floor.y).toBeLessThan(stage.CLEAR_H);
        const whole = sim.platforms.filter((p) => !p.broken);
        expect(whole.every((p) => p === a.floor || a.ledges.includes(p))).toBe(true);
        expect(sim.activeBoss?.tier).toBe(tier);
        // The shaft stands still during the fight.
        const y = a.floor.y;
        for (let i = 0; i < 240 && sim.arena?.stage === 'fight'; i++) {
          rpg.hp = rpg.maxHp;
          sim.fixedUpdate(STEP);
          expect(a.floor.y).toBe(y);
        }
      }
    }
  });

  it('can all be won by a player who knows the game, and the dive goes on below', () => {
    for (let tier = 0; tier < BOSS_ROSTER.length; tier++) {
      const sim = reach(tier);
      sim.rooms.nextAt = 1e9;
      const pilot = new Pilot(sim, HABITS.skilled, mulberry(tier + 1));
      pilot.rest();
      until(sim, () => sim.arena?.stage === 'fight', 40, () => pilot.play(STEP));
      const depth = sim.depth;
      until(sim, () => !sim.arena || sim.mode === 'victory', 150, () => pilot.play(STEP));
      expect(sim.activeBoss).toBeNull();
      // The last one is the end of the story.
      expect(sim.mode).toBe(tier === BOSS_ROSTER.length - 1 ? 'victory' : 'playing');
      if (sim.mode === 'victory') continue;
      until(sim, () => sim.depth > depth + 25, 40, () => pilot.play(STEP));
      expect(sim.platforms.some((p) => !p.broken && p.y > sim.player.y)).toBe(true);
    }
    // Ten whole fights in a row take their time when every other test is running too.
  }, 20_000);

  it('have each their own machinery that bites the boss', () => {
    const kinds = DEVICES.map((d) => d.kind);
    expect(new Set(kinds).size).toBe(BOSS_ROSTER.length);
    const sim = reach(0);
    until(sim, () => sim.arena?.stage === 'fight', 40);
    const b = sim.activeBoss!;
    const [d] = sim.arena!.devices;
    const hp = b.hp;
    until(sim, () => b.hp < hp - b.maxHp * 0.1, 5, () => {
      b.x = d.homeX;
      if (d.state === 'ready') shootDevice(sim, d.x, d.y - 34, 6);
    });
    expect(b.actionState).toBe('stunned');
  });

  it('survive the phone being turned in the middle of a fight', () => {
    for (let tier = 0; tier < BOSS_ROSTER.length; tier++) {
      setStage(LYING);
      const sim = reach(tier);
      const pilot = new Pilot(sim, HABITS.usual, mulberry(tier + 40));
      pilot.rest();
      until(sim, () => sim.arena?.stage === 'fight' && sim.arena.timer > 3, 40, () => pilot.play(STEP));
      reshapeStage(sim, UP);
      const a = sim.arena!;
      expect(a.floor.w).toBeGreaterThanOrEqual(stage.SHAFT_W);
      for (let i = 0; i < 360 && sim.arena?.stage === 'fight'; i++) {
        rpg.hp = rpg.maxHp;
        pilot.play(STEP);
        sim.fixedUpdate(STEP);
        const b = sim.activeBoss;
        if (!b) break;
        expect(b.x).toBeGreaterThan(stage.SHAFT_L - 60);
        expect(b.x).toBeLessThan(stage.SHAFT_R + 60);
      }
    }
  });

  it('pay once, and only once, for a boss', () => {
    const sim = reach(1);
    until(sim, () => sim.arena?.stage === 'fight', 40);
    const lives = rpg.relics.length;
    const shards = sim.runShardsEarned;
    damageBoss(sim, 1e6);
    const paid = sim.runShardsEarned - shards;
    expect(paid).toBeGreaterThan(0);
    for (let i = 0; i < 400; i++) sim.fixedUpdate(STEP);
    expect(sim.runShardsEarned - shards).toBe(paid);
    expect(rpg.relics.length).toBeLessThanOrEqual(lives + 1);
  });
});

it.each([4,5])('keeps boss %i stable across cosmetic draws and shaft loot rolls', tier => {
  function readPattern(noise: boolean, seed: string) {
    const sim = reach(tier, seed);
    sim.rooms.nextAt = 1e9;
    until(sim, () => sim.arena?.stage === 'fight', 40);
    const boss = sim.activeBoss!;
    boss.hp *= .61;
    const moves: string[] = [];
    let last = '';
    // Sample the boss with a fixed target, independent of automatic bounces or device hits.
    for (let step=0; step<120*27; step++) {
      if (noise) {
        Math.random();
        sim.rng.next();
      }
      sim.time = step * STEP;
      Object.assign(sim.player, { x:stage.SHAFT_L+34, y:sim.arena!.floor.y-20, vy:-100, invulnTimer:1 });
      updateFight(sim,STEP,STEP,sim.stats);
      if (boss.actionState==='telegraph' && last!==boss.actionState) moves.push(boss.move!);
      last = boss.actionState;
    }
    return { moves, clone: boss.trueCloneIdx, next:sim.arena!.pattern.next() };
  }
  try {
    const first = readPattern(false,'repeat');
    expect(first.moves.length).toBeGreaterThan(2);
    expect(readPattern(true,'repeat')).toEqual(first);
    expect(readPattern(false,'another').next).not.toEqual(first.next);
  } finally { Math.random = real; }
});

it('stops delaying the attack after the fourth bounce but still gives the full warning', () => {
  try {
    const sim = reach(4);
    until(sim, () => sim.arena?.stage === 'fight', 40);
    const boss=sim.activeBoss!;
    const stamp=()=>{
      Object.assign(sim.player, {x:boss.x,y:boss.y-boss.r,vy:150,onGround:false});
      updateFight(sim,STEP,STEP,sim.stats);
    };
    for(let i=0;i<3;i++) {
      stamp();
      expect(boss.stagger).toBeGreaterThan(0);
    }
    stamp();
    expect(boss.stagger).toBe(0);
    sim.player.y=0;
    updateFight(sim,STEP,STEP,sim.stats);
    expect(boss.actionState).toBe('telegraph');
    expect(boss.stateTimer).toBeGreaterThan(.25);
    for(let i=0;i<240 && boss.actionState==='telegraph';i++) {
      if (i%24===0) stamp();
      else {
        sim.player.y=0;
        updateFight(sim,STEP,STEP,sim.stats);
      }
    }
    expect(boss.actionState).toBe('attack');
  } finally { Math.random = real; }
});

it.each([LYING,UP])('previews the nearest ready mirror without consuming it', shape => {
  try {
    setStage(shape);
    const sim=reach(4);
    until(sim, () => sim.arena?.stage==='fight',40);
    const a=sim.arena!;
    const [left,right]=a.devices;
    const hp=sim.activeBoss!.hp;
    const beam=[stage.SHAFT_R,right.y,stage.SHAFT_L,right.y] as const;
    expect(firstMirror(a,...beam)).toBe(right);
    expect(firstMirror(a,...beam)).toBe(right);
    expect(firstMirror(a,beam[0],right.y-80,beam[2],right.y-80)).toBeNull();
    expect(sim.activeBoss!.hp).toBe(hp);
    expect(reflect(sim,...beam)).toBe(right);
    expect(sim.activeBoss!.hp).toBeLessThan(hp);
    expect(firstMirror(a,...beam)).toBe(left);
    expect(left.state).toBe('ready');
  } finally { Math.random=real; setStage(LYING); }
});
