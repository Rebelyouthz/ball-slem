import { shipping } from '../../game/side/Freight';
import { paintFreight } from './FreightArt';
import type { GameSimulation } from '../../game/GameSimulation';
import { W } from '../../core/Constants';
import { BEAT, NEAR, myBeat, type SceneRun } from '../../game/side/Scene';
import type { Tunnel } from '../../game/side/Tunnel';
import { tr } from '../../i18n';
import { scenes } from '../../rpg/Scenes';
import { drawGlow } from '../GlowSprites';
import { WORLD_FONT } from './WorldArt';

type Pen=CanvasRenderingContext2D;
const {sin,PI}=Math;

function line(c:Pen,color:string,w:number,points:number[]) {
  c.beginPath(); c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.strokeStyle=color; c.lineWidth=w; c.stroke();
}

function caption(c:Pen,text:string,y:number,color:string,size=24){
  c.font=`900 ${size}px ${WORLD_FONT}`;
  c.lineWidth=7; c.strokeStyle='#071225'; c.fillStyle=color;
  c.textAlign='center'; c.strokeText(text,0,y); c.fillText(text,0,y);
}

function plates(c:Pen,s:SceneRun,offset:number) {
  const ice=s.id==='tale_echo', nap=ice && s.pick;
  for(const [i,x] of s.pads.entries()){
    if (x-offset < -205 || x-offset>W+205) continue;
    const on=s.hits.includes(i), color=on?'#76ffbd':scenes[s.id].color;
    const w=nap?130:88;
    c.save();c.translate(x-offset,0);
    drawGlow(c,color,0,-12,167,on?.6:.32,104);
    const g=c.createLinearGradient(0,-95,0,9);
    g.addColorStop(0,color+'00');g.addColorStop(1,color+'7f');
    c.fillStyle=g;c.fillRect(-w,-95,2*w,96);
    if(ice){
      for(let j=-5;j<=5;j++){
        const a=j*w/5, b=24+sin(j*3.9+i)*14;
        c.fillStyle='#387da5';c.beginPath();c.moveTo(a-12,7);c.lineTo(a+4,b);c.lineTo(a+11,7);c.fill();
        line(c,'#a5efff',2,[a-10,6,a+4,b-4]);
      }
    } else {
      for (const dir of [-1,1]){
        for (let j=0;j<3;j++){
          c.beginPath();c.moveTo(dir*(j*21),6);
          c.bezierCurveTo(dir*40,65+j*20,dir*(120-j*35),15,dir*(136-j*35),105);
          c.strokeStyle='#462538';c.lineWidth=14-j*3;c.stroke();
          c.strokeStyle=on?'#98ffd0':'#b07540';c.lineWidth=4-j;c.stroke();
        }
      }
      const elapsed=s.clock-s.struck[i];
      const lift=elapsed<.32?1-(elapsed/.32)**2:.22*Math.abs(sin((elapsed-.32)*15))*Math.exp(-5*(elapsed-.32));
      const y=on?-35-190*lift:-225+sin(2*s.clock+i)*6;
      line(c,'#151921',10,[0,-337,0,y]);line(c,'#cc9855',3,[0,-337,0,y]);
      const metal=c.createLinearGradient(-34,0,34,0);
      metal.addColorStop(0,'#553c36');metal.addColorStop(.4,'#e1ac66');metal.addColorStop(1,'#674845');
      c.fillStyle=metal;c.beginPath();c.roundRect(-41,y-27,82,52,9);c.fill();
      c.strokeStyle='#2e2430';c.lineWidth=5;c.stroke();
      caption(c,''+(i+1),y+9,color);
    }
    c.fillStyle='#092033';c.beginPath();c.roundRect(-w-5,-7,w*2+10,23,7);c.fill();
    line(c,color,6,[-w,-3,w,-3]);
    for(let k=-2;k<=2;k++)line(c,color,2,[k*w*.36-6,9,k*w*.36+6,9]);
    if(nap){
      caption(c,on?'Z z z':tr`Stå stilla`,-114+sin(3*s.clock)*3,color);
      c.fillStyle='#131b36';c.fillRect(-78,-89,156,9);
      c.fillStyle=color;c.fillRect(-78,-89,156*Math.min(1,s.still/1.6),9);
    } else if(!on) {
      const y=-80+sin(s.clock*4)*6;
      line(c,'#112535',14,[-17,y,0,y+14,17,y]);
      line(c,color,7,[-17,y,0,y+14,17,y]);
    } else if (ice) caption(c,'✓',-60,color,34);
    if (s.done && ice) {
      // The ice spits out a boot or tucks Vex in.
      const k=Math.min(1,(s.clock-s.finishedAt)/.9);
      if (nap) {
        c.fillStyle='#885abd';c.beginPath();c.roundRect(-123,0,246,-22*k,8);c.fill();
        line(c,'#eeccff',5,[-114,-19*k,114,-19*k]);
      } else if (s.hits.at(-1)===i) {
        c.translate(64*k,-15-151*4*k*(1-k));
        c.rotate(k*PI*2);
        c.fillStyle='#ac592a';c.beginPath();c.roundRect(-17,-44,27,42,4);c.roundRect(-17,-18,48,21,6);c.fill();
        line(c,'#ffb444',6,[-17,-42,10,-42]);line(c,'#241427',5,[-18,2,31,2]);
      }
    }
    c.restore();
  }
}

function callAndResponse(c:Pen,s:SceneRun) {
  const phase=s.clock/BEAT, beat=Math.max(0,Math.floor(phase-NEAR/BEAT));
  const target=beat+1, mine=myBeat(s,target);
  const k=Math.max(0,Math.min(1,target-phase));
  const color=mine?'#68ffbc':'#e6adff';
  const hit=s.hits.includes(target);
  c.save();
  c.translate(W/2,-175);
  drawGlow(c,color,0,0,154,.4);
  c.fillStyle='#0b162dde';c.beginPath();c.roundRect(-182,-97,364,182,32);c.fill();
  c.strokeStyle=color;c.lineWidth=2;c.stroke();
  for(const side of [-1,1]){
    line(c,color,3,[side*174,8,side*139,8,side*127,0,side*116,25,side*97,-17,side*84,8,side*65,8]);
    c.fillStyle=s.hits.length>(side===-1?0:1)?'#83ffbd':'#353f63';
    c.beginPath();c.arc(side*16,65,8,0,2*PI);c.fill();
  }
  caption(c,s.done?'Vex + Nova':mine?tr`Vex · hoppa`:'Nova',-62,color);
  c.translate(0,2);
  for(const r of [36,36+Math.max(0,k-NEAR/BEAT)*32]){
    c.beginPath();c.arc(0,0,r,0,2*PI);c.lineWidth=r===36?3:5;
    c.strokeStyle=r===36?color:color+'ba';c.stroke();
  }
  const scale=1+.22*Math.exp(-10*(phase%1));
  c.scale(scale,scale);
  c.fillStyle=hit?'#fff':color;
  c.beginPath();c.moveTo(0,21);c.bezierCurveTo(-43,-9,-14,-32,0,-14);c.bezierCurveTo(14,-32,43,-9,0,21);c.fill();
  c.restore();
}

export function paintScene(c:Pen,t:Tunnel,sim:GameSimulation) {
  const s=t.scene!;
  c.save();c.translate(0,t.floor); c.lineCap=c.lineJoin='round';
  if(shipping(s)) {
    paintFreight(c,t,sim);
    c.restore();
    return;
  }
  if(s.id==='tale_answer')callAndResponse(c,s);
  else plates(c,s,t.gone);
  if(s.id!=='tale_answer'){
    c.translate(W/2,0);
    caption(c,s.done?tr`Klart · utgång →`:s.id==='tale_echo'&&s.pick?tr`Spela död`:tr`Landa på plattorna · ${s.hits.length}/${s.pads.length}`,-284,scenes[s.id].color);
  }
  c.restore();
}
