import type { GameSimulation } from '../game/GameSimulation';

export function pairFx(c: CanvasRenderingContext2D, sim: GameSimulation) {
  if (sim.mutations.bait || sim.mutations.sharks.length) school(c,sim);
  for (const p of sim.mutations.pearls) {
    c.save();
    c.translate(p.x-(sim.side?.gone ?? 0),p.y-sim.travel);
    c.strokeStyle = '#283b0c';
    c.lineWidth = 2;
    const glow = c.createRadialGradient(0,0,1,0,0,34);
    glow.addColorStop(0,'#bcff5066');
    glow.addColorStop(1,'#bcff5000');
    c.fillStyle = glow;
    c.fillRect(-34,-34,68,68);
    if (p.floor) {
      c.rotate(p.angle);
      const pulse = Math.sin(p.age*19);
      c.globalAlpha *= Math.min(1,(2-p.age)*4);
      c.scale(1+.1*pulse*Math.exp(-p.age*5),1);
      const slime = c.createLinearGradient(0,-10,0,5);
      slime.addColorStop(0,'#fff964');
      slime.addColorStop(.58,'#89f115');
      slime.addColorStop(1,'#22711e');
      c.fillStyle = slime;
      c.beginPath();
      c.moveTo(-27,0);
      c.bezierCurveTo(-22,-7,-13,-2,-8,-7+pulse);
      c.bezierCurveTo(6,-15,11,-4,19,-4);
      c.quadraticCurveTo(37,1,18,3);
      c.bezierCurveTo(8,3,17,14,10,14);
      c.bezierCurveTo(4,14,12,4,0,4);
      c.quadraticCurveTo(-31,5,-27,0);
      c.stroke(); c.fill();
      c.fillStyle='#fbffba';
      c.beginPath(); c.ellipse(-3,-6,6,1.6,-.15,0,Math.PI*2); c.fill();
      for (let j=0;j<3;j++) {
        const a = (p.age*1.7+j*.39)%1;
        c.fillStyle = '#a4ff41'; c.strokeStyle = '#edff98'; c.lineWidth = 1;
        c.beginPath(); c.arc((j-1)*15+Math.sin(a*6)*2,-4-20*a*a,3.8*(1-a),0,Math.PI*2);
        c.fill(); c.stroke();
      }
    } else {
      c.rotate(Math.atan2(p.vy,p.vx));
      const stretch = Math.min(1.7,1+Math.hypot(p.vx,p.vy)/800);
      c.scale(stretch,1/Math.sqrt(stretch));
      const acid = c.createRadialGradient(2,-3,1,0,0,10);
      acid.addColorStop(0,'#fcffa3'); acid.addColorStop(.6,'#acf323'); acid.addColorStop(1,'#35921c');
      c.fillStyle = acid;
      c.beginPath(); c.moveTo(-17,0); c.bezierCurveTo(-7,-3,9,-18,9,0);
      c.bezierCurveTo(9,14,-5,4,-17,0); c.stroke(); c.fill();
      c.fillStyle='#efffb3'; c.beginPath(); c.arc(-21,0,1.8,0,Math.PI*2); c.fill();
    }
    c.restore();
  }
}

/** The tail leads the body through each stroke. Mirror vertically to keep the eye above the jaw. */
function shark(c: CanvasRenderingContext2D, age:number, angle:number, ready:boolean) {
  c.rotate(angle);
  if (Math.cos(angle)<0) c.scale(1,-1);
  const kick = Math.sin(age*24);
  c.lineWidth=2.3;
  c.lineJoin='round';
  c.strokeStyle='#072739';
  c.fillStyle='#23c2ce';
  c.save();
  c.translate(-18,1);
  c.rotate(.5*kick);
  c.beginPath();
  c.moveTo(6,0);
  c.quadraticCurveTo(-4,-10,-15,-13);
  c.lineTo(-10,0);
  c.lineTo(-15,11);
  c.quadraticCurveTo(-4,10,6,0);
  c.fill(); c.stroke();
  c.restore();
  c.rotate(-.07*kick);
  const skin = c.createLinearGradient(0,-16,0,16);
  skin.addColorStop(0,'#dcfff0');
  skin.addColorStop(.19,'#37fbe6');
  skin.addColorStop(.51,'#0096cb');
  skin.addColorStop(.66,'#096399');
  skin.addColorStop(.69,'#bdfbe0');
  skin.addColorStop(1,'#58c4c6');
  c.fillStyle=skin;
  c.beginPath();
  c.moveTo(-20,-2);
  c.quadraticCurveTo(-16,-7,-9,-10);
  c.lineTo(-14,-22);
  c.quadraticCurveTo(-5,-21,2,-14);
  c.bezierCurveTo(22,-15,29,3,17,11);
  c.quadraticCurveTo(4,21,-20,4);
  c.closePath(); c.fill(); c.stroke();
  c.fillStyle='#301528';
  const bite=ready ? 1 : .45+.45*Math.sin(age*31);
  c.beginPath(); c.moveTo(0,1);
  c.quadraticCurveTo(9,4,23,0);
  c.quadraticCurveTo(14,11+8*bite,0,1);
  c.fill();
  for(let i=0;i<4;i++) {
    c.fillStyle=i===2?'#ffc130':'#fffedd';
    const x=2+i*5;
    c.beginPath();c.moveTo(x,1.3);c.lineTo(x+2,4.7+3*bite);c.lineTo(x+5,1.1);c.fill();
  }
  c.fillStyle='#fff9ca';c.beginPath();c.arc(7,-6,5.4,0,Math.PI*2);c.fill();c.stroke();
  c.fillStyle='#07162b';c.beginPath();c.arc(9,-5,2.7,0,Math.PI*2);c.fill();
  c.lineWidth=3.3;
  c.beginPath();c.moveTo(-1,-13);c.lineTo(13,-8);c.stroke();
  c.strokeStyle='#cefff7';c.lineWidth=1.6;
  c.beginPath();c.moveTo(-12,-5);c.lineTo(-6,-8);c.moveTo(-11,-17);c.lineTo(-6,-15);c.stroke();
  c.fillStyle='#139fae'; c.strokeStyle='#123454';
  c.beginPath();c.moveTo(-5,2);c.lineTo(-12,10+kick*2);c.lineTo(-1,6);c.fill();c.stroke();
}

function school(c:CanvasRenderingContext2D, sim:GameSimulation) {
  const m=sim.mutations;
  if (m.bait) {
    const p=sim.player;
    c.save();
    c.translate(p.x-p.facing*(p.r+14),p.y-7+Math.sin(sim.time*6)*4);
    const ready=m.pressure.length===3;
    c.scale(ready ? .85 : .57,ready ? .85 : .57);
    shark(c,sim.time,p.facing<0?Math.PI:0,ready);
    c.restore();
  }
  for (const s of m.sharks) {
    c.save();
    c.translate(s.x-(sim.side?.gone ?? 0),s.y-sim.travel);
    c.globalAlpha *= Math.min(1,(1.25-s.age)*6);
    c.save(); c.rotate(s.angle);
    for(let i=0;i<5;i++) {
      const k=(i*.2+s.age*3)%1;
      c.strokeStyle='#98faff';c.lineWidth=1.5;
      c.fillStyle='#21e7ee70';
      c.beginPath();
      c.arc(-25-56*k,Math.sin(i*9+s.age*14)*(7+k*7),5-4*k,0,Math.PI*2);
      c.fill();c.stroke();
    }
    c.restore();
    c.scale(1.21,1.21);
    shark(c,s.age,s.angle,!!s.target);
    c.restore();
  }
}
