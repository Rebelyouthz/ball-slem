import { tr } from '../i18n';
import type { Mood } from '../rendering/vex/Face';
import { saveStore } from './SaveStore';

export const lastLooks = [
  { id:'saw', mood:'wince', tint:'#ffb95a', title:tr`Skivpålägg`,
    lines:[tr`Nu finns du i skivor.`,tr`Sågen vann med en hårsmån. Och resten av dig.`,tr`Skarv behöver en mopp.`] },
  { id:'pancake', mood:'dazed', tint:'#ffcc76', title:tr`Golvplätt`,
    lines:[tr`Ny art upptäckt. Golvplätt.`,tr`Du är tvådimensionell nu.`,tr`Golvet kramade tillbaka.`] },
  { id:'shot', mood:'crosseyed', tint:'#72edff', title:tr`Snabbpiercing`,
    lines:[tr`Du fångade kulan. Med båda kinderna.`,tr`Bra nyheter. Nu har du ett genomgående leende.`,tr`Skarv hittade utgångshålet. Vi letar efter ingången.`] },
  { id:'soup', mood:'sick', tint:'#bfff62', title:tr`Dagens soppa`,
    lines:[tr`Kocken bad om en nypa salt. Du tog i.`,tr`Du är dagens soppa. Soppan vill gå hem.`,tr`Det står på menyn att du räcker till fyra.`] },
  { id:'short', mood:'shock', tint:'#ddb1ff', title:tr`Kortslutning i burken`,
    lines:[tr`Du blinkade till. Sen gjorde hela byn det.`,tr`Hjärtat startade om. På fel sida av rummet.`,tr`Hissen fungerar igen. Tack för din insats.`] },
  { id:'pop', mood:'goofy', tint:'#ff98c2', title:tr`Reservdelar`,
    lines:[tr`Vi har sparat det mesta av dig.`,tr`Organdonation klar. Oklart till vem.`,tr`Begravningen är inställd. Du rör på dig.`] },
] as const satisfies readonly {id:string; mood:Mood; tint:string; title:string; lines:string[]}[];

export type LookId=typeof lastLooks[number]['id'];
export type LookLog=Partial<Record<LookId,{count:number;depth:number}>>;
export type LookResult={id:LookId; count:number; depth:number};

export function lookEntry(id:string|undefined) {
  const def=lastLooks.find(l=>l.id===id);
  if (!def) return;
  const row=saveStore.data.looks?.[def.id];
  if (!row || !Number.isSafeInteger(row.count) || row.count<1 || !Number.isSafeInteger(row.depth) || row.depth<0) return;
  return {def,count:row.count,depth:row.depth,line:def.lines[(row.count-1)%def.lines.length]};
}

/** Only the last hit of a regular dive. Titles and punchlines follow the current language. */
export function recordLook(id:LookId, depth:number):LookResult {
  const data=saveStore.data;
  const before=lookEntry(id);
  const count=(before?.count??0)+1;
  const metres=Math.max(0,Math.floor(depth));
  (data.looks??={})[id]={count,depth:metres};
  return {id,count,depth:metres};
}

export function pinLook(id:string) {
  const found=lookEntry(id);
  if (!found) return;
  const d=saveStore.data;
  d.favoriteLook=d.favoriteLook===id ? undefined : found.def.id;
  saveStore.save();
  return found.def;
}
