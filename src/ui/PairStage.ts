import { interestCoin } from '../rendering/Interest';
import { bankCue } from '../rendering/world/ShotArt';
import { toothFairy } from '../rendering/Fairy';
import { artUrl } from '../assets/artFiles';
import { sfx } from '../audio/AudioEngine';
import { W } from '../core/Constants';
import { drawGlow } from '../rendering/GlowSprites';
import { drawToll, glob, pearl, shark, stitch, tendon } from '../rendering/PairFx';
import { SlimeActor } from '../rendering/SlimeActor';
import { drawStamp } from '../rendering/world/WorldArt';
import { pairs } from '../rpg/CardPairs';

const clamp=(t:number)=>Math.min(1,Math.max(0,t));
const tau=2*Math.PI;
const floor=123;
const impact=2.24;

/** A single reusable stage outside the simulation. No pickups, damage or profile writes. */
export class PairStage {
  private canvas=document.createElement('canvas');
  private c=this.canvas.getContext('2d')!;
  private vex=new SlimeActor();
  private pair:typeof pairs[number]=pairs[0];
  private time=0;
  private calm=matchMedia('(prefers-reduced-motion: reduce)');
  constructor(){
    const el=this.canvas;
    el.width=720;el.height=300;
    el.className='pair-stage';
    el.setAttribute('aria-hidden','true');
    el.style.setProperty('--mine',`url("${artUrl('zone-mine')}")`);
    this.c.scale(2,2);
  }

  mount(root:HTMLElement){
    root.querySelector(`[data-pair="${this.pair.id}"] .pair-actions`)?.before(this.canvas);
  }

  play(root:HTMLElement,id:string){
    const pair=pairs.find(p=>p.id===id);
    if(!pair)return;
    this.pair=pair;
    this.mount(root);
    this.vex.sync();
    this.vex.settle();
    this.vex.lookAt(160,-18);
    this.vex.feel('focus',1.3);
    this.time=this.calm.matches ? (id==='toll'?1.26:id==='stitch'?1.96:id==='snap'?2.08:1.88) : 0;
    this.vex.update(0);
    this.draw();
    sfx.playUiMove();
  }

  update(dt:number){
    if(this.time>=3.35 || this.calm.matches || !this.canvas.isConnected)return;
    if(!this.canvas.closest('details')?.open){this.time=3.35;return;}
    const before=this.time;
    const step=Math.min(.05,dt);
    const t=this.time+=step;
    const at=(s:number)=>before<s && t>=s;
    const id=this.pair.id;
    if(id==='toll' && (at(.38)||at(.63)||at(.88)))sfx.playGem();
    if(at(.8)){
      this.vex.poke(4);
      if(id==='rain'||id==='fairy')sfx.playSquish(.8);
      if(id==='snap')sfx.playRune(7);
      if(id==='stitch')sfx.playPulse();
      if(id==='shark')sfx.playTear(W/2);
      if(id==='interest')sfx.playJump(1.18);
    }
    if(at(1.42)){
      if(id==='interest') {
        sfx.playArmorClang();
        sfx.playGem();
      } else if(id==='toll'||id==='stitch')sfx.playArmorClang();
      else if(id==='snap')sfx.playDash();
      else sfx.playSquish(1.28);
      this.vex.feel(id==='stitch'?'phew':'evil',1.1);
      this.vex.poke(3.5);
    }
    if(at(impact)){
      if(id==='fairy')sfx.playGem();
      else if(id==='shark')sfx.playChomp(W/2);
      else sfx.playSquish(.89);
      this.vex.feel(id==='toll'?'rich':'cheeky',1.45);
    }
    this.vex.update(step);
    this.draw();
  }

  private draw(){
    const c=this.c,t=this.time,id=this.pair.id;
    const jump = clamp((t - .8) / 1.47);
    const x=id==='interest'?47+118*jump:id==='rain'?164:id==='snap'?84+80*clamp((t-1.42)/.26):id==='toll'?52+65*clamp((t-.18)/.56):87;
    const y=floor-(id==='interest'?44*4*jump*(1-jump):id==='rain'||id==='fairy'?79*(1-clamp(t/.78)**3):0);
    const targetX=id==='rain'?270:304;
    const body={x,y:y-26,r:26};
    c.save();
    c.clearRect(0,0,360,150);
    c.lineCap='round';
    drawStamp(c,'pl_mine',231,82,floor+15);
    drawStamp(c,'pl_mine',211,283,floor+14);
    c.fillStyle='#061223a6';c.beginPath();c.ellipse(x,floor,30,5,0,0,tau);c.fill();
    if(id!=='fairy')this.target(targetX,t-impact);
    else if(t<impact) {
      const out=clamp((t-.8)/.62), back=clamp((t-1.42)/(impact-1.42));
      const bx=targetX+(x-targetX)*back*back,by=101-19*Math.sin(Math.PI*back);
      drawStamp(c,'cur_gold',24,bx,by);
      if(t>=.8) toothFairy(c,x+(bx-x)*out,by-23-46*Math.sin(out*Math.PI),t,out===1?-1:1,out===1);
    }
    if(id==='interest') this.interest(t, x, y, targetX);
    if(id==='rain'){
      for(const start of [.78,1.22]){
        const a=t-start;
        if(a>=0 && a<.55){
          c.strokeStyle=start===.78?'#ffc458':'#beff62';c.globalAlpha=1-a/.55;
          c.lineWidth=4;c.beginPath();c.ellipse(x,floor,14+235*a,5+18*a,0,0,tau);c.stroke();c.globalAlpha=1;
        }
      }
      const u=clamp((t-1.22)/(impact-1.22));
      if(t>=1.22)for(const d of [-1,0,1]){
        const h=d?70:96;
        pearl(c,{angle:0,age:Math.max(0,t-impact),vx:d*103,vy:(2*u-1)*h*4},x+106*d*u,floor-4*h*u*(1-u),u===1);
      }
    }
    if(id==='toll'){
      for(let i=0;i<3;i++){
        const f=clamp((t-.13-i*.25)/.25);
        if(f<1)drawStamp(c,'cur_gold',19, x+(76+i*40)*(1-f),94-26*Math.sin(Math.PI*f));
      }
      drawToll(c,body,t,t<1.42?Math.max(0,Math.min(3,Math.floor((t-.38)*4)+1)):0);
    }
    if(id==='stitch'||id==='toll'){
      const hit=t>=1.42;
      const u=clamp((t-1.42)/(impact-1.42));
      const b=hit?x+38+(targetX-x-38)*u:targetX-(targetX-x-38)*clamp((t-.42));
      if(t>.42 && t<impact){
        const color=hit?'#ffe386':'#ff3967';
        drawGlow(c,color,b,92,27,.88);
        c.strokeStyle=color;c.lineWidth=6;c.beginPath();c.moveTo(b+(hit?-18:18),92);c.lineTo(b,92);c.stroke();
        c.fillStyle='#fff9ea';c.beginPath();c.arc(b,92,4,0,tau);c.fill();
      }
      if(id==='stitch')stitch(c,body,t,{stitched:hit,comebackUntil:5,mendAt:1.42});
    }
    if(id==='shark'){
      const f=clamp(t/.8);
      if(f<1){
        c.strokeStyle='#48f2de';c.lineWidth=4;c.beginPath();c.moveTo(x,99);c.lineTo(232,0);c.stroke();
        drawStamp(c,'cur_gold',23,x+96*(1-f),99-65*(1-f));
      }else if(t<impact){
        const a=clamp((t-1.42)/(impact-1.42));
        c.save();c.translate(x+57+146*a,91-42*Math.sin(Math.PI*a));c.scale(1.27,1.27);
        shark(c,t,-.55*Math.cos(a*Math.PI),a>0);c.restore();
      }
    }
    if(id==='snap' && t<.8){
      c.strokeStyle='#ffe365';c.lineWidth=5;c.beginPath();c.moveTo(x,95);c.lineTo(150,-4);c.stroke();
    }
    this.vex.draw(c,x,y,1.14);
    if(id==='snap' && t>=.8 && t<impact){
      const f=clamp((t-1.68)/(impact-1.68));
      c.save();
      const arc=Math.sin(Math.PI*f);
      c.translate(55+235*f,t<1.42?64+31*clamp((t-1.22)/.2):95-50*arc);
      if(f>0)c.rotate(-.53*Math.cos(Math.PI*f));
      if(f===0 && t>=1.42)tendon(c,x-55,(t-1.42)/.26);
      else if(f>0){c.save();c.scale(-1,1);tendon(c,72,.88);c.restore();}
      glob(c,f>0?1:0);
      c.restore();
    }
    c.restore();
  }

  /** The wall kick, parry signal, then a single central shot flanked by the two coins. */
  private interest(t:number, x:number, y:number, target:number) {
    const c=this.c;
    c.save();
    c.translate(18,76);
    c.rotate(Math.PI/2);
    drawStamp(c,'pl_mine',143,0,0);
    c.restore();
    const stretch=clamp((t-.8)/.39);
    if(stretch<1){
      for(const sign of [-1,1]){
        c.lineWidth=7-5*stretch;
        c.strokeStyle='#63eabb';
        c.beginPath();
        c.moveTo(24,93+sign*7);
        c.quadraticCurveTo(26,100+sign*7,x-12,y-27+sign*6);
        c.stroke();
      }
    }
    if(t<.48 || t>=impact)return;
    const returned=t>=1.42;
    const u=clamp((t-1.42)/(impact-1.42));
    const bx=returned ? 145+(target-145)*u : target-(target-145)*clamp((t-.48)/.94);
    const by=61+32*(returned?u:(bx-145)/(target-145));
    const color=returned?'#ffdf6e':'#ff3967';
    drawGlow(c,color,bx,by,24,.82);
    c.strokeStyle=color;c.lineWidth=6;
    c.beginPath();c.moveTo(bx+(returned?-12:12),by+(returned?-2.4:2.4));c.lineTo(bx,by);c.stroke();
    c.fillStyle='#fffaee';c.beginPath();c.arc(bx,by,3.8,0,tau);c.fill();
    if(!returned && t>=1.06)bankCue(c,bx,by,9,t);
    if(returned)for(const side of [-1,1]){
      const angle=Math.atan2(32,target-145)+side*.27;
      const distance=u*148;
      c.save();
      c.translate(145+distance*Math.cos(angle),61+distance*Math.sin(angle));
      c.scale(1.2,1.2);
      interestCoin(c,angle,t);
      c.restore();
    }
  }

  private target(x:number,age:number){
    const c=this.c;
    const a=Math.max(0,age);
    const wobble=Math.sin(18*a)*Math.exp(-a*3.1);
    c.save();c.translate(x,floor);c.rotate(.92*wobble);
    c.fillStyle='#9f7041';c.fillRect(-6,-32,12,32);
    c.translate(0,-32);
    c.scale(1-.24*wobble,1+.13*wobble);
    for(const [r,color] of [[27,'#0e1624'],[24,'#ed9e3b'],[21,'#78391c'],[18,'#ffefe0'],[13,'#c13736'],[8,'#ffdfaa']] as const){
      c.fillStyle=color;c.beginPath();c.arc(0,0,r,0,tau);c.fill();
    }
    if(age>=0){
      c.lineWidth=4;c.strokeStyle='#290e26';
      for(const d of [-1,1]){
        c.beginPath();c.moveTo(-9,9*d);c.lineTo(9,-9*d);c.stroke();
      }
    }
    c.restore();
    if(age<0 || age>.72)return;
    c.save();c.fillStyle=this.pair.color;c.globalAlpha=1-clamp(age/.72)**3;
    for(let i=0;i<14;i++){
      const d=i*2.39,r=18+(80+i%5*38)*age;
      c.beginPath();c.arc(x+Math.cos(d)*r,floor-33+Math.sin(d)*r-66*age+179*age*age,2+i%4,0,tau);c.fill();
    }
    c.restore();
  }
}
