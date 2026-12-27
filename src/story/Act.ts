import type { Speaker } from '../rpg/catalog/Story';
import { lang, tr } from '../i18n';
import { ACT_SECONDS } from './ActSeconds';

/** What is said on the way through the story. Every line has a recording with the same name. */
export const ACT = {
  'p2-01': ['kaelen', tr`Hallå? Är det någon där? Säg något om du är en burk.`],
  'p2-02': ['vex', tr`… Blubb.`],
  'p2-03': ['kaelen', tr`Nio dagar har jag letat! Rör på dig, så hör jag var du är.`],
  'p2-04': ['kaelen', tr`Var det burken som sprack, eller du?`],
  'p2-05': ['vex', tr`Ja.`],
  'p2-06': ['kaelen', tr`Du har inga armar, inga ben och inget minne. Vi börjar med att rulla.`],
  'p2-07': ['vex', tr`Rullar jag?`],
  'p2-08': ['kaelen', tr`Du rullar. Jag är så stolt att jag inte säger det högt.`],
  'p2-09': ['vex', tr`Här ligger en fot.`],
  'p2-10': ['kaelen', tr`Det är din. Från förra gången.`],
  'p2-11': ['vex', tr`Förra gången?`],
  'p2-12': ['kaelen', tr`Rör vid den. Den minns mer än du.`],
  'p2-13': ['one', tr`Nämen. Tvåan. Du är kortare än jag trodde.`],
  'p2-14': ['vex', tr`Vem är du?`],
  'p2-15': ['one', tr`Jag är du, fast lyckad.`],
  'p2-16': ['one', tr`Jag räddade hela byn. Halva. Nästan halva byn.`],
  'p2-20': ['kaelen', tr`Du hoppade! Och ingen dog!`],
  'p2-21': ['vex', tr`Brukar någon dö?`],
  'p2-22': ['kaelen', tr`Fortsätt åt höger.`],
  'p2-23': ['hr', tr`VÄLKOMMEN! Du har fallit ner på en arbetsplats. Enligt paragraf 4 är du därmed anställd. Provanställningen varar tills du dör. Hälsningar, Personalavdelningen.`],
  'p2-24': ['vex', tr`Jag har fått jobb.`],
  'p2-25': ['kaelen', tr`Grattis. Läs inte det finstilta.`],
  'p2-26': ['one', tr`Där är min hand! Den håller fortfarande i pistolen. Så bra är jag.`],
  'p2-28': ['vex', tr`Där är … en panna.`],
  'p2-32': ['kaelen', tr`Vex? Vad är det som låter?`],
  'p2-33': ['vex', tr`Allt.`],
  'p2-34': ['kaelen', tr`Hissen! Hoppa in! Den stannar inte, den har aldrig stannat!`],
  'p2-35': ['vex', tr`Vad är det som knackar?`],
  'p2-36': ['kaelen', tr`Rören.`],
  'p3-01': ['kaelen', tr`Vänta! Kanten är hög och marken är hård. Någon har lämnat sina knän där nere.`],
  'p3-02': ['one', tr`Landning. Den enda övningen jag aldrig klarade. Jag lär ut den ändå.`],
  'k1-01': ['vex', tr`Vad är det där?`],
  'k1-02': ['kaelen', tr`Ja. Din vad.`],
  'k2-01': ['one', tr`Min högerarm! Den var alltid den långa.`],
  'k6-01': ['smith', tr`Schaktet är korkat. Som resten av gruvan. Men Malmbanan går runt.`],
  'k6-02': ['smith', tr`Den byggdes för malm. Malm skriker inte, så ingen vet hur den känns.`],
  'k6-05': ['kaelen', tr`Bromsen sitter till vänster!`],
  'k6-06': ['vex', tr`Den sitter i min hand!`],
  'k6-07': ['kaelen', tr`Bra! Sätt tillbaka den!`],
  'k6-08': ['vex', tr`Var det där en räls som saknades?`],
  'k6-09': ['smith', tr`Beror på. Är du fortfarande i luften?`],
  'k6-10': ['vex', tr`Det står ”fara” på dörren!`],
  'k6-11': ['smith', tr`Vilken av dem?`],
  'k6-12': ['vex', tr`Alla!`],
  'k6-13': ['vex', tr`Hör du? Någon knackar på rälsen.`],
  'k6-14': ['kaelen', tr`… Håll i dig, Vex. Det kommer en kurva.`],
  'k6-15': ['vex', tr`Det kom ingen kurva.`],
  'k6-16': ['kaelen', tr`Nej.`],
  'k6-17': ['vex', tr`Jag vill åka igen.`],
} as const satisfies Record<string, readonly [Speaker, string]>;

export type ActLine = keyof typeof ACT;

/** Seconds the line is on, a little longer than the voice. Without a recording it is as long as it takes to read. */
export const actTime = (id: ActLine): number => (ACT_SECONDS[lang][id] ?? 0.9 + ACT[id][1].length / 15) + 0.3;
