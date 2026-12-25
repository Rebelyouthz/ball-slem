import { diveGoal } from './Letters';
import { awardStunt } from './Stunts';
import { feel } from './Moves';
import { sfx } from '../../audio/AudioEngine';
import { H } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { rpg } from '../../rpg/Progression';
import { bitePercent, catchPlasma } from '../../slimeware/Implants';
import { slimeware } from '../../slimeware/SlimewareSystem';
import type { Enemy } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { softness } from './Ammo';
import { killEnemy } from './Enemies';

export interface Dentures {
  room:GameSimulation['side'];
  target:Enemy;
  x:number; y:number; angle:number; age:number;
  bittenAt?:number;
  power:number; refund:number;
}

const prey = (e:Enemy) => !e.dead && !e.isHoloDummy && e.type!=='gripen' && e.y>=0 && e.y<=H;

/** Called by the golden rope release. The teeth have their own trajectory, separate from Vex. */
export function flingTeeth(sim:GameSimulation) {
  if (sim.stats.sw.wetwareKind!=='chatter' || sim.gear.jaw || sim.home || sim.race || sim.isDailyRun) return;
  const p=sim.player;
  let target:Enemy|undefined, range=320;
  for (const e of sim.enemies) {
    if (!prey(e)) continue;
    const d=Math.hypot(e.x-p.x,e.y-p.y);
    if (d<=range) { target=e; range=d; }
  }
  if (!target) return;
  const mk=slimeware.getLevel('wet_chatter');
  sim.gear.jaw={room:sim.side,target,x:p.x+(sim.side?.gone??0),y:p.y+sim.travel,
    angle:Math.atan2(target.y-p.y,target.x-p.x),age:0,
    power:sim.stats.stompDmg*bitePercent(mk)/100,refund:catchPlasma(mk)};
  sim.tricks.flight.dentures=true;
  sfx.playTear(p.x);
}

/** Store world coordinates so neither the shaft nor side-room scrolling drags the jaws. */
export function updateTeeth(sim:GameSimulation,dt:number) {
  const jaw=sim.gear.jaw;
  if (!jaw) return;
  const e=jaw.target, returning=jaw.bittenAt!==undefined;
  if (jaw.room!==sim.side || (!returning && (!prey(e) || !sim.enemies.includes(e)))) {
    sim.gear.jaw=undefined;
    return;
  }
  const x=jaw.x-(sim.side?.gone??0), y=jaw.y-sim.travel;
  jaw.age+=dt;
  const leg=jaw.age-(jaw.bittenAt??0);
  if (leg>(returning ? .92 : .6)) {
    fx.spawnParticles(x,y,8,'#ff7c92',115,3,300);
    sim.gear.jaw=undefined;
    return;
  }
  if (returning && leg<.10) return; // Hold the bite for a few frames.
  const goal=returning?sim.player:e;
  const dx=goal.x-x,dy=goal.y-y,d=Math.hypot(dx,dy);
  const step=Math.min(d,dt*(returning?740:890));
  jaw.angle=Math.atan2(dy,dx);
  jaw.x+=step*Math.cos(jaw.angle);
  jaw.y+=step*Math.sin(jaw.angle);
  if (d-step>goal.r+12) return;
  if (returning) {
    sim.gear.jaw=undefined;
    if (sim.tricks.flight.dentures && !sim.player.onGround) {
      awardStunt(sim,'grin',goal.x,goal.y);
      feel(sim,'cheeky',.52);
    }
    diveGoal(sim,'chatter');
    const before=rpg.plasma;
    rpg.addPlasma(jaw.refund);
    const gain=Math.round(rpg.plasma-before);
    if (gain>0) fx.spawnText(goal.x,goal.y-46,tr`+${gain} plasma`,'#9bffcb',16);
    fx.spawnParticles(goal.x,goal.y,8,'#94ffba',145,3,330);
    sfx.playSquish(1.42,.16,goal.x);
    return;
  }
  jaw.bittenAt=jaw.age;
  e.hp-=jaw.power*softness(e);
  e.hurtTimer=.17;
  sfx.playChomp(e.x);
  fx.spawnParticles(e.x,e.y,13,'#fe8390',214,3,385);
  fx.spawnShockwave(e.x,e.y,'#ffdf87',44,.18);
  if (e.hp<=0) killEnemy(sim,e,false);
}
