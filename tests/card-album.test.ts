import { beforeEach, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { branches, completeBranches, recordCard, restoreAlbum, type CardAlbum } from '../src/rpg/CardAlbum';
import { profile } from '../src/rpg/Profile';
import { SKILL_NODES } from '../src/rpg/catalog/Skills';
import { rpg } from '../src/rpg/Progression';
import { getSkillStatLines } from '../src/rpg/StatLines';
import { cardFloor, refinable } from '../src/rpg/Variants';

beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
  rpg.reset(false);
});

it('remembers the best real selection, excluding offers and daily picks', () => {
  const card = SKILL_NODES.find(n=>n.id==='k12')!;
  rpg.takeSkill(card);
  expect(saveStore.data.cardAlbum).toBeUndefined();
  for (const [daily, variant] of [[false, 4], [true, 5], [false, 2]] as const) {
    rpg.reset(daily);
    rpg.pendingSkillChoices = [card];
    rpg.cards.grades.k12 = variant;
    rpg.takeSkill(card);
    expect(saveStore.data.cardAlbum?.k12).toBe(4);
  }
  saveStore.flush();
  saveStore.data = newSave();
  saveStore.load();
  expect(saveStore.data.cardAlbum).toEqual({k12:4});
});

it('restores legacy card IDs without inventing improved grades', () => {
  expect(restoreAlbum({b1:4, e1:99, k3:5}, ['k12','v12','b1','retired'])).toEqual({b1:4,e1:0,k3:2,k12:1,v12:4});
  expect(restoreAlbum()).toEqual({});
});

it('awards one profile point per full branch including common cards with grade zero', () => {
  const album: CardAlbum = saveStore.data.cardAlbum = {};
  const initial = profile().merit;
  expect(branches).toHaveLength(4);
  for (const {cards} of branches) {
    expect(cards.filter(c => !c.act)).toHaveLength(12);
    expect(cards.filter(c => c.act)).toHaveLength(cards[0].id.startsWith('e') ? 9 : 10);
    // Story cards are optional. Adding new ones never takes away an earned point.
    for (const card of cards) if (!card.act) recordCard(album, card.id, 0);
  }
  expect(completeBranches(album)).toBe(4);
  expect(profile().merit).toBe(initial+4);
  recordCard(album,'v6',5);
  expect(profile().merit).toBe(initial+4);
  delete album.k1;
  expect(profile().merit).toBe(initial+3);
});

it('previews every attainable grade without changing live stats or the album', () => {
  rpg.heart.grade=3;
  const before = JSON.stringify([rpg.cards, rpg.heart, saveStore.data]);
  for (const id of refinable) {
    const node=SKILL_NODES.find(n=>n.id===id)!;
    for (let i=cardFloor(id); i<=5; i++) expect(getSkillStatLines(node,i).length).toBeGreaterThan(0);
    expect(getSkillStatLines(node,5)).not.toEqual(getSkillStatLines(node,cardFloor(id)));
  }
  expect(JSON.stringify([rpg.cards, rpg.heart, saveStore.data])).toBe(before);
});
