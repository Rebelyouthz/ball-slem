import { tr } from '../i18n';
import { snapDistance, stretchTime } from '../game/dive/PairEffects';
import { W } from "../core/Constants";
import { rpg } from '../rpg/Progression';
import type { GameSimulation } from '../game/GameSimulation';

export function pairFx(c: CanvasRenderingContext2D, sim: GameSimulation) {
  if(sim.mutations.toll)drawToll(c,sim.player,sim.time,sim.mutations.toll);
  if (sim.mutations.stitched || (sim.mutations.comebackUntil >= sim.time && !sim.isDailyRun && rpg.hasSkill('v10'))) stitch(c,sim.player,sim.time,sim.mutations);
  if (sim.mutations.bait || sim.mutations.sharks.length) school(c,sim);
  for (const p of sim.mutations.pearls) {
    pearl(c,p,p.x-(sim.side?.gone ?? 0),p.y-sim.travel,!!p.floor);
  }
}

export function pearl(c:CanvasRenderingContext2D,p:{angle:number;age:number;vx:number;vy:number},x:number,y:number,landed:boolean) {
    c.save();
    c.translate(x,y);
    c.strokeStyle = '#283b0c';
    c.lineWidth = 2;
    const glow = c.createRadialGradient(0,0,1,0,0,34);
    glow.addColorStop(0,'#bcff5066');
    glow.addColorStop(1,'#bcff5000');
    c.fillStyle = glow;
    c.fillRect(-34,-34,68,68);
    if (landed) {
      c.rotate(p.angle);
      const pulse = Math.sin(p.age*19);
      c.globalAlpha *= Math.min(1,(2-p.age)*4);
      c.scale(1+.1*pulse*Math.exp(-p.age*5),1);
      const slime = c.createLinearGradient(0,-10,0,5);
      slime.addColorStop(0,'#fff964');
      slime.addColorStop(.58,'#89f115');
      slime.addColorStop(1,'#22711e');
      c.fillStyle = slime;
      c.beginPath();
      c.moveTo(-27,0);
      c.bezierCurveTo(-22,-7,-13,-2,-8,-7+pulse);
      c.bezierCurveTo(6,-15,11,-4,19,-4);
      c.quadraticCurveTo(37,1,18,3);
      c.bezierCurveTo(8,3,17,14,10,14);
      c.bezierCurveTo(4,14,12,4,0,4);
      c.quadraticCurveTo(-31,5,-27,0);
      c.stroke(); c.fill();
      c.fillStyle='#fbffba';
      c.beginPath(); c.ellipse(-3,-6,6,1.6,-.15,0,Math.PI*2); c.fill();
      for (let j=0;j<3;j++) {
        const a = (p.age*1.7+j*.39)%1;
        c.fillStyle = '#a4ff41'; c.strokeStyle = '#edff98'; c.lineWidth = 1;
        c.beginPath(); c.arc((j-1)*15+Math.sin(a*6)*2,-4-20*a*a,3.8*(1-a),0,Math.PI*2);
        c.fill(); c.stroke();
      }
    } else {
      c.rotate(Math.atan2(p.vy,p.vx));
      const stretch = Math.min(1.7,1+Math.hypot(p.vx,p.vy)/800);
      c.scale(stretch,1/Math.sqrt(stretch));
      const acid = c.createRadialGradient(2,-3,1,0,0,10);
      acid.addColorStop(0,'#fcffa3'); acid.addColorStop(.6,'#acf323'); acid.addColorStop(1,'#35921c');
      c.fillStyle = acid;
      c.beginPath(); c.moveTo(-17,0); c.bezierCurveTo(-7,-3,9,-18,9,0);
      c.bezierCurveTo(9,14,-5,4,-17,0); c.stroke(); c.fill();
      c.fillStyle='#efffb3'; c.beginPath(); c.arc(-21,0,1.8,0,Math.PI*2); c.fill();
    }
    c.restore();
}

/** The tail leads the body through each stroke. Mirror vertically to keep the eye above the jaw. */
export function shark(c: CanvasRenderingContext2D, age:number, angle:number, ready:boolean) {
  c.rotate(angle);
  if (Math.cos(angle)<0) c.scale(1,-1);
  const kick = Math.sin(age*24);
  c.lineWidth=2.3;
  c.lineJoin='round';
  c.strokeStyle='#072739';
  c.fillStyle='#23c2ce';
  c.save();
  c.translate(-18,1);
  c.rotate(.5*kick);
  c.beginPath();
  c.moveTo(6,0);
  c.quadraticCurveTo(-4,-10,-15,-13);
  c.lineTo(-10,0);
  c.lineTo(-15,11);
  c.quadraticCurveTo(-4,10,6,0);
  c.fill(); c.stroke();
  c.restore();
  c.rotate(-.07*kick);
  const skin = c.createLinearGradient(0,-16,0,16);
  skin.addColorStop(0,'#dcfff0');
  skin.addColorStop(.19,'#37fbe6');
  skin.addColorStop(.51,'#0096cb');
  skin.addColorStop(.66,'#096399');
  skin.addColorStop(.69,'#bdfbe0');
  skin.addColorStop(1,'#58c4c6');
  c.fillStyle=skin;
  c.beginPath();
  c.moveTo(-20,-2);
  c.quadraticCurveTo(-16,-7,-9,-10);
  c.lineTo(-14,-22);
  c.quadraticCurveTo(-5,-21,2,-14);
  c.bezierCurveTo(22,-15,29,3,17,11);
  c.quadraticCurveTo(4,21,-20,4);
  c.closePath(); c.fill(); c.stroke();
  c.fillStyle='#301528';
  const bite=ready ? 1 : .45+.45*Math.sin(age*31);
  c.beginPath(); c.moveTo(0,1);
  c.quadraticCurveTo(9,4,23,0);
  c.quadraticCurveTo(14,11+8*bite,0,1);
  c.fill();
  for(let i=0;i<4;i++) {
    c.fillStyle=i===2?'#ffc130':'#fffedd';
    const x=2+i*5;
    c.beginPath();c.moveTo(x,1.3);c.lineTo(x+2,4.7+3*bite);c.lineTo(x+5,1.1);c.fill();
  }
  c.fillStyle='#fff9ca';c.beginPath();c.arc(7,-6,5.4,0,Math.PI*2);c.fill();c.stroke();
  c.fillStyle='#07162b';c.beginPath();c.arc(9,-5,2.7,0,Math.PI*2);c.fill();
  c.lineWidth=3.3;
  c.beginPath();c.moveTo(-1,-13);c.lineTo(13,-8);c.stroke();
  c.strokeStyle='#cefff7';c.lineWidth=1.6;
  c.beginPath();c.moveTo(-12,-5);c.lineTo(-6,-8);c.moveTo(-11,-17);c.lineTo(-6,-15);c.stroke();
  c.fillStyle='#139fae'; c.strokeStyle='#123454';
  c.beginPath();c.moveTo(-5,2);c.lineTo(-12,10+kick*2);c.lineTo(-1,6);c.fill();c.stroke();
}

function school(c:CanvasRenderingContext2D, sim:GameSimulation) {
  const m=sim.mutations;
  if (m.bait) {
    const p=sim.player;
    c.save();
    c.translate(p.x-p.facing*(p.r+14),p.y-7+Math.sin(sim.time*6)*4);
    const ready=m.pressure.length===3;
    c.scale(ready ? .85 : .57,ready ? .85 : .57);
    shark(c,sim.time,p.facing<0?Math.PI:0,ready);
    c.restore();
  }
  for (const s of m.sharks) {
    c.save();
    c.translate(s.x-(sim.side?.gone ?? 0),s.y-sim.travel);
    c.globalAlpha *= Math.min(1,(1.25-s.age)*6);
    c.save(); c.rotate(s.angle);
    for(let i=0;i<5;i++) {
      const k=(i*.2+s.age*3)%1;
      c.strokeStyle='#98faff';c.lineWidth=1.5;
      c.fillStyle='#21e7ee70';
      c.beginPath();
      c.arc(-25-56*k,Math.sin(i*9+s.age*14)*(7+k*7),5-4*k,0,Math.PI*2);
      c.fill();c.stroke();
    }
    c.restore();
    c.scale(1.21,1.21);
    shark(c,s.age,s.angle,!!s.target);
    c.restore();
  }
}

type Body={x:number;y:number;r:number};
export function stitch(c:CanvasRenderingContext2D,p:Body,time:number,m:{comebackUntil:number;stitched:boolean;mendAt:number}) {
  const left = Math.max(0,m.comebackUntil-time);
  const close = m.stitched ? Math.max(0,1-(time-m.mendAt)/.38) : 1;
  const beat = Math.sin(time*(left && left<1.6 ? 16 : 7));
  const size = 1+.08*beat+.25*Math.sin(close*Math.PI);
  c.save();
  const side = p.x > W/2 ? -1 : 1;
  c.translate(p.x+side*(p.r+29),p.y-p.r-12-3*beat);
  if (!m.stitched) {
    c.fillStyle='#280d21c9';
    c.beginPath(); c.arc(0,0,20,0,2*Math.PI); c.fill();
    c.strokeStyle=left<=1.5 ? '#ffdf76' : '#ff81b6';
    c.lineWidth=3.5;
    c.lineCap='round';
    c.beginPath(); c.arc(0,0,19,-Math.PI/2,Math.PI*(.4*left-.5)); c.stroke();
  }
  c.scale(size,size);
  const gel=c.createLinearGradient(0,-12,0,11);
  gel.addColorStop(0,'#ffbcd5'); gel.addColorStop(.4,'#ff3475'); gel.addColorStop(1,'#ae1844');
  for(const side of [-1,1]) {
    c.save();
    c.translate(side*3*close+(m.stitched ? side*25*close**2 : 0),0);
    c.rotate(side*close*.21);
    c.scale(side,1);
    c.fillStyle=gel;
    c.strokeStyle='#490c25';c.lineWidth=2.2;
    c.beginPath();
    c.moveTo(0,-6);c.bezierCurveTo(8,-18,23,-4,0,12);
    c.lineTo(1,4);c.lineTo(-1,1);c.lineTo(1,-2);c.closePath();
    c.stroke(); c.fill();
    c.fillStyle='#ffedf7';c.beginPath();c.ellipse(6,-6.2,3,1.5,.4,0,Math.PI*2);c.fill();
    c.restore();
  }
  if(m.stitched) {
    c.lineCap='round';
    for(let i=0;i<3;i++) {
      if (close>.5-.16*i) continue;
      for(const width of [3.7,1.9]) {
        c.lineWidth=width; c.strokeStyle=width>2 ? '#68102f' : '#ffedb0';
        c.beginPath(); c.moveTo(-3,-2+4*i);c.lineTo(3,-4+4*i);c.stroke();
      }
    }
  }
  c.restore();
}

/** The spare glob winds up, stretches away from the dash, then bites through its own tail. */
export function drawSnap(c:CanvasRenderingContext2D, sim:GameSimulation) {
  const m=sim.mutations,p=sim.player;
  if(m.snapUntil>sim.time){
    c.save();
    const x=Math.max(50,Math.min(W-50,p.x-p.facing*32));
    c.translate(x,p.y<110?p.y+64:p.y-46+Math.sin(sim.time*11)*4);
    c.font='800 16px Barlow, sans-serif';c.textAlign='center';
    c.lineWidth=4;c.strokeStyle='#240f34';c.fillStyle='#ffceff';
    c.strokeText(tr`Dasha!`,0,-22);c.fillText(tr`Dasha!`,0,-22);
    c.strokeStyle='#ffda65';c.lineWidth=3;c.beginPath();
    c.arc(0,0,17,-Math.PI/2,Math.PI*(m.snapUntil-sim.time-.5));c.stroke();
    c.scale(.69*p.facing,.69);
    glob(c,0);
    c.restore();
  }
  for(const s of m.snaps){
    const distance=snapDistance(s.age);
    const loading=s.age<stretchTime;
    c.save();
    c.translate(s.x-(sim.side?.gone??0),s.y-sim.travel);
    c.rotate(s.angle);c.translate(distance,0);
    if(loading) {
      // The end stays attached even during a blink or a wall collision.
      const dx=p.x-s.x+(sim.side?.gone??0),dy=p.y-s.y+sim.travel;
      c.save();c.rotate(Math.atan2(dy,dx)-s.angle);
      tendon(c,Math.hypot(dx,dy),s.age/stretchTime);
      c.restore();
    }else{
      c.save();c.scale(-1,1);
      tendon(c,Math.min(distance,92),.94);
      c.restore();
    }
    const stretch=loading?1-.34*s.age/stretchTime:1.24+.12*Math.sin(s.age*47);
    c.scale(stretch,1/stretch);
    glob(c,loading?0:1);
    c.restore();
  }
}
export function tendon(c:CanvasRenderingContext2D,len:number,tension:number){
  const half=len*.52,w=7-5*tension,drop=9-6*tension;
  c.lineCap='round';
  for(const [color,width,y] of [['#461868',w+3,0],['#cd62ff',w,0],['#fff2ff',1.25,-w*.22]] as const){
    c.beginPath();c.moveTo(6,y);c.quadraticCurveTo(half,drop+y,len,y);
    c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  for(const n of [.31,.64,.83]){
    c.fillStyle='#dd7aff';c.beginPath();c.ellipse(len*n,drop*2*n*(1-n),6,4,0,0,2*Math.PI);c.fill();
    c.fillStyle='#fff4ff';c.fillRect(len*n-2,drop*2*n*(1-n)-2,3,1.4);
  }
}
export function glob(c:CanvasRenderingContext2D,biting:number){
  const gel=c.createRadialGradient(-5,-9,1,1,1,20);
  gel.addColorStop(0,'#ffd7ff');gel.addColorStop(.4,'#de72ff');gel.addColorStop(.85,'#801ecb');gel.addColorStop(1,'#4e1978');
  c.beginPath();c.arc(0,0,17,0,Math.PI*2);c.fillStyle=gel;c.fill();
  c.strokeStyle='#290e40';c.lineWidth=2;c.stroke();
  c.fillStyle='#fff';c.beginPath();c.ellipse(-8,-11,5,1.7,-.48,0,Math.PI*2);c.fill();
  for(const side of [-1,1]){
    c.save();c.translate(4+side*6,-4);c.rotate(-side*.48);
    c.beginPath();c.ellipse(0,0,5.9,4.7,0,0,Math.PI*2);c.fillStyle='#fff7bf';c.fill();c.stroke();
    c.fillStyle='#2e1339';c.beginPath();c.arc(2,0,2.4,0,Math.PI*2);c.fill();c.restore();
  }
  c.fillStyle='#310d39';c.beginPath();c.ellipse(4,6,9,3+biting*3,-.05,0,Math.PI*2);c.fill();
  c.fillStyle='#fff';c.beginPath();c.moveTo(-2,3);c.lineTo(2,8);c.lineTo(4,3);
  c.lineTo(8,7);c.lineTo(10,2);c.fill();
  if(biting){c.fillStyle='#ff5595';c.beginPath();c.ellipse(3,10,5,1.8,0,0,Math.PI*2);c.fill();}
}

export function drawToll(c:CanvasRenderingContext2D,p:Body,t:number,count:number) {
  const full=count===3;
  const radius=p.r+19+Math.sin(5*t)*1.8;
  c.save();
  c.translate(p.x,p.y);
  c.lineCap='round';
  if(full){
    const halo=c.createRadialGradient(0,0,radius-13,0,0,radius+8);
    halo.addColorStop(0,'#ffad0000');halo.addColorStop(.58,'#ffca4159');halo.addColorStop(1,'#ff8a0000');
    c.fillStyle=halo;c.beginPath();c.arc(0,0,radius+8,0,Math.PI*2);c.fill();
    c.strokeStyle='#ffcf70b5';c.lineWidth=1.5;
    c.beginPath();c.arc(0,0,radius,0,2*Math.PI);c.stroke();
  }
  for(let i=0;i<count;i++){
    const a=full ? t*2.7+i*Math.PI*2/3 : Math.PI/2+(i-.5)*.49;
    const x=Math.cos(a)*radius,y=Math.sin(a)*radius;
    if(full){
      c.strokeStyle='#fff6a6';c.lineWidth=2.4;
      c.beginPath();c.arc(0,0,radius,a-.61,a-.16);c.stroke();
    }
    c.save();c.translate(x,y);
    const spin=.24+.76*Math.abs(Math.cos(t*4.4+i*.84));
    const k=full?1.12:.85;
    c.scale(spin*k,k);
    const gold=c.createLinearGradient(-6,-8,5,8);
    gold.addColorStop(0,'#ffe986');gold.addColorStop(.32,'#fffac9');
    gold.addColorStop(.38,'#ffcf35');gold.addColorStop(.8,'#db6714');gold.addColorStop(1,'#ffb223');
    c.strokeStyle='#452122';c.lineWidth=2;c.fillStyle=gold;
    c.beginPath();c.arc(0,0,9,0,Math.PI*2);c.stroke();c.fill();
    c.fillStyle='#834014';c.beginPath();c.arc(0,0,6.6,0,Math.PI*2);c.fill();
    c.fillStyle='#ffeb9b';c.beginPath();c.arc(0,-1,4.7,0,Math.PI*2);c.fill();
    c.fillRect(-2.8,1,5.6,4);
    c.fillStyle='#4a2233';
    for(const dir of [-1,1]){
      c.beginPath();c.arc(dir*1.95,-.8,1.58,0,Math.PI*2);c.fill();
      c.fillRect(dir-.4,3,.8,2);
    }
    c.restore();
  }
  c.restore();
}
