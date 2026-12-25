import { MILESTONE_CHEST_NODES } from './catalog/Chests';
import { depthPrizes } from './Profile';
import { saveStore } from './SaveStore';
import { lookIn, lookById } from './Looks';
import { slimeware } from '../slimeware/SlimewareSystem';

/** A short dive cannot move a permanent milestone backwards. Never roll its contents in a preview. */
export function nextReward() {
  const d = saveStore.data;
  const best = Math.floor(d.bestDepth);
  const chest = MILESTONE_CHEST_NODES.find(m => m.depthReq > best && !d.claimedMilestones.includes(m.id));
  const cosmetic = chest ? undefined : depthPrizes.find(p => p.at > best);
  const at = chest?.depthReq ?? cosmetic?.at;
  if (!at) return;
  const previous = [...MILESTONE_CHEST_NODES.map(n => n.depthReq), ...depthPrizes.map(p => p.at)]
    .filter(depth => depth < at).at(-1) ?? 0;
  const look = lookIn(chest?.looks);
  return {
    at, left: at - best, progress: (best - previous) / (at - previous), chest,
    blueprint: !!chest?.grantsBlueprint && slimeware.canDiscoverBlueprint(),
    appearance: look ? lookById(look)?.name : cosmetic?.name,
  };
}
