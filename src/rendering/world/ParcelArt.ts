import { W } from '../../core/Constants';
import type { Home } from '../../game/home/Home';
import { deliveries } from '../../game/side/Freight';
import { tr } from '../../i18n';
import { drawGlow } from '../GlowSprites';
import { WORLD_FONT } from './WorldArt';

type Pen=CanvasRenderingContext2D;
const ink='#20122c', pearl='#fff5cd';
const {min,max,sin,cos,PI,exp}=Math;
const clamp=(t:number)=>min(1,max(0,t));
const ease=(t:number)=>{const a=clamp(t);return a*a*(3-2*a)};

function oval(c:Pen,x:number,y:number,w:number,h:number,fill:string) {
  c.fillStyle=fill;c.beginPath();c.ellipse(x,y,w,h,0,0,2*PI);c.fill();
}
function box(c:Pen,x:number,y:number,w:number,h:number,r:number,fill:string|CanvasGradient,stroke=0) {
  c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  if(stroke){c.lineWidth=stroke;c.strokeStyle=ink;c.stroke()}
}

// The visit clock starts over on a return to the village. Never repeat the hand-off.
export function parcelPose(h:Home,route:0|1) {
  const age=h.parcelAt===undefined ? 6+h.awake : h.awake-h.parcelAt;
  const u=clamp(age/.36), target=deliveries[route]+(route?124:100);
  const x=target+(h.parcelFrom ? (h.parcelFrom.x-target)*(1-u) : 0);
  const hit=max(0,age-.36);
  const shout=age-1.6;
  const jump=max(0,shout);
  const ring=exp(-6*hit)*sin(21*hit);
  const tell=ease(shout/.12)*(1-ease((shout-1.26)/.22));
  const breath=sin(h.awake*2.7);
  const kick=route?max(0,sin(jump*8))*exp(-2.6*jump)*70:0;
  const y=(1-u)*(h.parcelFrom?.y??-52)+u*(route?-26:-48)-300*u*(1-u)+8*ring-kick;
  return {x,y,u,age,ring,breath,kick,tell,shout};
}

function bed(c:Pen) {
  for(const d of [-1,1]){
    oval(c,d*37,-6,8,8,ink);oval(c,d*37,-6,4,4,'#98a5ce');
    box(c,d*50-5,-46,10,37,4,'#86bacc',3);
    oval(c,d*50,-46,7,7,ink);oval(c,d*50,-46,5,5,'#ffb247');
  }
  box(c,-51,-25,102,14,5,'#1d5773',3);
  box(c,-45,-34,90,16,6,'#efffec',3);
  box(c,-43,-26,86,6,3,'#9bdefb');
}

function face(c:Pen,route:0|1,p:ReturnType<typeof parcelPose>) {
  const {age,shout,breath,tell}=p;
  const sneeze=ease((age-1.07)/.18)*(1-ease((age-1.49)/.1));
  const shut=route ? sneeze>.35 || cos(age*3)<-.99 : age>.64 && !tell;
  const wide=route?max(0,sin(shout*32)*.12+.89)*tell:tell;
  const g=c.createLinearGradient(0,-29,0,21);
  g.addColorStop(0,'#ffdc78');g.addColorStop(.58,'#dc7635');g.addColorStop(1,'#904128');
  box(c,-36,-24,72,48,7,g,4);
  box(c,-6,-24,12,48,1,'#b82244');
  box(c,10,11,21,9,1,pearl);
  c.fillStyle='#8c2330';for(let i=12;i<=28;i+=4)c.fillRect(i,13,1.8,5);
  box(c,-31,-15,62,27,6,ink);
  for(const d of [-1,1]){
    const x=d*13;
    if(shut){
      c.strokeStyle=pearl;c.lineWidth=3;c.beginPath();
      c.moveTo(x-7,-3);c.quadraticCurveTo(x,6,x+7,-3);c.stroke();
    }else{
      oval(c,x,-3,10,10+wide*2,pearl);
      oval(c,x-2,-3,5-wide*2,6-wide*3,ink);
      oval(c,x,-6,2,2,'#fff');
    }
    oval(c,d*25,7,4,2,'#ff7685');
  }
  if(tell>0 && !route) {
    c.strokeStyle=pearl;c.lineWidth=2.5;c.beginPath();c.arc(0,5,6,0,PI);c.stroke();
  } else {
    oval(c,0,10,3+8*wide,3+10*wide,ink);
    if(wide>0)oval(c,0,11+7*wide,7*wide,4*wide,'#ff5278');
  }
  if(route){
    const extension=wide*22+max(0,shout)*exp(-4*max(0,shout))*135;
    for(const d of [-1,1]){
      c.strokeStyle='#c9edff';c.lineWidth=3;c.beginPath();c.moveTo(d*21,-21);
      for(let j=1;j<=6;j++)c.lineTo(d*21+(j%2?5:-5),-21-j*extension/6);
      c.stroke();
    }
    c.translate(0,-extension);c.rotate(.11*sin(age*27)*wide);
    box(c,-40,-32,80,13,4,'#ffa334',4);
    box(c,-36,-30,72,3,1,pearl);
    box(c,-7,-31,14,11,1,'#da2642');
  } else {
    box(c,-36,-31,72,12,4,'#defffa',3);
    box(c,-13,-42,26,21,5,pearl,3);
    box(c,-3,-39,6,15,1,'#e83354');box(c,-8,-34,16,5,1,'#e83354');
    if(shut){
      const size=5+3*breath;
      oval(c,4+size,7-.7*size,size,size,'#6adafbbd');
      oval(c,4+size*.7,7-size,size*.34,size*.34,'#e2feff');
    }
  }
}

export function paintDelivery(c:Pen,h:Home,route:0|1) {
  const p=parcelPose(h,route), x=p.x+h.left;
  if(x < -110 || x>W+110)return;
  const {u,y,tell,ring,age,shout,breath}=p;
  const rim=route?'#ff8b38':'#73eafa';
  c.save();c.translate(x,h.floor);c.lineCap='round';c.lineJoin='round';
  const slide=deliveries[route]+100-p.x;
  oval(c,0,-1,(route?36:61)*(.48+.52*u),6*u,'#0a0c1ead');
  drawGlow(c,rim,0,y,83,.26+.16*tell);
  if(!route && u>0){
    c.save();c.translate(slide,0);c.scale(1,ease(u/.84));
    bed(c);c.restore();
  }
  c.save();c.translate(0,y);
  c.rotate((1-u)*-.43+ring*.24+(route?.06*tell*sin(41*age):-.05));
  const squash=.23*ring-.028*breath;
  const size=.52+.36*u;
  c.scale(size*(1+squash),size*(1-squash));
  face(c,route,p);
  c.restore();
  if(!route && u===1){
    const rise=4+2*breath+4*ring;
    box(c,-45,-33+rise,90,15,6,'#137ca2',3);
    box(c,-45,-34+rise,90,6,2,'#81ffff');
    for(let i=-1;i<=1;i++)oval(c,23*i,-21+rise,2,2,pearl);
  }
  if(tell>0) {
    c.translate(route?0:-54,route?-165:-124);
    c.scale(tell,tell);c.rotate(route?.05*sin(shout*30):-.04);
    c.font='900 22px '+WORLD_FONT;c.textAlign='center';c.textBaseline='middle';
    const word=route?tr`ÖMTÅLIGT`+'!':tr`VÄLKOMMEN HEM!`;
    const w=min(200,c.measureText(word).width+22);
    box(c,-w/2,-19,w,38,10,ink);
    box(c,-w/2+3,-16,w-6,32,8,rim);
    c.fillStyle=ink;c.fillText(word,0,0,w-18);
  }
  c.restore();
}
