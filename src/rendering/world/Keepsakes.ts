import { forgeKeepsake } from './WeightArt';
import { echoBoot } from './EchoArt';
import { specimenJar } from './Specimen';
import { specimenFace } from '../../game/home/Window';
import { paintFestival } from './FestivalArt';
import { homeFreight } from './FreightArt';
import { W } from '../../core/Constants';
import type { GameSimulation } from '../../game/GameSimulation';
import type { Home } from '../../game/home/Home';
import { HOUSES, LIFT_X, PIT } from '../../game/home/Layout';
import { chosen } from '../../rpg/Letters';
import { saveStore } from '../../rpg/SaveStore';
import { drawGlow } from '../GlowSprites';

type Ctx=CanvasRenderingContext2D;
function dot(c:Ctx,x:number,y:number,r:number,col:string) {
  c.fillStyle=col;
  c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill();
}
function bulb(c:Ctx,x:number,y:number,col:string,t:number) {
  c.fillStyle='#956037'; c.fillRect(x-4,y-10,8,7);
  drawGlow(c,col,x,y,39, .54+.19*Math.sin(t));
  dot(c,x,y,5,col); dot(c,x-1,y-2,2,'#fff8dd');
}
function little(c:Ctx,x:number,y:number) {
  c.save();
  c.translate(x,y);
  dot(c,0,0,13,'#085650');dot(c,0,-1,11,'#41e48f');
  for(const s of [-1,1]) {
    dot(c,s*4,-3,3.8,'#fff');dot(c,s*4,-2,2,'#18262f');
  }
  dot(c,0,5,2,'#2b3639');
  c.restore();
}

export function keepsakes(c:Ctx,sim:GameSimulation,h:Home,t:number) {
  if (!saveStore.data.story.decisions) return;
  c.save();
  homeFreight(c,sim,h,t);
  paintFestival(c,sim,h,t);
  const stage=saveStore.data.story.stage;
  const floor=h.floor, pole=h.left+PIT.x+PIT.w+25;
  const light=chosen('tale_light');
  if (light && pole>-260 && pole<W+260) {
    const age=h.awake-(h.cue?.at??-10);
    const reach=age<1.15 ? Math.sin(Math.PI*age/1.15) : 0;
    const jar=pole+28, top=floor-260;
    c.fillStyle='#30242b';c.fillRect(pole-5,top,10,260);
    c.fillStyle='#a87645';c.fillRect(pole-3,top,5,258);
    c.fillStyle='#ffe6a3';c.fillRect(pole-3,top,1,258);
    c.fillStyle='#684229';c.fillRect(pole-32,top,light.pick?89:38,9);
    c.fillStyle='#e8a963';c.fillRect(pole-32,top,light.pick?89:38,2);
    dot(c,pole,top+5,3,'#ffecac');
    const x=light.pick?jar:pole-26, y=top+17;
    const aim=light.pick?jar:Math.min(pole,Math.max(pole-280,sim.player.x));
    const end=light.pick?floor-124:floor+(sim.player.y-floor)*reach;
    const g=c.createLinearGradient(0,y,0,end);
    g.addColorStop(0,'rgba(255,215,119,.44)');g.addColorStop(1,'rgba(255,226,138,0)');
    c.fillStyle=g;c.beginPath();c.moveTo(x,y);c.lineTo(aim-50,end);c.lineTo(aim+50,end);c.fill();
    bulb(c,x,y,'#ffd267',t*3);
    if(light.pick) {
      const face=light.complete ? (age<1.15 ? h.cue?.face : specimenFace()) : undefined;
      specimenJar(c,jar,floor-180,face,t,age,sim.player.x-jar);
    } else if(light.complete) {
      drawGlow(c,'#ffea9d',aim,end-12,96,.49,34+reach*46);
      for(let i=0;i<8;i++) {
        const f=(t*.44+i*.125)%1;
        dot(c,x+(aim-x+40*Math.sin(i*9+t))*f,y+(end-y)*f,1.8*Math.sin(f*Math.PI),'#ffdf89');
      }
    }
  }
  const guest=chosen('tale_lift');
  if (guest?.complete && guest.pick===0) {
    const x=h.left+LIFT_X, y=floor-26+Math.sin(4*t)*3;
    little(c,x,y);
    c.fillStyle='#202e68';c.fillRect(x-11,y-15,22,6);
    c.fillStyle='#edbf5c';c.fillRect(x-13,y-10,26,2);
  }
  const echo=chosen('tale_echo');
  if (echo?.complete) {
    c.save();c.translate(h.left+2366,floor-174);c.rotate(Math.sin(2*t)*.16);
    c.fillStyle='#a47651';c.fillRect(-1,0,2,35);
    if (echo.pick) {
      c.fillStyle='#926dd9';c.strokeStyle='#482169';c.lineWidth=3;
      c.beginPath();c.roundRect(-22,35,44,55,5);c.fill();c.stroke();c.clip();
      c.strokeStyle='#f0daff';c.lineWidth=1.5;c.beginPath();
      for(let j=-80;j<=80;j+=15) {
        c.moveTo(j,35);c.lineTo(j+48,90);c.moveTo(j,35);c.lineTo(j-48,90);
      }
      c.stroke();c.fillStyle='#fff4d8';c.fillRect(-22,35,44,6);
    } else {
      c.translate(5,76);c.scale(.75,.75);echoBoot(c,t);
    }
    c.restore();
  }
  const party=chosen('tale_party'), weight=chosen('tale_weight');
  if (party?.complete || weight?.complete || stage?.job==='tale_party') {
    for (const o of HOUSES) {
      const x=h.left+o.x;
      if (x < -200 || x>W+200 || !saveStore.getBuildingLevel(o.id)) continue;
      const y=floor-o.size*.62;
      if (weight?.complete) {
        drawGlow(c,weight.pick?'#ffc763':'#54caff',x,y,117,.28+.15*Math.sin(t*(weight.pick?5:3)));
        if(o.id==='forge') {
          c.save();c.strokeStyle='#e7ae6a';c.lineWidth=2;
          c.beginPath();c.moveTo(x-118,y+30);c.lineTo(x-118,y+79);c.stroke();
          forgeKeepsake(c,x-118,y+90,weight.pick,t);
          c.restore();
        }
      }
      if (stage?.job==='tale_party' ? !stage.lit?.includes(o.id) : !party?.complete) continue;
      c.strokeStyle='#261e25';c.lineWidth=3;
      c.beginPath();c.moveTo(x-135,y);c.quadraticCurveTo(x,y+72,x+135,y);c.stroke();
      for (let i=-4;i<=4;i++) bulb(c,x+i*30,y+44-36*(i/4.5)**2,['#ffbd50','#63ffbc','#ff618a','#c8abff'][i+4&3],t*4+i);
    }
  }
  c.restore();
}
