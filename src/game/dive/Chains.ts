import { sfx } from '../../audio/AudioEngine';
import { discoverBuild } from './WildBuilds';
import { awardStunt, eligible } from './Stunts';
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

export const echoDelay = .7;
export const echoRange = 240;
const echoSpeed = 800;

export const strideTime = .16;
export const deliveryTime = 4 * strideTime;
export const deliveryX = (x:number, side:number, elapsed = 0) => inside(x + side * 260 * (deliveryTime - elapsed));

export class Chains {
  bill?: {x:number; y:number; side:number; age:number; paid:number; room:GameSimulation['side']};
  babysitter = false;
  muteUntil = 0;
  acidHeld = false;
  runner?: {x:number;y:number;side:number;age:number;room:GameSimulation['side']};
  blade?: Bolt & {
    hit:Set<Enemy>; back:boolean; room:GameSimulation['side']; credited:boolean;
    tail:{x:number;y:number}[]; crestX:number; crestY:number;
  };
  armed = false;
  shot?: {angle:number; power:number};
  ghost?: Bolt & {room: GameSimulation['side']; travelled: number};

  bounce(sim:GameSimulation) {
    const p=sim.player;
    if (p.mitosisTimer<=0 || p.nova || p.onGround || !this.babysitter || p.vy<70 ||
        Math.abs(p.x-p.cloneX)>p.r*1.7 || p.cloneY-p.y<12 || p.cloneY-p.y>p.r*2.15 ||
        !rpg.hasSkill('e6') || sim.stats.sw.wetwareKind!=='mitosis') return;
    discoverBuild(sim, 'custody');
    this.babysitter=false;
    this.muteUntil=sim.time+1;
    if (eligible(sim)) {
      const side = p.cloneX > SHAFT_R - 145 ? -1 : p.cloneX < SHAFT_L + 145 ? 1 : (p.facing || 1);
      this.bill={x:p.cloneX+side*25,y:p.cloneY-26,side,age:0,paid:0,room:sim.side};
      sfx.playSquish(.8,.21,p.cloneX);
      sfx.react('wince',p.cloneX);
      fx.spawnParticles(p.cloneX,p.cloneY-7,10,'#98ffe6',193,3,480);
    }
    p.cloneVy=310;
    p.meteorSlamActive=false;
    throwUp(sim,sim.stats.jumpVel);
    feel(sim,'cheeky',.5);
    fx.spawnShockwave(p.cloneX,p.cloneY,'#96fedd',64);
    fx.spawnText(p.cloneX,p.cloneY+102,tr`Vårdnadstvist`,'#dca1ff',18);
  }

  arm(sim?: GameSimulation) {
    this.armed=saveStore.data.selectedClass==='chronozero' && rpg.hasRelic('rel_chrono_re') && rpg.hasSkill('k8');
    if (sim && this.armed && this.shot && eligible(sim)) {
      sfx.playRune(1, sim.player.x, .6);
    }
  }
  dash(sim:GameSimulation) {
    if (!this.armed || !this.shot || this.ghost) return;
    this.armed=false;
    const {x,y}=sim.player, {angle,power}=this.shot;
    discoverBuild(sim, 'future');
    this.ghost={x,y,vx:Math.cos(angle)*echoSpeed,vy:Math.sin(angle)*echoSpeed,
      age:-echoDelay,power:power*.45,room:sim.side,travelled:0};
    fx.spawnText(x,y-38,tr`Lånad framtid`,'#cfb9ff',17);
  }
  throwBlade(sim:GameSimulation) {
    if (this.blade || saveStore.data.selectedClass!=='volt9' || slimeware.equipped.weapon!=='wpn_orbitalsaw' || !rpg.hasSkill('k6')) return;
    const {x,y,vx,vy}=sim.player;
    const scale=770/Math.max(1,Math.hypot(vx,vy));
    discoverBuild(sim, 'dentist');
    this.blade={x,y,vx:vx*scale,vy:vy*scale,age:0,power:sim.stats.weaponDmg*.7,hit:new Set(),back:false,
      room:sim.side,credited:false,tail:[],crestX:x,crestY:y};
    if (eligible(sim)) sfx.playGearBite(x);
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
  // The aim belongs to the saved shot. Crossing the delay boundary consumes
  // only the remaining fraction of this step, even at low frame rates.
  private advanceEcho(sim: GameSimulation, g: NonNullable<Chains['ghost']>, dt: number) {
    if (g.room !== sim.side) { this.ghost=undefined; return; }
    g.y -= sim.scrolled;
    const before = g.age;
    g.age += dt;
    if (g.age < -1e-9) return;
    if (before < 0) {
      g.age = Math.max(0, g.age);
      sfx.playRune(6,g.x,.72);
      fx.spawnShockwave(g.x,g.y,'#e1caff',42);
    }
    const dx = g.vx/echoSpeed, dy = g.vy/echoSpeed;
    const step = echoSpeed * Math.min(dt, g.age);
    // Sweep the shot against each expanded target and take the first contact.
    let first = step, victim: Enemy | undefined;
    for (const e of sim.enemies) {
      if (e.dead) continue;
      const x = e.x-g.x, y = e.y-g.y;
      const along = x*dx + y*dy;
      const offset = x*dy - y*dx;
      const overlap = (e.r+9)**2 - offset**2;
      if (overlap < 0) continue;
      const chord = Math.sqrt(overlap);
      const entry = Math.max(0,along-chord);
      if (along + chord < 0 || entry > first) continue;
      first = entry; victim = e;
    }
    g.x += dx*first; g.y += dy*first; g.travelled += first;
    if (victim) {
      this.ghost=undefined;
      hurt(sim,victim,g.power);
      fx.spawnParticles(g.x,g.y,9,'#dab8ff',155,3,200);
      sfx.playSquish(1.38,.14,g.x);
      if (!victim.isHoloDummy && g.travelled >= echoRange) {
        const stunt = awardStunt(sim,'late',g.x,g.y);
        if (stunt) fx.spawnText(g.x,g.y-38,stunt.name,stunt.color,18);
      }
    } else if (g.age>.95 || g.x!==inside(g.x) || g.y>H || g.y<0) {
      this.ghost=undefined;
      const loss=Math.min(1,Math.max(0,sim.comboTimer));
      sim.comboTimer-=loss;
      const {x,y}=sim.player;
      fx.spawnText(x,y-48,loss>=.05 ? tr`Miss · −${loss.toFixed(1)} s kombo` : tr`Eko missade`,'#e0b2f6',15);
      sfx.playRune(-5,x,.38);
    }
  }

  private passBill(sim:GameSimulation,dt:number) {
    const bill = this.bill;
    if (!bill) return;
    const p = sim.player;
    if (bill.room !== sim.side || sim.burst || !eligible(sim)) { this.bill = undefined; return; }
    bill.y -= sim.scrolled;
    if (bill.paid > 0) {
      bill.paid -= dt;
      if (bill.paid <= 0) this.bill = undefined;
      return;
    }
    const before = bill.age;
    bill.age += dt;
    if (p.onGround || bill.age >= 1.65) { this.bill = undefined; return; }
    if (bill.age < .22) {
      if (p.mitosisTimer>0) {
        bill.x=p.cloneX+bill.side*25;
        bill.y=p.cloneY-26;
      }
      return;
    }
    if (before < .22) sfx.playTear(bill.x);
    // Initial kick, then air drag and a fluttering descent.
    const t = bill.age-.22;
    const step = Math.min(t,dt);
    bill.x = inside(bill.x + bill.side * (268*Math.exp(-3.2*t)+34*Math.sin(13*t))*step);
    bill.y += (115-500*Math.exp(-3.4*t))*step;
    if (t < .08 || Math.hypot(p.x-bill.x,p.y-bill.y)>p.r+15) return;
    bill.paid = .48;
    const stunt = awardStunt(sim,'sitter',bill.x,bill.y);
    if (stunt) {
      sfx.playCoin(1,1.14);
      feel(sim,'phew',.5);
      fx.spawnText(bill.x,bill.y-48,stunt.name,stunt.color,17);
    }
  }

  private advanceBlade(sim:GameSimulation,b:NonNullable<Chains['blade']>,dt:number) {
    if (b.room!==sim.side) { this.blade=undefined; return; }
    const p=sim.player;
    b.y-=sim.scrolled;
    b.crestY-=sim.scrolled;
    for (const point of b.tail) point.y-=sim.scrolled;
    b.tail.push({x:b.x,y:b.y});
    if (b.tail.length>10) b.tail.shift();
    const until=Math.min(.8,b.age+dt);
    // Split at the turnaround so targets on the tip get one contact on each leg.
    while (b.age<until) {
      const fromX=b.x, fromY=b.y;
      if (!b.back && b.age>=.4) {
        b.back=true;
        b.hit.clear();
        b.crestX=b.x;
        b.crestY=b.y;
        sfx.playSwoosh(1,b.x);
        fx.spawnParticles(b.x,b.y,8,'#ffb44c',130,2.4,260);
      }
      if (!b.back) {
        const step=Math.min(.4,until)-b.age;
        b.x=inside(b.x+b.vx*step);
        b.y=Math.max(68,b.y+b.vy*step);
        b.age=Math.min(.4,until);
      } else {
        const u=(until-.4)/.4;
        const bend=4*u*(1-u)*.068;
        const dx=p.x-b.crestX, dy=p.y-b.crestY;
        b.x=inside(b.crestX+dx*u-dy*bend);
        b.y=Math.max(68,b.crestY+dy*u+dx*bend);
        b.age=until;
      }
      const dx=b.x-fromX, dy=b.y-fromY;
      for (const e of sim.enemies) {
        if (e.dead || b.hit.has(e)) continue;
        const along=((e.x-fromX)*dx+(e.y-fromY)*dy)/(dx*dx+dy*dy || 1);
        const t=Math.max(0,Math.min(1,along));
        if (Math.hypot(e.x-fromX-dx*t,e.y-fromY-dy*t)>e.r+16) continue;
        if (b.back && !b.credited && !e.isHoloDummy) {
          b.credited=true;
          const stunt=awardStunt(sim,'blade',e.x,e.y);
          if (stunt) fx.spawnText(e.x,e.y-36,stunt.name,stunt.color,18);
        }
        b.hit.add(e);
        hurt(sim,e,b.power);
        sfx.playTear(e.x);
        fx.spawnParticles(e.x,e.y,8,b.back?'#ffc463':'#65ffdd',180,2.4,290);
      }
    }
    if (b.age>=.8) {
      this.blade=undefined;
      if (!sim.burst && p.hurtAnim<=0) feel(sim,'phew',.5);
      sfx.playChomp(p.x);
      fx.spawnShockwave(p.x,p.y,'#ffdf95',35,.16);
    }
  }

  update(sim:GameSimulation,dt:number) {
    this.passBill(sim,dt);
    this.bounce(sim);
    const p=sim.player,b=this.blade,r=this.runner,g=this.ghost;
    if (b && eligible(sim)) this.advanceBlade(sim,b,dt);
    else if (b) {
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
    if (g && eligible(sim)) this.advanceEcho(sim,g,dt);
    else if (g) {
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
