import '../tools/balance/browser';
import { beforeEach, expect, it } from 'vitest';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { lineTier } from '../src/rpg/LineLook';

beforeEach(() => { saveStore.data = newSave(); });
it('shows on the line what has been bought for it', () => {
  expect(lineTier()).toBe(0);
  saveStore.data.metaLevels.rope_long = 2; expect(lineTier()).toBe(1);
  saveStore.data.metaLevels.rope_swing = 3; expect(lineTier()).toBe(2);
  saveStore.data.metaLevels.rope_fly = 4; saveStore.data.settlement.genelab = 3; expect(lineTier()).toBe(3);
});
