import { countGoal } from '../../rpg/Profile';
import { bus } from '../../core/EventBus';
import { sfx } from '../../audio/AudioEngine';
import { chosen } from '../../rpg/Letters';
import { lastLooks, lookEntry, type LookId } from '../../rpg/LastLooks';
import { saveStore } from '../../rpg/SaveStore';
import type { GameSimulation } from '../GameSimulation';
import { CRATE_X } from './Layout';

export interface WindowCue { at:number; face?:LookId }

export function specimenFace():LookId|undefined {
  const d=saveStore.data;
  // Early saves predate the album and only remember the last expression.
  return lookEntry(d.favoriteLook)?.def.id ?? lastLooks.find(l=>l.id===d.story.stage?.lastFace)?.id;
}

export function cueWindow(sim:GameSimulation) {
  const h=sim.home, light=chosen('tale_light');
  if(!h || h.ride || !light || h.awake-(h.cue?.at??-10)<1.15) return;
  const x=h.left+CRATE_X;
  if(Math.abs(x-sim.player.x)>270) return;
  const face=light.pick && light.complete ? specimenFace() : undefined;
  h.cue={at:h.awake,face};
  if(light.complete && countGoal('window'))bus.emit('home:badge',undefined);
  if(light.pick) {
    const look=lastLooks.find(l=>l.id===face);
    if(look) sfx.react(look.mood,x);
    else sfx.playSquish(1.25,.25,x);
  }
}
