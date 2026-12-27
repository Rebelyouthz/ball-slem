import { tr } from '../../i18n';

export type SetId = 'death' | 'landing' | 'style' | 'chests' | 'works' | 'village' | 'deep' | 'silly';

/** What a whole set gives, for good. */
export interface SetGift {
  text: string;
  /** A colour for Vex that cannot be had in any other way. */
  skin: string;
}

export interface EmblemSet {
  id: SetId;
  name: string;
  color: string;
  gift: SetGift;
}

export interface Emblem {
  id: string;
  set: SetId;
  name: string;
  goal: string;
  /** How many times, or how many different ones. Once if there is nothing. */
  at?: number;
  /** 1 simple, 2 takes a while, 3 takes a lot. */
  worth: 1 | 2 | 3;
}

export const EMBLEM_SETS: readonly EmblemSet[] = [
  { id: 'death', name: tr`Döden`, color: '#4fe08a', gift: { text: tr`Fall gör 15 % mindre ont`, skin: 'skin_ghost' } },
  { id: 'landing', name: tr`Landningen`, color: '#35d6c0', gift: { text: tr`Fönstret för en perfekt landning är 15 % längre`, skin: 'skin_feather' } },
  { id: 'style', name: tr`Stilen`, color: '#c77dff', gift: { text: tr`Linan når 10 % längre`, skin: 'skin_disco' } },
  { id: 'chests', name: tr`Kistorna`, color: '#ff7a4a', gift: { text: tr`10 procentenheter mer tur med fynd`, skin: 'skin_treasure' } },
  { id: 'works', name: tr`Verkstaden`, color: '#5aa2ff', gift: { text: tr`5 procentenheter mer kritchans`, skin: 'skin_steel' } },
  { id: 'village', name: tr`Byn`, color: '#ff5a5a', gift: { text: tr`Lava, syra och soppa gör 15 % mindre ont`, skin: 'skin_lantern' } },
  { id: 'deep', name: tr`Djupet`, color: '#4a7dff', gift: { text: tr`En extra spark från väggen`, skin: 'skin_trench' } },
  { id: 'silly', name: tr`Dumheterna`, color: '#ffc93c', gift: { text: tr`Du flyger 15 % längre när du släpper linan`, skin: 'skin_party' } },
];

const e = (set: SetId, id: string, worth: 1 | 2 | 3, name: string, goal: string, at?: number): Emblem => ({ id, set, name, goal, worth, at });

/** Nine in every set, in the order they were painted. */
export const EMBLEMS: readonly Emblem[] = [
  e('death', 'md-gravitationen', 2, tr`Gravitationen vann`, tr`Dö elva gånger av fall.`, 11),
  e('death', 'md-tvadimensionell', 2, tr`Tvådimensionell`, tr`Bli platt på tre sätt: av golvet, av pressen och i gruvvagnen.`, 3),
  e('death', 'md-pappersskada', 1, tr`Pappersskada`, tr`Dö av en smäll som bara tog fem hälsa eller mindre.`),
  e('death', 'md-treratters', 2, tr`Trerätters`, tr`Dö av lava, av syra och av soppa.`, 3),
  e('death', 'md-jubilar', 2, tr`Jubilar`, tr`Dö femtio gånger. Det blir tårta.`, 50),
  e('death', 'md-sanara', 1, tr`Så nära`, tr`Dö med högst 15 meter kvar till nästa utpost.`),
  e('death', 'md-albumet', 2, tr`Albumet`, tr`Hitta alla sex sätt att se ut när det är slut.`, 6),
  e('death', 'md-enavhundra', 1, tr`En av hundra`, tr`Dö på ett jämnt hundratal meter.`),
  e('death', 'md-sammastalle', 1, tr`Samma ställe`, tr`Dö två gånger i rad inom fem meter.`),

  e('landing', 'ml-ingensagdet', 1, tr`Ingen såg det`, tr`Landa perfekt från minst 25 meters höjd.`),
  e('landing', 'ml-kattunge', 2, tr`Kattunge`, tr`Landa perfekt tio gånger i rad.`, 10),
  e('landing', 'ml-nioliv', 2, tr`Nio liv`, tr`Landa perfekt hundra gånger.`, 100),
  e('landing', 'ml-tyst', 2, tr`Tyst som en mus`, tr`Ta dig genom Kvarnens gata utan att någon hör dig.`),
  e('landing', 'ml-aggskal', 1, tr`Äggskal`, tr`Landa perfekt på ett golv som spricker.`),
  e('landing', 'ml-langdag', 1, tr`Lång dag`, tr`Fall 40 meter i ett svep och lev.`),
  e('landing', 'ml-helaskalan', 2, tr`Hela skalan`, tr`Få sex olika betyg på landningar i samma dyk.`, 6),
  e('landing', 'ml-grannarna', 2, tr`Grannarna klagar`, tr`Fäll tre fiender med ett enda markslag.`),
  e('landing', 'ml-famn', 1, tr`Moderns famn`, tr`Låt mossan i Lyseskogen fånga dig tjugo gånger.`, 20),

  e('style', 'ms-ansvarig', 2, tr`Ansvarig utgivare`, tr`Landa tolv olika trick.`, 12),
  e('style', 'ms-sekundvisaren', 2, tr`Sekundvisaren`, tr`Håll samma kombo vid liv i trettio sekunder.`, 30),
  e('style', 'ms-alltpaengang', 2, tr`Allt på en gång`, tr`Landa fem trick på ett enda hopp.`),
  e('style', 'ms-repkonstnar', 2, tr`Repkonstnär`, tr`Släpp linan perfekt tjugo gånger.`, 20),
  e('style', 'ms-takpanna', 2, tr`Takpanna`, tr`Häng trettio sekunder i taket, sammanlagt.`, 30),
  e('style', 'ms-tretva', 1, tr`Tre, paus, två`, tr`Åk över bron på Malmbanan utan att skjuta. Någon knackar.`),
  e('style', 'ms-helaboken', 3, tr`Hela boken`, tr`Gör tjugo olika stunt.`, 20),
  e('style', 'ms-slutnumret', 2, tr`Slutnumret`, tr`Fäll en boss mitt i en volt.`),
  e('style', 'ms-ingenpaus', 2, tr`Ingen paus`, tr`Nå Overdrive tre gånger i samma dyk.`, 3),

  e('chests', 'mk-flyt', 1, tr`Flyt`, tr`Öppna tre kistor inom femton sekunder.`),
  e('chests', 'mk-densprang', 1, tr`Den sprang`, tr`Öppna spargrisen.`),
  e('chests', 'mk-sjutton', 3, tr`Sjutton sorter`, tr`Öppna sjutton olika sorters kistor.`, 17),
  e('chests', 'mk-overtaket', 2, tr`Över taket`, tr`Öppna en kista som är finare än taket tillåter.`),
  e('chests', 'mk-oturen', 1, tr`Oturen`, tr`Öppna fem grå kistor i rad.`, 5),
  e('chests', 'mk-manadens', 2, tr`Månadens medarbetare`, tr`Hämta dagens kista sju dagar.`, 7),
  e('chests', 'mk-dentittade', 2, tr`Den tittade`, tr`Öppna en röd kista. Den tittar tillbaka.`),
  e('chests', 'mk-handihand', 2, tr`Hand i hand`, tr`Öppna handen som inte släpper.`),
  e('chests', 'mk-intekista', 1, tr`Inte en kista`, tr`Bli biten av något som såg ut som en kista.`),

  e('works', 'mv-forstastjarnan', 1, tr`Första stjärnan`, tr`Uppgradera något för första gången.`),
  e('works', 'mv-paletten', 2, tr`Hela paletten`, tr`Hitta kort i fem olika färger.`, 5),
  e('works', 'mv-livsverk', 2, tr`Ditt livsverk`, tr`Skruva fast fyra delar på vapen.`, 4),
  e('works', 'mv-stamkund', 2, tr`Stamkund`, tr`Uppgradera tjugofem gånger.`, 25),
  e('works', 'mv-envishet', 3, tr`Envishet`, tr`Trimma ett implantat till MK 5.`),
  e('works', 'mv-syskonkarlek', 1, tr`Syskonkärlek`, tr`Hitta två kort som hör ihop.`),
  e('works', 'mv-bipacksedel', 2, tr`Bipacksedeln`, tr`Klara operationen utan att Skarv behöver ta över.`),
  e('works', 'mv-kocksmastare', 2, tr`Köksmästare`, tr`Hitta fem olika par av kort.`, 5),
  e('works', 'mv-elvaavelva', 2, tr`Elva av elva`, tr`Äg elva implantat.`, 11),

  e('village', 'mb-valkommen', 3, tr`Välkommen hem`, tr`Bygg alla sju husen.`, 7),
  e('village', 'mb-strumpor', 2, tr`Torra strumpor`, tr`Ta dig genom Syrasumpen utan att bli blöt.`),
  e('village', 'mb-goran', 1, tr`Göran lever`, tr`Kliv inte på larver. Låt tio gå förbi i ett dyk.`, 10),
  e('village', 'mb-polska', 2, tr`Hela polskan`, tr`Klara Luts tre rörrum utan hjälp.`),
  e('village', 'mb-sjuvarv', 2, tr`Sju varv`, tr`Snurra sju varv på ett enda hopp.`),
  e('village', 'mb-tackhalet', 1, tr`Tack, hålet`, tr`Hoppa ner tio gånger på samma dag.`, 10),
  e('village', 'mb-gransamja', 2, tr`Grannsämja`, tr`Klara fem ärenden åt folket i Randen.`, 5),
  e('village', 'mb-stationer', 2, tr`Alla stationer`, tr`Hitta alla fem stationer på radion.`, 5),
  e('village', 'mb-allahemma', 2, tr`Alla hemma`, tr`Hitta alla fem som fattas hemma.`, 5),

  e('deep', 'mj-hel', 2, tr`Hel`, tr`Nå 500 meter utan en skråma.`),
  e('deep', 'mj-utanfor', 2, tr`Utanför kartan`, tr`Nå 3 000 meter, där kartan tar slut.`),
  e('deep', 'mj-botten', 3, tr`Botten`, tr`Nå Hjärtat på 3 900 meter.`),
  e('deep', 'mj-vilkenbotten', 3, tr`Vilken botten?`, tr`Nå 5 000 meter.`),
  e('deep', 'mj-tillsvidare', 2, tr`Tillsvidare`, tr`Nå 1 000 meter med extra hetta i avtalet.`),
  e('deep', 'mj-klart', 3, tr`Berättat och klart`, tr`Besegra Overseer-9.`),
  e('deep', 'mj-engangtill', 3, tr`En gång till`, tr`Besegra Overseer-9 en andra gång.`, 2),
  e('deep', 'mj-drommar', 2, tr`Drömtydare`, tr`Hitta tolv minnen.`, 12),
  e('deep', 'mj-tiotusen', 2, tr`Tiotusen`, tr`Fall tio kilometer, sammanlagt.`, 10_000),

  e('silly', 'mu-rorej', 1, tr`RÖR EJ`, tr`Rör sågtaket. Och lev.`),
  e('silly', 'mu-raktpasak', 1, tr`Rakt på sak`, tr`Ge upp ett dyk inom femton sekunder.`),
  e('silly', 'mu-talamod', 1, tr`Tålamod`, tr`Stå helt still i Randen i en minut.`, 60),
  e('silly', 'mu-ko', 1, tr`Kö`, tr`Ha spelet pausat i två minuter. Ditt samtal är viktigt för oss.`, 120),
  e('silly', 'mu-felhatt', 1, tr`Fel hatt`, tr`Bär tio bitar skrot på en gång.`, 10),
  e('silly', 'mu-grannen', 1, tr`God granne`, tr`Stå bredvid en fiende i åtta sekunder utan att någon gör något dumt.`, 8),
  e('silly', 'mu-blunda', 2, tr`Blunda`, tr`Landa perfekt medan du fortfarande ser stjärnor.`),
  e('silly', 'mu-spelman', 2, tr`Spelman`, tr`Spela stenarnas låt utan ett enda fel.`),
  e('silly', 'mu-kaffet', 1, tr`Kaffet var varmt`, tr`Hälsa på i fyra hus på samma besök hemma.`, 4),
];

const byId = new Map(EMBLEMS.map((x) => [x.id, x]));
export const emblemById = (id: string): Emblem | undefined => byId.get(id);
export const setById = (id: SetId): EmblemSet => EMBLEM_SETS.find((s) => s.id === id)!;
export const inSet = (id: SetId): readonly Emblem[] => EMBLEMS.filter((x) => x.set === id);
