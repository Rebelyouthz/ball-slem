import { tr } from '../i18n';
import { saveStore } from './SaveStore';

export const nightShift=[
  {id:'mint',name:'Mint',lamp:782,mood:'evil',place:tr`Väster om smedjan`,
    lines:[tr`Jag bad om en löneförhöjning. De hängde mig högre.`,tr`Rost gav mig sparken. Jag lyser fortfarande.`]},
  {id:'pip',name:'Pip',lamp:1552,mood:'cheeky',place:tr`Mellan hissen och tanken`,
    lines:[tr`Jag är hissens klocka. Jag skriker när vi är framme.`,tr`Nästa våning är källaren. Alla våningar är källaren.`]},
  {id:'wick',name:'Wick',lamp:2300,mood:'shock',place:tr`Öster om kliniken`,
    lines:[tr`Ingen puls? Perfekt. Du börjar på måndag.`,tr`Jag gav Skarv mitt hjärta. Han gav mig ett kvitto.`]},
] as const;
export type Resident=typeof nightShift[number];
export type Worker=Resident['id'];
export const nightOpen=()=> (saveStore.data.stunts?.train??0)>0;
export const greeted=(id:Worker)=>nightOpen() && saveStore.data.nights?.[id]===true;
export const welcomed=()=>nightShift.filter(r=>greeted(r.id)).length;

export function chooseWorker(id:string) {
  const who=nightShift.find(r=>r.id===id);
  if(!who || welcomed()!==nightShift.length) return;
  const d=saveStore.data;
  d.shadow=d.shadow===who.id ? undefined : who.id;
  saveStore.save();
  return who;
}
export function shadowIndex() {
  const id=saveStore.data.shadow;
  return id && welcomed()===nightShift.length ? nightShift.findIndex(r=>r.id===id) : -1;
}
