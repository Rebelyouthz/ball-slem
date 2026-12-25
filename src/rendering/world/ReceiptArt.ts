import { lang } from '../../i18n';
import { WORLD_FONT } from './WorldArt';

type Pen = CanvasRenderingContext2D;
const ink='#170f2b';
const { PI, sin }=Math;
function ease(t:number, start:number, length:number) {
  const x=Math.min(1,Math.max(0,(t-start)/length));
  return x*x*(3-2*x);
}

// Use the scene clock throughout so pausing or re-rendering cannot skip a gag.
export function reelAt(t:number,pick:number) {
  if(t<0 || t>=4) return;
  const nova=pick===1;
  const syllable=lang==='en'?'Da':'Pa';
  const bite=nova?0:ease(t,1.87,.5);
  const split=nova?ease(t,1.55,.68):0;
  const yell=nova?ease(t,.78,.42)*(1-ease(t,2.77,.35)):0;
  const open=nova?yell*(.9+.1*sin(40*t)):
    t<1.6?Math.max(0,sin((t-.18)*PI/.72*2))*.52:ease(t,1.65,.28)*(1-ease(t,2.27,.14));
  const caption=nova?(t<.8?'…':t<2.95?'AAAAA!':'…?'):
    t<.9?syllable+'…':t<1.75?syllable+'!':t<2.34?'Aaa…':t<3.12?(lang==='en'?'CHOMP!':'KRRNSCH!'):'…!';
  return {nova,bite,split,yell,open,caption,opacity:Math.min(1,t*6,(4-t)*2.5)};
}

type Frame=NonNullable<ReturnType<typeof reelAt>>;
function oval(c:Pen,x:number,y:number,w:number,h:number,color:string|CanvasGradient,stroke=0) {
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,2*PI);c.fill();
  if(stroke){c.lineWidth=stroke;c.strokeStyle=ink;c.stroke()}
}
function label(c:Pen,text:string,x:number,y:number,size:number,color:string) {
  c.font='900 '+size+'px '+WORLD_FONT;c.textAlign='center';c.textBaseline='middle';
  c.strokeStyle=ink;c.lineWidth=5;c.strokeText(text,x,y);
  c.fillStyle=color;c.fillText(text,x,y);
}

function baby(c:Pen,t:number,f:Frame) {
  const {nova,bite,open,yell}=f;
  const gulp=sin(PI*ease(t,2.34,.42));
  const bob=sin(8*t);
  c.save();
  c.translate(-74+18*bite-7*yell,9+3*bob);
  oval(c,0,36,68,8,'#0b112b99');
  c.scale(1+gulp*.16-.04*bob,1-gulp*.14+.04*bob);
  const g=c.createRadialGradient(-23,-35,7,0,-12,65);
  g.addColorStop(0,'#75d995');g.addColorStop(.5,'#3dc38a');g.addColorStop(1,'#006471');
  c.fillStyle=g;c.strokeStyle=ink;c.lineWidth=5;
  c.beginPath();c.moveTo(-44,36);
  c.bezierCurveTo(-88,35,-51,12,-50,0);
  c.quadraticCurveTo(-47,-38,-14,-43);
  c.bezierCurveTo(-34,-65,13,-63,3,-49);
  c.bezierCurveTo(-9,-54,-6,-45,1,-45);
  c.bezierCurveTo(51,-46,45,5,57,15);
  c.bezierCurveTo(85,44,23,41,-44,36);c.fill();c.stroke();
  oval(c,-31,-25,7,4,'#ffffeb');oval(c,-40,-14,3,3,'#ffffeb');
  oval(c,-41,24,7,5,'#adffdc99');
  for(const d of [-1,1]){
    const x=5+d*15;
    oval(c,6+d*31,7,8,4,'#ff8483');
    if(yell>.2 || gulp>.5){
      c.strokeStyle=ink;c.lineWidth=5;
      c.beginPath();c.moveTo(x+d*9,-19);c.lineTo(x-d*8,-11);c.lineTo(x+d*10,-7);c.stroke();
    } else {
      oval(c,x,-13,15,17,'#ffffef',3);
      oval(c,x+(bite===1?0:6),-12,9,12,ink);
      oval(c,x+(bite===1?-3:3),-17,3.8,4,'white');
    }
  }
  // The cut cable stays pinched between his lips.
  if(bite===1){
    const y=-6+8*sin(10*t);
    c.strokeStyle=ink;c.lineWidth=6;c.beginPath();c.moveTo(15,14);
    c.bezierCurveTo(42,35,78,-25,92,y);c.stroke();
    c.save();c.translate(92,y);c.rotate(-.63+.42*sin(t*9));
    c.fillStyle='#ffcd62';c.fillRect(-3,0,6,22);
    c.fillStyle=ink;c.fillRect(-7,-3,14,15);c.fillRect(-3,16,6,2);c.restore();
  }
  oval(c,10,14,8+14*open,2+17*open,ink);
  if(open>.24){
    oval(c,10,15+10*open,12*open,5*open,'#ff6081');
    oval(c,4,15-15*open,3.4,4,'#fff6ca');
  }
  if(!nova && bite<1){
    const x=105-95*bite,y=9+sin(t*5)*5;
    c.save();c.translate(x,y);c.rotate(.29+sin(t*4)*.1);
    c.scale(1-.8*bite**5,1-.8*bite**5);
    c.fillStyle=ink;c.fillRect(0,-11,53,22);
    c.fillStyle='#cf7a39';c.fillRect(8,-7,42,14);
    c.fillStyle='#ffe697';c.fillRect(10,-6,38,4);
    oval(c,0,0,21,21,'#647995',4);
    c.fillStyle=ink;for(let i=-1;i<=1;i++)c.fillRect(-12,i*8-2,24,4);
    oval(c,-8,-11,6,3,'#ebfcff');c.restore();
  }
  c.restore();
}

function balloons(c:Pen,t:number,f:Frame){
  const {split,yell}=f;
  for(const d of [-1,1]){
    c.save();c.translate(78+d*(25+31*split),4+6*sin(5*t+d)-split*d*18);
    c.rotate(d*(.14+split*.51)+.13*yell*sin(t*27));
    const k=.82+.2*yell;c.scale(k,k);
    c.beginPath();c.moveTo(0,29);c.bezierCurveTo(-21,68,d*24,51,6*sin(t*8),87);
    c.strokeStyle='#ffdec5';c.lineWidth=2;c.stroke();
    const g=c.createRadialGradient(-10,-13,4,0,0,36);
    g.addColorStop(0,d>0?'#99edff':'#ffa49b');g.addColorStop(1,d>0?'#4162d8':'#d71271');
    oval(c,0,33,6,5,g,2);oval(c,0,0,26,32,g,3);
    oval(c,-11,-19,7,4,'#fffdf9');
    for(const side of [-1,1]){
      const x=10*side;
      oval(c,x,-3,5,7,ink);
      c.beginPath();c.moveTo(x-side*6,-11+7*split);c.lineTo(x+side*6,-11-4*split);
      c.lineWidth=4;c.strokeStyle=ink;c.stroke();
    }
    oval(c,0,12,6,2+7*split,ink);
    c.restore();
    // Two halves drift after the couple has split.
    c.save();c.translate(78+18*split*d,-40+20*split);c.scale(d,1);c.rotate(.4*split);
    c.fillStyle='#ff425d';c.strokeStyle='#ffdccf';c.lineWidth=2;c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(12,-18,31,2,0,20);c.lineTo(4,9);c.lineTo(0,7);c.closePath();
    c.fill();c.stroke();c.restore();
  }
}

export function paintMemory(c:Pen,t:number,pick:number,x:number,y:number){
  const f=reelAt(t,pick);
  if(!f)return;
  c.save();c.translate(x,y);c.globalAlpha*=f.opacity;c.lineJoin=c.lineCap='round';
  c.fillStyle='#090f23';c.beginPath();c.roundRect(-182,-100,364,200,12);c.fill();c.clip();
  c.fillStyle='#ffe2a9';
  for(let i=-12;i<=12;i++)for(const d of [-1,1])c.fillRect(i*16+Math.floor(t*24)%16,d*92-3,9,6);
  c.beginPath();c.roundRect(-176,-83,352,166,6);c.clip();
  const g=c.createRadialGradient(0,20,10,0,10,173);
  g.addColorStop(0,f.nova?'#b24a99':'#917046');g.addColorStop(1,f.nova?'#311d59':'#1f3551');
  c.fillStyle=g;c.fillRect(-176,-83,352,166);
  if(f.nova)balloons(c,t,f);
  baby(c,t,f);
  c.fillStyle='#0c133026';
  for(let i=-82;i<83;i+=5)c.fillRect(-176,i,352,1);
  oval(c,-157,-65,5,5,sin(t*11)>0?'#ff5257':'#bd344a');
  label(c,f.nova?'NOVA':'KAELEN',-111,-64,18,'#fff5cd');
  label(c,'0'+Math.floor(t)+' / 04',134,-64,18,'#fff5cd');
  label(c,f.caption,0,60,30+2*f.yell*sin(t*33),'#ffdf84');
  c.restore();
}
