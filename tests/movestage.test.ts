import { describe, expect, it } from 'vitest';
import { META_UPGRADES } from '../src/rpg/catalog/MetaUpgrades';
import { hasAct } from '../src/ui/MoveStage';

describe('what a new move looks like when it is bought', () => {
  it('has an act of its own for every way of life in the tree', () => {
    const modes = META_UPGRADES.filter((m) => m.mode).map((m) => m.id);
    expect(modes.length).toBeGreaterThan(15);
    expect(modes.filter((id) => !hasAct(id))).toEqual([]);
  });
});
