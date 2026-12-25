import { GRAVITY, HOP_SPEED } from './Gravity';
import { throwLine, stepSwing, letGo, perfectWindow } from './Swing';
import { nearestIncoming } from './Parry';
import type { Projectile } from './dive/Types';

const FRAME=1/120;
export const BAT={x:410,y:206};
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

  constructor(readonly combo:boolean, readonly slow:boolean) {}

  get gold() { return this.active && perfectWindow(this.p,0); }
  get incoming() {
    return this.active && this.block==='waiting' ? nearestIncoming(this.shots,this.p.x,this.p.y) : undefined;
  }
  get success() { return this.release==='perfect' && (!this.combo || this.block==='sent'); }
  get flight() { return this.time-this.releasedAt; }
  get stamp() { return this.time-this.landedAt; }

  start() {
    if(this.active || this.release)return;
    const p=this.p;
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
    if(!this.active)return;
    const perfect=letGo(this.p,HOP_SPEED,300);
    this.release=perfect?'perfect':this.opened?'late':'early';
    this.active=false;
    this.releasedAt=this.time;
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

  private tick(){
    if(this.flight>1)return;
    this.time+=FRAME;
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
