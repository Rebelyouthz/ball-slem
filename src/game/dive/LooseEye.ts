import type { GameSimulation } from '../GameSimulation';

type Runner = Pick<GameSimulation['player'],'x'|'y'|'r'>;
export type Snapshot = 'catch' | 'swallow' | 'return';
export type EyeCue = 'bounce' | 'gulp' | 'spit' | Snapshot | null;

/** A short scene on the first shelf. World coordinates until the eye reaches Vex. */
export class LooseEye {
  ring: number;
  x: number;
  y: number;
  vx = 110;
  vy = -370;
  age = 0;
  bounces = 0;
  phase: 'air'|'home'|'mouth'|'spit' = 'air';
  elapsed = 0;
  result: Snapshot = 'return';
  private fromX=0;
  private fromY=0;

  constructor(p: Runner, public floor: number) {
    this.x = p.x + 8;
    this.y = p.y - 6;
    this.ring = p.x + 58;
  }

  reshape(across:(x:number)=>number,lower:number,k:number) {
    this.ring=across(this.ring);
    this.x=across(this.x);
    this.fromX=across(this.fromX);
    this.vx*=k;
    this.y+=lower;
    this.fromY+=lower;
    this.floor+=lower;
  }

  update(p: Runner, dt: number, scroll: number): EyeCue {
    this.floor -= scroll;
    this.y -= scroll;
    this.age += dt;
    this.elapsed += dt;
    if (this.phase === 'air') {
      this.x += this.vx * dt;
      this.vy += 970 * dt;
      this.y += this.vy * dt;
      const gap = Math.hypot(p.x-this.x,p.y-this.y);
      // A low roll through the wreath and a jumping catch use only normal movement.
      const wreath = Math.abs(p.x-this.ring)<16 && Math.abs(p.y-this.floor+24)<29;
      const caught = this.age>.115 && p.y<this.floor-46 && gap<p.r+18;
      if (caught || wreath || p.y>this.floor+45 || this.age>1.55) {
        this.returnToVex(wreath?'swallow':caught?'catch':'return');
      } else if (this.y>=this.floor-10) {
        this.y=this.floor-10;
        this.vy *= -.62;
        this.vx = Math.max(-180,Math.min(180,(p.x-this.x)*1.32));
        if (++this.bounces===2) this.returnToVex('return');
        return 'bounce';
      }
      return null;
    }
    const t=this.elapsed;
    if (this.phase==='home') {
      const k=Math.min(1,t/(this.result==='catch'?.09:.21));
      const mouth=this.result==='swallow';
      this.fromY-=scroll;
      this.x=this.fromX+(p.x+(mouth?0:8)-this.fromX)*k;
      this.y=this.fromY+(p.y+(mouth?8:-6)-this.fromY)*k-50*k*(1-k);
      if(k<1)return null;
      if(!mouth)return this.result;
      this.phase='mouth';
      this.elapsed=0;
      return 'gulp';
    }
    if(this.phase==='mouth'){
      this.x=p.x;
      this.y=p.y+8;
      if(t<.23)return null;
      this.phase='spit';
      this.elapsed=0;
      return 'spit';
    }
    const k=Math.min(1,t/.42);
    this.x=p.x+8*k+19*Math.sin(Math.PI*k);
    this.y=p.y+8-14*k-226*k*(1-k);
    return k>=1?'swallow':null;
  }

  private returnToVex(result:Snapshot) {
    this.phase='home';
    this.result=result;
    this.elapsed=0;
    this.fromX=this.x;
    this.fromY=this.y;
  }
}
