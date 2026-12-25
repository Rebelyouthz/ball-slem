import { countGoal } from '../../rpg/Profile';
import { bus } from '../../core/EventBus';
import { sfx } from '../../audio/AudioEngine';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { shadowIndex,greeted,nightOpen,nightShift,welcomed } from '../../rpg/NightShift';
import { saveStore } from '../../rpg/SaveStore';
import type { Lantern } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { LAMPS } from './Layout';

/** Jump below a lamp or hook it. Names and visits belong to the village, never the active run. */
export function greetWorker(sim:GameSimulation,lamp?:Lantern) {
  const h=sim.home;
  if(!h || !nightOpen() || h.ride || h.awake-(h.greeting?.at??-10)<1.15) return;
  const x=lamp ? LAMPS[sim.lanterns.indexOf(lamp)]?.x : sim.player.x-h.left;
  const index=nightShift.findIndex(r=>lamp ? r.lamp===x : Math.abs(x-r.lamp)<85);
  if(index<0) return;
  const worker=nightShift[index];
  const d=saveStore.data;
  const first=!greeted(worker.id);
  if(first) {
    (d.nights??={})[worker.id]=true;
    saveStore.save();
  }
  if(countGoal('night')) bus.emit('home:badge',undefined);
  const done=first && welcomed()===nightShift.length;
  const text=done ? tr`Skiftet är fullt! Välj en följeslagare i Arkivet.` : worker.lines[first?0:1];
  h.greeting={at:h.awake,index,text};
  const light=sim.lanterns[LAMPS.findIndex(l=>l.x===worker.lamp)];
  if(light) {
    light.angVel=.86;
    fx.spawnParticles(light.ax,light.ay+light.len,12,'#fff4ad',124,3,200);
  }
  sfx.react(worker.mood,worker.lamp+h.left);
  if(done) sfx.playSkillUnlock();
}

/** Integrate in village space, so camera motion and a rotation don't pull on the spring. */
export function followWorker(sim:GameSimulation,dt:number) {
  const h=sim.home;
  if(!h) return;
  if(shadowIndex()<0) {h.companion=undefined;return;}
  const p=sim.player;
  const x=p.x-h.left-51*(p.facing||1), y=p.y-h.floor-50+Math.sin(h.awake*4)*6;
  const s=h.companion??={x,y,vx:0,vy:0};
  const drag=Math.exp(-10*dt);
  s.vx=(s.vx+(x-s.x)*65*dt)*drag;
  s.vy=(s.vy+(y-s.y)*65*dt)*drag;
  s.x+=s.vx*dt;s.y+=s.vy*dt;
}
