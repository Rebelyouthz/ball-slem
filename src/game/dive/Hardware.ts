import { sfx } from '../../audio/AudioEngine';
import { awardStunt } from './Stunts';
import { discoverBuild } from './WildBuilds';
import type { Dentures } from './Chatterbox';
import { fx } from '../../core/ParticlePool';
import { bus } from '../../core/EventBus';
import { tr } from '../../i18n';
import { rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import { slimeware } from '../../slimeware/SlimewareSystem';
import type { Enemy } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { safeTarget } from './Mutations';

export class Hardware {
  jaw?: Dentures;
  heads = new Set<Enemy>();
  carriedHeads = 0;
  get totalHeads() { return this.heads.size + this.carriedHeads; }
  released = false;
  landed = false;
  urnLeft = 0;
  get urn() { return this.urnLeft>0 }
  priest?: { x:number; y:number; age:number; side:number; room:GameSimulation['side'] };
  tickUrn(dt:number, sim?:GameSimulation) {
    const before = this.urnLeft;
    this.urnLeft=Math.max(0,this.urnLeft-dt);
    if (this.urnLeft<1e-8) this.urnLeft=0;
    if (sim && before>1 && this.urnLeft<=1 && this.urn) sfx.playRune(-4,sim.player.x,.82);
    if (this.priest) {
      this.priest.y -= sim?.scrolled ?? 0;
      if ((sim && sim.side!==this.priest.room) || (this.priest.age+=dt)>.58) this.priest=undefined;
    }
  }
  spill(sim:GameSimulation,x:number,y:number,boss=false,contact=boss) {
    if (!this.urn) return 0;
    discoverBuild(sim, 'will');
    const stunt = contact && this.urnLeft <= 1+1e-8 ? awardStunt(sim,'rites',x,y) : undefined;
    this.urnLeft=0;
    this.priest={x,y,age:0,side:-(sim.player.facing||1),room:sim.side};
    sfx.playSquish(.61,.23,x);
    fx.spawnText(x,y-65,stunt?.name ?? tr`Sista viljan`,stunt?.color ?? '#ff7784',20);
    fx.spawnParticles(x,y,24,'#c6fb44',330,4,490);
    return boss ? 9 : 18;
  }
  stitchAt = 0;
  cushion = -1;
  wind = 0;
  pull = 0;
  teeth = -1;
  shots = 0;
  /** Until when the parachute of the stock is open. */
  chuteUntil = -1;
  mark?: {enemy:Enemy; until:number};

  stunt(sim:GameSimulation, action:'land'|'rope'|Enemy) {
    if (sim.home || sim.isDailyRun || sim.race || sim.checkpointPhase==='lab_intro' || slimeware.hasBlueprint('wet_eulogy')) return;
    if (action==='land') this.landed=true;
    else if (action==='rope') this.released=true;
    else if (!action.isHoloDummy && this.totalHeads<3) this.heads.add(action);
    if (!this.landed || !this.released || this.totalHeads!==3) return;
    slimeware.blueprints.add('wet_eulogy');
    rpg.runBlueprintsFound.push(slimeware.getImplant('wet_eulogy').name);
    saveStore.save();
    bus.emit('slimeware:updated',undefined);
    fx.spawnText(sim.player.x,sim.player.y-70,tr`Ritning · Gravtal`,'#ff7784',22);
  }
  release(sim:GameSimulation) {
    if (slimeware.equipped.optics!=='opt_stalk') return;
    let best=410;
    this.mark=undefined;
    for (const e of sim.enemies) {
      if (e.type==='drone' || e.type==='thorn' || e.type==='gripen' || e.y<sim.player.y-50 || !safeTarget(sim,e)) continue;
      const d=Math.hypot(e.x-sim.player.x,e.y-sim.player.y);
      if (d>=best) continue;
      this.mark={enemy:e,until:sim.time+.7};
      best=d;
    }
  }
  windLine(sim:GameSimulation,dt:number) {
    const p=sim.player;
    if (this.wind===0 && slimeware.equipped.thrusters==='thr_winch' && p.lineLength>95 && rpg.usePlasma(9)) {
      this.pull=p.lineLength*.2;
      this.wind=.35;
    }
    if (this.wind<=0) return;
    const take=this.pull*Math.min(this.wind,dt)/.35;
    p.lineLength=Math.max(65,p.lineLength-take);
    p.lineTarget=Math.max(65,p.lineTarget-take);
    this.wind=this.wind<=dt?-1:this.wind-dt;
  }
  bank(sim:GameSimulation,amount:number,down:boolean) {
    if (!down || this.urn || slimeware.equipped.wetware!=='wet_eulogy' || amount<53) return amount;
    this.urnLeft=6;
    sfx.playRune(2,sim.player.x,.65);
    fx.spawnText(sim.player.x,sim.player.y-54,tr`Syran sparad`,'#bdf664',16);
    return amount-18;
  }
  wallDamage(now:number,fall:boolean,sliding:boolean) {
    if (fall && now<=this.cushion) {
      this.cushion=-1;
      return .65;
    }
    if (!fall && sliding && slimeware.equipped.membrane==='mem_panic') this.cushion=now+4;
    return 1;
  }
}
