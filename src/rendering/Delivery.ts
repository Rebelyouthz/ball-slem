import { deliveryTime, deliveryX, strideTime } from '../game/dive/Chains';
import type { GameSimulation } from '../game/GameSimulation';
import { tr } from '../i18n';

type Pen = CanvasRenderingContext2D;
const tau = Math.PI * 2;

function target(c: Pen, x: number, y: number, k: number) {
  c.save();
  c.translate(x,y);
  c.rotate(k * 1.4);
  c.fillStyle = '#b7ff4c1c';
  c.strokeStyle = '#ddff8b';
  c.lineWidth = 2;
  c.beginPath(); c.arc(0,0,13,0,tau); c.fill(); c.stroke();
  for (let i=0;i<4;i++) {
    c.rotate(tau/4);
    c.beginPath(); c.moveTo(0,8); c.lineTo(0,19); c.stroke();
  }
  c.restore();
}

/** The last segment of the ride is the only time a jump releases the parcel. */
export function exitCue(c: Pen, x: number, y: number, left: number, facing: number) {
  const jump = left <= .45;
  c.save(); c.translate(x,y);
  c.lineCap = 'round';
  c.lineWidth = 6; c.strokeStyle = '#0c1828d1';
  c.beginPath(); c.arc(0,0,43,0,tau); c.stroke();
  c.lineWidth = 3.5; c.strokeStyle = jump ? '#ddff64' : '#ff9258';
  const k = jump ? left / .45 : (left-.45) / 2.95;
  c.beginPath(); c.arc(0,0,43,-tau/4,-tau/4+tau*k); c.stroke();
  if (left < 1.25) {
    const dx = deliveryX(x, facing || 1) - x;
    if (Math.abs(dx) > 68) {
      c.globalAlpha = jump ? 1 : .58;
      target(c, dx, 0, k);
      c.fillStyle = '#e7ff83';
      for (let i=0;i<4;i++) {
        c.beginPath(); c.arc(dx*(.35+.14*i), -7*Math.sin(i), 2,0,tau); c.fill();
      }
    }
    if (jump) {
      c.globalAlpha = 1;
      c.font = '900 17px sans-serif'; c.textAlign = 'center';
      c.lineWidth = 5; c.strokeStyle = '#101b14'; c.fillStyle = '#ddff64';
      const text = '↑ ' + tr`Hoppa`.toUpperCase();
      c.strokeText(text,0,-88); c.fillText(text,0,-88);
    }
  }
  c.restore();
}

/** Four alternating contacts. The capsule compresses at each heel strike. */
export function drawDelivery(c: Pen, sim: GameSimulation) {
  const r = sim.chains.runner;
  if (!r || r.room !== sim.side) return;
  const phase = r.age / strideTime * Math.PI, lift = Math.abs(Math.sin(phase));
  const panic = r.age / deliveryTime;
  const end = deliveryX(r.x,r.side,r.age);
  if (Math.abs(end-r.x)>30) target(c,end,r.y,1-panic);
  c.save(); c.translate(r.x,r.y); c.scale(r.side,1);
  c.fillStyle = '#05121e88';
  c.beginPath(); c.ellipse(0,23,19-5*lift,3,0,0,tau); c.fill();
  c.lineCap = 'round'; c.lineJoin = 'round';
  const hop = 8*lift;
  for (const sign of [-1,1]) {
    const x = sign*15*Math.cos(phase), y = 20-Math.max(0,sign*Math.sin(phase))*14;
    c.beginPath(); c.moveTo(sign*5,7-hop); c.lineTo(6+x*.6,14-hop); c.lineTo(x,y);
    c.strokeStyle = '#151627'; c.lineWidth = 7; c.stroke();
    c.strokeStyle = '#ffbd5b'; c.lineWidth = 3; c.stroke();
    c.fillStyle = '#39243a'; c.beginPath(); c.roundRect(x-4,y-4,14,7,3); c.fill();
    c.fillStyle = '#ffb444'; c.fillRect(x-2,y-2,10,2);
  }
  c.translate(0,-5-hop); c.rotate(.13+.15*Math.sin(phase));
  c.scale(1.09-.12*lift, .88+.2*lift);
  const glass = c.createLinearGradient(-18,0,18,0);
  ['#317455','#caff32','#74dc1a','#165344'].forEach((col,i)=>glass.addColorStop(i/3,col));
  c.beginPath(); c.roundRect(-17,-18,34,32,10);
  c.strokeStyle='#071e24'; c.lineWidth=5; c.stroke(); c.fillStyle=glass; c.fill();
  c.lineWidth=1.5; c.strokeStyle='#e7ff88'; c.stroke();
  c.fillStyle='#ffcb6b'; c.strokeStyle='#3d222d'; c.lineWidth=3;
  for (const y of [-20,12]) {
    c.beginPath(); c.roundRect(-15,y,30,6,3); c.stroke(); c.fill();
    c.fillStyle='#996039'; c.fillRect(-10,y+3,20,2); c.fillStyle='#ffcb6b';
  }
  c.strokeStyle='#39243a'; c.lineWidth=3;
  c.beginPath(); c.moveTo(-2,-20); c.quadraticCurveTo(-3,-29,-14,-27+lift*5); c.stroke();
  c.fillStyle=panic>.65?'#ff585e':'#f6ff99';
  c.beginPath(); c.arc(-14,-27+lift*5,3+panic,0,tau); c.fill();
  for (const x of [-4,8]) {
    c.fillStyle='#ffffe7'; c.lineWidth=1.5;
    c.beginPath(); c.ellipse(x,-5,6,6+panic*2,0,0,tau); c.fill(); c.stroke();
    c.fillStyle='#280f28'; c.beginPath(); c.arc(x+2,-5,2.4,0,tau); c.fill();
  }
  c.beginPath(); c.ellipse(4,6,5,1+panic*4,0,0,tau); c.fill();
  c.fillStyle='#fff'; c.beginPath(); c.ellipse(-13,-8,1.3,4,.28,0,tau); c.fill();
  c.restore();
}
