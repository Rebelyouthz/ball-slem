import { beforeEach, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { buildGoal, buildPath, trackBuild, trackWild, wildGoal } from '../src/rpg/Build';
import { saveStore, newSave } from '../src/rpg/SaveStore';
import { rpg } from '../src/rpg/Progression';
import { SKILL_NODES } from '../src/rpg/catalog/Skills';

beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
  rpg.reset(false);
});

it('keeps the original order while adding every missing prerequisite exactly once', () => {
  expect(buildPath(['v12','gone','k3','v1','k2','v12']).map(n=>n.id))
    .toEqual(['v1','v12','k1','k2','k3']);
  for (const card of SKILL_NODES) {
    const seen = new Set<string>();
    for (const step of buildPath([card.id])) {
      expect(step.req.every(id=>seen.has(id))).toBe(true);
      seen.add(step.id);
    }
    expect(seen.has(card.id)).toBe(true);
  }
});

it('keeps a saved build across dives without carrying the cards or spending gems', () => {
  const ids = ['b1','k1','k12','b12'];
  trackBuild(ids);
  ids.length = 0;
  saveStore.load();
  const owned = new Set(['k1','v1']);
  const view = buildGoal(owned);
  expect(view.count).toBe(1);
  expect(view.ready.map(n=>n.id)).toEqual(['b1','k12']);
  expect(view.missing.map(n=>n.id)).toEqual(['b1','k12','b12']);
  expect(buildGoal(rpg.unlockedSkills).count).toBe(0);
  expect(buildGoal(new Set(view.cards.map(n=>n.id))).missing).toHaveLength(0);
  trackBuild([]);
  saveStore.load();
  expect(buildGoal(owned).cards).toHaveLength(0);
});

it('leaves a rolled hand and its rarity rolls alone when the player tracks another card', () => {
  const hand = rpg.rollLevelUpSkillChoices();
  const snapshot = JSON.stringify([hand, rpg.cards, rpg.gems]);
  trackBuild(['e12']);
  buildGoal(rpg.unlockedSkills);
  expect(JSON.stringify([rpg.pendingSkillChoices, rpg.cards, rpg.gems])).toBe(snapshot);
});

it('links the recipe, card path and relic without equipping or rerolling anything', () => {
  const hand = rpg.rollLevelUpSkillChoices();
  const before = JSON.stringify([hand, rpg.cards, saveStore.data.selectedClass, rpg.relics]);
  trackWild('future');
  saveStore.load();
  expect(wildGoal()?.relic).toBe('rel_chrono_re');
  expect(saveStore.data.buildGoal).toEqual(buildPath(['k8']).map(n => n.id));
  expect(JSON.stringify([rpg.pendingSkillChoices, rpg.cards, saveStore.data.selectedClass, rpg.relics])).toBe(before);
  trackBuild(['b7']);
  expect(wildGoal()).toBeUndefined();
});

it('switches between recipes with the same card and clears the entire goal on untick', () => {
  trackWild('will');
  trackWild('organs');
  expect(wildGoal()?.species).toBe('myco');
  expect(saveStore.data.buildGoal?.at(-1)).toBe('b7');
  trackWild('organs');
  expect(wildGoal()).toBeUndefined();
  expect(saveStore.data.buildGoal).toBeUndefined();
});
