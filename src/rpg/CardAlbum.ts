import { SKILL_NODES } from './catalog/Skills';
import { baseGrades, grades } from './Grade';
import { canRefine } from './Variants';

export type CardAlbum = Partial<Record<string, number>>;
export const branches = [...new Set(SKILL_NODES.map(n => n.branch))].map(name => ({
  name,
  cards: SKILL_NODES.filter(n => n.branch === name),
}));

/** A pick is a discovery. Seeing a card in a draft or in the book is not. */
export function recordCard(album: CardAlbum, id: string, variant: number) {
  const base = baseGrades.get(id);
  if (base === undefined || !SKILL_NODES.some(n => n.id === id)) return false;
  const best = canRefine(id) && Number.isInteger(variant) && grades[variant] ? Math.max(base, variant) : base;
  if ((album[id] ?? -1) >= best) return false;
  album[id] = best;
  return true;
}

/** Older saves retained only the IDs from the last dive. No grade is inferred above the floor. */
export function restoreAlbum(saved?: CardAlbum, recent: string[] = []) {
  const album: CardAlbum = {};
  for (const card of SKILL_NODES) {
    const value = saved?.[card.id];
    if (typeof value === 'number' || recent.includes(card.id)) recordCard(album, card.id, value ?? 0);
  }
  return album;
}

/** The cards of the story are extra. A branch that was full before they came stays full. */
export function completeBranches(album: CardAlbum = {}) {
  return branches.filter(branch => branch.cards.every(n => n.act || album[n.id] !== undefined)).length;
}
