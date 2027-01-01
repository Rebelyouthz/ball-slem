import { beforeEach, describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { wipeDisk } from '../tools/balance/browser';
import { bus } from '../src/core/EventBus';
import { GameSimulation } from '../src/game/GameSimulation';
import { damagePlayer } from '../src/game/dive/Damage';
import { readEmblems, another, best, cashEmblem, daily, emblemCount, emblemProgress, emblemsWaiting, feat, hasEmblem, hasSet, openSet, openSupreme, setProgress, setReady, SUPREME } from '../src/rpg/Emblems';
import { emblemById, EMBLEMS, EMBLEM_SETS, inSet } from '../src/rpg/catalog/Emblems';
import { skinById } from '../src/rpg/catalog/Looks';
import { gelOf } from '../src/rendering/vex/gel';
import { ownsLook } from '../src/rpg/Looks';
import { readPerks } from '../src/rpg/Perks';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';

beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
  rpg.reset();
});

describe('emblems', () => {
  it('are nine in every set, with a sheet to be cut from and a gift at the end', () => {
    expect(EMBLEMS).toHaveLength(72);
    expect(new Set(EMBLEMS.map((e) => e.id)).size).toBe(72);
    for (const s of EMBLEM_SETS) {
      expect(inSet(s.id), s.id).toHaveLength(9);
      expect(existsSync(`src/assets/art/cards/emblems_${s.id}.webp`)).toBe(true);
      expect(skinById(s.gift.skin), s.id).toBeTruthy();
      expect(gelOf('vex01', s.gift.skin)).not.toBe(gelOf('vex01'));
    }
  });

  it('can all be won: every single one is mentioned somewhere in the game', () => {
    const files = ['src/game/EmblemWatch.ts', 'src/game/dive/Falls.ts', 'src/game/dive/AirTricks.ts', 'src/game/dive/Rope.ts', 'src/game/dive/Stunts.ts', 'src/game/dive/Enemies.ts', 'src/game/dive/Collide.ts', 'src/game/dive/Abilities.ts', 'src/game/boss/Defeat.ts', 'src/game/rooms/Vault.ts', 'src/game/cart/Cart.ts', 'src/ui/LabEconomy.ts', 'src/ui/UIController.ts', 'src/ui/screens/OperationScreen.ts', 'src/ui/screens/PipesScreen.ts', 'src/ui/screens/RadioScreen.ts', 'src/rpg/Progression.ts'];
    const all = files.map((f) => readFileSync(f, 'utf8')).join('\n');
    expect(EMBLEMS.filter((e) => !all.includes(`'${e.id}'`)).map((e) => e.id)).toEqual([]);
  });

  it('count, take the best, look for different ones, and start over every day', () => {
    const won: string[] = [];
    const off = bus.on('emblem:won', ({ id }) => won.push(id));
    for (let i = 0; i < 10; i++) feat('md-gravitationen');
    expect(hasEmblem('md-gravitationen')).toBe(false);
    expect(emblemProgress(emblemById('md-gravitationen')!)).toBeCloseTo(10 / 11);
    feat('md-gravitationen');
    feat('md-gravitationen');
    best('ml-kattunge', 9);
    best('ml-kattunge', 4);
    expect(emblemProgress(emblemById('ml-kattunge')!)).toBeCloseTo(0.9);
    best('ml-kattunge', 10);
    for (const k of ['lava', 'lava', 'acid']) another('md-treratters', k);
    expect(hasEmblem('md-treratters')).toBe(false);
    another('md-treratters', 'soup');
    for (let i = 0; i < 9; i++) daily('mb-tackhalet');
    saveStore.data.emblems!.seen['mb-tackhalet'] = ['2020-01-01'];
    daily('mb-tackhalet');
    expect(hasEmblem('mb-tackhalet')).toBe(false);
    off();
    expect(won).toEqual(['md-gravitationen', 'ml-kattunge', 'md-treratters']);
  });

  it('pay once for a tap', () => {
    feat('mu-rorej');
    expect(emblemsWaiting()).toBe(1);
    const gold = saveStore.data.gold;
    expect(cashEmblem('mu-rorej')).toEqual({ gold: 5, shards: 0 });
    expect(cashEmblem('mu-rorej')).toBeNull();
    expect(cashEmblem('mu-ko')).toBeNull();
    expect(saveStore.data.gold).toBe(gold + 5);
    expect(emblemsWaiting()).toBe(0);
  });

  it('give an ability for good and a colour when a set is whole, and not before', () => {
    const before = readPerks();
    for (const s of EMBLEM_SETS) {
      expect(openSet(s.id)).toBe(false);
      for (const e of inSet(s.id)) for (let i = 0; i < (e.at ?? 1) && !hasEmblem(e.id); i++) best(e.id, e.at ?? 1);
      for (const e of inSet(s.id)) if (!e.at) feat(e.id);
      expect(setProgress(s.id)).toBe(9);
      expect(setReady(s.id)).toBe(true);
      expect(openSet(s.id)).toBe(true);
      expect(hasSet(s.id)).toBe(true);
      expect(ownsLook(s.gift.skin)).toBe(true);
      expect(openSet(s.id)).toBe(false);
    }
    expect(emblemCount()).toBe(72);
    const after = readPerks();
    expect(after.fallPain).toBeCloseTo(before.fallPain * 0.85);
    expect(after.landing).toBeCloseTo(before.landing + 0.15);
    expect(after.reach).toBeCloseTo(before.reach + 0.1);
    expect(after.luck).toBeCloseTo(before.luck + 0.1);
    expect(after.crit).toBeCloseTo(before.crit + 0.05);
    expect(after.burnPain).toBeCloseTo(before.burnPain * 0.85);
    expect(after.wallKicks).toBe(before.wallKicks + 1);
    expect(after.flight).toBeCloseTo(before.flight + 0.15);
    // All eight: everything counts twice.
    expect(openSupreme()).toBe(true);
    expect(openSupreme()).toBe(false);
    expect(ownsLook(SUPREME)).toBe(true);
    expect(readPerks().fallPain).toBeCloseTo(before.fallPain * 0.7);
    expect(readPerks().reach).toBeCloseTo(before.reach + 0.2);
    expect(readPerks().wallKicks).toBe(before.wallKicks + 2);
  });

  it('notice how a dive ends, also when it is given up at once', () => {
    const sim = new GameSimulation();
    sim.startRun('emblem');
    for (let i = 0; i < 60; i++) sim.fixedUpdate(1 / 120);
    sim.depth = 200.4;
    rpg.lives = 1;
    rpg.hp = 3;
    sim.player.invulnTimer = 0;
    damagePlayer(sim, 4000, 0, { fall: true, inner: true });
    expect(sim.mode).toBe('gameover');
    expect(hasEmblem('md-enavhundra')).toBe(true);
    expect(hasEmblem('md-pappersskada')).toBe(true);
    expect(saveStore.data.emblems!.n['md-gravitationen']).toBe(1);
    expect(saveStore.data.emblems!.n['md-jubilar']).toBe(1);
    const next = new GameSimulation();
    next.startRun('emblem2');
    for (let i = 0; i < 240; i++) next.fixedUpdate(1 / 120);
    next.abandonRun();
    expect(hasEmblem('mu-raktpasak')).toBe(true);
  });
});

it('separates reading the archive from payment, even across a reload and an old save', () => {
  feat('mu-rorej');
  feat('mu-rorej');
  saveStore.flush();
  saveStore.load();
  const shown = [...saveStore.data.emblems!.unread!];
  expect(shown).toEqual(['mu-rorej']);
  best('ml-kattunge', 10);
  readEmblems(shown);
  saveStore.flush();
  saveStore.load();
  expect(saveStore.data.emblems!.unread).toEqual(['ml-kattunge']);
  expect(emblemsWaiting()).toBe(2);
  expect(cashEmblem('ml-kattunge')).not.toBeNull();
  expect(saveStore.data.emblems!.unread).toEqual([]);
  delete saveStore.data.emblems!.unread;
  saveStore.save();
  saveStore.load();
  expect(cashEmblem('mu-rorej')).toEqual({ gold: 5, shards: 0 });
  saveStore.load();
  expect(cashEmblem('mu-rorej')).toBeNull();
});
