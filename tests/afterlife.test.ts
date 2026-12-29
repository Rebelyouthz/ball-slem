import { fullWeeks } from "../src/rpg/Profile";
import { weeklyPurchases } from "../src/ui/LabEconomy";
import { wipeDisk } from '../tools/balance/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { storyRewards } from '../src/rpg/StoryAndRewards';
import { SKILL_NODES } from '../src/rpg/catalog/Skills';
import { TALES } from '../src/rpg/catalog/Quests';
import { talkHeld, talkWaiting } from '../src/rpg/Story';
import { claimEverything } from '../src/ui/Claims';
import { GameSimulation } from '../src/game/GameSimulation';
import { damagePlayer } from '../src/game/dive/Damage';
import { evaluateActiveContracts } from '../src/game/dive/Rewards';
import { CONTRACT_CHAIN } from '../src/rpg/catalog/Contracts';

vi.mock('../src/ui/Portraits', () => ({ lookPortrait: (id: string) => id }));

beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
  rpg.reset();
});

describe('mutations', () => {
  it('connects each of the twelve new illustrations exactly once', () => {
    expect(SKILL_NODES.flatMap(n => n.cell ?? [])).toEqual(Array.from({ length: 12 }, (_, i) => i));
  });

  it('only offers a redraw when another eligible mutation exists', () => {
    const seen = new Set<string>();
    for (let i = 0; i < SKILL_NODES.filter(n => !n.act).length; i++) {
      const first = rpg.rollLevelUpSkillChoices();
      expect(new Set(first).size).toBe(first.length);
      expect(first.every(n => n.req.every(id => seen.has(id)))).toBe(true);
      const can = rpg.canRedraw();
      const next = rpg.rollLevelUpSkillChoices(3, true);
      expect(next.some(n => !first.includes(n))).toBe(can);
      if (!can) expect(rpg.pendingSkillChoices).toBe(first);
      const choice = rpg.pendingSkillChoices[0];
      rpg.takeSkill(choice);
      seen.add(choice.id);
    }
    expect(seen.size).toBe(48);
    expect(rpg.rollLevelUpSkillChoices()).toEqual([]);
  });

  it('offers a follow-up when a mutation branch is open', () => {
    rpg.unlockedSkills.add('e1');
    for (let i = 0; i < 32; i++) {
      const hand = rpg.rollLevelUpSkillChoices();
      expect(hand.some(n => n.req.includes('e1'))).toBe(true);
    }
  });

  it('keeps daily draws independent from unrelated random calls', () => {
    rpg.reset(true);
    const first = rpg.rollLevelUpSkillChoices();
    rpg.reset(true);
    Math.random();
    expect(rpg.rollLevelUpSkillChoices()).toEqual(first);
  });

  it('applies the new heart only once and clears it on a fresh dive', () => {
    const heart = SKILL_NODES.find(n => n.id === 'v6')!;
    const hp = rpg.maxHp;
    rpg.pendingSkillChoices = [heart];
    rpg.takeSkill(heart);
    rpg.takeSkill(heart);
    expect(rpg.maxHp).toBe(hp + 12);
    expect(rpg.hp).toBe(hp + 12);
    rpg.reset();
    expect(rpg.maxHp).toBe(hp);
  });
});

describe('what comes home', () => {
  it('recovers broken JSON without overwriting the last good copy on save', () => {
    const key = 'abyssal_slime_roguelite_v5';
    localStorage.setItem(key, '{');
    const old = JSON.stringify({ ...newSave(), gold: 88 });
    localStorage.setItem(key + '_bak', old);
    saveStore.load();
    expect(saveStore.data.gold).toBe(88);
    saveStore.save();
    expect(localStorage.getItem(key + '_bak')).toBe(old);
  });

  it('keeps the seventh-day bonus available across claim all and reload', () => {
    Object.assign(saveStore.data, { runsPlayed: 1, unlockedLoginDays: 7 });
    claimEverything();
    expect(saveStore.data.weeklyChoices).toBe(1);
    saveStore.data = newSave();
    saveStore.load();
    const before = saveStore.data.coreShards;
    expect(storyRewards.takeWeeklyChoice(99)).toBeNull();
    expect(storyRewards.takeWeeklyChoice(2)).toEqual({ gold: 0, shards: 12 });
    expect(storyRewards.takeWeeklyChoice(1)).toBeNull();
    expect(saveStore.data.coreShards).toBe(before + 12);
    expect(storyRewards.claimLoginDay(7)).toBeNull();
  });

  it('only unlocks a reply after the corresponding task, once', () => {
    const tale = TALES[0];
    saveStore.data.totalChestsOpened = 9;
    expect(storyRewards.claimQuest(tale.id)).toBeNull();
    saveStore.data.story = { step: 1, told: ['intro', 'key', 'key+'], chats: {} };
    saveStore.data.settlement.clinic = 1;
    expect(storyRewards.claimQuest(tale.id)).toBeTruthy();
    expect(talkWaiting()?.lines).toEqual(tale.reply);
    talkHeld(tale.id);
    expect(talkWaiting()).toBeNull();
  });

  it('pays a deep contract once for both requirements in the same dive', () => {
    const sim = new GameSimulation();
    sim.startRun('DEEP');
    saveStore.data.completedContracts = CONTRACT_CHAIN.filter(c => !c.dive).map(c => c.id);
    sim.depth = 1600;
    sim.landings = 2;
    evaluateActiveContracts(sim);
    expect(saveStore.data.completedContracts).not.toContain('deep_1600');
    sim.landings++;
    evaluateActiveContracts(sim);
    evaluateActiveContracts(sim);
    expect(rpg.runContractsDone.filter(c => c.id === 'deep_1600')).toHaveLength(1);
  });

  it.each(['saw', 'pancake', 'pop'])('selects the %s death and clears it on restart', (cause) => {
    const sim = new GameSimulation();
    sim.startRun('SPLAT');
    rpg.hp = 1;
    rpg.lives = 0;
    sim.player.invulnTimer = 0;
    damagePlayer(sim, 999, 0, { saw: cause === 'saw', fall: cause === 'pancake' });
    expect(sim.burst?.cause).toBe(cause);
    sim.startRun('BACK');
    expect(sim.burst).toBeNull();
  });
});

import { combinations, hearse, landHeart } from '../src/game/dive/Combinations';
import type { Enemy } from '../src/world/Entities';

describe('the shaft clinic', () => {
  it.each([[12,0],[14,1],[14,2],[14,3],[16,4],[16,5]])('applies %i HP and resets grade %i', (hp, grade) => {
    const card = SKILL_NODES.find(n => n.id === 'v6')!;
    const start = rpg.maxHp;
    rpg.heart.grade = grade;
    rpg.pendingSkillChoices = [card];
    rpg.takeSkill(card);
    expect(rpg.maxHp).toBe(start + hp);
    rpg.reset();
    expect(rpg.heart.grade).toBe(0);
  });
  it('lets you catch the heart once a zone and lose the shield at the next', () => {
    const sim = new GameSimulation();
    sim.startRun('HEART');
    rpg.heart.grade = 5;
    rpg.unlockedSkills.add('v6');
    landHeart(sim);
    sim.looseHeart!.age = .3;
    combinations(sim, .001);
    expect(rpg.heart.shield).toBe(8);
    landHeart(sim);
    expect(sim.looseHeart).toBeNull();
    sim.zoneIdx++;
    combinations(sim, .001);
    expect(rpg.heart.shield).toBe(0);
    landHeart(sim);
    sim.looseHeart!.age = 2;
    sim.looseHeart!.x += 200;
    combinations(sim, .001);
    expect(rpg.heart.shield).toBe(3);
  });
  it('consumes armour once, never pays for a second hit and stops after three', () => {
    const sim = new GameSimulation();
    sim.startRun('HEARSE');
    sim.checkpointPhase = 'none';
    sim.stats = rpg.getStats();
    sim.stats.sw.wetwareKind = 'katamari';
    sim.player.katamariStacks = 8;
    sim.enemies = [];
    hearse(sim, 100);
    expect(sim.wheel).toBeNull();
    rpg.unlockedSkills.add('e7');
    hearse(sim, 100);
    expect(sim.player.katamariStacks).toBe(0);
    expect(saveStore.data.wild).toEqual({ hearse: 1 });
    const target = () => ({ x: sim.player.x, y: 82, hp: 1000 } as Enemy);
    const e = target();
    sim.enemies.push(e);
    combinations(sim, .001);
    const hp = e.hp;
    expect(hp).toBeLessThan(1000);
    sim.enemies.push(target(),target(),target());
    combinations(sim,.001);
    expect(e.hp).toBe(hp);
    expect(sim.enemies[3].hp).toBe(1000);
    expect(sim.wheel).toBeNull();
  });
});

it('credits a completed week once across the rollover and ignores an earlier local date',()=>{
  const d=saveStore.data;
  d.runsPlayed=1;
  d.claimedLoginDays=[1,2,3,4,5,7];
  d.unlockedLoginDays=7;
  expect(fullWeeks()).toBe(0);
  d.claimedLoginDays.push(6);
  expect(fullWeeks()).toBe(1);
  d.lastLoginDateKey='2999-12-31';
  storyRewards.syncLoginDay();
  expect(d.weeks).toBe(0);
  d.lastLoginDateKey='2001-01-01';
  storyRewards.syncLoginDay();
  expect(fullWeeks()).toBe(1);
  expect(d.weeks).toBe(1);
});
it('suggests a trim for a day seven bonus but does not pay for it',()=>{
  const d=saveStore.data;
  d.gold=16;
  d.coreShards=7;
  d.settlement.forge=1;
  expect(weeklyPurchases({gold:0,shards:0})).toEqual([]);
  expect(weeklyPurchases({gold:55}).length).toBeGreaterThan(0);
  expect(weeklyPurchases({shards:12}).length).toBeGreaterThan(0);
  expect(d.gold).toBe(16);
  expect(d.coreShards).toBe(7);
});
