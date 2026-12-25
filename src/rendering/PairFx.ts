import type { GameSimulation } from '../game/GameSimulation';

export function pairFx(c: CanvasRenderingContext2D, sim: GameSimulation) {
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
