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
