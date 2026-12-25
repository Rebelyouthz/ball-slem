import { W } from '../../core/Constants';
import type { GameSimulation } from '../../game/GameSimulation';
import { targets } from '../../game/home/Festival';
import type { Home } from '../../game/home/Home';
import { BOARD_X, TANK_X } from '../../game/home/Layout';
import { saveStore } from '../../rpg/SaveStore';
import { drawGlow } from '../GlowSprites';

type Ctx=CanvasRenderingContext2D;
const {sin,PI,abs}=Math;

function dot(c:Ctx,x:number,y:number,r:number,color:string) {
  c.beginPath();c.arc(x,y,r,0,PI*2);c.fillStyle=color;c.fill();
}

function cake(c:Ctx,age:number,at:number,y:number) {
  if(age>5)return;
  c.save();
  c.translate(at,y);
  c.globalAlpha=Math.min(1,(5-age)*2);
  // A spoon drops in. Juni grows legs and runs from it.
  c.save();
  c.translate(-40,Math.min(-24,-192+age*188));
  c.rotate(-.43);
  c.fillStyle='#cee7ed';c.fillRect(-3,-74,6,74);
  c.beginPath();c.ellipse(0,0,10,16,0,0,PI*2);c.fill();
  c.fillStyle='#657f93';c.beginPath();c.ellipse(2,2,6,11,0,0,PI*2);c.fill();c.restore();
  const t=Math.max(0,age-.58);
  const x=Math.min(830,t*t*105),hop=Math.abs(sin(t*16));
  c.translate(x,0);
  c.fillStyle='#03162377';c.beginPath();c.ellipse(0,0,36-hop*7,6,0,0,2*PI);c.fill();
  c.translate(0,-29-hop*12);
  for (const d of [-1,1]) {
    const kick=d*sin(t*16)*16;
    c.lineWidth=5;c.strokeStyle='#4b293a';c.beginPath();c.moveTo(d*9,8);c.lineTo(d*13+kick,20);c.lineTo(d*13+kick,29);c.stroke();
    dot(c,d*13+kick+2,29,5,'#ffb964');
  }
  c.rotate(.1*sin(t*16));
  c.fillStyle='#82384d';c.strokeStyle='#361a37';c.lineWidth=3;c.beginPath();c.roundRect(-33,-21,66,38,7);c.fill();c.stroke();
  c.fillStyle='#ffae73';c.fillRect(-31,6,62,5);
  for(let i=-2;i<=2;i++)dot(c,i*13,-20,9,'#ffdfcf');
  for(let i=-1;i<=1;i++)dot(c,i*18,-28,6,'#ed2054');
  for(const d of [-1,1]){
    dot(c,d*13,-6,9,'#fffff8');dot(c,d*13-4,-6,4,'#29132b');
  }
  dot(c,0,3,4+hop*3,'#30132d');
  for(let j=0;j<10;j++) {
    const q=(t*2+j*.1)%1;
    dot(c,-25-q*81,4-44*q*(1-q)*4+19*q,2.7*(1-q),'#ffb8a8');
  }
  c.restore();
}

export function paintFestival(c:Ctx,sim:GameSimulation,h:Home,t:number){
  const s=saveStore.data.story.stage;
  if(!s)return;
  if (h.cakeAt!==undefined)cake(c,h.awake-h.cakeAt,h.left+BOARD_X+48,h.floor);
  if (!s.job) return;
  const p=sim.player;
  for(const spot of targets()){
    const x=h.left+spot.x;
    if (x<-100 || x>W+100)continue;
    const active=abs(p.x-x)<86;
    const col=active?'#7affb8':'#ffc96d';
    drawGlow(c,col,x,h.floor-4,120,.58,47);
    c.lineCap='round'; c.strokeStyle=col;c.lineWidth=4;
    c.beginPath();c.ellipse(x,h.floor+1,85,11,0,0,PI*2);c.stroke();
    const y=h.floor-48+sin(t*5)*4;
    for(const dir of [-1,1]){
      c.beginPath();c.moveTo(x+dir*56,y+10);c.lineTo(x+dir*67,y);c.lineTo(x+dir*78,y+10);c.stroke();
    }
  }
  if(s.job==='tale_light'){
    c.save();
    c.translate(s.bulb?p.x-35*p.facing:h.left+TANK_X,(s.bulb?p.y:h.floor)-44+5*sin(5*t));
    c.rotate(sin(t*4)*.23);
    c.fillStyle='#e7d5ac';c.fillRect(-22,-14,44,31);
    c.fillStyle='#815743';for(let j=0;j<4;j++)c.fillRect(-16,-8+6*j,28,2);
    c.strokeStyle='#bb3d44';c.lineWidth=3;c.beginPath();c.arc(10,9,7,0,PI*2);c.stroke();
    drawGlow(c,'#ffbe53',0,-11,52,.84);
    dot(c,0,-12,13,'#fff6b0');dot(c,-4,-16,4,'#fff');
    c.fillStyle='#584443';c.fillRect(-6,0,12,8);
    c.restore();
  }
}
