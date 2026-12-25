import type { Line } from './catalog/Story';
import type { QuestDef } from './catalog/Quests';
import { tr } from '../i18n';
import { saveStore } from './SaveStore';
import type { Speaker } from './catalog/Story';

type Event = 'trick'|'rope'|'head'|'land'|'jump'|'chest'|'beat'|'death';
interface Path { event:Event; target:number; label:string; goal:string; reply:string }
interface Question { who:Speaker; ask:string; options:[Path,Path] }
export interface Decision { pick:0|1; progress:number }
export const letters: Record<string,Question> = {
  tale_light: {who:'ripper', ask:tr`Vrid lampan. Vem ska få se dig göra bort dig först?`, options:[
    { event:'chest', target:1, label:tr`Lys ner`, goal:tr`Öppna en kista i ljuset.`, reply:tr`Kistan var tom när jag tittade. Sen blinkade mörkret. Jag stängde försiktigt.` },
    { event:'jump', target:5, label:tr`Lys på burken`, goal:tr`Hoppa fem gånger så att klicken lär sig.`, reply:tr`Släck. Den tror att du är pappa. Den har redan ritat dig med sex ben.` },
  ]},
  tale_echo: {who:'radio', ask:tr`En sjunde duns. Det var ingen av oss. Ska vi svara?`, options:[
    { event:'head', target:2, label:tr`Dunsa tillbaka`, goal:tr`Studsa på två huvuden.`, reply:tr`Isen rapade upp en känga. Jag hängde den under masten. Foten får du hämta själv.` },
    { event:'land', target:1, label:tr`Spela död`, goal:tr`Landa ett långfall oskadd.`, reply:tr`Isen stoppade om dig. Jag avbokade begravningen. Du är skyldig mig för mackorna.` },
  ]},
  tale_twins: {who:'nova', ask:tr`Kameran har plats för en scen. Vad kallar vi filmen?`, options:[
    { event:'trick', target:6, label:tr`Sex volter senare`, goal:tr`Gör sex trick framför kameran.`, reply:tr`Du tittade ju bort! Fast det andra ögat satt kvar på linsen. Vi kör på det.` },
    { event:'death', target:1, label:tr`Den korta versionen`, goal:tr`Låt kameran rulla när du dör.`, reply:tr`Din sista min blev affischen. Vi behövde tre affischer till för resten av dig.` },
  ]},
  tale_receipt: {who:'kaelen', ask:tr`Två namn på kvittot. Vems paket ska vi fiska upp först?`, options:[
    { event:'rope', target:1, label:tr`Kaelens`, goal:tr`Släpp linan med perfekt tajming.`, reply:tr`Här är filmen. Först sa du ”pa”. Sen ”pa” igen. Sen åt du upp mikrofonen.` },
    { event:'chest', target:3, label:tr`Novas`, goal:tr`Leta i tre kistor efter Novas paket.`, reply:tr`Nova sparade ditt första skrik. Det låter som två ballonger som skiljer sig.` },
  ]},
  tale_weight: {who:'smith', ask:tr`Det är ett hjärtslag under städet. Vad gör vi med hammaren?`, options:[
    { event:'land', target:3, label:tr`Linda in den`, goal:tr`Landa tre långfall oskadd.`, reply:tr`Tre tysta slag. Berget somnade. Nu snarkar det i alla avlopp.` },
    { event:'head', target:6, label:tr`Smid en stämgaffel`, goal:tr`Slå an sex huvuden.`, reply:tr`Sågbladet sjunger i moll. Det är första gången det skär så fint.` },
  ]},
  tale_answer: {who:'nova', ask:tr`Mor väntar på vår signal. Vem räknar in?`, options:[
    { event:'beat', target:2, label:tr`Jag börjar`, goal:tr`Hoppa på två hjärtslag i Hjärtat.`, reply:tr`Ett plopp var. Sedan ett tredje, mycket större. Hon försöker hoppa hon också.` },
    { event:'jump', target:8, label:tr`Du börjar`, goal:tr`Härma Novas åtta hopp.`, reply:tr`Hon svarade med våra namn. Jag trodde aldrig att en hel grotta kunde viska.` },
  ]},
  tale_lift: {who:'engineer', ask:tr`Den lilla biten vill ha ett riktigt jobb. Den har redan en slips.`, options:[
    { event:'jump', target:4, label:tr`Hissvärd`, goal:tr`Öva på fyra upphopp inför första skiftet.`, reply:tr`Den tryckte på alla knappar. Sen bar den mig uppför trapporna. Den får stanna.` },
    { event:'rope', target:2, label:tr`Postbud`, goal:tr`Gör två perfekta linsläpp.`, reply:tr`Första paketet är adresserat till dig. Det svettas genom frimärket.` },
  ]},
  tale_parcel: {who:'radio', ask:tr`Mottagaren måste kvittera med ett hjärtslag. Vart ska lådan?`, options:[
    { event:'chest', target:2, label:tr`Till kliniken`, goal:tr`Öppna två kistor åt kliniken.`, reply:tr`Kaelen gav lådan en säng. Nu ropar den ”välkommen hem” åt alla som vaknar.` },
    { event:'trick', target:8, label:tr`Till Nova`, goal:tr`Gör åtta trick utan att tappa humöret.`, reply:tr`Gripen nös. Lådan skrek ”ÖMTÅLIGT”. Nova skrattade så länge att bandet tog slut.` },
  ]},
  tale_party: {who:'nova', ask:tr`Alla är här. Till och med de som ligger i flera burkar. Vem öppnar festen?`, options:[
    { event:'trick', target:3, label:tr`Vex på scen`, goal:tr`Gör tre trick som extranummer.`, reply:tr`Tårtan såg skeden och sprang. Vi döpte den till Juni. Hon sover under scenen.` },
    { event:'head', target:5, label:tr`Rost på trummor`, goal:tr`Spela fem taktslag med huvudstudsar.`, reply:tr`Lamporna tändes i takt. För första gången räknade vi alla som kom hem i stället för alla som saknades.` },
  ]},
};

export function canAnswer(id:string):boolean {
  const d=saveStore.data;
  return !!letters[id]?.options && d.claimedQuests.includes(id) && d.story.told.includes(id);
}

export function chosen(id:string) {
  const d=saveStore.data.story.decisions?.[id];
  const path=d && letters[id]?.options?.[d.pick];
  if (path) return { ...path, pick:d.pick, progress:d.progress, complete:d.progress>=path.target };
}

// A replay is a snapshot, never a second claim or another chance to pick an ending.
export function letterLines(q: QuestDef, firstVisit = false): Line[] {
  const letter = letters[q.id];
  if (!letter || !q.reply) return [];
  const lines: Line[] = [[letter.who, q.storyQuote]];
  if (firstVisit || canAnswer(q.id)) {
    lines.push(...q.reply, [letter.who, letter.ask]);
    const path = chosen(q.id);
    if (!firstVisit && path?.complete) lines.push([letter.who, path.reply]);
  }
  return lines;
}

export function answer(id:string, pick:number):boolean {
  if (!canAnswer(id) || (pick!==0 && pick!==1)) return false;
  const before=chosen(id);
  if (before?.complete || before?.pick===pick) return false;
  (saveStore.data.story.decisions??={})[id]={pick,progress:0};
  saveStore.save();
  return true;
}

/** One action can finish several letters, but a letter can never pay the original chest again. */
export function advanceLetters(event:Event, notify:(id:string,path:Path)=>void) {
  const active=saveStore.data.story.decisions;
  if (!active) return;
  for (const id of Object.keys(active)) {
    const d=active[id], path=letters[id]?.options?.[d.pick];
    if (path?.event!==event || d.progress>=path.target) continue;
    if (++d.progress===path.target) {
      saveStore.save();
      notify(id,path);
    } else saveStore.saveSoon();
  }
}
