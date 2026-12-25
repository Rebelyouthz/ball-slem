import { drawGlow } from '../GlowSprites';
import { WORLD_FONT } from './WorldArt';

type Pen=CanvasRenderingContext2D;
const ink='#170f2b';
const {sin,PI,exp,min,max}=Math;
const unit=(t:number)=>min(1,max(0,t));
const ease=(t:number)=>unit(t)**2*(3-2*unit(t));
const bounce=(t:number)=>t>0?exp(-6*t)*sin(20*t):0;
const panelX=(i:number)=>66+(i%2)*37;
const panelY=(i:number)=>-248+36*Math.floor(i/2);

/** Seconds since the line reeled in. No clocks advance when paused. */
export function shiftAt(age:number, pick:number) {
  const arrive=unit(age/.5), leave=unit((age-3.8)/.5);
  const stage=arrive-leave;
  const parcel=pick===1;
  const presses=parcel?0:min(8,max(0,Math.floor((age-.86)/.15+1e-8)+1));
  const short=parcel?0:max(0,age-2.23);
  const load=parcel?unit((age-.59)/.44):0;
  const drip=parcel?unit((age-1.83)/.54):0;
  return {stage,parcel,presses,short,load,drip};
}

function plate(c:Pen,x:number,y:number,w:number,h:number,r:number,color:string|CanvasGradient,size=3){
  c.beginPath();c.roundRect(x,y,w,h,r);
  c.fillStyle=color;c.fill();c.strokeStyle=ink;c.lineWidth=size;c.stroke();
}
function oval(c:Pen,x:number,y:number,w:number,h:number,color:string,line=0){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,2*PI);c.fill();
  if(line){c.lineWidth=line;c.strokeStyle=ink;c.stroke()}
}
function stroke(c:Pen,color:string,width:number){
  c.lineWidth=width;c.strokeStyle=color;c.stroke();
}

type Mood='happy'|'dazed'|'straining'|'excited';
export function recruit(c:Pen,x:number,y:number,k:number,tilt:number,t:number,mood:Mood='happy',squash=0,flight=0) {
  c.save();c.translate(x,y);c.rotate(tilt);c.scale(k,k);
  c.translate(0,34);c.scale(1+squash,1-squash);c.translate(0,-34);
  const g=c.createRadialGradient(-15,-21,4,0,0,48);
  g.addColorStop(0,'#a1f777');g.addColorStop(.55,'#30d8a0');g.addColorStop(1,'#047783');
  c.beginPath();c.moveTo(-26,34);
  c.bezierCurveTo(-59,34,-39,14,-38,3);
  c.bezierCurveTo(-33,-54,32,-45,37,2);
  c.bezierCurveTo(39,20,60,34,27,34);c.closePath();c.fillStyle=g;c.fill();stroke(c,ink,4);
  for (const d of [-1,1]) {
    const ex=d*14;
    oval(c,ex,0,13,14,'#fffae4',2.4);
    if(mood==='dazed') {
      c.beginPath();c.moveTo(ex-5,-6);c.lineTo(ex+5,6);c.moveTo(ex-5,6);c.lineTo(ex+5,-6);stroke(c,ink,4);
    } else {
      const px=ex+(mood==='excited'?6:0);
      oval(c,px,0,8,10,ink);oval(c,px-2,-4,3,3,'white');
    }
    oval(c,d*27,12,6,3,'#ff89a1');
  }
  if(mood==='straining'){
    c.beginPath();c.moveTo(-8,18);c.quadraticCurveTo(0,9,8,18);stroke(c,ink,3);
  } else {
    oval(c,0,17,8,mood==='excited'?7:4,ink);oval(c,1,19,4,2,'#ff7793');
  }
  oval(c,-30,-7,3,5,'#fffad0');
  // Uniform tie swings independently of the soft body.
  c.save();c.translate(0,26);c.rotate(.19*sin(9*t)-tilt*.8);
  c.beginPath();c.moveTo(0,-3);c.lineTo(9,8);c.lineTo(0,15);c.lineTo(-9,8);c.closePath();
  c.fillStyle='#fe4665';c.fill();stroke(c,ink,2.4);
  oval(c,0,0,6,4,'#ffb56a',2);c.restore();
  c.save();c.translate(0,-23-flight);c.rotate(.05*sin(t*4)+flight*.025);
  plate(c,-30,-16,60,20,6,'#424e91');plate(c,-33,-3,67,7,3,'#211d4d');
  c.fillStyle='#ffc053';c.fillRect(-28,-7,56,4);
  oval(c,0,-9,8,8,'#ffc450',2);oval(c,-2,-11,3,3,'#fffee6');
  c.restore();c.restore();
}

function buttons(c:Pen,t:number,presses:number,short:number) {
  c.save();c.translate(0,-210*(1-ease(t/.48)));
  const shake=short?sin(54*short)*exp(-6*short)*10:0;
  c.translate(shake,0);
  plate(c,40,-277,89,165,14,'#b9713c',5);
  plate(c,46,-269,77,151,9,'#29203e');
  for(let i=0;i<8;i++){
    const x=panelX(i), y=panelY(i);
    const lit=i<presses && !short;
    const depth=lit?5*exp(-20*(t-.86-i*.15)):0;
    oval(c,x,y,16,16,'#603747',2);
    if(lit) drawGlow(c,'#ffba43',x,y,30,.65);
    oval(c,x,y+depth-2,14,14,lit?'#ffcd42':'#716980',2);
    c.font='900 20px '+WORLD_FONT;c.textAlign='center';c.fillStyle=lit?ink:'#ffeee9';
    c.fillText(''+(i+1),x,y+depth+5);
  }
  if(short){
    drawGlow(c,'#fff4c2',84,-180,170,exp(-9*short));
    for(let i=0; i<10; i++){
      const u=unit(short*1.35-i*.018), x=79+sin(i*7)*140*u, y=-198-u*213+296*u*u;
      if(u>0 && u<1)oval(c,x,y,4*(1-u),8*(1-u),'#ffe357');
    }
    for(let i=0;i<5;i++){
      const u=unit(short-.13*i);
      if(u>0 && u<1){c.save();c.globalAlpha*=1-u;
        oval(c,77+14*sin(i+6*u),-180-u*105,8+u*27,9+u*25,'#4e4b65');c.restore()}
    }
  }
  c.restore();
}

function shipment(c:Pen,t:number,load:number,drip:number) {
  const y=-234-155*(1-load**2)+bounce(t-1.03)*22+sin(t*5)*3;
  for(const d of [-1,1]){
    const x=54*d, gripY=-145+(y+40+145)*ease((t-.75)/.28);
    c.beginPath();c.moveTo(d*28,-130);c.quadraticCurveTo(d*66,-126,x,gripY);
    stroke(c,ink,15);stroke(c,'#2ccf94',10);
    oval(c,x,gripY,13,9,'#41eaaa',3);
  }
  c.save();c.translate(0,y);c.rotate(.04*sin(t*6));
  plate(c,-77,-40,154,80,9,'#bc6b3b',4);
  plate(c,-78,-39,156,25,5,'#ffb355');
  c.fillStyle='#401828';c.fillRect(-76,-10,152,8);
  for(const d of [-1,1]){
    const x=d*18-24;
    oval(c,x,-6,16,18,'#fffcd7',3);oval(c,x+3,-2,7,10,ink);
    oval(c,x+5,-5,2,2,'white');
  }
  oval(c,-25,23,9,7,ink);
  plate(c,25,-31,42,37,3,'#ffb888',2);
  c.fillStyle='#671634';c.font='900 20px '+WORLD_FONT;c.textAlign='center';c.fillText('VEX',46,-6);
  c.restore();
  const grow=ease((t-1.23)/.6);
  if(grow && drip<1) {
    const dy=(y+17)*(1-drip*drip)-117*drip*drip;
    const dx=48+58*drip;
    oval(c,dx,dy,10*grow,16*grow,'#51eafa',2);oval(c,dx-3,dy-5,3*grow,6*grow,'white');
  }
  if(drip===1){
    oval(c,106,-114,21*ease((t-2.37)*8),4,'#82faff');
    const u=unit((t-2.37)*2.6);
    if(u<1)for(let i=-2;i<=2;i++) oval(c,106+i*20*u,-117-116*u*(1-u),3,5*(1-u),'#99fffd');
  }
}

/** A temporary work platform slides out above the exit sign, then the recruit hops back to Vex. */
export function firstShift(c:Pen,t:number,pick:number,cx:number,x:number,y:number) {
  const {stage,parcel,presses,short,load,drip}=shiftAt(t,pick);
  if(stage===0){recruit(c,x,y,.53,.08*sin(t*5),t);return}
  c.save();c.translate(cx,0);
  c.save();c.globalAlpha*=min(stage*2,1);
  c.scale(ease(stage),1);
  plate(c,-154,-114,308,19,8,'#7f4a35',4);
  plate(c,-154,-115,308,8,4,'#ffbb64',2);
  for(let i=-3;i<=3;i++)oval(c,44*i,-101,3,3,'#ffe9a8');
  c.restore();
  c.save();c.translate(0,-114);c.scale(stage,stage);c.translate(0,114);
  c.globalAlpha*=ease(stage);
  if(parcel){
    if(load>0)shipment(c,t,load,drip);
  } else buttons(c,t,presses,short);
  c.restore();
  const sx=(x-cx)*(1-stage)+(parcel?0:-62)*stage;
  const sy=y*(1-stage)-148*stage-236*stage*(1-stage);
  oval(c,parcel?0:-62,-114,44*stage,6*stage,'#26112ca1');
  const strain=load===1;
  const mood=short?'dazed':strain?'straining':!parcel && presses?'excited':'happy';
  const squash=.23*bounce(t-.5)+(strain?.1+.21*bounce(t-1.03):.03*sin(14*t));
  recruit(c,sx,sy,.53+.47*stage,.13*sin(12*t)*(parcel?.4:1),t,mood,squash,short && short<.53?43*max(0,sin(short*6)):0);
  if(!parcel && t>.63 && t<2.23){
    const press=7*unit((t-.86)/1.05);
    const i=Math.floor(press),j=min(7,i+1), mix=ease(press-i);
    const reach=ease((t-.63)/.23)*(1-ease((t-2)/.23));
    const dx=-27+(panelX(i)*(1-mix)+panelX(j)*mix+27)*reach;
    const dy=-144+(panelY(i)*(1-mix)+panelY(j)*mix+144)*reach;
    c.beginPath();c.moveTo(-27,-130);c.quadraticCurveTo(17,-119-23*sin(press*PI),dx,dy);
    stroke(c,ink,14);stroke(c,'#38d498',9);oval(c,dx,dy,11,11,'#57ee9a',3);oval(c,dx-3,dy-4,4,3,'white');
  }
  c.restore();
}

export function postie(c:Pen,x:number,floor:number,t:number) {
  const leap=Math.abs(sin(t*7));
  const sway=sin(t*7)*.18;
  c.save();c.translate(x,floor-19-leap*20);
  if(Math.cos(t*1.6)<0)c.scale(-1,1);
  recruit(c,0,0,.54,sway,t,'happy',.13*(1-leap));
  c.translate(-15,8);c.rotate(-.25-sway);
  plate(c,-12,-8,24,16,2,'#ffd688',2);
  c.beginPath();c.moveTo(-11,-7);c.lineTo(0,2);c.lineTo(11,-7);stroke(c,'#a35840',2);
  oval(c,0,2,3,3,'#bd2747');
  c.restore();
}
