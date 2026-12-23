import { saveStore } from './SaveStore';

/**
 * What the tank adds. Every time Vex dies, Kaelen grows a new one from the jam jar, and one small thing
 * about it is better than before. It costs nothing but the life, so no dive is ever for nothing.
 */
export type TraitId = 'hide' | 'bite' | 'legs' | 'spring' | 'nose' | 'core' | 'brain' | 'pull' | 'heavy';

export interface Trait {
  id: TraitId;
  name: string;
  /** What one step of it gives, in the unit the text uses. */
  per: number;
  text(total: number): string;
  /** What Kaelen says about it. */
  note: string;
}

const pct = (n: number): string => String(Math.round(n * 10) / 10).replace('.', ',');

export const TRAITS: readonly Trait[] = [
  { id: 'hide', name: 'Segare hinna', per: 2, text: (n) => `+${n} max HP`, note: 'Lite mindre soppa, lite mer gelé.' },
  { id: 'bite', name: 'Vassare skott', per: 1.5, text: (n) => `+${pct(n)} % vapenskada`, note: 'Du spottar hårdare än förut.' },
  { id: 'legs', name: 'Snabbare rull', per: 1, text: (n) => `+${pct(n)} % fart`, note: 'Rundare. Jag mätte.' },
  { id: 'spring', name: 'Mer spänst', per: 0.6, text: (n) => `+${pct(n)} % hoppkraft`, note: 'Du studsade ur skålen två gånger.' },
  { id: 'nose', name: 'Klibbiga fingrar', per: 2, text: (n) => `+${pct(n)} % guld`, note: 'Mynten fastnar nästan av sig själva.' },
  { id: 'core', name: 'Större kärna', per: 3, text: (n) => `+${n} max plasma`, note: 'Den lyser när du sover. Fint, faktiskt.' },
  { id: 'brain', name: 'Fler veck', per: 2, text: (n) => `+${pct(n)} % XP`, note: 'Var de sitter vet jag inte. Men de är fler.' },
  { id: 'pull', name: 'Starkare dragning', per: 4, text: (n) => `+${pct(n)} % räckvidd för magneten`, note: 'Håll dig borta från mina skruvmejslar.' },
  { id: 'heavy', name: 'Tyngre mage', per: 3, text: (n) => `+${pct(n)} % stampskada`, note: 'Det är inte fett. Det är täthet.' },
];

/** Steps there are of each. */
export const RANKS = 10;
/** Things to choose between. */
const HAND = 3;

export interface GrowthSave {
  ranks: Partial<Record<TraitId, number>>;
  /** What the tank has ready and nobody has chosen from yet. It does not change by looking away. */
  offer: TraitId[] | null;
}

/** Hoisted, because the save and this file need each other. */
export function newGrowth(): GrowthSave {
  return { ranks: {}, offer: null };
}

const save = (): GrowthSave => saveStore.data.growth;

export const traitOf = (id: TraitId): Trait => TRAITS.find((t) => t.id === id)!;
export const rankOf = (id: TraitId): number => Math.min(RANKS, save().ranks[id] ?? 0);
/** How much there is of one, in the unit of its text. */
export const grown = (id: TraitId): number => rankOf(id) * traitOf(id).per;
/** The same as a share: 0.06 for 6 %. */
export const grownShare = (id: TraitId): number => grown(id) / 100;
export const timesGrown = (): number => TRAITS.reduce((n, t) => n + rankOf(t.id), 0);

/** Metres a dive has to go before there is enough of it to grow from. More for every time, but never far. */
export const growthNeed = (): number => Math.min(300, 60 + timesGrown() * 5);

export const growthOffer = (): readonly TraitId[] | null => save().offer;

/** A dive has ended. True when there is something to choose at home. */
export function earnGrowth(metres: number, dice: () => number = Math.random): boolean {
  const g = save();
  if (g.offer) return true;
  if (metres < growthNeed()) return false;
  const left = TRAITS.filter((t) => rankOf(t.id) < RANKS).map((t) => t.id);
  if (!left.length) return false;
  for (let i = left.length - 1; i > 0; i--) {
    const k = Math.floor(dice() * (i + 1));
    [left[i], left[k]] = [left[k], left[i]];
  }
  g.offer = left.slice(0, HAND);
  saveStore.save();
  return true;
}

export function grow(id: TraitId): boolean {
  const g = save();
  if (!g.offer?.includes(id)) return false;
  g.ranks[id] = rankOf(id) + 1;
  g.offer = null;
  saveStore.save();
  return true;
}
