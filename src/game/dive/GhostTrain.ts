import { diveGoal } from './Letters';
import { sfx } from '../../audio/AudioEngine';
import { H } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import type { Enemy, Lantern } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { softness } from './Ammo';
import { killEnemy } from './Enemies';
import { awardStunt, eligible } from './Stunts';

export const spiritColors=['#78ffdc','#ff94c6','#ffe382'];
export const ghostDamage=65;

type Wisp={x:number;y:number;vx:number;vy:number};
const wisp=(x:number,y:number):Wisp=>({x,y,vx:0,vy:0});

function nextStop(sim:GameSimulation,from:{x:number;y:number},hit:Set<Enemy>,reach:number) {
  let nearest:Enemy|undefined;
  for(const e of sim.enemies) {
    if(e.dead || e.type==='gripen' || e.isHoloDummy || e.y<0 || e.y>H || hit.has(e)) continue;
    const d=Math.hypot(e.x-from.x,e.y-from.y);
    if(d>reach) continue;
    nearest=e;
    reach=d;
  }
  return nearest;
}

/** One train per dive. Passengers follow the body without altering the rope solver. */
export class GhostTrain {
  crew:Wisp[]=[];
  stops=0;
  private hit=new Set<Enemy>();
  private power=0;
  private left=0;
  get running() { return this.left>0; }
  get waiting() { return this.running ? 0 : this.crew.length; }

  restore(sim:GameSimulation, count=0, stops=0) {
    this.stops=Number.isSafeInteger(stops) && stops>=0 ? stops : 0;
    if(!Number.isInteger(count) || count<1 || count>3) return;
    for(let i=0;i<count;i++) this.crew.push(wisp(sim.player.x,sim.player.y));
  }

  board(sim:GameSimulation, lamp:Lantern) {
    if(!eligible(sim) || sim.side || lamp.hook || lamp.spent || this.crew.length>=3) return;
    const x=lamp.ax+Math.sin(lamp.angle)*lamp.len;
    const y=lamp.ay+Math.cos(lamp.angle)*lamp.len;
    diveGoal(sim,'lantern');
    lamp.spent=true;
    const i=this.crew.length;
    this.crew.push(wisp(x,y));
    fx.spawnParticles(x,y,10,spiritColors[i],145,3,200);
    fx.spawnText(x,y-26,i===2 ? tr`Perfekt släpp!` : tr`Spöktåg ${i+1}/3`,spiritColors[i],16);
    sfx.playRune(2+i*3,x,.75);
  }

  depart(sim:GameSimulation) {
    if(this.waiting!==3 || !eligible(sim) || sim.side) return;
    const lead=this.crew[0],p=sim.player;
    if(!nextStop(sim,p,this.hit,420)) return;
    lead.x=p.x; lead.y=p.y;
    this.left=1.65;
    this.power=sim.stats.stompDmg*ghostDamage/100;
    sfx.playSwoosh(.84,p.x);
  }

  private finish() {
    this.crew.length=0;
    this.left=0;
    this.hit.clear();
  }

  update(sim:GameSimulation,dt:number) {
    if(!this.crew.length) return;
    if(sim.side) {
      if(this.running) this.finish();
      else for(const s of this.crew) {s.x=sim.player.x;s.y=sim.player.y;s.vx=s.vy=0;}
      return;
    }
    const p=sim.player;
    for(const s of this.crew) s.y-=sim.scrolled;
    if(this.running) {
      const s=this.crew[0];
      const e=nextStop(sim,s,this.hit,this.hit.size ? 295 : 450);
      this.left-=dt;
      if(!e || this.left<=0) return this.finish();
      const dx=e.x-s.x,dy=e.y-s.y,d=Math.hypot(dx,dy)||1;
      const travel=Math.min(820*dt,d);
      s.x+=travel*dx/d; s.y+=travel*dy/d;
      s.vx=820*dx/d; s.vy=820*dy/d;
      if(d-travel<e.r+14) {
        this.hit.add(e);
        this.stops++;
        const color=spiritColors[this.hit.size-1];
        fx.spawnParticles(e.x,e.y,16,color,195,3.8,380);
        fx.spawnShockwave(e.x,e.y,color,62,.21);
        sfx.playSquish(.8+this.hit.size*.2,.21,e.x);
        if(this.hit.size===1) awardStunt(sim,'train',e.x,e.y);
        e.hp-=this.power*softness(e);
        e.hurtTimer=.17;
        if(e.hp<=0) killEnemy(sim,e,false);
        if(this.hit.size===3) return this.finish();
      }
    }
    for(let i=this.running?1:0;i<this.crew.length;i++) {
      const s=this.crew[i],before=this.crew[i-1]??p;
      const drift=sim.time*4-i*1.6;
      const side=Math.abs(p.vx)>80 ? Math.sign(p.vx) : p.facing||1;
      const dx=before.x-s.x-(this.running?0:side*(i?31:44));
      const dy=before.y-s.y+(this.running?0:(i?1:-31)+Math.sin(drift)*7);
      const drag=Math.exp(-22*dt);
      s.vx=(s.vx+dx*285*dt)*drag;
      s.vy=(s.vy+dy*285*dt)*drag;
      s.x+=s.vx*dt;s.y+=s.vy*dt;
      // Cap the stretch after a dash or a door transition.
      const distance=Math.hypot(s.x-before.x,s.y-before.y), span=i?40:76;
      if(distance>span) {
        s.x=before.x+(s.x-before.x)*span/distance;
        s.y=before.y+(s.y-before.y)*span/distance;
      }
    }
  }
}
