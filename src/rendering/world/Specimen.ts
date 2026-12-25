import { lastLooks, type LookId } from '../../rpg/LastLooks';
import { drawGlow } from '../GlowSprites';

type C=CanvasRenderingContext2D;
const ink='#152132',cream='#ffffe8',lime='#baff29';
function oval(c:C,x:number,y:number,w:number,h:number,col:string|CanvasGradient,border=0) {
  c.beginPath(); c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fillStyle=col;c.fill();
  if(border){c.strokeStyle=ink;c.lineWidth=border;c.stroke();}
}
function line(c:C,col:string,w:number,...points:number[]) {
  c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.stroke();
}

/** One jump, a brief accident, then a soft landing. Shared with the shaft. */
export function specimen(c:C,id:LookId|undefined,t:number,age:number,look=0) {
  const phase=Math.min(1,Math.max(0,age/1.1));
  const lift=Math.sin(phase*Math.PI)**2;
  const hit=Math.sin(Math.max(0,Math.min(1,(phase-.25)*1.6))*Math.PI)**2;
  const squash=(id==='pancake'?.76:0)*hit;
  const split=id==='saw'?hit*8:0;
  const pop=id==='pop'?hit:0;
  const shock=id==='short'?hit:0;
  const y=-21*lift+16*squash;
  const dx=Math.max(-2.2,Math.min(2.2,look*.02));
  c.save();c.lineCap='round';c.lineJoin='round';
  c.translate(2*shock*Math.sin(t*35),y);
  if(shock>.1) for(const side of [-1,1]) {
    const x=side*14;
    line(c,'#a354ff',5,x,-10,x*1.6,-21,x,-20,x*1.35,-31);
    line(c,cream,2,x,-10,x*1.6,-21,x,-20,x*1.35,-31);
  }
  if(hit>0) for(let i=0;i<8;i++){
    const a=i*Math.PI/4+t*.6;
    oval(c,Math.cos(a)*25,Math.sin(a)*22,hit*2.7,hit*3.4,lime);
  }
  const jelly=c.createRadialGradient(-7,-12,1,1,-1,22);
  jelly.addColorStop(0,'#f7ff6b');jelly.addColorStop(.38,lime);
  jelly.addColorStop(.75,'#68da13');jelly.addColorStop(1,'#14643b');
  c.save();
  c.scale(1+squash*.32,(1-squash)*(1-.88*pop)*(1+.045*Math.sin(t*4)));
  if(split>0){
    for(const s of [-1,1]) {
      c.save();c.translate(s*split,0);c.rotate(s*split*.035);
      c.beginPath();c.rect(s<0?-24:0,-24,24,48);c.clip();
      oval(c,0,0,19,18,jelly,2.4);line(c,'#eaff91',3,0,-15,0,15);
      c.restore();
    }
    line(c,'#c7fa56',2.4,-split,5,0,8,split,6);
  } else oval(c,0,0,19,18,jelly,2.4);
  oval(c,-10-split,-11,4,2,cream);
  oval(c,-15-split,-7,1.5,1.5,cream);
  c.restore();
  for(const s of [-1,1]) {
    const x=s*(7+split+6*pop),eyeY=-4-5*squash-pop*(s<0?15:6);
    oval(c,x,eyeY,7.3,8,cream,1.7);
    if(shock>.4) {
      for(const k of [-1,1])line(c,ink,2.3,x-3,eyeY-3*k,x+3,eyeY+3*k);
    }else{
      const px=x+dx*(1-hit)-s*hit*2;
      oval(c,px,eyeY+hit,3.8,4.6,ink);
      oval(c,px-1.3,eyeY+hit-1.6,1.3,1.3,cream);
    }
    oval(c,s*(14+split),4,3.2,1.9,'#ff994a');
  }
  if(split<3) {
    const mouth=2+hit*4;
    oval(c,0,7-3*squash,6+hit*3,mouth,ink);
    oval(c,1,7+mouth*.51-3*squash,3,mouth*.4,'#ff7892');
    if(id==='soup' && hit>.05) {
      line(c,'#64a804',7,0,8,3,12,4,8+23*hit);
      line(c,'#f6ff78',3,0,8,2,12,3,8+19*hit);
      oval(c,4,8+23*hit,5,4,lime);
    }
  }
  if(id==='shot' && hit>.12) {
    const x=-35+phase*66;
    line(c,'#ffb235',2.5,-25,7,x,7);
    oval(c,x,7,9,4,'#ffac29',1.6);
    line(c,cream,1.7,x-5,5,x+4,5);
  }
  c.restore();
}

export function specimenJar(c:C,x:number,y:number,id:LookId|undefined,t:number,age:number,look:number) {
  const tint=lastLooks.find(l=>l.id===id)?.tint??'#90ffff';
  c.save();c.translate(x,y);
  drawGlow(c,tint,0,-8,83,.48);
  const glass=c.createLinearGradient(-34,0,34,0);
  ['#2b8c91','#094359','#071c36','#145468','#5dddc6'].forEach((col,i)=>glass.addColorStop(i/4,col));
  c.beginPath();c.roundRect(-34,-46,68,91,16);
  c.fillStyle=glass;c.fill();c.strokeStyle=ink;c.lineWidth=6;c.stroke();
  c.strokeStyle='#acfffe';c.lineWidth=2;c.stroke();
  c.save();c.clip();
  for(let i=0;i<9;i++){
    const v=(t*.24+i*.23)%1;
    oval(c,25*Math.sin(i*9+t),37-v*84,1+i%3,1+i%3,'#b7fff889');
  }
  oval(c,0,33,27,6,'#031e29');
  drawGlow(c,'#92ff33',0,20,45,.46);
  c.translate(0,14);specimen(c,id,t,age,look);
  c.restore();
  line(c,'#ffffffaa',4,-28,-12,-28,-32,-25,-36);
  line(c,'#ffffff66',2,29,17,29,25);
  const brass=c.createLinearGradient(-31,0,31,0);
  ['#6c3925','#ffdc7f','#bc722a','#7f401b','#eba957'].forEach((col,i)=>brass.addColorStop(i/4,col));
  for(const v of [-46,41]) {
    c.beginPath();c.roundRect(-31,v-6,62,12,4);
    c.fillStyle=brass;c.fill();c.strokeStyle=ink;c.lineWidth=2.8;c.stroke();
    line(c,'#ffe59c',1,-26,v-4,25,v-4);
    for(const k of [-23,23])oval(c,k,v,2.4,2.4,'#fff0ad',1.4);
  }
  oval(c,0,41,9,9,brass,2);oval(c,0,41,5,5,tint,1.6);oval(c,-1,39,2,1,cream);
  c.restore();
}
