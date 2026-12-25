import type { LooseEye } from '../../game/dive/LooseEye';
import { WORLD_FONT } from '../world/WorldArt';
import type { GelPalette } from './gel';
import { TAU } from './shared';

/** The funeral wreath buckles inward on contact, then scatters its petals. */
export function drawLooseEye(c:CanvasRenderingContext2D,e:LooseEye,x:number,y:number,gel:GelPalette) {
  function oval(u:number,v:number,w:number,h:number,color:string) {
    c.fillStyle=color;
    c.beginPath();c.ellipse(u,v,w,h,0,0,TAU);c.fill();
  }
  c.save();
  c.translate(e.ring,e.floor-29);
  const crush=e.phase==='air'?0:Math.min(1,e.elapsed*5);
  if(e.phase==='air'||e.phase==='home'){
    c.globalAlpha*=1-crush;
    oval(0,29,25,4,'#00161ab0');
    c.scale(1+crush*.65,1-crush*.55);
    c.lineWidth=7;c.strokeStyle='#123632';c.beginPath();c.ellipse(0,0,19,27,0,0,TAU);c.stroke();
    for(let i=0;i<18;i++){
      const a=i/18*TAU;
      c.save();c.translate(Math.sin(a)*(19+27*crush),Math.cos(a)*(27+20*crush)-crush*16);
      c.rotate(-a+.8);
      oval(0,0,3.8,7,i%2?'#218367':'#48ba75');
      if(i%3===0) {
        for(let j=0;j<5;j++){c.rotate(TAU/5);oval(0,3,2.4,3.4,'#fff6db');}
        oval(0,0,2.3,2.3,'#ffb537');
      }
      c.restore();
    }
    c.rotate(-.27);
    c.fillStyle='#160f20';c.fillRect(-21,-29,42,16);
    c.font=`900 13px ${WORLD_FONT}`;
    c.fillStyle='#ffe1a0';c.textAlign='center';c.fillText('R.I.P.',0,-16);
  }
  c.restore();
  if(e.phase==='mouth')return;
  c.save();
  if(e.phase==='air'){
    // The prompt lives in the goal strip. Point at the moving eye without covering the HUD.
    c.strokeStyle = '#fff29f';
    c.lineWidth = 2.4;
    c.lineCap = 'round';
    const radius = 21 + 2 * Math.sin(e.age * 11);
    for (const a of [0, Math.PI]) {
      c.beginPath();
      c.arc(e.x, e.y, radius, a - .56, a + .56);
      c.stroke();
    }
    oval(e.x,e.floor,13,3,'#03172d99');
  }
  c.translate(e.x,e.y);
  const dy=y-e.y,dx=x-e.x;
  const scale=4.4/Math.max(1,Math.hypot(dx,dy));
  const squash=e.phase==='air'?Math.max(0,1-(e.floor-10-e.y)/14):0;
  c.scale(1+squash*.32,1-squash*.26);
  c.rotate(Math.sin(e.age*12)*.35);
  oval(0,0,15,14,gel.outline);
  oval(0,0,13,12,gel.hi);
  oval(0,0,11,10,'#cae9f1');
  oval(-.6,-1.3,10,8.5,'white');
  oval(dx*scale,dy*scale,5.6,6,'#112233');
  oval(dx*scale-1.6,dy*scale-2.2,2,2,'white');
  c.beginPath();c.moveTo(-12,-12);c.lineTo(3,-7);
  c.lineWidth=3.5;c.lineCap='round';c.strokeStyle=gel.outline;c.stroke();
  c.restore();
}
