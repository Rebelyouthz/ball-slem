import { tr } from '../i18n';
import { saveStore } from './SaveStore';

/** What a boss leaves behind, and what Skarv can make of it. Nobody sells these: they have to be taken. */
export interface GraftDef {
  /** The number of the boss. */
  tier: number;
  id: string;
  name: string;
  /** What is said about it at the clinic. */
  about: string;
  color: string;
  /** What each level gives, in the unit that `says` writes. */
  per: number;
  says: (total: number) => string;
}

export const GRAFT_MAX = 3;

export const GRAFTS: readonly GraftDef[] = [
  { tier: 0, id: 'bp_0', name: tr`Borrkronan`, color: '#ff9a4a', per: 10, about: tr`Borrväktaren behöver den inte längre. Nu sitter den i din bak.`, says: (n) => tr`Stampar ${n} % hårdare` },
  { tier: 1, id: 'bp_1', name: tr`Iskronan`, color: '#8fe6ff', per: 12, about: tr`Smälter aldrig. Det gjorde hon.`, says: (n) => tr`Rymmer ${n} mer plasma` },
  { tier: 2, id: 'bp_2', name: tr`Soppmagen`, color: '#8dff5a', per: 5, about: tr`Innehållet ingår. Smaka inte.`, says: (n) => tr`Tar ${n} % mindre skada` },
  { tier: 3, id: 'bp_3', name: tr`Smidesnäven`, color: '#ff7a3a', per: 8, about: tr`Passar perfekt i en hand. Tyvärr inte din.`, says: (n) => tr`Skjuter ${n} % hårdare` },
  { tier: 4, id: 'bp_4', name: tr`Änglavingen`, color: '#ff6fe0', per: 8, about: tr`En av två. Den andra är på rymmen.`, says: (n) => tr`Dashen laddar ${n} % snabbare` },
  { tier: 5, id: 'bp_5', name: tr`Chefsögat`, color: '#ff4a4a', per: 4, about: tr`Titta inte på det. Det tittar redan på dig.`, says: (n) => tr`+${n} % kritisk chans` },
];

const parts = (): number[] => (saveStore.data.bossParts ??= []);
const levels = (): number[] => (saveStore.data.grafts ??= []);

/** Parts that lie in the drawer, not yet used. */
export const partsOf = (tier: number): number => saveStore.data.bossParts?.[tier] ?? 0;
export const graftLevel = (tier: number): number => saveStore.data.grafts?.[tier] ?? 0;
/** The first level takes one part, the second two and the third three. */
export const partsNeeded = (tier: number): number => graftLevel(tier) + 1;
export const graftReady = (tier: number): boolean => graftLevel(tier) < GRAFT_MAX && partsOf(tier) >= partsNeeded(tier);
/** Everybody has met one of them at least, so there is something to show. */
export const anyParts = (): boolean => GRAFTS.some((g) => partsOf(g.tier) > 0 || graftLevel(g.tier) > 0);

/** Torn out of the wreck. Two of them where it is harder. */
export function takePart(tier: number, n = 1): GraftDef | null {
  const def = GRAFTS[tier];
  if (!def) return null;
  parts()[tier] = partsOf(tier) + n;
  saveStore.saveSoon();
  return def;
}

/** Skarv screws it in. He does it for free, he only wants to look. */
export function fitGraft(tier: number): boolean {
  if (!GRAFTS[tier] || !graftReady(tier)) return false;
  parts()[tier] = partsOf(tier) - partsNeeded(tier);
  levels()[tier] = graftLevel(tier) + 1;
  saveStore.save();
  return true;
}

/** What a graft gives now: 0 without it. */
export const graft = (tier: number): number => graftLevel(tier) * GRAFTS[tier].per;
/** The same, as a share. */
export const graftShare = (tier: number): number => graft(tier) / 100;
