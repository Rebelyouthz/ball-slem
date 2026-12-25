import { SHAFT_L, SHAFT_R } from '../core/Constants';
import type { GameSimulation } from '../game/GameSimulation';

type Pen = CanvasRenderingContext2D;
const tau=Math.PI*2;
function dot(c: Pen,x:number,y:number,r:number,fill:string) {
  c.fillStyle=fill; c.beginPath(); c.arc(x,y,r,0,tau); c.fill();
}

function urn(c:Pen,sim:GameSimulation,x:number,y:number) {
  const {player:p,gear,time:t}=sim;
  const left=gear.urnLeft;
  const side=x<SHAFT_L+58 ? 1 : x>SHAFT_R-58 ? -1 : -p.facing;
  const urgent=left<=1+1e-8;
  c.save();
  c.translate(x+side*(p.r+18), y-p.r-13+2*Math.sin(t*7));
  const size=urgent ? 1.14+.09*Math.sin(t*21) : 1;
  c.scale(size,size);
  dot(c,0,0,19,'#101427e8');
  c.strokeStyle=urgent?'#ffbb57':'#acfe66'; c.lineCap='round'; c.lineWidth=2.5;
  c.beginPath(); c.arc(0,0,18,-tau/4,-tau/4+tau*left/6); c.stroke();
  c.save();
  c.rotate(Math.max(-.38,Math.min(.38,-p.vx/1200))+.09*Math.sin(t*8));
  c.beginPath(); c.moveTo(-6,-9); c.bezierCurveTo(-6,-6,-17,1,-6,11);
  c.lineTo(6,11); c.bezierCurveTo(17,1,6,-6,6,-9); c.closePath();
  c.fillStyle='#38605b'; c.fill(); c.strokeStyle='#d2ffce'; c.lineWidth=1.6; c.stroke();
  c.save(); c.clip();
  const level=6-14*left/6, slosh=Math.sin(t*11)*2+Math.max(-3,Math.min(3,p.vx*.008));
  const acid=c.createLinearGradient(0,level,0,11);
  acid.addColorStop(0,'#eaff77'); acid.addColorStop(1,'#2ba21d');
  c.fillStyle=acid;
  c.beginPath(); c.moveTo(-12,level-slosh); c.quadraticCurveTo(0,level+3,12,level+slosh);
  c.lineTo(13,15); c.lineTo(-13,15); c.fill();
  for(let i=0;i<3;i++) dot(c,i*4-4,9-((t*10+i*5)%14),1.2,'#eeffaf');
  c.restore();
  c.fillStyle='#ffcb69'; c.fillRect(-8,10,16,3); c.fillRect(-8,-11,16,4);
  dot(c,0,-12,2.4,'#ffb24c'); dot(c,-6,-2,1.9,'#fff');
  c.restore();
  c.font='900 13px sans-serif'; c.textAlign='center'; c.lineWidth=4;
  c.strokeStyle='#101427'; c.fillStyle=urgent?'#ffcf76':'#deffc6';
  const label=(urgent ? Math.max(.1,left).toFixed(1) : Math.ceil(left-1e-8))+'s';
  c.strokeText(label,0,-22); c.fillText(label,0,-22);
  c.restore();
}

export function drawUrn(c:Pen,sim:GameSimulation,x:number,y:number) {
  if (sim.gear.urn) urn(c,sim,x,y);
  const a=sim.gear.priest;
  if (!a || a.room!==sim.side) return;
  const k=a.age/.58;
  c.save();
  c.translate(a.x+a.side*(20+115*k),a.y-15-320*k*(1-k));
  c.scale(a.side,1); c.rotate(.31+.45*Math.sin(k*6));
  c.globalAlpha *= Math.min(1,(1-k)*5);
  c.lineJoin='round'; c.lineCap='round';
  // A pair of flailing sleeves, a dropped prayer book and a very small cassock.
  for(const sign of [-1,1]) {
    const swing=sign*Math.cos(k*17);
    c.strokeStyle='#171329'; c.lineWidth=5;
    c.beginPath(); c.moveTo(sign*4,7); c.lineTo(sign*6+swing*5,14); c.stroke();
    c.beginPath(); c.moveTo(sign*4,-3); c.lineTo(sign*13,-11+swing*6); c.stroke();
    dot(c,sign*13,-11+swing*6,3,'#b3f049');
  }
  c.save(); c.translate(-15-44*k,-9+40*k*k); c.rotate(-k*13);
  c.fillStyle='#743044'; c.fillRect(-6,-8,12,16); c.fillStyle='#ffe9be'; c.fillRect(-5,-7,9,12);
  c.fillStyle='#b5736f'; c.fillRect(-4,-4,7,1); c.fillRect(-4,-1,6,1); c.restore();
  c.fillStyle='#201c37'; c.strokeStyle='#e2d4ff'; c.lineWidth=1.5;
  c.beginPath(); c.moveTo(-6,-6); c.lineTo(6,-6); c.lineTo(11,10); c.lineTo(-10,10); c.closePath(); c.fill(); c.stroke();
  c.fillStyle='#fff3db'; c.fillRect(-3,-7,6,5);
  c.fillStyle='#ffcb53'; c.fillRect(-1,-1,2,9); c.fillRect(-4,1,8,2);
  dot(c,0,-15,11,'#211634'); dot(c,0,-15,9.5,'#91cf48');
  for(const eye of [-5,3]) {
    dot(c,eye,-17,4.6,'#fff'); dot(c,eye-1,-16,1.8,'#1b1534');
    dot(c,eye-1,-23,1.5,'#fcfff0');
  }
  dot(c,-1,-10,3.2,'#401739'); dot(c,-2,-9,1.3,'#ff798f');
  c.restore();
}
