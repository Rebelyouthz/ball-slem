import type { GameSimulation } from '../game/GameSimulation';
import { tr } from '../i18n';

/** The sitter lets go after the initial squash. Leave the stamp hanging for a beat. */
export function drawBill(c: CanvasRenderingContext2D, sim: GameSimulation) {
  const b = sim.chains.bill;
  if (!b || b.room !== sim.side) return;
  const paid = b.paid > 0;
  const age = b.age;
  const up = paid ? 1-b.paid/.48 : 0;
  const lean = age < .22 ? -.26*b.side : Math.sin((age-.22)*11)*.4*b.side;
  c.save();
  c.translate(b.x,b.y-up*57);
  c.rotate(lean*(1-up));
  c.globalAlpha *= paid ? Math.min(1,b.paid*8) : Math.min(1,(1.65-age)*5);
  const scale = paid ? 1.15+.34*Math.exp(-up*9)*Math.cos(16*up) : Math.min(1,age*18);
  c.scale(scale,scale);
  const parchment=c.createLinearGradient(-18,-16,16,24);
  parchment.addColorStop(0,'#ffdea2'); parchment.addColorStop(.4,'#fffce5'); parchment.addColorStop(1,'#efa559');
  c.beginPath(); c.moveTo(-17,-21); c.lineTo(17,-21); c.lineTo(17,21);
  for (let i=0;i<8;i++) c.lineTo(17-(i+1)*4.25,i%2 ? 21 : 17);
  c.closePath();
  c.lineJoin='round'; c.strokeStyle='#452333'; c.lineWidth=3; c.stroke();
  c.fillStyle=parchment; c.fill();
  c.fillStyle='#622e29'; c.font='900 10px sans-serif'; c.textAlign='center';
  c.fillText(tr`Barnvakt`.toUpperCase(),0,-9,30);
  c.lineWidth=1.6; c.strokeStyle='#ac794f';
  for(let i=0;i<3;i++) {
    c.beginPath(); c.moveTo(-12,i*5-5); c.lineTo(i%2?-4:5,i*5-6); c.stroke();
    c.fillRect(8,i*5-6,5,1.3);
  }
  c.rotate(-.25);
  if (paid) {
    c.fillStyle='#106449'; c.strokeStyle='#59ffc2'; c.lineWidth=2;
    c.beginPath(); c.roundRect(-20,-6,40,17,3); c.fill(); c.stroke();
    c.font='900 12px sans-serif'; c.fillStyle='white'; c.fillText(tr`Betald`.toUpperCase(),0,7,36);
  } else {
    c.fillStyle='#cb3643'; c.beginPath(); c.arc(6,10,7,0,Math.PI*2); c.fill();
    c.fillStyle='#fff9bc'; c.font='900 11px sans-serif'; c.fillText('!',6,14);
  }
  c.restore();
}
