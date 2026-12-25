import { sfx } from '../../audio/AudioEngine';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { saveStore } from '../../rpg/SaveStore';
import { radio } from '../../rpg/Story';
import type { GameSimulation } from '../GameSimulation';
import { LINE_REACH } from '../Swing';
import type { SceneRun } from './Scene';
import type { Tunnel } from './Tunnel';

export const deliveries = [2125,2620] as const;
export const shipping = (s:SceneRun)=>s.id==='tale_receipt'||s.id==='tale_parcel'||s.id==='tale_lift';
export const stops = (s:SceneRun)=>s.id==='tale_receipt'?[476,1070]:[693];
export function trolley(s:SceneRun,i:number) {
  const phase=s.clock*1.6+i*2.35;
  const rail=stops(s)[i]+135*Math.sin(phase);
  const a=Math.sin(phase-.48)*.3;
  return {rail,x:rail+125*Math.sin(a),y:-313+125*Math.cos(a)+14*Math.sin(phase*2),a};
}

/** The hook follows the same point the player sees lit up on the moving trolley. */
export function catchable(sim:GameSimulation,t:Tunnel) {
  const s=t.scene;
  if (!s || !shipping(s) || s.done || s.haul) return;
  const order=s.id==='tale_receipt' && s.pick?[1,0]:[0,1];
  const index=order[s.hits.length];
  if (index===undefined || index>=stops(s).length) return;
  const box=trolley(s,index);
  const x=box.x-t.gone,y=box.y+t.floor;
  const d=Math.hypot(x-sim.player.x,y-sim.player.y);
  return d<=LINE_REACH*sim.stats.perks.reach && y<sim.player.y-22?{x,y,index}:undefined;
}

export function startHaul(sim:GameSimulation) {
  const t=sim.side;
  if(!t?.scene) return false;
  const point=catchable(sim,t);
  if (!point) return false;
  t.scene.haul={index:point.index,start:t.scene.clock,x:point.x+t.gone,y:point.y-t.floor};
  sfx.playStick(point.x);
  return true;
}

export function pullCargo(sim:GameSimulation,t:Tunnel) {
  const s=t.scene!;
  if(!s.haul || s.clock-s.haul.start<.42) return false;
  s.hits.push(s.haul.index);
  delete s.haul;
  const p=sim.player;
  fx.spawnParticles(p.x,p.y-24,12,'#ffb960',175,3,300);
  sfx.playChest('rattle');
  p.mood='wow';p.moodTimer=.8;
  if(s.hits.length<stops(s).length) {
    radio('kaelen',s.pick?tr`Nu är det min tur. Jag hänger till vänster.`:tr`Nova hänger till höger. Hon sa att det var lugnt. Lådan skrek.`);
    return false;
  }
  return true;
}

export function deliver(sim:GameSimulation,worldX:number) {
  const stage=saveStore.data.story.stage;
  if (!sim.home || stage?.parcel===undefined || !sim.player.onGround) return;
  const route=stage.parcel;
  if(Math.abs(worldX-deliveries[route])>86)return;
  delete stage.parcel;
  stage.delivered=route;
  sim.home.parcelAt=sim.home.awake;
  sim.home.parcelFrom={x:worldX-sim.player.facing*44,y:sim.player.y-sim.home.floor-32};
  saveStore.save();
  sfx.playChest('open');
  fx.spawnParticles(sim.player.x,sim.player.y-30,26,'#ffcf68',150,5,320);
  return route?tr`Det står ÖMTÅLIGT på den. Det stod det på dig också. Vi lär oss.`:tr`Paketets puls är fin. Jag skriver ut en mindre kartong.`;
}
