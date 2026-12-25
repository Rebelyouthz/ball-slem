import type { Enemy } from '../../world/Entities';
import { MATTER } from '../../world/Foes';
import { eviction } from './EvictionArt';
import type { Ctx } from './Parts';

const tau=Math.PI*2;
const sides=[-1,1] as const;

/** A folded pair of bat wings opens with the seal. The outer joint trails the downstroke. */
function mailWings(c: Ctx, sent: number) {
  const phase = sent * tau * 1.65;
  const extension = Math.min(1, sent * 6);
  for (const side of sides) {
    c.save();
    c.translate(21 * side, 4);
    c.scale(side * extension, extension);
    c.rotate(-.43 - Math.sin(phase) * .64);
    const tip = 10 * Math.cos(phase) - 7;
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(-2, 1);
    c.quadraticCurveTo(9, -19, 20, -14);
    c.quadraticCurveTo(29, -14, 38, tip);
    c.quadraticCurveTo(25, tip + 1, 23, 8);
    c.quadraticCurveTo(15, 2, 12, 12);
    c.quadraticCurveTo(6, 6, 1, 10);
    c.closePath();
    c.fillStyle = '#294f7d'; c.fill();
    c.strokeStyle = '#11172b'; c.lineWidth = 3.6; c.stroke();
    c.strokeStyle = '#75fbef'; c.lineWidth = 1.7; c.stroke();
    c.beginPath();
    c.moveTo(12, 11); c.quadraticCurveTo(12, -6, 19, -13);
    c.lineTo(23, 7); c.stroke();
    c.restore();
  }
}

/** Local to the enemy. Its actual body handles gravity, scrolling and interpolation. */
export function finishArt(c:Ctx,e:Enemy,t:number,paint:()=>void) {
  const cut=e.finish!;
  const ink=MATTER[e.type].spray;
  const dark='#151624';
  const rim='#fff6d8';
  const pink='#f76c86';
  function oval(x:number,y:number,rx:number,ry:number,color:string) {
    c.fillStyle=color;
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);c.fill();
  }
  function line(x:number,y:number,u:number,v:number,color:string,width:number){
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  c.save();
  c.lineCap='round';
  c.globalAlpha*=Math.min(1,4*(1-t));
  const d=cut.dir;
  if (cut.kind === 'eviction') {
    eviction(c,t,d,paint);
  } else if(cut.kind==='letter'){
    // An open envelope catches the body. The flap shuts just too late for the eyes.
    const tuck=Math.min(1,t/.42);
    const shut=Math.max(0,Math.min(1,(t-.24)/.21));
    const sent=Math.max(0,(t-.45)/.55);
    const stamp=Math.min(1,sent*4);
    if (cut.banked) {
      // Compression on the stamping frame, then a short damped rebound.
      const k = .29 * Math.exp(-sent * 7) * Math.sin(sent * 18);
      c.rotate(d * (.11 * Math.sin(t * tau) + sent * .24));
      c.scale(1 + k, 1 / (1 + k));
      if (sent > 0) mailWings(c, sent);
    } else c.rotate(d*(t*1.1-.18));
    c.lineJoin='round';
    const flap=(height:number,color:string)=>{
      c.beginPath();c.moveTo(-26,-13);c.lineTo(0,-13+height);c.lineTo(26,-13);
      c.closePath();c.fillStyle=color;c.fill();c.strokeStyle=dark;c.lineWidth=2;c.stroke();
    };
    c.save();
    c.translate(0,24*(1-tuck));
    c.fillStyle='#956848';c.fillRect(-26,-13,52,32);
    if(shut<.5)flap(40*shut-20,'#c79f6d');
    c.restore();
    if(tuck<1){
      c.save();
      const squeeze=Math.pow(tuck,2);
      c.translate(0,-11*Math.sin(tuck*Math.PI)+squeeze*5);
      c.scale(1-.48*squeeze,1-.94*squeeze);
      paint();
      c.restore();
    }
    c.save();
    c.translate(0,24*(1-tuck));
    c.beginPath();c.moveTo(-26,-13);c.lineTo(0,4);c.lineTo(26,-13);
    c.lineTo(26,19);c.lineTo(-26,19);c.closePath();
    c.fillStyle=cut.banked?'#88efe1':'#f9d59e';c.fill();c.strokeStyle=dark;c.lineWidth=2.6;c.stroke();
    line(-25,18,-5,1,'#b08156',2);line(25,18,5,1,'#b08156',2);
    if(shut>=.5)flap(42*shut-21,rim);
    if (cut.banked && shut > .5) {
      c.lineWidth = 2.5;
      for (let i=0; i<10; i++) line(-23+i*5,16,-21+i*5,13,i%2?'#13527b':rim,2.4);
    }
    if(sent>0){
      // A red wax skull hits the seam. The eyes leave in opposite directions.
      c.save();
      c.translate(0,6);c.scale(1.6-.6*stamp,1.6-.6*stamp);
      oval(0,0,10,10,dark);oval(0,0,8.5,8.5,cut.banked?'#ffad29':'#ef345a');
      if(cut.banked)oval(0,0,6.6,6.6,'#13364e');
      oval(0,-1,5.5,4.7,rim);c.fillStyle=rim;c.fillRect(-3,1,6,4);
      for(const side of sides)oval(side*2.2,-1,1.6,1.9,dark);
      c.restore();
      for(const side of sides){
        const x=side*(11+sent*(24+cut.speed*14));
        const y=cut.banked ? -14-(146+side*24)*sent+118*sent*sent
          : -14-(102+side*25)*sent+92*sent*sent;
        if(sent<.42)line(side*12,-8,x,y,ink,3.8-8*sent);
        oval(x,y,7,8,dark);oval(x,y,5.6,6.6,rim);oval(x-side*2,y+2,2.7,3,dark);
      }
    }
    c.restore();
  }else if(cut.kind==='saw'){
    // Two pieces rotate separately as the last strand stretches and tears.
    const gap=t*(27+cut.speed*21);
    c.rotate(-.27*d);
    if(t<.46){
      c.beginPath();
      c.moveTo(-gap,-4);c.quadraticCurveTo(0,32*t,gap,3);c.strokeStyle=ink;c.lineWidth=7-14*t;c.stroke();
    }
    for(const side of sides){
      c.save();
      c.translate(side*gap,side*t*19);
      c.rotate(side*t*1.6);
      c.beginPath();c.rect(side<0?-110:0,-105,110,210);c.clip();
      c.rotate(.27*d);
      paint();
      c.restore();
      const f=1-Math.min(1,t*3);
      if(f>0)line(side*gap,-21*f,side*gap,21*f,rim,1+3*f);
    }
    // A spring-loaded nut, or the little heart inside the shell.
    c.translate(0,-95*t+52*t*t);
    c.rotate(t*6*d);
    if(MATTER[e.type].sparks){
      c.beginPath();
      for(let i=0;i<6;i++)c.lineTo(11*Math.cos(i*tau/6),11*Math.sin(i*tau/6));
      c.closePath();c.fillStyle='#ffcb54';c.fill();c.strokeStyle=dark;c.lineWidth=2;c.stroke();
      oval(0,0,5,5,dark);
    }else{
      const k=1+.2*Math.sin(t*21);c.scale(k,k);
      c.beginPath();c.moveTo(0,10);c.bezierCurveTo(-24,-5,-6,-17,0,-6);
      c.bezierCurveTo(7,-17,24,-5,0,10);
      c.fillStyle='#ff427a';c.fill();c.lineWidth=2;c.strokeStyle=dark;c.stroke();
      oval(-6,-4,2,2,rim);
    }
  }else if(cut.kind==='press'){
    // A flattened body unfolds once. The halo comes down too fast and squashes it again.
    const rebound=Math.max(0,Math.sin((t-.08)*6.7));
    const sy=.16+rebound*.62;
    c.save();c.translate(0,18*(1-sy));c.scale(1.48-.5*sy,sy);
    paint();c.restore();
    const fall=Math.min(1,t/.55);
    const y=13-260*fall*(1-fall)-Math.abs(Math.sin(Math.max(0,t-.55)*12))*9;
    c.save();c.translate(0,y);c.rotate(Math.sin(8*t)*.26);
    c.beginPath();c.ellipse(0,0,23,6,0,0,tau);
    c.strokeStyle='#733513';c.lineWidth=6;c.stroke();
    c.strokeStyle='#ffe477';c.lineWidth=3.5;c.stroke();
    oval(-14,-4,5,1.3,'white');c.restore();
    if(t>.55){
      const f=(t-.55)*2.22;
      for(const side of sides){
        const x=side*(8+20*f);
        oval(x,15-64*f*(1-f),6,5,rim);
        oval(x-side*2,14-64*f*(1-f),2.6,3,dark);
      }
    }
  }else{
    // One last bite, with the dentures still chasing the departing player.
    c.save();c.rotate(d*t*5);c.scale(1-.48*t,1-.48*t);paint();c.restore();
    c.translate(-d*t*49,-13-89*t+39*t*t);
    c.rotate(-d*.26);
    const jaw=1+11*Math.abs(Math.sin(t*10));
    for(const side of sides){
      c.save();c.translate(0,side*jaw);c.scale(1,side);
      oval(0,3,18,8,dark);oval(0,3,16,6,pink);
      for(let i=-2;i<=2;i++){
        c.fillStyle=i===1?'#ffcf59':rim;
        c.fillRect(i*6-2.5,-1-i*i*.42,5,6);
      }
      c.restore();
    }
    if(jaw<3)for(const side of sides)line(side*20,0,side*28,-3,'#ffec89',3);
  }
  c.restore();
}
