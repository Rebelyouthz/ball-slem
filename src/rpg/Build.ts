import { wildBuilds, type WildId } from './WildBuilds';
import { SKILL_NODES, type SkillNodeDef } from './catalog/Skills';
import { saveStore } from './SaveStore';

const byId = new Map(SKILL_NODES.map(n => [n.id, n]));

/** Keep the order of the dive. Include prerequisites first when aiming for a single card. */
export function buildPath(ids: Iterable<string>): SkillNodeDef[] {
  const seen = new Set<string>();
  const path: SkillNodeDef[] = [];
  function visit(id: string) {
    const node = byId.get(id);
    if (!node || seen.has(id)) return;
    seen.add(id);
    node.req.forEach(visit);
    path.push(node);
  }
  for (const id of ids) visit(id);
  return path;
}

export function buildGoal(owned: ReadonlySet<string>) {
  const cards = buildPath(saveStore.data.buildGoal ?? []);
  const missing = cards.filter(n => !owned.has(n.id));
  const ready = missing.filter(n => n.req.every(id => owned.has(id)));
  return { cards, missing, ready, count: cards.length - missing.length };
}

export function wildGoal() {
  return wildBuilds.find(w => w.id === saveStore.data.wildGoal);
}

export function trackWild(id: string) {
  const w = wildBuilds.find(b => b.id === id);
  if (!w) return;
  if (wildGoal() === w) trackBuild([]);
  else trackBuild([w.card], w.id);
}

export function trackBuild(ids: Iterable<string>, wild?: WildId) {
  saveStore.data.wildGoal = wild;
  const next = buildPath(ids).map(n => n.id);
  saveStore.data.buildGoal = next.length ? next : undefined;
  saveStore.save();
}
