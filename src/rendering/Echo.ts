import { echoDelay, echoRange } from '../game/dive/Chains';
import type { GameSimulation } from '../game/GameSimulation';

type Pen = CanvasRenderingContext2D;
const tau = Math.PI * 2;

function disc(c: Pen, x: number, y: number, r: number, color: string | CanvasGradient) {
  c.fillStyle=color; c.beginPath(); c.arc(x,y,r,0,tau); c.fill();
}

function clock(c: Pen, charge: number, angle: number) {
  const brass = c.createLinearGradient(-8,-27,8,27);
  ['#fff6bb','#fda545','#7e392d','#ffcd63'].forEach((col,i)=>brass.addColorStop(i/3,col));
  c.lineCap='round';
  c.strokeStyle='#ffcb6b'; c.lineWidth=3;
  c.beginPath(); c.arc(0,-29,5,0,tau); c.stroke();
  c.fillStyle=brass; c.fillRect(-6,-28,12,6);
  disc(c,0,0,26,'#1c102c');
  disc(c,0,0,24,brass);
  disc(c,0,0,20,'#281946');
  c.save();
  for(let n=0;n<12;n++) {
    c.rotate(tau/12); c.fillStyle=n%3 ? '#a981d2' : '#ffe488';
    c.fillRect(-1,-19,2,n%3 ? 2 : 4);
  }
  c.restore();
  c.strokeStyle='#f0ceff'; c.lineWidth=3.5;
  c.beginPath(); c.arc(0,0,22,-tau/4,(charge-.25)*tau); c.stroke();
  // A tiny Vex winds up inside the pocket watch and squeezes one eye shut.
  c.save();
  c.translate(0, 3*Math.sin(charge*Math.PI));
  c.scale(1+.15*charge,1-.23*charge);
  const gel=c.createRadialGradient(-5,-7,1,1,0,16);
  gel.addColorStop(0,'#ffc6ff'); gel.addColorStop(.58,'#b67dfa'); gel.addColorStop(1,'#5632aa');
  disc(c,0,0,14,gel);
  for (const x of [-6,6]) {
    const shut = charge>.47 && x*Math.cos(angle)<0;
    if (shut) {
      c.lineWidth=2; c.strokeStyle='#240f32';
      c.beginPath(); c.moveTo(x-3,-2); c.lineTo(x,-4); c.lineTo(x+3,-2); c.stroke();
    } else {
      disc(c,x,-3,5,'#fcfff8');
      disc(c,x+2*Math.cos(angle),-3+2*Math.sin(angle),2.6,'#160d39');
    }
  }
  c.strokeStyle='#2e1339'; c.lineWidth=2;
  c.beginPath(); c.moveTo(-5,5); c.quadraticCurveTo(1,10,6,3); c.stroke();
  c.restore();
}

export function drawEcho(c: Pen, sim: GameSimulation) {
  const {armed,shot,ghost:g}=sim.chains;
  const {x,y,r}=sim.player;
  if (!g) {
    if (!armed || !shot) return;
    c.save(); c.translate(x,y-r-23+2*Math.sin(sim.time*5)); c.scale(.52,.52);
    clock(c,1,shot.angle); c.restore(); return;
  }
  if (g.room!==sim.side) return;
  const angle=Math.atan2(g.vy,g.vx);
  c.save(); c.translate(g.x,g.y);
  if (g.age<0) {
    const charge=1+g.age/echoDelay;
    c.save(); c.rotate(angle);
    c.strokeStyle='#ecd6ffae'; c.lineWidth=2;
    c.setLineDash([6,9]); c.lineDashOffset=-charge*30;
    c.beginPath(); c.moveTo(36,0); c.lineTo(echoRange,0); c.stroke();
    c.setLineDash([]);
    c.lineWidth=3; c.strokeStyle='#ffce65';
    c.beginPath(); c.moveTo(echoRange,-10); c.lineTo(echoRange,10); c.stroke();
    c.beginPath(); c.moveTo(echoRange+6,-6); c.lineTo(echoRange+12,0); c.lineTo(echoRange+6,6); c.stroke();
    c.fillStyle='#ffdfa0'; c.fillRect(18,-5,18,10);
    c.fillStyle='#8471cd'; c.fillRect(31,-7,5,14);
    c.restore();
    clock(c,charge,angle);
  } else {
    c.rotate(angle);
    const length=Math.min(62,g.travelled);
    const tail=c.createLinearGradient(-Math.max(1,length),0,0,0);
    tail.addColorStop(0,'#8e5aff00'); tail.addColorStop(1,'#dabaff');
    c.fillStyle=tail; c.beginPath(); c.moveTo(-length,0); c.lineTo(0,-9); c.lineTo(0,9); c.fill();
    for(let i=1;i<=3;i++) disc(c,-length*i/4,7*Math.sin(i*4+g.age*35),3-i*.6,'#e1c3ff');
    disc(c,0,0,10,'#8e59ef'); disc(c,1,0,7,'#ffd583'); disc(c,2,0,5,'#fffada');
  }
  c.restore();
}
