import { tr } from '../i18n';
import { chosen } from './Letters';
import { saveStore } from './SaveStore';

export const scenes = {
  tale_echo: {
    title:tr`Spraks eko`, color:'#74deff',
    tips:[tr`Hoppa och landa på de två isplattorna.`, tr`Stå stilla på den stora isplattan tills isen tror att du är död.`],
  },
  tale_weight: {
    title:tr`Byns tyngd`, color:'#ffc170',
    tips:[tr`Landa på alla tre rötterna för att bädda in hammaren.`, tr`Slå an tre toner genom att landa på var och en av de tre rötterna.`],
  },
  tale_answer: {
    title:tr`Två svar`, color:'#ff86b1',
    tips:[tr`Hoppa när den gröna ringen når hjärtat. Nova svarar på nästa slag.`,tr`Låt Nova börja. Hoppa på nästa gröna slag. Svara två gånger.`],
  },
} as const;
export type Scene = keyof typeof scenes;
export interface StageBooking {
  next?:Scene;
  finished?:Partial<Record<Scene,boolean>>;
}
export function isScene(id:string): id is Scene {
  return Object.prototype.hasOwnProperty.call(scenes,id);
}

export function bookScene(id:Scene) {
  if (!isScene(id) || !chosen(id)) return;
  const story=saveStore.data.story;
  const stage=story.stage??={};
  stage.next=stage.next===id?undefined:id;
  if (story.cinema) delete story.cinema.queue;
  saveStore.save();
}

export function bookedScene() {
  const next=saveStore.data.story.stage?.next;
  return next && isScene(next) && chosen(next) ? next : undefined;
}

/** Playing a scene is another way to answer a letter. Its original reward stays claimed. */
export function completeScene(id:Scene, pick:number) {
  const path=chosen(id);
  const story=saveStore.data.story;
  if (!path || path.pick!==pick || story.stage?.next!==id) return;
  story.decisions![id].progress=path.target;
  (story.stage.finished??={})[id]=true;
  delete story.stage.next;
  saveStore.save();
  return path.reply;
}
