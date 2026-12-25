import { tr } from '../i18n';

export const wildBuilds = [
  { id: 'hearse', name: tr`Likbil`, tier: 2, species: '', part: 'wet_katamari', card: 'e7', relic: '',
    tip: tr`Stampa med 8 skrot. Offra allt pansar för ett hjul som gör 60 % stampskada på upp till tre fiender.` },
  { id: 'custody', name: tr`Vårdnadstvist`, tier: 3, species: '', part: 'wet_mitosis', card: 'e6', relic: '',
    tip: tr`Landa på din klon för en extra studs. Den vägrar skjuta i en sekund.` },
  { id: 'future', name: tr`Lånad framtid`, tier: 3, species: 'chronozero', part: '', card: 'k8', relic: 'rel_chrono_re',
    tip: tr`Skjut, landa perfekt och dasha. Ditt skott upprepas efter 0,7 s med 45 % kraft. Miss kostar 1 s kombo.` },
  { id: 'organs', name: tr`Organ på avbetalning`, tier: 4, species: 'myco', part: 'wet_parasite', card: 'b7', relic: '',
    tip: tr`Hoppa ur värden under de sista 0,45 s. En kurir springer vidare och exploderar för 18 syraskada.` },
  { id: 'dentist', name: tr`Tandläkarskräck`, tier: 4, species: 'volt9', part: 'wpn_orbitalsaw', card: 'k6', relic: '',
    tip: tr`Släpp repet på guld. Sågen gör 70 % vapenskada på vägen ut och lika mycket på vägen hem.` },
  { id: 'will', name: tr`Sista viljan`, tier: 5, species: '', part: 'wet_eulogy', card: 'b7', relic: 'rel_acid_nova',
    tip: tr`Håll nedåt när du dödar. Stampa inom 6 s för att tömma urnan på 18 syra, 9 mot bossar.` },
] as const;

export type WildBuild = typeof wildBuilds[number];
export type WildId = WildBuild['id'];
