import { tr } from '../i18n';

export const pairs = [
  { id: 'rain', cards: ['b2','e12'], name: tr`Syraregn`, color: '#bdff61',
    effect: tr`Efter en perfekt stamp kastar andra vågen tre syradroppar. Pölarna ligger kvar i två sekunder. Varje fiende kan ta 30 % stampskada en gång per våg.` },
] as const;
export type PairId = typeof pairs[number]['id'];
export type PairHits = Partial<Record<PairId,number>>;

export function completesPair(id: string, owned: ReadonlySet<string>) {
  return pairs.find(p => p.cards.some(c => c === id) && p.cards.every(c => c === id || owned.has(c)));
}
