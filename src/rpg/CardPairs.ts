import { tr } from '../i18n';

export const pairs = [
  { id: 'rain', cards: ['b2','e12'], name: tr`Syraregn`, color: '#bdff61',
    effect: tr`Efter en perfekt stamp kastar andra vågen tre syradroppar. Pölarna ligger kvar i två sekunder. Varje fiende kan ta 30 % stampskada en gång per våg.` },
  { id: 'shark', cards: ['k12','b12'], name: tr`Lånehajen`, color: '#62efff',
    effect: tr`Dra in byte med linan. Ladda med tre olika trick. Nästa laddade skott släpper en slemhaj som söker upp en fiende och biter för 75 % vapenskada.` },
  { id: 'stitch', cards: ['v10','v12'], name: tr`Hjärtstygn`, color: '#ff92c1',
    effect: tr`Parera ett skott inom fem sekunder efter att Nödhud räddat dig. Det lagade hjärtat tar nästa träff utom sågar, fall och inre skador.` },
  { id: 'snap', cards: ['k6','b10'], name: tr`Snärt`, color:'#e695ff',
    effect: tr`Dasha inom två sekunder efter ett perfekt linsläpp. Slemklumpen skjuter fram i dashens riktning och träffar upp till tre fiender för 75 % stampskada var.` },
  { id: 'toll', cards: ['k11','v8'], name: tr`Blodspengar`, color:'#ffce64',
    effect: tr`Dra in tre guldmynt med dashens magnet. Behåll guldet. Skölden skickar tillbaka nästa skott för 100 % vapenskada. Fyll på med tre nya mynt.` },
  { id: 'fairy', cards: ['e11','v2'], name:tr`Tandfen`, color:'#8fffee',
    effect:tr`Stampa på en plattform. En flygande tand hämtar det mest avlägsna myntet, kristallen eller skärvan inom 500 px och ger 5 plasma vid leverans.` },
  { id: 'interest', cards: ['k10','v10'], name:tr`Ränta på ränta`, color:'#ffce77',
    effect:tr`Gör Vallskott genom att parera i luften inom en sekund efter en väggspark eller väggstuds. Två bevingade mynt följer med i returen för 50 % vapenskada var. Ett par per parering.` },
] as const;
export type PairId = typeof pairs[number]['id'];
export type PairHits = Partial<Record<PairId,number>>;

// Blood Refund can finish two different pairs in one pick.
export function completedPairs(id: string, owned: ReadonlySet<string>) {
  return pairs.filter(p => p.cards.some(c => c === id) && p.cards.every(c => c === id || owned.has(c)));
}
