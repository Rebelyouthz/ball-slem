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
function little(c:Ctx,x:number,y:number,flat:boolean,face?:'saw'|'pancake'|'pop') {
  c.save();
  c.translate(x,y);
  c.scale(1,face==='pancake'?.45:flat?.58:1);
  dot(c,0,0,13,'#085650');dot(c,0,-1,11,'#41e48f');
  for(const s of [-1,1]) {
    dot(c,s*4,-3,3.8,'#fff');dot(c,s*4,-2,2,'#18262f');
  }
  dot(c,0,5,face==='pop'?5:2,'#2b3639');
  if(face==='saw'){
    c.lineWidth=2;c.strokeStyle='#183d37';c.beginPath();c.moveTo(-14,-4);c.lineTo(13,2);c.stroke();
    c.fillStyle='#e6fff6';for(let i=-2;i<=2;i++)c.fillRect(i*4,-1+i,2,3);
  }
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
    c.fillStyle='#543f2b';c.fillRect(pole-4,floor-156,8,156);
    c.fillStyle='#b88b4c';c.fillRect(pole-3,floor-154,2,152);
    c.fillRect(pole-30,floor-156,38,5);
    const x=pole-26, y=floor-141;
    const jar=pole+37;
    const aim=light.pick?jar:Math.min(pole,Math.max(pole-220,sim.player.x));
    const g=c.createLinearGradient(0,y,0,floor);
    g.addColorStop(0,'rgba(255,215,119,.44)');g.addColorStop(1,'rgba(255,226,138,0)');
    c.fillStyle=g;c.beginPath();c.moveTo(x,y);c.lineTo(aim-50,floor);c.lineTo(aim+50,floor);c.fill();
    bulb(c,x,y,'#ffd267',t*3);
    if(stage?.lamp) drawGlow(c,'#ffea9d',aim,floor-12,96,.49,34);
    if(light.pick) {
      c.fillStyle='#84e7ec50';c.strokeStyle='#9cc6c6';c.lineWidth=2;
      c.beginPath();c.roundRect(jar-19,floor-56,38,55,9);c.fill();c.stroke();
      c.fillStyle='#cf8c57';c.fillRect(jar-16,floor-58,32,5);
      little(c,jar,floor-14-(sim.player.onGround?0:19),sim.player.onGround,stage?.lamp?stage.lastFace:undefined);
    }
  }
  const guest=chosen('tale_lift');
  if (guest?.complete && guest.pick===0) {
    const x=h.left+LIFT_X, y=floor-26+Math.sin(4*t)*3;
    little(c,x,y,false);
    c.fillStyle='#202e68';c.fillRect(x-11,y-15,22,6);
    c.fillStyle='#edbf5c';c.fillRect(x-13,y-10,26,2);
  }
  const echo=chosen('tale_echo');
  if (echo?.complete) {
    c.save();c.translate(h.left+2366,floor-174);c.rotate(Math.sin(2*t)*.16);
    c.fillStyle='#a47651';c.fillRect(-1,0,2,35);
    if (echo.pick) {
      c.fillStyle='#926dd9';c.fillRect(-22,35,44,55);c.fillStyle='#f0daff';
      for(let j=40;j<90;j+=13)c.fillRect(-22,j,44,3);
    } else {
      c.fillStyle='#99542a';c.fillRect(-10,35,22,29);c.fillRect(-10,59,38,13);
      c.fillStyle='#33222e';c.fillRect(-10,70,38,5);c.fillStyle='#ffbd48';c.fillRect(-11,34,24,5);
    }
    c.restore();
  }
  const party=chosen('tale_party'), weight=chosen('tale_weight');
  if (party?.complete || weight?.complete || stage?.job==='tale_party') {
    for (const o of HOUSES) {
      const x=h.left+o.x;
      if (x < -200 || x>W+200 || !saveStore.getBuildingLevel(o.id)) continue;
      const y=floor-o.size*.62;
      if (weight?.complete) drawGlow(c,weight.pick?'#ffc763':'#54caff',x,y,117,.28+.15*Math.sin(t*5));
      if (stage?.job==='tale_party' ? !stage.lit?.includes(o.id) : !party?.complete) continue;
      c.strokeStyle='#261e25';c.lineWidth=3;
      c.beginPath();c.moveTo(x-135,y);c.quadraticCurveTo(x,y+72,x+135,y);c.stroke();
      for (let i=-4;i<=4;i++) bulb(c,x+i*30,y+44-36*(i/4.5)**2,['#ffbd50','#63ffbc','#ff618a','#c8abff'][i+4&3],t*4+i);
    }
  }
  c.restore();
}
