import { existsSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { GameSimulation } from '../src/game/GameSimulation';
import { damagePlayer, type HitKind } from '../src/game/dive/Damage';
import { BOSS_ENDS, ENDS, ENDS_BY, type EndId, endCount, endOf, endsFound, recordEnd } from '../src/rpg/Ends';
import { SHARDS_PER_END } from '../src/rpg/Economy';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { poseOf } from '../src/rendering/world/BossArt';
import { ouchFor, stateOf } from '../src/ui/face/Ouch';
import type { BossEntity } from '../src/world/Entities';
import { wipeDisk } from '../tools/balance/browser';

beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
});

describe('the Book of the Dead', () => {
  it('has a painting for every end, and every end can be reached', () => {
    for (const e of ENDS) expect(existsSync(`src/assets/art/deaths/die_${e.id}.webp`), e.id).toBe(true);
    const said = new Set<string>([...BOSS_ENDS, ...Object.values(ENDS_BY).flat(), 'press', 'lava', 'gear', 'drip', 'short', 'rocks', 'cart', 'form', 'saw', 'headless', 'floor', 'pressure', 'acid']);
    expect(ENDS.filter((e) => !said.has(e.id)).map((e) => e.id)).toEqual([]);
  });

  it('takes the one that has been seen the least, and then somebody has to do the paperwork', () => {
    expect(endOf({ saw: true }, 100)).toBe('saw');
    recordEnd('saw');
    expect(endOf({ saw: true }, 100)).toBe('headless');
    expect(endOf({ fall: true }, 100)).toBe('floor');
    recordEnd('floor');
    expect(endOf({ fall: true }, 1500)).toBe('pressure');
    for (let i = 0; i < 9; i++) recordEnd('floor');
    expect(endOf({ fall: true }, 100)).toBe('form');
    expect(endOf({ end: 'boss_soup' }, 1350)).toBe('boss_soup');
    recordEnd('form');
    expect(endOf({ fall: true }, 100)).toBe('floor');
  });

  it('pays the survivors once for each', () => {
    const before = saveStore.data.coreShards;
    recordEnd('lava');
    recordEnd('lava');
    expect(saveStore.data.coreShards - before).toBe(SHARDS_PER_END);
    expect([endCount('lava'), endsFound()]).toEqual([2, 1]);
    saveStore.data.ends = { lava: -3, floor: 'x' } as never;
    expect(endsFound()).toBe(0);
  });

  it.each<[HitKind, EndId]>([
    [{ by: 'x', end: 'gear', saw: true }, 'gear'],
    [{ by: 'x', saw: true }, 'saw'],
    [{ by: 'x', end: BOSS_ENDS[0] }, 'boss_drill'],
    [{ by: 'x', end: ENDS_BY.mimic }, 'eaten'],
  ])('writes down what the last hit was: %o', (kind, end) => {
    const sim = new GameSimulation();
    sim.startRun('ends');
    sim.depth = 176;
    sim.mode = 'playing';
    sim.checkpointPhase = 'none';
    rpg.lives = 1;
    rpg.hp = 1;
    sim.player.invulnTimer = 0;
    damagePlayer(sim, 1000, 0, kind);
    expect(sim.mode).toBe('gameover');
    expect(sim.finalEnd?.id).toBe(end);
  });
});

describe('the bodies of the bosses', () => {
  const b = (o: Partial<BossEntity>): BossEntity => ({ tier: 0, phase: 1, actionState: 'idle', move: null, dying: 0, ...o }) as BossEntity;
  it('winds up, falls to pieces and lies down', () => {
    expect(poseOf(b({}))).toBe('calm');
    expect(poseOf(b({ actionState: 'telegraph', move: 'rush' }))).toBe('go');
    expect(poseOf(b({ actionState: 'telegraph', move: 'dig' }))).toBe('calm');
    expect(poseOf(b({ actionState: 'attack', move: 'hammer', tier: 3 }))).toBe('calm');
    expect(poseOf(b({ actionState: 'stunned' }))).toBe('bad');
    expect(poseOf(b({ phase: 3 }))).toBe('bad');
    expect(poseOf(b({ dying: 1.2 }))).toBe('bad');
    expect(poseOf(b({ dying: 0.5 }))).toBe('done');
    expect(poseOf(b({ tier: 1, plea: { t: 2, asked: true, bore: 0.4 } }))).toBe('done');
  });
  it('has a painting for each of them', () => {
    for (let i = 0; i < 6; i++) {
      for (const p of ['go', 'bad', 'done']) expect(existsSync(`src/assets/art/world/bx_${i}_${p}.webp`)).toBe(true);
      expect(existsSync(`src/assets/art/scenes/win-${i}.webp`)).toBe(true);
    }
  });
});

describe('his face after a hit', () => {
  it('shows what it was, until it is too close to the end for anything but tears', () => {
    expect(ouchFor('saw', 0.8)).toBe('sawn');
    expect(ouchFor('shot', 0.8)).toBe('hole');
    expect(ouchFor(undefined, 0.8)).toBe('wince');
    expect(ouchFor('saw', 0.25)).toBe('crying');
    expect(ouchFor('saw', 0.1)).toBe('flag');
    expect([0.9, 0.6, 0.4, 0.1].map(stateOf)).toEqual([null, 'plaster', 'bandage', 'flag']);
  });
  it('is not paperwork before he is dead', () => {
    for (let i = 0; i < 12; i++) recordEnd('floor');
    expect(endOf({ end: 'lava' }, 100, false)).toBe('lava');
    expect(endOf({ end: 'lava' }, 100)).toBe('form');
  });
});
