import { drawGlow } from '../GlowSprites';
import { WORLD_FONT } from './WorldArt';

type Pen=CanvasRenderingContext2D;
const {sin,cos,PI,exp,min,max}=Math;
const ink='#160f2c', gold='#ffcb70';
const clamp=(t:number)=>min(1,max(0,t));
const pop=(t:number)=>1-(1-clamp(t))**3;
const arc=(t:number)=>t>0 && t<1?4*t*(1-t):0;

/** Relative to the last answering beat. Playback is independent of frame rate. */
export function answerPose(t:number,pick:number) {
  const jump=pick===0;
  const impact=t-2.1;
  const flight=jump?arc((t-1.25)/.85):0;
  const landing=jump && impact>=0?exp(-6*impact)*cos(impact*24):0;
  const whisper=jump?0:arc((t-.6)/.7)+arc((t-1.6)/.7);
  const stretch=flight*.06-landing*.31-(jump?.28*arc((t-.89)/.36):0);
  return {flight,landing,stretch,whisper,impact:jump?impact:-1};
}

export function childPose(t:number,pick:number,n:number) {
  const start=n===0?.6:1.6;
  const spoken=pick===1 && t>=start;
  const flash=spoken?pop((t-start)/.26):0;
  const hop=pick===0?arc((t-.05-n*.4)/.4)*43+arc((t-2.1)/.61)*73:flash*5;
  return {hop,flash,spoken};
}

function oval(c:Pen,x:number,y:number,rx:number,ry:number,color:string) {
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,PI*2);c.fill();
}

function heart(c:Pen,size:number,color:string) {
  c.save();
  c.scale(size/24,size/24);
  c.beginPath();c.moveTo(0,22);c.bezierCurveTo(-52,-12,-12,-37,0,-12);
  c.bezierCurveTo(12,-37,52,-12,0,22);c.closePath();
  c.fillStyle=color;c.fill();c.strokeStyle=ink;c.lineWidth=3;c.stroke();
  oval(c,-14,-11,4,3,'#fffada');
  c.restore();
}

function mountain(c:Pen,t:number,pick:number) {
  const {stretch,flight,landing,whisper,impact}=answerPose(t,pick);
  const glow=.25+.27*exp(-7*(t%1.25));
  drawGlow(c,gold,0,-51-40*flight,154,glow);
  oval(c,0,0,91-35*flight,9-4*flight,'#090723bb');
  c.save();
  c.translate(0,-flight*40);
  const rise=pop(t/.42);
  c.scale(1-stretch*.66,(1+stretch)*rise);
  c.beginPath();c.moveTo(-92,0);
  c.lineTo(-67,-52);c.lineTo(-56,-46);c.lineTo(-31,-102);
  c.lineTo(-20,-94);c.lineTo(-3,-132);c.lineTo(15,-108);
  c.lineTo(29,-114);c.lineTo(53,-62);c.lineTo(64,-69);c.lineTo(96,0);c.closePath();
  const rock=c.createLinearGradient(0,-127,0,0);
  rock.addColorStop(0,'#ffb554');rock.addColorStop(.38,'#a04754');rock.addColorStop(1,'#391e47');
  c.fillStyle=rock;c.fill();c.strokeStyle=ink;c.lineWidth=6;c.stroke();
  c.beginPath();c.moveTo(-83,-6);c.lineTo(-65,-42);c.lineTo(-54,-36);c.lineTo(-28,-89);
  c.lineTo(-19,-84);c.lineTo(-2,-119);c.lineTo(13,-99);c.lineTo(26,-104);
  c.strokeStyle=gold;c.lineWidth=3;c.stroke();
  c.beginPath();c.moveTo(-3,-120);c.lineTo(-7,-94);c.lineTo(-20,-76);c.lineTo(-11,-70);
  c.lineTo(-17,-59);c.lineTo(-9,-54);c.strokeStyle='#ffae56';c.stroke();
  c.translate(0,-40+sin(t*3)*1.5);
  for(const d of [-1,1]){
    c.beginPath();c.moveTo(d*33,-6);
    c.quadraticCurveTo(d*25,flight>.4 || landing>.22?-20:7,d*17,-6);
    c.strokeStyle='#ffe9ad';c.lineWidth=5;c.stroke();
    oval(c,d*36,5,8,4,'#ff746f');
  }
  if(whisper>0 || flight>.2) {
    oval(c,0,6,6,5+8*whisper+flight*4,ink);
    oval(c,0,8+7*whisper+flight*4,4,3,'#ff9b72');
  } else {
    c.beginPath();c.moveTo(-11,5);c.quadraticCurveTo(0,19,11,5);
    c.strokeStyle='#ffe9ad';c.lineWidth=4;c.stroke();
  }
  c.translate(0,-33);
  heart(c,17+glow*6,'#ff5679');
  c.restore();
  if(impact>=0 && impact<.85){
    const u=impact/.85;
    c.save();c.globalAlpha*=1-u;
    c.strokeStyle=gold;c.lineWidth=6*(1-u);
    c.beginPath();c.ellipse(0,0,85+u*204,5+u*25,0,0,2*PI);c.stroke();
    for(let i=0;i<16;i++){
      c.save();
      const elapsed=impact/(.48+(i%5)*.09);
      c.translate((i%2?1:-1)*(57+impact*(130+13*i)), -arc(elapsed)*(43+19*(i%4)));
      c.rotate(impact*(8+i));c.fillStyle=i%3?'#ed9654':'#ffdda0';
      if(elapsed<1)c.fillRect(-4,-6,8,12);
      c.restore();
    }
    c.restore();
  }
}

function child(c:Pen,t:number,pick:number,n:number) {
  const {hop,spoken,flash}=childPose(t,pick,n);
  const d=n===0?-1:1, color=n===0?'#64f8b8':'#c794ff';
  if(spoken && t<2.95){
    for(let i=0;i<3;i++) {
      const u=(t-(n===0?.6:1.6)-i*.12)/.65;
      if(u<=0 || u>=1)continue;
      c.save();c.translate(0,-36);c.scale(d,1);
      c.globalAlpha*=sin(u*PI);
      c.strokeStyle=color;c.lineWidth=4;
      c.beginPath();c.arc(0,0,56+u*100,-.46,.4);c.stroke();
      c.restore();
    }
  }
  const x=d*(137+6*sin(2*t+n)),y=-26-hop;
  c.save();c.translate(x,0);
  oval(c,0,0,32-hop*.18,5,ink);
  drawGlow(c,color,0,y,83,.36+flash*.22);
  c.translate(0,y);
  c.save();c.rotate(.11*sin(t*4+n)+d*.012*hop);
  c.scale(1-.002*hop,1+.002*hop);
  heart(c,26,color);
  if(hop>60) {
    oval(c,0,6,4,6,ink);
  } else {
    c.beginPath();c.moveTo(-4,5);c.quadraticCurveTo(0,10,4,5);
    c.strokeStyle=ink;c.lineWidth=2.5;c.stroke();
  }
  for(const side of [-1,1]){
    oval(c,side*9,-3,6,7,'#fff8ea');
    oval(c,side*9-d*2,-4,4,5,ink);
    oval(c,side*9-d*2-1,-6,1.4,1.5,'white');
  }
  c.restore();
  if(spoken){
    c.globalAlpha*=flash;
    c.textAlign='center';c.font='900 29px '+WORLD_FONT;
    c.lineWidth=7;c.strokeStyle=ink;c.fillStyle=color;
    const label=n===0?'Vex…':'Nova…';
    c.strokeText(label,0,-27-flash*13);c.fillText(label,0,-27-flash*13);
  }
  c.restore();
}

/** The pulse display opens into a cross-section of Mother, the living mountain. */
export function paintAnswer(c:Pen,x:number,t:number,pick:number) {
  c.save();c.translate(x,-110);
  c.globalAlpha*=pop(t/.21);
  drawGlow(c,'#9b4384',0,-69,264,.36,159);
  const floor=c.createLinearGradient(0,-130,0,23);
  floor.addColorStop(0,'#10112900');floor.addColorStop(1,'#110e2ce7');
  c.fillStyle=floor;
  c.beginPath();c.ellipse(0,-41,205,76,0,0,PI*2);c.fill();
  c.strokeStyle='#683861';c.lineWidth=6;
  c.beginPath();c.moveTo(-178,0);c.lineTo(178,0);c.stroke();
  mountain(c,t,pick);
  child(c,t,pick,0);
  child(c,t,pick,1);
  c.restore();
}
