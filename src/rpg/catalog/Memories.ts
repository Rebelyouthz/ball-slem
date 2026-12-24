import { tr } from '../../i18n';
import type { Line } from './Story';

/**
 * What the claw carries. Every memory belongs to an area and is only told there, so the whole of it
 * takes a dive to the bottom. Read in order they tell where Vex comes from, and what Gripen wants.
 */
export interface Memory {
  id: string;
  /** Id of the area in `ZONES`. */
  zone: string;
  title: string;
  text: string;
}

export const MEMORIES: readonly Memory[] = [
  {
    id: 'window', zone: 'shaft9', title: tr`Fönstret`,
    text: tr`Ett fönster med ljus i. Någon nynnar för en burk på en hylla. Burken är varm. Burken är jag.`,
  },
  {
    id: 'lamps', zone: 'shaft9', title: tr`Elva lampor`,
    text: tr`Elva lampor går ner i hålet. Tio kommer upp. Den elfte lyser fortfarande, långt nere, som om någon höll i den.`,
  },
  {
    id: 'garden', zone: 'glow', title: tr`Trädgården`,
    text: tr`Svamparna lyste innan vi hängde upp den första lampan. De vänder sig neråt. Alla på en gång, mot något som andas.`,
  },
  {
    id: 'sample', zone: 'glow', title: tr`Provet`,
    text: tr`Kaelens handstil: ”Provet delade sig i natt. En grön droppe och en lila. Bara den gröna går in i rapporten.”`,
  },
  {
    id: 'ice', zone: 'frost', title: tr`Under isen`,
    text: tr`De frös den lila droppen för att den inte skulle sjunga. Isen började sjunga i stället.`,
  },
  {
    id: 'claw', zone: 'frost', title: tr`En klo till hjälp`,
    text: tr`Ritning nummer nio, gul och svart. ”Gripen hämtar det som gruvan har tappat.” Under texten har ett barn ritat en glad mun.`,
  },
  {
    id: 'pipe', zone: 'acid', title: tr`Röret som vände`,
    text: tr`Vi hällde syra i hålet för att få tyst på ljudet. Tre dagar senare kom den upp igen. Någon där nere hade silat den ren.`,
  },
  {
    id: 'street', zone: 'city', title: tr`Kvarnens gata`,
    text: tr`Här bodde vi, innan Randen. Marken gav vika en tisdag. Alla kom upp. Något mjukt höll i husen tills den sista hade gått.`,
  },
  {
    id: 'bell', zone: 'city', title: tr`Klockan i vattnet`,
    text: tr`Klockan ringer fast ingen drar i repet. Tre slag, paus, två slag. Kaelen skrev ner det. Det är samma takt som ditt hjärta.`,
  },
  {
    id: 'order', zone: 'magma', title: tr`Ordern`,
    text: tr`”Overseer-9: håll taket uppe. Håll ljudet nere. Vad det än kostar.” Undertecknat av alla i byn. Även av Kaelen.`,
  },
  {
    id: 'glass', zone: 'crystal', title: tr`Det som växer på sången`,
    text: tr`Kristallerna är toner som har stelnat. Slår man på dem hör man ett namn. Det är inte Vex. Men det är ditt.`,
  },
  {
    id: 'theft', zone: 'core', title: tr`Tjuven`,
    text: tr`Gripen bröt sig in i arkivet och tog kapseln. Han bar den inte till Overseer. Han bar den neråt, tills batteriet tog slut.`,
  },
  {
    id: 'roots', zone: 'root', title: tr`Rötterna håller`,
    text: tr`Det är inte gruvans stolpar som håller uppe Randen. De ruttnade för hundra år sedan. Det är de här.`,
  },
  {
    id: 'lullaby', zone: 'heart', title: tr`Vaggvisan`,
    text: tr`Hon sjöng för elva droppar. Tio blev kvar. Den elfte bar vi upp i en burk, och hon har räknat dem varje kväll sedan dess.`,
  },
];

/** What Gripen says when it turns up, and when it gets away. There is more to the words than it seems. */
export const TAUNTS: readonly string[] = [
  tr`BZZT. NEDÅT.`,
  tr`FÖR LÅNGSAM. FÖLJ.`,
  tr`DIN? NEJ. HENNES.`,
  tr`GRIPEN HÄMTAR. GRIPEN LÄMNAR.`,
  tr`BATTERI: LÅGT. HUMÖR: HÖGT.`,
];
export const FAREWELLS: readonly string[] = [tr`BZZT. VI SES LÄNGRE NER.`, tr`NÄSTAN. KOM NÄRMARE.`, tr`HON VÄNTAR.`];

/** Talks at home about what has come up. Held once, when nothing more pressing has to be said. */
export interface Aside {
  id: string;
  /** Memories that have to be found, and steps of the story that have to be done, or must not be. */
  needs: readonly string[];
  from?: number;
  to?: number;
  lines: readonly Line[];
}

export const ASIDES: readonly Aside[] = [
  {
    id: 'a_window', needs: ['window'], to: 4,
    lines: [
      ['vex', tr`Kaelen. Klon där nere tappade ett minne. Det var mitt.`],
      ['kaelen', tr`Gripen? Den … är en gammal hämtdrönare. Trasig. Lyssna inte på den.`],
      ['vex', tr`Den bär på en burk som lyser lila.`],
      ['kaelen', tr`Det är mycket som lyser där nere, Vex. Ät något.`],
    ],
  },
  {
    id: 'a_sample', needs: ['sample'], to: 4,
    lines: [
      ['vex', tr`”En grön droppe och en lila.” Det är din handstil.`],
      ['kaelen', tr`…`],
      ['kaelen', tr`Jag ska berätta. Inte i dag. Hämta hem de andra först, så att det finns någon som håller i mig när jag gör det.`],
    ],
  },
  {
    id: 'a_confess', needs: ['sample'], from: 5,
    lines: [
      ['kaelen', tr`Sätt dig, Vex. Du också, Nova.`],
      ['kaelen', tr`Ni är inte byggda. Ni är hämtade. En droppe längst ner i hålet, och den delade sig den natt jag bar upp den.`],
      ['kaelen', tr`Jag rapporterade en. Den andra frös de ner, och jag sa ingenting. Jag har sagt ingenting i nio år.`],
      ['nova', tr`Var du rädd?`],
      ['kaelen', tr`Varje dag. Förlåt.`],
      ['vex', tr`Hämtade från vem?`],
      ['kaelen', tr`Det vet nog bara Gripen.`],
    ],
  },
  {
    id: 'a_street', needs: ['street'], from: 2,
    lines: [
      ['smith', tr`Kvarnens gata. Jag bodde i nummer fyra. Huset föll i två timmar, och jag hann ut med städet.`],
      ['vex', tr`Något höll i det.`],
      ['smith', tr`Mm. Jag har aldrig sagt tack. Man känner sig dum när man tackar ett hål.`],
    ],
  },
  {
    id: 'a_order', needs: ['order'], from: 4,
    lines: [
      ['engineer', tr`Så du hittade ordern. Ja, jag skrev under. Alla skrev under.`],
      ['engineer', tr`Overseer-9 blev aldrig tokig. Han gjorde precis som vi sa, och det är värre.`],
    ],
  },
  {
    id: 'a_theft', needs: ['theft'], from: 5,
    lines: [
      ['nova', tr`Gripen stal mig inte! Den skulle bära hem mig. Åt andra hållet.`],
      ['radio', tr`Åt andra hållet är det bara mörker, kompis.`],
      ['nova', tr`Det är inte mörkt. Det är någon som blundar.`],
    ],
  },
  {
    id: 'a_all', needs: MEMORIES.map((m) => m.id),
    lines: [
      ['kaelen', tr`Fjorton minnen. Det är fler än jag har kvar själv.`],
      ['kaelen', tr`Jag har ritat om skylten i labbet. Det stod ”Prov 1”. Nu står det ”Vex”. Det borde ha stått så hela tiden.`],
    ],
  },
];
