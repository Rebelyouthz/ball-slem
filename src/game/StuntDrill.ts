import { GRAVITY, HOP_SPEED, FALL_PULL, TOP_SPEED, TOP_PULL, wallImpulse } from './Gravity';
import { throwLine, stepSwing, letGo, perfectWindow } from './Swing';
import { BANK_SECONDS, nearestIncoming } from './Parry';
import type { Projectile } from './dive/Types';

const FRAME=1/120;
// The practice train starts with two passengers. Only the last lamp needs a swing.
export const trainStops=[{x:332,y:208},{x:412,y:126},{x:306,y:59}] as const;
export const BAT={x:410,y:206};
export const WALL={x:56,y:216};
export const BANK_BAT={x:410,y:181};
export const PAD={x:58,y:177};
type Release='early'|'perfect'|'late';
type Block='waiting'|'early'|'sent'|'missed';

/** A short, repeatable shot at the same swing. No campaign state, damage, loot or achievements. */
export class StuntDrill {
  readonly p={...PAD,vx:90,vy:0,grappleX:204,grappleY:116,lineLength:0,lineTarget:0};
  readonly shots:Projectile[]=[];
  time=0;
  active=false;
  release?:Release;
  block:Block='waiting';
  private opened=false;
  private carry=0;
  private landedAt=Infinity;
  sentAt=Infinity;
  private releasedAt=Infinity;

  private origin={...PAD};
  readonly arrivals:number[]=[];

  constructor(readonly combo:boolean, readonly slow:boolean, readonly train=false, readonly bank=false) {
    if (bank) Object.assign(this.p, WALL, { vx: 0 });
  }

  get hits() { return this.arrivals.filter(t=>this.flight>=t).length; }

  // Follow the same path for each passenger with a small delay between them.
  passenger(seconds:number) {
    let prev=this.origin, start=0;
    for(let i=0;i<this.arrivals.length;i++){
      const stop=trainStops[i], end=this.arrivals[i];
      if(seconds<end){
        const t=Math.max(0,(seconds-start)/(end-start));
        return {x:prev.x+(stop.x-prev.x)*t,y:prev.y+(stop.y-prev.y)*t-12*Math.sin(t*Math.PI)};
      }
      prev=stop; start=end;
    }
    return prev;
  }

  get gold() { return !this.bank && this.active && perfectWindow(this.p,0); }
  get incoming() {
    return this.active && this.block==='waiting' ? nearestIncoming(this.shots,this.p.x,this.p.y) : undefined;
  }
  get success() { return this.release==='perfect' && (!this.combo || this.block==='sent'); }
  get flight() { return this.time-this.releasedAt; }
  get stamp() { return this.time-this.landedAt; }

  start() {
    if(this.active || this.release)return;
    const p=this.p;
    if (this.bank) {
      this.active = true;
      wallImpulse(p, -1, HOP_SPEED, 288);
      this.shots.push({ ...BANK_BAT, vx:-500, vy:0, r:6, dmg:0, life:1, kind:'pellet',
        color:'#ff385f', fromPlayer:false, bounces:0 });
      return;
    }
    throwLine(p,p.grappleX,p.grappleY);
    this.active=true;
    if(this.combo)this.shots.push({...BAT,vx:-410,vy:0,r:6,dmg:0,life:1,kind:'pellet',color:'#ff385f',fromPlayer:false,bounces:0});
  }

  parry() {
    if(!this.active || !this.combo || this.block!=='waiting')return;
    const shot=this.incoming;
    if(!shot){
      this.block='early';
      return;
    }
    this.block='sent';
    this.sentAt=this.time;
    shot.vx*=-1.8;
    shot.fromPlayer=true;
    shot.color='#ffdf68';
  }

  letGo() {
    if(!this.active || this.bank)return;
    const perfect=letGo(this.p,HOP_SPEED,300);
    this.release=perfect?'perfect':this.opened?'late':'early';
    this.active=false;
    this.releasedAt=this.time;
    if(this.train && perfect) {
      this.origin={x:this.p.x,y:this.p.y};
      let prev=this.origin, at=0;
      for(const stop of trainStops){
        at+=Math.hypot(stop.x-prev.x,stop.y-prev.y)/690;
        this.arrivals.push(at);
        prev=stop;
      }
    }
    if(this.block!=='sent')this.shots.length=0;
  }

  advance(seconds:number) {
    if(!this.active && !this.release)return;
    const pace=this.active && this.slow ? .25 : 1;
    this.carry+=Math.min(.1,seconds)*pace;
    while(this.carry+1e-10>=FRAME){
      this.carry-=FRAME;
      this.tick();
    }
  }

  private tickBank() {
    const p = this.p;
    if (p.y < 229 || p.vy < 0) {
      const weight = Math.abs(p.vy) < TOP_SPEED ? TOP_PULL : p.vy > 35 ? FALL_PULL : 1;
      p.vy += GRAVITY * weight * FRAME;
      p.x += p.vx * FRAME;
      p.y += p.vy * FRAME;
      if (p.y >= 229) {
        p.y = 229;
        p.vx = p.vy = 0;
      }
    }
    const shot = this.shots[0];
    if (shot) {
      shot.x += shot.vx * FRAME;
      if (shot.fromPlayer && shot.x >= BANK_BAT.x - 12) {
        this.landedAt = this.time;
        this.shots.length = 0;
      } else if (!shot.fromPlayer && shot.x - p.x <= 24) {
        if (this.block === 'waiting') this.block = 'missed';
        this.shots.length = 0;
      }
    }
    if (!this.active) return;
    if (this.block === 'waiting' && (p.y >= 229 || this.time > BANK_SECONDS)) this.block = 'missed';
    if (this.block !== 'waiting') {
      this.active = false;
      this.release = this.block === 'sent' ? 'perfect' : this.block === 'early' ? 'early' : 'late';
      this.releasedAt = this.time;
    }
  }

  private tick(){
    if(this.flight>1)return;
    this.time+=FRAME;
    if(this.bank)return this.tickBank();
    const p=this.p;
    if(this.active)stepSwing(p,FRAME,0);
    else p.vy+=GRAVITY*FRAME;
    p.x+=p.vx*FRAME;
    p.y+=p.vy*FRAME;
    if(this.gold)this.opened=true;
    if(this.active && this.opened && !this.gold)this.letGo();
    const shot=this.shots[0];
    if(!shot)return;
    shot.x+=shot.vx*FRAME;
    if(shot.fromPlayer && shot.x>=BAT.x-12){
      this.landedAt=this.time;
      this.shots.length=0;
    }else if(!shot.fromPlayer && shot.x-p.x<=24){
      if(this.block==='waiting')this.block='missed';
      this.shots.length=0;
    }
  }
}
