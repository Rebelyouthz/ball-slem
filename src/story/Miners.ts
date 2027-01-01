import { tr } from '../i18n';
import { heard } from '../game/Moments';

/** The ones Mother is still holding on to when the story is over. One lamp each, below the Heart. */
export interface Miner { name: string; line: string; art: string }
const m = (i: number, name: string, line: string): Miner => ({ name, line, art: `miner_${i}` });
export const MINERS: readonly Miner[] = [
  m(0, tr`Lova, med kanariefågeln`, tr`Hon ville släppa den fri. Den ville inte. Den har varm mat och eget rum.`),
  m(1, tr`Tore, två meter och tio`, tr`Letade efter sina glasögon i hundra år. Han satt på dem.`),
  m(2, tr`Frans, som spelar`, tr`Kan bara ett stycke. Sprak har redan bett honom sluta.`),
  m(3, tr`Karin, sprängare`, tr`Vill spränga en sak till. En liten. Det är ingen liten.`),
  m(4, tr`Nils och Nisse, tvillingar`, tr`Har bråkat om en spade sen gruvan stängde. Båda har fel.`),
  m(5, tr`Petter, som minns`, tr`Undrar om han stängde av spisen. Huset brann ner 1926.`),
  m(6, tr`Isak, som ljög om sin ålder`, tr`Fyller femton. För hundra och första gången.`),
  m(7, tr`Hanna, som sjunger i sömnen`, tr`Nu är hon vaken. Det blev inte bättre.`),
  m(8, tr`Olof, med skägget`, tr`Det bor fåglar i skägget. De betalar hyra.`),
  m(9, tr`Gustav, som är hungrig`, tr`Någon åt den sista bullen. Alla spår leder till Gustav.`),
  m(10, tr`Algot, som sover vidare`, tr`Räddad utan att vakna. Den bästa sortens räddning.`),
  m(11, tr`Signe, budlöpare`, tr`Sprang åt fel håll med ett brev. Hon tycker att det är gott om tid.`),
  // Nobody knew about these before the first twelve were home.
  m(12, tr`Alfhild, lantmätare`, tr`Skulle mäta hålet. Hur djupt är det? Ja.`),
  m(13, tr`Berta, i köket`, tr`Vet vem som tog den sista bullen. Säger det vid rätt tillfälle.`),
  m(14, tr`Marja, som vet saker`, tr`Berättar tre saker om ditt nästa dyk. Två är sanna.`),
  m(15, tr`Elin, med bandaget`, tr`Bar ut fyra. Den här gången bar någon henne.`),
  m(16, tr`Sigrid, med pipan`, tr`Bad om fem minuter till. Det var nittiotre år sedan.`),
  m(17, tr`Edvard, förman`, tr`Det var han som skickade ner dem. Han ber om ursäkt, dörr för dörr.`),
  m(18, tr`Ingrid, timmerman`, tr`Ditt hus lutar. Det har det gjort hela spelet. Hon har sett det.`),
  m(19, tr`Aina, sjuksköterska`, tr`Såg Skarvs klinik. Sa ingenting. Hämtade en hink.`),
  m(20, tr`Viktor, med brevet`, tr`Väntar på svar. Signe har det i väskan.`),
  m(21, tr`Ingen särskild`, tr`Bara en rock som blev över. Den vinkar.`),
];
export const FIRST_LOT = 12;
/** How many there are to look for, as far as anybody knows. */
export const minersKnown = (): number => (MINERS.slice(0, FIRST_LOT).every((_m, i) => heard(minerKey(i))) ? MINERS.length : FIRST_LOT);
/** Where the first one waits, and how far it is between them. */
export const MINER_AT = { first: 4200, step: 70 } as const;
export const minerDepth = (i: number): number => MINER_AT.first + i * MINER_AT.step;
export const minerKey = (i: number): string => `lamp-${i}`;
export const minersHome = (): number => MINERS.reduce((n, _m, i) => n + (heard(minerKey(i)) ? 1 : 0), 0);
