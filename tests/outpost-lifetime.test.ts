import { wipeDisk } from '../tools/balance/browser';
import { beforeEach, expect, it, vi } from 'vitest';
import { GameSimulation } from '../src/game/GameSimulation';
import { saveCheckpointSuspend } from '../src/game/dive/Checkpoints';
import { damagePlayer } from '../src/game/dive/Damage';
import { achievements } from '../src/platform/Achievements';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { OutpostScreen } from '../src/ui/screens/OutpostScreen';
import type { UiHost } from '../src/ui/Screen';

let sim: GameSimulation;
let shop: OutpostScreen;
function fatalHit() {
  sim.mode = 'playing';
  sim.checkpointPhase = 'none';
  sim.player.invulnTimer = 0;
  expect(damagePlayer(sim, 99999, 0, { fall: true })).toBe(true);
}
beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
  saveStore.data.metaLevels.meta_startkey = 1;
  sim = new GameSimulation();
  sim.startRun('OUTPOST');
  sim.depth = 320;
  sim.checkpointPhase = 'active_bridge';
  sim.bridge.triggered = true;
  rpg.gems = 200;
  shop = new OutpostScreen({sim, nav:{focusKey:vi.fn()}, refuse:vi.fn(), refreshHud:vi.fn(), celebrate:vi.fn()} as unknown as UiHost);
  shop.repaint = vi.fn();
  saveCheckpointSuspend(sim);
});

it('keeps the paid offer, keys, price and one purchase limit across two restarts', () => {
  shop.act('buy','key');
  shop.act('buy','draft');
  const ids = rpg.pendingRelicChoices.map(c => c.id);
  expect(ids).toHaveLength(3);
  shop.act('buy','key');
  expect(sim.resumeSuspendedRun()).toBe(true);
  expect(rpg.pendingRelicChoices.map(c => c.id)).toEqual(ids);
  expect(rpg.gems).toBe(158);
  expect(rpg.keys).toBe(2);
  shop.act('relic',ids[0]);
  expect(sim.resumeSuspendedRun()).toBe(true);
  expect(rpg.relics).toEqual([ids[0]]);
  expect(rpg.relicPrice(26)).toBe(44);
  shop.act('buy','draft');
  expect(rpg.pendingRelicChoices).toHaveLength(0);
  expect(rpg.gems).toBe(158);
});

it('retains the run on a spare life and rescue, ends it on death and keeps the permanent upgrade', () => {
  rpg.pickRelicFromDraft('rel_cryocool');
  rpg.unlockedSkills.add('k1');
  rpg.relicsBought = 2;
  rpg.lastDraftDepth = 320;
  rpg.lives = 2;
  rpg.beacon = 'ready';
  saveCheckpointSuspend(sim);
  fatalHit();
  expect(rpg.lives).toBe(1);
  fatalHit();
  expect(rpg.beacon).toBe('spent');
  expect(rpg.hasRelic('rel_cryocool')).toBe(true);
  expect(rpg.hasSkill('k1')).toBe(true);
  fatalHit();
  expect(sim.mode).toBe('gameover');
  expect(sim.resumeSuspendedRun()).toBe(false);
  sim.startRun('NEW');
  expect(rpg.relics).toEqual([]);
  expect(rpg.bonusSafeLoad).toBe(0);
  expect(rpg.hasSkill('k1')).toBe(false);
  expect(rpg.relicPrice(26)).toBe(26);
  expect(rpg.lastDraftDepth).toBe(-1);
  expect(rpg.beacon).toBe('idle');
  expect(rpg.keys).toBe(1);
});

it('does not turn a daily run into a story save or destroy an existing story stop', () => {
  rpg.pickRelicFromDraft('rel_bioheart');
  saveCheckpointSuspend(sim);
  sim.startRun('DAY',true);
  expect(rpg.relics).toEqual([]);
  saveCheckpointSuspend(sim);
  fatalHit();
  expect(sim.resumeSuspendedRun()).toBe(true);
  expect(rpg.relics).toEqual(['rel_bioheart']);
});

it('reads old stops with no keys, purchase counter or offer', () => {
  const old = achievements.loadSuspendedRun()!;
  delete old.relicsBought;
  delete old.lastDraftDepth;
  Reflect.deleteProperty(old,'keys');
  Reflect.deleteProperty(old,'relicOffer');
  achievements.saveSuspendedRun(old);
  expect(sim.resumeSuspendedRun()).toBe(true);
  expect(rpg.keys).toBe(1);
  expect(rpg.pendingRelicChoices).toEqual([]);
  expect(rpg.relicPrice(26)).toBe(26);
});
