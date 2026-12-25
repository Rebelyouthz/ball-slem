import type { GameSimulation } from '../game/GameSimulation';
import type { Farewell, Wheel } from '../game/dive/Combinations';
import { vexGel } from '../rpg/Looks';

type Pen = CanvasRenderingContext2D;
const tau = Math.PI * 2;

function disc(c: Pen, x: number, y: number, r: number, color: string | CanvasGradient) {
  c.fillStyle = color;
  c.beginPath(); c.arc(x, y, r, 0, tau); c.fill();
}

function wheel(c: Pen, w: Wheel) {
  const gel = vexGel();
  c.save();
  c.translate(w.x, w.y);
  if (w.shadow !== undefined) {
    const h = w.shadow - w.y;
    c.fillStyle = `rgba(1,7,9,${Math.max(0, .66 - h / 130)})`;
    c.beginPath(); c.ellipse(0, h, 22 - h * .08, 4, 0, 0, tau); c.fill();
  }
  // Trailing drops and a taut filament peel away from the back of the tyre.
  c.save();
  c.scale(-Math.sign(w.vx) || -1, 1);
  c.fillStyle = gel.mid; c.beginPath(); c.moveTo(7,-12);
  c.quadraticCurveTo(23, 1, 36, 1); c.quadraticCurveTo(20, 2, 8, 14); c.fill();
  for (let i=0; i<5; i++) {
    const t = ((1.15 - w.life) * 4 + .2 * i) % 1;
    const x = 14 + t * 38, y = 16*t*t - (i%2 ? 18 : 6)*t + (i-2)*3;
    disc(c, x, y, (1-t)*4, gel.hi);
    disc(c, x-1, y-1, (1-t)*1.5, '#efffff');
  }
  c.restore();
  disc(c,0,0,20,'#0b1421');
  c.save(); c.rotate(w.phase);
  for (let i=0;i<8;i++) {
    c.rotate(tau/8);
    c.fillStyle = i%2 ? '#f4a658' : '#b0d7dc';
    c.beginPath(); c.roundRect(-6,-21,12,8,2); c.fill();
    c.fillStyle = '#374658'; c.fillRect(-6,-17,12,4);
    disc(c,0,-17,1.55,'#1c2031');
    disc(c,0,-17,.95,'#fff6b8');
  }
  c.restore();
  // The key light is fixed above the shaft, independent of the spinning sprocket.
  const metal = c.createLinearGradient(-7,-16,7,16);
  ['#fff8bc','#ffb43f','#873528','#ffdd75'].forEach((col,i)=>metal.addColorStop(i/3,col));
  disc(c,0,0,15,metal);
  disc(c,0,0,12,'#421e25');
  disc(c,0,0,10,gel.deep);
  c.rotate(w.phase);
  c.fillStyle='#ffeca0'; c.fillRect(-2,-8,4,16); c.fillRect(-7,-5,14,4);
  c.restore();
}

function wreath(c: Pen, f: Farewell) {
  const t = f.age;
  const pop = 1 - Math.exp(-14*t) * Math.cos(t*22);
  c.save();
  c.globalAlpha *= Math.min(1, (1.05 - t) * 4);
  c.translate(f.x, f.y - 20*t);
  c.rotate(.28 * f.facing * Math.exp(-4*t) * Math.sin(t*18));
  c.scale(pop, pop);
  disc(c,0,0,19,'#051411bc');
  for (let i=0;i<18;i++) {
    c.rotate(tau/18);
    c.beginPath(); c.ellipse(0,-17,7,4,.65,0,tau);
    c.strokeStyle='#08221d'; c.lineWidth=2; c.stroke();
    c.fillStyle = i%2 ? '#61c659' : '#0c8549'; c.fill();
  }
  for (let i=0;i<6;i++) {
    c.rotate(tau/6);
    disc(c,0,-17,5.3,'#451b30');
    for (let j=0;j<5;j++) disc(c, Math.cos(j*tau/5)*3, -17+Math.sin(j*tau/5)*3, 2.4, i%2 ? '#fff3d4' : '#ff7490');
    disc(c,0,-17,2,'#ffb631');
  }
  c.fillStyle='#fff4bf'; c.fillRect(-1.6,-9,3.2,17); c.fillRect(-6,-5,12,3);
  c.fillStyle='#14152c'; c.strokeStyle='#bdabed'; c.lineWidth=1;
  for (const sign of [-1,1]) {
    c.save(); c.translate(0,15); c.scale(sign,1); c.rotate(.13*Math.sin(t*12));
    c.beginPath(); c.moveTo(0,0); c.lineTo(12,-5); c.lineTo(10,4); c.lineTo(6,3);
    c.lineTo(12,15); c.lineTo(7,13); c.lineTo(4,17); c.closePath(); c.fill(); c.stroke();
    c.restore();
  }
  disc(c,0,16,3.2,'#967ed1');
  c.restore();
}

export function drawHearse(c: Pen, sim: GameSimulation) {
  if (sim.wheel) wheel(c, sim.wheel);
  if (sim.farewell) wreath(c, sim.farewell);
}
