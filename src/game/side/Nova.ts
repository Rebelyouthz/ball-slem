import { fx } from '../../core/ParticlePool';
import { sfx } from '../../audio/AudioEngine';
import { tr } from '../../i18n';
import { finishFilm } from '../../rpg/Nova';
import { radio } from '../../rpg/Story';
import type { GameSimulation } from '../GameSimulation';
import type { Tunnel } from './Tunnel';

export const ledges=[[420,65],[625,130],[830,185]] as const;
export const balloon=1090;
export const stop=1290;
export const pendulum=(time:number)=>{
  const angle=.81*Math.sin(time*2.7);
  return {x:820+230*Math.sin(angle),y:230*Math.cos(angle)};
};
export interface Take { perfect:boolean; miss:boolean; done:boolean; swing:boolean }

export function playTake(sim:GameSimulation,t:Tunnel) {
  const {take,door}=t;
  if (!take || take.done || door.film===undefined) return;
  const p=sim.player;
  const x=p.x+t.gone, h=t.floor-p.y-p.r;
  if (door.film===0) {
    if (x>460 && x<1150 && p.onGround && h<15 && !take.miss) {
      take.miss=true;
      p.vy=-540;
      p.onGround=false;
      p.groundPlat=null;
      sfx.playSquish(1.3,.5,p.x);
      radio('nova',tr`Nätet höll. Det gjorde inte byxorna.`);
    }
    if (Math.hypot(x-balloon,h-96)<p.r+52 && p.vy>=0) {
      take.perfect=!take.miss;
      p.vy=-670;
      p.onGround=false;
      p.groundPlat=null;
      fx.spawnParticles(p.x,p.y+22,23,'#ec91ff',320,5,630);
    } else if (x<stop+80) return;
    else take.miss=true;
  } else {
    if (p.grappleActive && x>380 && x<1220) take.swing=true;
    const bob=pendulum(sim.time);
    if (!take.miss && Math.hypot(x-bob.x,p.y-t.roof-bob.y)<p.r+40) {
      take.miss=true;
      p.vx=Math.max(300,p.vx); p.vy=-300;
      fx.spawnParticles(p.x,p.y,16,'#92ffec',190,4,570);
      radio('nova',tr`Titta in i kameran. Med det andra.`);
    }
    if (x<stop-54 || (!p.onGround && x<stop+80)) return;
    if (x>stop+65 || !take.swing) take.miss=true;
  }
  take.done=true;
  finishFilm(door.film,take.perfect,take.miss);
  p.mood=take.miss?'dizzy':take.perfect?'triumph':'goofy';
  p.moodTimer=1.3;
  sfx.playSquish(1.2,.65,p.x);
  fx.spawnText(p.x,p.y-52,tr`Tagning klar!`,'#edafff',22);
  radio('nova',door.film===0?tr`Nu ser det ut som att du kan flyga.`:take.perfect?tr`Snyggt! Kameran var vänd åt fel håll.`:tr`Vi klipper bort skriket. Mitt, alltså.`);
}
