import { tr } from '../i18n';
import { saveStore } from './SaveStore';
import type { SlimeClassId } from './catalog/Species';
import type { Mood } from '../rendering/vex/Face';

export type Route = 0 | 1;
export const scripts = [tr`Visa vägen`, tr`Filma mitt lik`];
export interface Reel {
  route: Route;
  skin: string;
  species: SlimeClassId;
  perfect: boolean;
  miss: boolean;
  poses: Mood[];
}
export interface Cinema {
  queue?: Route;
  films: Partial<Record<Route, Reel>>;
}

export function nextFilm(): Route | undefined {
  const { cinema, decisions }=saveStore.data.story;
  if (cinema?.queue!==undefined) return cinema.queue;
  const route=decisions?.tale_twins?.pick;
  return route!==undefined && !cinema?.films[route] ? route : undefined;
}

export function requestFilm(route:Route) {
  const s=saveStore.data.story;
  if (!s.decisions?.tale_twins || (route!==0 && route!==1)) return;
  if (s.stage) delete s.stage.next;
  (s.cinema??={films:{}}).queue=route;
  saveStore.save();
}

export function finishFilm(route:Route, perfect:boolean, miss:boolean) {
  const d=saveStore.data;
  const cinema=d.story.cinema??={films:{}};
  const poses:Mood[]=['cheeky',miss?'shock':perfect?'triumph':'whee',route===0?'goofy':miss?'dizzy':'evil'];
  cinema.films[route]={route,perfect,miss,skin:d.skin,species:d.selectedClass,poses};
  delete cinema.queue;
  saveStore.save();
}
