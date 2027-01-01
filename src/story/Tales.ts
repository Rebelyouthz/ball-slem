import { tr } from '../i18n';
import type { Speaker } from '../rpg/catalog/Story';

/** Scenes that are a painting and a conversation. The recordings are called `tale-<scene>-<line>`; what nobody says out loud is only written. */
export type TaleWho = Speaker | 'elva' | '';
export interface TaleLine {
  who: TaleWho;
  text: string;
  /** Which of Elva's twelve faces. */
  face?: number;
  /** Changes the painting from here on. */
  art?: string;
  sound?: 'knock' | 'beat' | 'hush' | 'cheer' | 'rumble';
}
export type TaleId = 'signed' | 'cradle' | 'edge' | 'breakfast' | 'tree' | 'dream';

const l = (who: TaleWho, text: string, more: Omit<TaleLine, 'who' | 'text'> = {}): TaleLine => ({ who, text, ...more });

/** The number of times he has died is his own. */
export const TALES_OF = (deaths: number): Record<TaleId, readonly TaleLine[]> => ({
  signed: [
    l('', tr`Den kvällen, runt bordet i Randen. Gripen har fått ström igen och vaknar sur.`, { art: 'dt-signed', sound: 'hush' }),
    l('radio', tr`Det här är signalen från djupet. Jag har kallat den brus i nio år.`, { sound: 'knock' }),
    l('gripen', tr`HISSKOD. TRE SLAG: MÄNNISKA. TVÅ SLAG: HISSA UPP.`),
    l('radio', tr`… Va?`),
    l('vex', tr`Det är inte berget som knackar.`),
    l('vex', tr`Det var elva lampor, Kaelen. Inte tio.`),
    l('engineer', tr`Jag hällde syra på det.`),
    l('smith', tr`Och jag byggde en maskin för att få tyst på det.`),
    l('kaelen', tr`Jag gav Gripen en enda order. Hämta det som gruvan har tappat.`),
    l('gripen', tr`GRUVAN TAPPADE EN DROPPE. BYN TAPPADE ETT BARN. ORDERN VAR OTYDLIG.`),
    l('', tr`Ordern ligger på bordet med fem namn. Kaelen stryker över sitt först.`),
    l('kaelen', tr`Hon heter Elva. Hon var åtta. Lova inget, Vex.`),
    l('vex', deaths > 1 ? tr`Jag har dött ${deaths} gånger. Jag har aldrig låtit bli att komma hem.` : tr`Jag har dött massor av gånger. Jag har aldrig låtit bli att komma hem.`),
  ],
  cradle: [
    l('', tr`Längst ner i Hjärtat, precis när Vex skulle gå hem.`, { art: 'dt-mother', sound: 'beat' }),
    l('mother', tr`Vänta. Jag har något som inte är mitt.`),
    l('', tr`En lampa tänds. I hennes händer sover en flicka, fortfarande åtta år.`),
    l('mother', tr`Det stod elva på henne. Jag behövde en elva.`),
    l('vex', tr`Det är hennes namn.`),
    l('mother', tr`… Åh.`),
    l('mother', tr`Hon har legat på den elfte droppens plats och hållit uppe berget. Tar du henne härifrån faller allt.`, { sound: 'rumble' }),
    l('vex', tr`Vem håller då?`),
    l('mother', tr`Titta bakom dig.`),
    l('', tr`Där står alla du har varit.`, { art: 'dt-behind', sound: 'cheer' }),
    l('mother', tr`Varje gång du sprack rann du ner till mig. Jag har sparat alla. De bråkar om platsen.`),
    l('one', tr`Jag står först. Jag var först. Fråga vem som helst.`),
    l('mother', tr`Elva droppar. Nu kan jag sova utan att tappa taget. Spring, min lilla.`),
    l('elva', tr`Är vi framme?`, { face: 4 }),
    l('vex', tr`Ja, snart.`),
    l('elva', tr`Det sa pappa också.`, { face: 8 }),
  ],
  tree: [
    l('', tr`Den sista lampan är uppe. Nu finns det inga fler därnere. Kaelen har räknat tre gånger.`, { art: 'dt-tree', sound: 'cheer' }),
    l('', tr`Folk i hundra år gamla kläder dansar med folk i hundra år gamla skor.`),
    l('', tr`Elva får hänga den sista. Hon hänger den snett. Den får hänga snett.`),
    l('', tr`Någon kastar upp Vex i luften. Någon annan glömmer att ta emot. Det gör inget.`),
    l('', tr`Edvard går från dörr till dörr och ber om ursäkt. Vid den tjugoförsta får han kaffe.`),
  ],
  dream: [
    l('', tr`Längst ner är det tyst. Mor har ingenting kvar att hålla i.`, { art: 'dt-dream', sound: 'beat' }),
    l('', tr`Tomma händer. Så känns det alltså.`),
    l('', tr`Hon drömmer att det finns en soluppgång inuti berget, och att tre små sitter på hennes kind och tittar.`),
    l('', tr`En flicka, en lila och en grön. Den gröna har somnat. Den gröna snarkar.`),
    l('', tr`Hon låter bli att vakna.`, { sound: 'hush' }),
  ],
  edge: [
    l('', tr`Vid kanten sitter Kaelen och räknar lampor, som varje kväll.`, { art: 'dt-edge', sound: 'hush' }),
    l('kaelen', tr`… åtta … nio … tio …`),
    l('elva', tr`Elva.`, { face: 4 }),
    l('', '…'),
    l('kaelen', tr`Du har vuxit ur jackan.`),
    l('elva', tr`Nej. Du har krympt.`, { face: 1 }),
    l('elva', tr`Pappa. Varför gråter du på en slemboll?`, { face: 10 }),
    l('vex', tr`Det gör inget. Jag är vattentät.`),
  ],
  breakfast: [
    l('', tr`Nästa morgon. Vex steker pannkakor. Volten är exakt samma som han lärde sig i schaktet.`, { art: 'dt-breakfast', sound: 'cheer' }),
    l('elva', tr`Är du jag?`, { face: 9 }),
    l('nova', tr`Nej. Jag är Nova. Men du kan få låna.`),
    l('elva', tr`Vad hände med alla knackningar?`, { face: 2 }),
    l('radio', tr`Tyst. För första gången på nio år. Jag kan inte sova.`),
    l('ripper', tr`Jag tar gärna en titt på det. Med kniv.`),
    l('elva', tr`Den där är konstig. Jag gillar honom.`, { face: 3 }),
    l('', tr`Ett sista brev från Personalavdelningen: Er anställning har upphört. Orsak: ni lever.`),
    l('elva', tr`Vex? Lägg örat mot golvet.`, { face: 0 }),
    l('', tr`Tre slag. Paus. Två slag.`, { sound: 'knock' }),
    l('elva', tr`Det är fler.`, { face: 11 }),
    l('mother', tr`Jag håller i tolv till. De är tunga, men de är snälla.`, { sound: 'beat' }),
    l('elva', tr`Får jag följa med?`, { face: 5 }),
    l('kaelen', tr`Nej.`),
    l('elva', tr`Får jag hålla lampan då?`, { face: 6 }),
    l('kaelen', tr`… Från kanten.`),
  ],
});
