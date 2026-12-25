import {lang,tr} from '../i18n';
import { INTRO,STORY,type Line } from '../rpg/catalog/Story';
import type { StorySave } from '../rpg/Story';
import { timings } from './Timings';

// Append new recordings at the end. IDs are shared across languages, timing is local to each take.
export const scenes = [
  { title:tr`Välkommen till Randen`, lines:INTRO, unlocked:()=>true },
  ...STORY.slice(0,2).flatMap((step,i)=>[
    { title:step.title, lines:step.found, unlocked:(d:StorySave)=>d.step>i },
    { title:i?tr`Tillbaka vid ässjan`:tr`En arm kort`, lines:step.home, unlocked:(d:StorySave)=>d.told.includes(step.id) },
    { title:i?tr`Slipstenen`:tr`Första stygnet`, lines:step.built!, unlocked:(d:StorySave)=>d.told.includes(step.id+'+') },
  ])
];
const recordings = scenes.flatMap(s=>s.lines);
export function recording(line:Line) {
  const index=recordings.findIndex(([who,text])=>line[0]===who && line[1]===text);
  if(index<0)return null;
  return {name:`talk${index}` as const,marks:timings[lang][index]};
}
