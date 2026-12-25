import { sfx } from '../../audio/AudioEngine';
import { discoverBuild } from './WildBuilds';
import { awardStunt } from './Stunts';
import { H, SHAFT_L, SHAFT_R } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import { slimeware } from '../../slimeware/SlimewareSystem';
import type { Enemy } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { killEnemy } from './Enemies';
import { throwUp } from './HeadBounce';
import { feel } from './Moves';

interface Bolt { x:number; y:number; vx:number; vy:number; age:number; power:number }
const inside=(x:number)=>Math.max(SHAFT_L+12,Math.min(SHAFT_R-12,x));
function hurt(sim:GameSimulation,e:Enemy,power:number) {
  e.hp-=power;
  e.hurtTimer=.17;
  fx.spawnShockwave(e.x,e.y,'#84ffe4',47);
  if(e.hp<=0)killEnemy(sim,e,false);
}

export const strideTime = .16;
export const deliveryTime = 4 * strideTime;
export const deliveryX = (x:number, side:number, elapsed = 0) => inside(x + side * 260 * (deliveryTime - elapsed));

export class Chains {
  babysitter = false;
  muteUntil = 0;
  acidHeld = false;
  runner?: {x:number;y:number;side:number;age:number;room:GameSimulation['side']};
  blade?: Bolt & {hit:Set<Enemy>;back:boolean};
  armed = false;
  shot?: {angle:number; power:number};
  ghost?: Bolt;

  bounce(sim:GameSimulation) {
    const p=sim.player;
    if (p.mitosisTimer<=0 || p.nova || p.onGround || !this.babysitter || p.vy<70 ||
        Math.abs(p.x-p.cloneX)>p.r*1.7 || p.cloneY-p.y<12 || p.cloneY-p.y>p.r*2.15 ||
        !rpg.hasSkill('e6') || sim.stats.sw.wetwareKind!=='mitosis') return;
    discoverBuild(sim, 'custody');
    this.babysitter=false;
    this.muteUntil=sim.time+1;
    p.cloneVy=310;
    p.meteorSlamActive=false;
    throwUp(sim,sim.stats.jumpVel);
    feel(sim,'cheeky',.5);
    fx.spawnShockwave(p.cloneX,p.cloneY,'#96fedd',64);
    fx.spawnText(p.cloneX,p.cloneY+40,tr`Vårdnadstvist`,'#dca1ff',18);
  }

  arm() {
    this.armed=saveStore.data.selectedClass==='chronozero' && rpg.hasRelic('rel_chrono_re') && rpg.hasSkill('k8');
  }
  dash(sim:GameSimulation) {
    if (!this.armed || !this.shot || this.ghost) return;
    this.armed=false;
    const {x,y}=sim.player, {angle,power}=this.shot;
    discoverBuild(sim, 'future');
    this.ghost={x,y,vx:Math.cos(angle)*800,vy:Math.sin(angle)*800,age:-.7,power:power*.45};
    fx.spawnText(x,y-38,tr`Lånad framtid`,'#cfb9ff',17);
  }
  throwBlade(sim:GameSimulation) {
    if (this.blade || saveStore.data.selectedClass!=='volt9' || slimeware.equipped.weapon!=='wpn_orbitalsaw' || !rpg.hasSkill('k6')) return;
    const {x,y,vx,vy}=sim.player;
    const scale=770/Math.max(1,Math.hypot(vx,vy));
    discoverBuild(sim, 'dentist');
    this.blade={x,y,vx:vx*scale,vy:vy*scale,age:0,power:sim.stats.weaponDmg*.7,hit:new Set(),back:false};
    feel(sim,'scared',.8);
    fx.spawnText(x,y-38,tr`Tandläkarskräck`,'#ffb44c',17);
  }
  deliver(sim:GameSimulation) {
    const {x,y,facing}=sim.player;
    discoverBuild(sim, 'organs');
    this.runner={x,y,side:facing||1,age:0,room:sim.side};
    sfx.playTear(x);
    this.acidHeld=false;
    fx.spawnText(x,y+49,tr`Organ på avbetalning`,'#c7ff77',16);
  }
  update(sim:GameSimulation,dt:number) {
    this.bounce(sim);
    const p=sim.player,b=this.blade,r=this.runner,g=this.ghost;
    if (b) {
      b.age+=dt;
      b.y-=sim.scrolled;
      if (b.age>=.4 && !b.back) {b.back=true;b.hit.clear()}
      if (b.back) {
        const k=Math.min(1,dt/Math.max(dt,.8-b.age+dt));
        b.x+=(p.x-b.x)*k;b.y+=(p.y-b.y)*k;
      } else {
        b.x=inside(b.x+b.vx*dt);
        b.y=Math.max(68,b.y+b.vy*dt);
      }
      for(const e of sim.enemies) {
        if(e.dead||b.hit.has(e)||Math.hypot(e.x-b.x,e.y-b.y)>e.r+16) continue;
        if (b.back && !b.hit.size && !e.isHoloDummy) {
          const stunt = awardStunt(sim, 'blade', e.x, e.y);
          if (stunt) fx.spawnText(e.x, e.y - 36, stunt.name, stunt.color, 18);
        }
        b.hit.add(e);
        hurt(sim,e,b.power);
      }
      if(b.age>=.8)this.blade=undefined;
    }
    if (g) {
      g.age+=dt; g.y-=sim.scrolled;
      if (g.age>=0) {
        g.x+=g.vx*dt;g.y+=g.vy*dt;
        const target=sim.enemies.find(e=>!e.dead&&Math.hypot(e.x-g.x,e.y-g.y)<e.r+9);
        if(target) { hurt(sim,target,g.power);this.ghost=undefined; }
        else if(g.age>.95 || g.x!==inside(g.x) || g.y>H || g.y<0) {
          sim.comboTimer=Math.max(0,sim.comboTimer-1);
          this.ghost=undefined;
        }
      }
    }
    if (r) {
      if (r.room !== sim.side) { this.runner=undefined; return; }
      const prev = r.age;
      r.age = Math.min(deliveryTime, prev + dt);
      r.y -= sim.scrolled;
      r.x = inside(r.x + (r.age-prev)*r.side*260);
      const step = Math.floor(r.age/strideTime);
      if (step > Math.floor(prev/strideTime)) {
        fx.spawnParticles(r.x, r.y+19, 4, '#aaff45', 84, 2.4, 310);
        sfx.playSquish(.96 + step * .14, .105, r.x);
      }
      if (r.age>=deliveryTime) {
        sfx.playExplosion(r.x, false);
        this.runner=undefined;
        fx.spawnShockwave(r.x,r.y,'#b3ff4f',115);
        fx.spawnGibs(r.x,r.y,14,'#deff65','#87db37');
        for(const e of sim.enemies) if(!e.dead && Math.hypot(r.x-e.x,r.y-e.y)<115)hurt(sim,e,18);
      }
    }
  }
}
