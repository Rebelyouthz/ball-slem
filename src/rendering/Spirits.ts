import type { GameSimulation } from '../game/GameSimulation';
import { spiritColors } from '../game/dive/GhostTrain';
import { drawGlow } from './GlowSprites';

const tau=Math.PI*2;
const ink='#131933';

/** Three former shift workers. Each has a different opinion about the afterlife. */
export function spirit(c:CanvasRenderingContext2D,id:number,t:number,charging=false) {
  const color=spiritColors[id];
  const wave=Math.sin(t*7+id);
  const blink=(t+id*.69)%2.87<.095;
  c.save();
  c.lineCap=c.lineJoin='round';
  function oval(x:number,y:number,rx:number,ry:number,fill:string) {
    c.fillStyle=fill;c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);c.fill();
  }
  c.beginPath();
  c.moveTo(-11,9);
  c.bezierCurveTo(-16,-22,16,-22,11,9);
  for(let i=0;i<3;i++) {
    const x=11-i*22/3;
    c.quadraticCurveTo(x-3.6+wave*1.6,1+Math.sin(t*12+i*2)*4,x-22/3,9);
  }
  c.closePath();
  const g=c.createLinearGradient(0,-14,0,10);
  g.addColorStop(0,'#fff');g.addColorStop(.28,color);g.addColorStop(.84,color+'dc');g.addColorStop(1,color+'82');
  c.fillStyle=g;c.fill();c.strokeStyle=ink;c.lineWidth=1.65;c.stroke();
  oval(-5,-9,2.1,1,'#ffffff');
  for(const s of [-1,1]) {
    const x=s*4.2;
    oval(x,-3,id===1?2.45:1.75,blink ? .55 : 3.05,ink);
    if(!blink) oval(x+.42,-4.3,.68,.85,'#fff');
    if(charging) {
      c.strokeStyle=ink;c.lineWidth=1.8;c.beginPath();c.moveTo(s*2,-5.1);c.lineTo(s*7,-7.2);c.stroke();
    }
  }
  if(id===0) {
    c.fillStyle=ink;c.beginPath();c.moveTo(-5,.4);c.quadraticCurveTo(0,3,5,.4);
    c.bezierCurveTo(4,7,-4,7,-5,.4);c.fill();
    c.fillStyle='#fff';c.fillRect(-2,1.3,1.9,1.85);
  } else if(id===1) {
    oval(0,2.3,3.8,2.3,ink);
    oval(1+wave,4.6,2.35,3.25,'#b02151');oval(1+wave,4.1,1.75,2.65,'#ff577b');
  } else {
    oval(0,2.7,2.55,3.1,ink);oval(0,4,.98,.85,'#ff7180');
  }
  c.rotate(.15*wave);
  c.beginPath();c.ellipse(0,-14.5+wave,7,1.9,0,0,tau);
  c.lineWidth=2.8;c.strokeStyle='#603625';c.stroke();
  c.lineWidth=1.5;c.strokeStyle='#fff19b';c.stroke();
  c.restore();
}

export function drawTrain(c:CanvasRenderingContext2D,sim:GameSimulation) {
  const train=sim.train;
  if(!train.crew.length || sim.side || sim.mode==='gameover') return;
  c.save();
  for(let i=train.crew.length-1;i>=0;i--) {
    const s=train.crew[i],before=train.crew[i-1];
    const color=spiritColors[i];
    if(before) {
      c.beginPath();c.moveTo(s.x,s.y);c.quadraticCurveTo((s.x+before.x)*.5,(s.y+before.y)*.5+5,before.x,before.y);
      c.strokeStyle=color+'ad';c.lineWidth=train.running?4:2;c.stroke();
    }
    const ready=train.crew.length===3;
    drawGlow(c,color,s.x,s.y,ready?33:24,ready ? .37 : .26);
    c.save();c.translate(s.x,s.y);
    c.rotate(Math.max(-.55,Math.min(.55,s.vx/940)));
    const k=train.running ? 1.34 : 1.21+.06*Math.sin(sim.time*6+i);
    c.scale(k,1.45/k+(train.running ? .3 : 0));
    spirit(c,i,sim.time,train.running);
    c.restore();
  }
  c.restore();
}
