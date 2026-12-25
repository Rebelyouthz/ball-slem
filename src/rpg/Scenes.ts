import { tr } from '../i18n';
import { chosen } from './Letters';
import { saveStore } from './SaveStore';

export const scenes = {
  tale_receipt: {
    title:tr`Gripens kvitto`, color:'#ffce71',
    tips:[tr`Använd linan vid den gröna lådan. Fiska upp Kaelens paket först, sedan Novas.`,tr`Börja med Nova till höger. Använd linan på den gröna lådan och gå tillbaka för Kaelens paket.`],
  },
  tale_parcel: {
    title:tr`Returfrakt`, color:'#ff9d87',
    tips:[tr`Kroka lådan med linan. Ta med den hem till kliniken.`,tr`Fiska upp lådan med linan och lämna den till Nova i Randen.`],
  },
  tale_lift: {
    title:tr`Sista skiftet`, color:'#c3fe8a',
    tips:[tr`Haka loss Vex lilla kollega med linan. Hissen behöver en värd.`,tr`Fånga den lilla klicken med linan. Den börjar sitt första postpass i Randen.`],
  },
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
export const sceneIds = Object.keys(scenes) as Scene[];
export const directorGoal = 3;
export const sceneFinished = (id:Scene) => saveStore.data.story.stage?.finished?.[id] === true;
export const scenesPlayed = () => sceneIds.filter(sceneFinished).length;

export interface StageBooking {
  next?:Scene;
  job?:import('../game/home/Festival').VillageJob;
  lit?:import('./Settlement').BuildingId[];
  bulb?:boolean;
  lamp?:boolean;
  encore?:string;
  lastFace?:import('./LastLooks').LookId;
  parcel?:0|1;
  delivered?:0|1;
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
  if (id==='tale_parcel' && story.stage.delivered===undefined) story.stage.parcel=path.pick;
  delete story.stage.next;
  saveStore.save();
  return path.reply;
}
