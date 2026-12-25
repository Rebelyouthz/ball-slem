import { W } from '../core/Constants';
import { sfx } from '../audio/AudioEngine';
import { dentures } from '../rendering/Chatterbox';
import type { SlimeActor } from '../rendering/SlimeActor';

/** An expendable glass eye on a spring. The clinic demo never touches the current dive. */
export class BitePreview {
  private calm=matchMedia('(prefers-reduced-motion: reduce)');
  private active=false;
  private age=0;
  private audible=false;

  replay():boolean {
    if (!this.active || this.calm.matches) return false;
    this.audible=true;
    this.age=this.rebound=this.velocity=0;
    return true;
  }
  private rebound=0;
  private velocity=0;

  select(on:boolean) {
    if (this.active===on) return;
    this.active=on;
    this.audible=false;
    this.age=this.rebound=this.velocity=0;
  }

  update(dt:number,vex:SlimeActor) {
    if (!this.active || this.calm.matches) return;
    const before=this.age;
    this.age=(before+dt)%3.65;
    if (this.audible && before<.28 && this.age>=.28) sfx.playTear(W/2);
    if (before<.83 && this.age>=.83) {
      if (this.audible) sfx.playChomp(W/2);
      this.velocity=-4.2;
      vex.feel('evil',.39);
    }
    if (before<1.46 && this.age>=1.46) {
      if (this.audible) sfx.playSquish(1.42,.16);
      this.audible=false;
      vex.feel('cheeky',.64);
      vex.poke(2);
    }
    const step=Math.min(.04,dt);
    this.velocity+=(-110*this.rebound-6*this.velocity)*step;
    this.rebound+=this.velocity*step;
    if (this.age<1.46) vex.lookAt(Math.sin(this.age*4)*32,-115);
  }

  draw(c:CanvasRenderingContext2D,x:number,height:number) {
    if (!this.active) return;
    const t=this.calm.matches ? .49 : this.age;
    const size=Math.min(height,395);
    const y=height*.194;
    const k=size/300;
    const angle=this.calm.matches ? 0 : .10*Math.sin(t*4)+this.rebound;
    c.save();
    c.translate(x,0);
    c.rotate(angle);
    const hit=t>=.83 && t<1.15;
    c.strokeStyle='#21313d'; c.lineWidth=5*k;
    c.beginPath(); c.moveTo(0,0); c.lineTo(0,y); c.stroke();
    c.strokeStyle='#a5dce3'; c.lineWidth=1.6*k;
    c.setLineDash([3*k,3*k]); c.stroke(); c.setLineDash([]);
    c.translate(0,y);
    c.scale(k,k);
    if (hit) {
      const spark=(t-.83)/.32;
      for(let i=0;i<9;i++){
        c.rotate(Math.PI*2/9);
        c.fillStyle=i%2?'#fdf99e':'#ffb759';
        c.fillRect(22+spark*18,0,(1-spark)*14,2.4);
      }
    }
    c.scale(1,hit ? .46 : 1);
    const disc=(r:number,color:string|CanvasGradient)=>{
      c.fillStyle=color;
      c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();
    };
    disc(21,'#101521');
    const bronze=c.createLinearGradient(0,-20,0,20);
    bronze.addColorStop(0,'#ffec8c');bronze.addColorStop(.52,'#9b4825');bronze.addColorStop(1,'#ffb239');
    disc(18.5,bronze);disc(15,'#2d1327');
    const glass=c.createRadialGradient(-4,-6,2,0,0,14);
    glass.addColorStop(0,'white');glass.addColorStop(.7,'#fcecca');glass.addColorStop(1,'#b98579');
    disc(13.5,glass);
    c.translate(0,4);disc(9,'#63243a');disc(7,'#f36650');disc(5,'#141222');
    c.translate(3,-4);disc(2.4,'white');
    c.restore();

    if (t<.28 || t>1.46) return;
    const back=t>=.94;
    const u=Math.min(1,back?(1.46-t)/.52:(t-.28)/.55);
    const a=back ? 1-(1-u)*(1-u) : u*(1.34-.34*u);
    const bend=(back?-1:1)*Math.sin(u*Math.PI);
    const jawX=x-Math.sin(angle)*y*a-bend*size*.075-11*k*a;
    const jawY=height*.56+(y-height*.56)*a;
    const scale=k*1.48*Math.min(1,u*4);
    c.save();
    c.translate(jawX,jawY);
    c.rotate(-bend*.53-.12);
    c.scale(scale,scale);
    dentures(c,hit ? .01 : back ? .22 : .8+.19*Math.sin(t*24));
    c.restore();
  }
}
