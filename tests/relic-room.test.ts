import '../tools/balance/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RELIC_EASY, RELIC_ROOM, relicLuck, rpg } from '../src/rpg/Progression';

describe('the bag of relics', () => {
  beforeEach(() => { rpg.reset(); vi.restoreAllMocks(); });

  it('gives the first ones to everybody and is never more than full', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.9);
    for (let i = 0; i < 40; i++) rpg.grantRandomRelic();
    expect(rpg.relics).toHaveLength(RELIC_EASY);
    for (let i = 0; i < 40; i++) rpg.grantRandomRelic(true);
    expect(rpg.relics).toHaveLength(RELIC_ROOM);
    expect(rpg.rollRelicDraftChoices()).toHaveLength(0);
  });

  it('gets rarer and dearer', () => {
    for (let n = RELIC_EASY; n < RELIC_ROOM; n++) expect(relicLuck(n + 1)).toBeLessThanOrEqual(relicLuck(n));
    expect(rpg.relicPrice(26)).toBe(26);
    rpg.relicsBought = 2;
    expect(rpg.relicPrice(26)).toBeGreaterThan(70);
  });
});

it('requires a current offer and a valid trade in a full bag, with no free HP or repeating payout', () => {
  rpg.reset();
  const base = rpg.maxHp;
  rpg.pickRelicFromDraft('rel_bioheart');
  rpg.pickRelicFromDraft('rel_goldtooth');
  for (let i = 2; i < 20; i++) rpg.grantRandomRelic(true);
  expect(rpg.relics).toHaveLength(20);
  const old = rpg.maxHp;
  const [a] = rpg.rollRelicDraftChoices(3,true);
  expect(rpg.pickRelicFromDraft(a.id)).toBeNull();
  expect(rpg.pickRelicFromDraft(a.id,'missing')).toBeNull();
  expect(rpg.pickRelicFromDraft(a.id,'rel_bioheart')).toEqual(a);
  expect(rpg.maxHp).toBe(old - 14 + (a.statMod?.maxHp ?? 0));
  expect(rpg.maxHp).toBeGreaterThanOrEqual(base);
  expect(rpg.hp).toBeLessThanOrEqual(rpg.maxHp);
  const [b] = rpg.rollRelicDraftChoices(3,true);
  const gems = rpg.gems;
  rpg.pickRelicFromDraft(b.id,'rel_goldtooth');
  rpg.rollRelicDraftChoices(100,true);
  expect(rpg.pickRelicFromDraft('rel_goldtooth',b.id)?.id).toBe('rel_goldtooth');
  expect(rpg.gems).toBe(gems);
  expect(new Set(rpg.relics).size).toBe(20);
});
