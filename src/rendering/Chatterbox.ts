import type { GameSimulation } from '../game/GameSimulation';

/** Two articulated, enamelled brass plates, drawn round a common hinge. */
export function dentures(c:CanvasRenderingContext2D,open:number) {
  c.save();
  c.lineJoin='round';
  c.lineCap='round';
  function paint(color:string|CanvasGradient,weight=1) {
    if (weight) { c.lineWidth=weight*2; c.strokeStyle='#25132b'; c.stroke(); }
    c.fillStyle=color; c.fill();
  }
  function grad(top:number,bottom:number,...colors:string[]) {
    const g=c.createLinearGradient(0,top,0,bottom);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
    return g;
  }
  function oval(x:number,y:number,w:number,h:number,color:string|CanvasGradient,stroke=0) {
    c.beginPath(); c.ellipse(x,y,w,h,0,0,Math.PI*2); paint(color,stroke);
  }
  c.translate(-14,0);
  const gold=()=>grad(-10,1,'#fffaac','#ffb433','#853217','#ffd973');
  c.beginPath(); c.moveTo(-2,0); c.lineTo(17,-open*8);
  c.quadraticCurveTo(13,0,18,open*9); c.closePath(); paint('#5c102d',.7);
  c.save(); c.rotate(open*.5);
  oval(18,-2,9,3,'#eb385b',.7); oval(21,-3,3,.6,'#ffabb1'); c.restore();
  for (const sign of [1,-1]) {
    c.save(); c.scale(1,sign); c.rotate(-.015-open*.53);
    const ivory=grad(-6,.5,'#c69078','#fff3c8','#fffff6','#accecd');
    for(let i=0;i<5;i++) {
      const x=4+i*5.45, y=-7+Math.sin(i*.88)*.45;
      c.beginPath(); c.roundRect(x,y,5.51,6.6,[1,1,1.8,1.8]);
      paint(i===3 && sign>0?gold():ivory,.52);
      oval(x+3.7,y+4.4,1,.48,'#fff');
    }
    c.beginPath(); c.moveTo(-2,-2); c.quadraticCurveTo(0,-11,11,-11);
    c.bezierCurveTo(24,-11,34,-13,32,-5);
    c.bezierCurveTo(27,-3,24,-6,19,-4.7);
    c.quadraticCurveTo(14,-4,4,-5); c.closePath();
    paint(grad(-11,-3,'#ffb8a1','#fe5565','#b71043','#5c122f'));
    oval(25,-9.6,4,.78,'#ffd9bd'); oval(19,-9.4,.95,.7,'#fff');
    c.beginPath(); c.roundRect(-1,-9,14,5,2); paint(gold(),.64);
    oval(10,-6.8,1.2,1.15,'#632f22'); oval(10,-7.2,.72,.56,'#ffedab');
    c.restore();
  }
  if (open>.1) {
    // Stretch a strand of saliva between the plates.
    const tip=Math.sin(.015+open*.53)*23;
    c.beginPath(); c.moveTo(19,-tip-1); c.quadraticCurveTo(23,0,20,tip-.65);
    c.quadraticCurveTo(24,0,23,-tip-2); c.closePath();
    paint(grad(-tip,tip,'#84ffe0','#30d99c','#afffe9'),.32);
    oval(22,-tip*.82,.64,1.3,'#ecfff7');
  }
  oval(0,0,6.7,6.7,grad(-7,7,'#feeca3','#e69a29','#692e1b','#ffca58'),1);
  oval(0,0,4.7,4.7,'#373442',.6);
  oval(0,0,3.4,3.4,grad(-3,4,'#ceffcf','#3befaf','#017471'));
  oval(-.9,-1.3,1.45,.84,'#fff');
  c.restore();
}

export function drawBite(c:CanvasRenderingContext2D,sim:GameSimulation) {
  const jaw=sim.gear.jaw;
  if (!jaw) return;
  c.save();
  c.translate(jaw.x-(sim.side?.gone??0),jaw.y-sim.travel);
  const back=jaw.bittenAt!==undefined;
  const closed=jaw.bittenAt!==undefined && jaw.age-jaw.bittenAt<.1;
  c.rotate(jaw.angle);
  if (Math.cos(jaw.angle)<0) c.scale(1,-1);
  if (!closed) {
    const g=c.createLinearGradient(-64,0,-6,0);
    g.addColorStop(0,'transparent'); g.addColorStop(1,back?'#73ffcb':'#ffb665');
    c.fillStyle=g;
    c.beginPath(); c.moveTo(-66,2); c.quadraticCurveTo(-40,-8,-10,-6);
    c.lineTo(-8,8); c.quadraticCurveTo(-36,0,-66,2); c.fill();
    c.beginPath(); c.ellipse(-31,7+2*Math.cos(jaw.age*28),5,2,0,0,2*Math.PI); c.fill();
  }
  c.scale(1.17,closed ? .81 : 1.17);
  dentures(c,closed ? 0 : back ? .13+.12*Math.sin(jaw.age*38) : .75+.23*Math.cos(jaw.age*26));
  c.restore();
}
