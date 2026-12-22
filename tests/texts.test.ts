import { describe, expect, it } from 'vitest';
import { RELIC_CATALOG } from '../src/rpg/catalog/Relics';
import { SHOP_ITEMS } from '../src/rpg/catalog/Shop';
import { SKILL_NODES } from '../src/rpg/catalog/Skills';
import { getRelicStatLines, getShopStatLines, getSkillStatLines } from '../src/rpg/StatLines';
import { IMPLANT_CATALOG } from '../src/slimeware/Implants';

describe('what a card says', () => {
  it.each([
    ['relic', RELIC_CATALOG.map((r) => [r.id, getRelicStatLines(r)] as const)],
    ['mutation', SKILL_NODES.map((n) => [n.id, getSkillStatLines(n)] as const)],
    ['ware', SHOP_ITEMS.map((i) => [i.id, getShopStatLines(i)] as const)],
  ])('explains every %s', (_kind, cards) => {
    expect(cards.filter(([, lines]) => lines.length === 0).map(([id]) => id)).toEqual([]);
  });

  it('describes every implant without shouting', () => {
    expect(IMPLANT_CATALOG.filter((d) => !d.desc || d.desc.includes('!')).map((d) => d.id)).toEqual([]);
  });
});
