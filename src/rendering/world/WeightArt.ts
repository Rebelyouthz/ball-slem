import { ROOT_DROP, type SceneRun } from '../../game/side/Scene';
import { drawGlow } from '../GlowSprites';
import { WORLD_FONT } from './WorldArt';

type Pen = CanvasRenderingContext2D;
const {sin,PI,exp,min,max} = Math;
const ink = '#211728';
const clamp = (x:number) => min(1,max(0,x));
const ease = (x:number) => x*x*(3-2*x);

function plate(c:Pen,x:number,y:number,w:number,h:number,r:number,fill:string|CanvasGradient) {
  c.fillStyle=fill;c.strokeStyle=ink;c.lineWidth=3;
  c.beginPath();c.roundRect(x,y,w,h,r);c.fill();c.stroke();
}
function oval(c:Pen,x:number,y:number,w:number,h:number,fill:string) {
  c.fillStyle=fill;c.beginPath();c.ellipse(x,y,w,h,0,0,2*PI);c.fill();
}

function hammer(c:Pen,t:number) {
  const warmth=ease(clamp(t/.54)), breath=sin(t*3);
  c.save();
  c.rotate(-.16 + exp(-4*t)*.46*sin(13*t));
  plate(c,-8,-65,16,75,5,'#c67534');
  plate(c,-10,-61,20,20,4,'#653541');
  c.fillStyle='#ffdc78';c.fillRect(-5,-38,3,33);
  plate(c,-44,-20,88,40,9,'#667397');
  for(const x of [-47,32]){
    plate(c,x,-24,15,48,5,'#abbed1');
    oval(c,x+6,-17,4,2,'#efffff');
  }
  c.save();c.scale(1+.025*breath,1-.045*breath);
  // A soft blue sleeve runs in from the two striking faces.
  for(const d of [-1,1]){
    c.save();c.scale(d,1);
    const start=50*(1-warmth);
    plate(c,start,-27,52-start,54,10,'#3b83c6');
    c.save();c.beginPath();c.roundRect(start,-27,52-start,54,10);c.clip();
    c.strokeStyle='#7ed6fa';c.lineWidth=2;
    for(let i=-54;i<70;i+=14){
      c.beginPath();c.moveTo(i,-27);c.lineTo(i+33,28);
      c.moveTo(i,27);c.lineTo(i+33,-28);c.stroke();
    }
    c.restore();c.restore();
  }
  plate(c,-30,-24,60,48,15,'#5fafc9');
  oval(c,-14,-17,8,2,'#daffff');
  for(const d of [-1,1]){
    oval(c,19*d,5,6,3,'#ec8799');
    c.strokeStyle=ink;c.lineWidth=4;c.beginPath();c.arc(12*d,-7,6,.22,PI-.22);c.stroke();
  }
  oval(c,0,9,5,6+2*breath,ink);
  if(t>.42) {
    // The snore bubble inflates, then pops and starts again.
    const phase=(t-.42)%1.8/1.8, size=1+16*sin(phase*PI*.58)*clamp((1-phase)*16);
    oval(c,5+size,10+size*.22,size,size,'#dcfaff94');
    c.lineWidth=1.4;c.strokeStyle='#285478';c.stroke();
    oval(c,5+size*.72,10-size*.13,size*.28,size*.17,'#fffffe');
  }
  c.restore();c.restore();
}

function fork(c:Pen,t:number) {
  const u=ease(clamp(t/.45));
  const ring=sin(t*51)*exp(-2.8*t)*5;
  c.save();
  c.rotate(.28*exp(-3*t)*sin(t*15));
  plate(c,-7,7,14,39,5,'#987450');
  plate(c,-10,36,20,10,3,'#ffc251');
  for(const d of [-1,1]) {
    c.save();c.scale(d,1);c.translate(0,12);
    c.rotate((1-u)*PI*.69+ring*.017);
    // Each half of a circular saw straightens into one of the ringing tines.
    for(const [w,color] of [[17,ink],[12,'#e28b2e'],[7,'#ffec8c'],[2,'#fffce7']] as const){
      c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(0,0);
      c.quadraticCurveTo(22,0,22,-21);c.lineTo(22,-64);c.stroke();
    }
    for(let i=0;i<4;i++){
      const y=-18-i*12;
      c.beginPath();c.moveTo(27,y);c.lineTo(37,y-13);c.lineTo(27,y-10);
      c.strokeStyle=ink;c.lineWidth=2.5;c.stroke();c.fillStyle='#ffae44';c.fill();
    }
    c.restore();
  }
  oval(c,0,12,12,12,ink);oval(c,0,12,9,9,'#fb9141');oval(c,-2,10,4,4,'#fffdad');
  c.restore();
}

export function forgeKeepsake(c:Pen,x:number,y:number,pick:number,time:number) {
  c.save();c.translate(x,y);c.scale(.48,.48);c.lineJoin=c.lineCap='round';
  c.rotate(sin(time*2)*.08);
  if (pick) fork(c,time+3); else hammer(c,time+3);
  c.restore();
}

/** The third weight opens above whichever root was actually struck last. */
export function weight(c:Pen,s:SceneRun,i:number) {
  const hit=s.hits.includes(i), final=s.done && i===s.hits.at(-1);
  const age=hit?s.clock-s.struck[i]:0, t=max(0,age-ROOT_DROP);
  const falling=clamp(age/ROOT_DROP);
  const bounce=26*exp(-7*t)*Math.abs(sin(16*t));
  const y=-223+148*falling*falling-bounce;
  const open=final?ease(clamp(t/.25)):0;
  const color=s.pick?'#ffbc52':'#87dfff';
  // A pulse runs away from the contact along the three strands of each root.
  for(const dir of [-1,1])for(let j=0;j<3;j++){
    const wave=hit?sin(20*(age-j*.04))*12*exp(-3*age):0;
    c.beginPath();c.moveTo(dir*(j*21),6);
    c.bezierCurveTo(dir*40,65+j*20,dir*(120-j*35+wave),15+wave,dir*(136-j*35),105);
    c.strokeStyle='#462538';c.lineWidth=14-j*3;c.stroke();
    c.strokeStyle=hit?color:'#b07540';c.lineWidth=4-j;c.stroke();
    if(hit && age<.9) {
      c.strokeStyle='#fff9c6';c.setLineDash([17,260]);c.lineDashOffset=20+17*j-age*300;c.stroke();c.setLineDash([]);
    }
  }
  c.save();c.translate(0,y-open*122);
  c.strokeStyle='#161427';c.lineWidth=10;c.beginPath();c.moveTo(0,-340);c.lineTo(0,0);c.stroke();
  c.strokeStyle='#e2ac58';c.lineWidth=2.5;c.stroke();
  const metal=c.createLinearGradient(-40,0,40,0);
  metal.addColorStop(0,'#805341');metal.addColorStop(.4,'#ffc77a');metal.addColorStop(1,'#674845');
  c.scale(1+.08*exp(-10*t)*sin(20*t),1-.1*exp(-10*t)*sin(20*t));
  plate(c,-42,-26,84,52,9,metal);
  for(const d of [-1,1]) {
    plate(c,29*d-5,-27,10,54,4,'#43435d');
    for(const j of [-1,1])oval(c,29*d,j*17,2.4,2.4,'#ffe9a8');
  }
  plate(c,-22,-19,44,38,7,'#32273b');
  c.font='900 23px '+WORLD_FONT;c.fillStyle=hit?color:'#ffe7aa';c.textAlign='center';
  c.fillText(''+(i+1),0,8);
  c.restore();
  if (t>0 && t<.58) {
    for(let j=0;j<12;j++) {
      const vx=(j%2?-1:1)*(75+14*(j%6));
      const vy=80+22*(j%5);
      oval(c,vx*t,-54-t*vy+404*t*t,3,3*(1-t/.58),color);
    }
  }
  if(open<=0)return;
  c.save();
  c.translate(0,-70-40*open+6*sin(3*t));
  c.scale(open,open);
  drawGlow(c,color,0,0,84,.32);
  if (s.pick) {
    fork(c,t);
    for(const d of [-1,1])for(let n=0;n<3;n++) {
      const u=(t*1.35+n/3)%1;
      c.save();c.translate(0,-22);c.scale(d,1);
      c.globalAlpha*=1-u;c.strokeStyle='#ffdf77';c.lineWidth=3;
      c.beginPath();c.arc(0,0,46+48*u,-.45,.45);c.stroke();c.restore();
    }
  } else hammer(c,t);
  c.restore();
}
