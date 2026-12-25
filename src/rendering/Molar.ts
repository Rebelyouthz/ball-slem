import type { Chains } from '../game/dive/Chains';
import { drawSawBlade } from './SlimeGear';

export function drawMolar(c:CanvasRenderingContext2D,b:NonNullable<Chains['blade']>,time:number) {
  const color=b.back?'#ffbf57':'#63ffc8';
  c.save();
  c.lineCap='round';
  for(let i=0;i<b.tail.length;i++) {
    const point=b.tail[i], next=b.tail[i+1] ?? b;
    const k=(i+1)/b.tail.length;
    c.lineWidth=k*18;
    c.strokeStyle=color;
    c.globalAlpha=k*.51;
    c.beginPath(); c.moveTo(point.x,point.y); c.lineTo(next.x,next.y); c.stroke();
    if (i%3===0) {
      c.fillStyle='#edfff1'; c.globalAlpha=k;
      c.beginPath(); c.arc(point.x,point.y+Math.sin(22*time+i)*13,1.9*k,0,Math.PI*2); c.fill();
    }
  }
  c.globalAlpha=1;
  c.translate(b.x,b.y);
  drawSawBlade(c,0,0,17,time*23,color);
  c.fillStyle='#182a42'; c.strokeStyle=color; c.lineWidth=1.6;
  c.beginPath(); c.arc(0,0,10,0,Math.PI*2); c.fill(); c.stroke();
  // Enamel hub. The bearing spins independently of the teeth.
  c.rotate(.23*Math.sin(time*16));
  c.fillStyle='#fffbda';
  c.beginPath(); c.moveTo(-6,0);
  c.bezierCurveTo(-9,-7,-4,-8,0,-6); c.bezierCurveTo(6,-9,9,-3,6,1);
  c.bezierCurveTo(4,8,2,9,1,4); c.quadraticCurveTo(0,1,-1,4);
  c.bezierCurveTo(-2,10,-4,7,-6,0); c.fill();
  c.fillStyle='#2e1538'; c.fillRect(-4,-4,2,3); c.fillRect(2,-4,2,3);
  c.fillStyle='#ff626d'; c.fillRect(-1,0,2,2);
  c.restore();
}
