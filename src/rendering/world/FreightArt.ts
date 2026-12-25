import { W } from '../../core/Constants';
import type { GameSimulation } from '../../game/GameSimulation';
import type { Home } from '../../game/home/Home';
import { LIFT_X } from '../../game/home/Layout';
import { catchable, deliveries, stops, trolley } from '../../game/side/Freight';
import type { Tunnel } from '../../game/side/Tunnel';
import { tr } from '../../i18n';
import { chosen } from '../../rpg/Letters';
import { saveStore } from '../../rpg/SaveStore';
import { drawGlow } from '../GlowSprites';
import { WORLD_FONT } from './WorldArt';

type Pen=CanvasRenderingContext2D;
const {sin,PI}=Math;
function name(c:Pen,text:string,x:number,y:number,color:string,size=21) {
  c.font=`900 ${size}px ${WORLD_FONT}`;
  c.lineWidth=6;c.lineJoin='round';c.strokeStyle='#101829';c.fillStyle=color;
  c.textAlign='center';c.strokeText(text,x,y);c.fillText(text,x,y);
}

function eye(c:Pen,x:number,y:number,r:number,col:string) {
  c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,2*PI);c.fill();
}
function parcel(c:Pen,x:number,y:number,k:number,tilt:number,person=false) {
  c.save();c.translate(x,y);c.rotate(tilt);c.scale(k,k);
  c.fillStyle='#452232';c.strokeStyle='#321e28';c.lineWidth=5;
  c.beginPath();c.roundRect(-38,-26,76,54,6);c.fill();c.stroke();
  const g=c.createLinearGradient(-7,-27,8,35);
  g.addColorStop(0,'#ffde90');g.addColorStop(.6,'#cb7932');g.addColorStop(1,'#763b27');
  c.fillStyle=g;c.beginPath();c.roundRect(-37,-26,74,50,5);c.fill();
  c.fillStyle='#ab3346';c.fillRect(-6,-26,12,50);
  c.fillStyle='#32142b';c.fillRect(-30,-14,60,24);
  for(const d of [-1,1]){
    eye(c,d*12,-1,10,'#fffce7');eye(c,d*12-1,1,6,'#251636');eye(c,d*12+1,-2,2,'#fff');
  }
  c.fillStyle='#fff0c8';c.fillRect(10,11,22,10);
  c.fillStyle='#8c2330';for(let i=12;i<=28;i+=4)c.fillRect(i,13,2,6);
  if(person) {
    c.fillStyle='#254662';c.fillRect(-27,-27,54,12);c.fillRect(-26,-18,56,6);
    eye(c,0,-22,4,'#ffdd72');
    c.fillStyle='#fff2ca';c.beginPath();c.moveTo(-8,8);c.lineTo(0,20);c.lineTo(8,8);c.fill();
  }
  c.restore();
}

export function paintFreight(c:Pen,t:Tunnel,sim:GameSimulation) {
  const s=t.scene!,box=catchable(sim,t),p=sim.player;
  const pickup=s.id==='tale_lift',positions=stops(s);
  for(const [i,center] of positions.entries()){
    if(center-t.gone < -340 || center-t.gone>W+340)continue;
    const {x,y,rail,a}=trolley(s,i);
    const active=box?.index===i;
    const color=active?'#87ffbf':'#ffb862';
    const caught=s.hits.includes(i), hauling=s.haul?.index===i;
    const px=x-t.gone;
    c.lineWidth=11;c.strokeStyle='#172230';
    c.beginPath();c.moveTo(center-t.gone-165,-315);c.lineTo(center-t.gone+165,-315);c.stroke();
    c.strokeStyle='#b98145';c.lineWidth=3;c.stroke();
    c.strokeStyle='#bc8c5c';c.lineWidth=4;c.beginPath();c.moveTo(rail-t.gone,-313);c.lineTo(px,y-14);c.stroke();
    c.fillStyle='#443441';c.fillRect(rail-t.gone-23,-328,46,23);
    for(const dir of [-1,1])eye(c,rail-t.gone+dir*11,-315,6,'#ffb768');
    if(caught || hauling) {name(c,'✓',px,y,'#85ffb0');continue}
    drawGlow(c,color,px,y,100,active?.73:.37);
    c.strokeStyle=color;c.lineWidth=4;c.beginPath();c.arc(px,y,53+4*sin(5*s.clock),0,2*PI);c.stroke();
    parcel(c,px,y,1,a,pickup);
    const label=pickup?tr`Ny på jobbet`:positions.length===2?(i?'Nova':'Kaelen'):tr`ÖMTÅLIGT`;
    name(c,label,px,y-64,color);
    if(active) name(c,tr`Lina!`,px,y+84,color,26);
  }
  const py=p.y-t.floor;
  if(s.haul){
    const u=Math.min(1,(s.clock-s.haul.start)/.42);
    const x0=s.haul.x-t.gone,y0=s.haul.y;
    const x=x0+(p.x-x0)*u,y=y0+(py-y0)*u-170*u*(1-u);
    c.lineWidth=4;c.strokeStyle='#b1ffed';c.beginPath();c.moveTo(p.x,py);c.lineTo(x,y);c.stroke();
    parcel(c,x,y,1-u*.55,u*PI*2,pickup);
  }
  if(s.hits.length)parcel(c,p.x-p.facing*38,py-33+sin(s.clock*6)*4,.48,-p.facing*.16,pickup);
  if(s.id==='tale_receipt' && s.done && s.clock-s.finishedAt<4) {
    // The four missing seconds play out on a tiny strip of film.
    const age=s.clock-s.finishedAt, x=W/2;
    c.save();c.translate(x,-191);
    c.globalAlpha=Math.min(1,age*8,4-age);
    c.fillStyle='#061019ed';c.beginPath();c.roundRect(-159,-85,318,170,11);c.fill();
    c.fillStyle='#7faeba';
    for(let i=-9;i<=9;i++)for(const d of [-1,1])c.fillRect(15*i,d*73,8,4);
    name(c,`0${Math.floor(age)} / 04`,0,-41,'#ffe091',19);
    const bob=Math.abs(sin(age*PI*2));
    eye(c,-33,-3,31,'#116261');eye(c,-33,-5,28,'#5cdcb3');
    for(const dir of [-1,1]){
      eye(c,-33+dir*11,-10,9,'white');eye(c,-31+dir*11,-9,5,'#121329');
    }
    eye(c,-27,6,s.pick?8+bob*8:age>2?16:4+bob*5,'#412340');
    c.save();c.translate(70-Math.min(1,Math.max(0,age-1.6))*97,0);
    if(age<2.6 || s.pick) {
      c.rotate(-.8+.1*bob);c.fillStyle='#8c95ae';c.fillRect(-6,-9,12,34);eye(c,0,-14,12,'#383d50');
      eye(c,-4,-18,4,'#a5bacd');
    }
    c.restore();
    name(c,s.pick?'AAAAA!':age<2?'Pa…':'KRRNSCH!',0,53,'#fffada');
    c.restore();
  }
  const next=positions[s.pick && positions.length===2?1-s.hits.length:s.hits.length]-t.gone;
  const text=s.done?tr`Klart · utgång →`:positions.length===2?
    (next<p.x?'← ':'')+tr`Paket · ${s.hits.length}/2`+(next>=p.x?' →':''):tr`Kroka den gröna lådan`;
  name(c,text,W/2,-67,'#fffcc9');
}

export function homeFreight(c:Pen,sim:GameSimulation,h:Home,t:number) {
  const stage=saveStore.data.story.stage;
  if(!stage)return;
  const {parcel:route,delivered}=stage;
  const p=sim.player;
  if (route!==undefined) {
    parcel(c,p.x-p.facing*44,p.y-32+sin(t*5)*5,.54,sin(t*4)*.1);
    const x=h.left+deliveries[route];
    if(x>0 && x<W) drawGlow(c,'#ffe597',x,h.floor-10,81,.57);
  } else if (delivered!==undefined) {
    const x=h.left+deliveries[delivered]+53;
    if(x>-60 && x<W+60)parcel(c,x,h.floor-17,.61,sin(t*2)*.08);
  }
  if(stage.finished?.tale_lift && chosen('tale_lift')?.pick===1) {
    const x=h.left+LIFT_X+185+113*sin(t*1.6);
    if (x>-60 && x<W+60)parcel(c,x,h.floor-18-20*Math.abs(sin(t*7)),.56,.18*sin(t*7),true);
  }
}
