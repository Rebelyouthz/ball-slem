/** A small, decidedly second-hand crown. Also used for the Archive portrait. */
export function coronation(c:CanvasRenderingContext2D,x:number,y:number,r:number,age:number,vx=0) {
  if(age<0 || age>=1.55)return;
  const t=Math.max(0,age-.16);
  const fall=age<.16 ? 1-(age/.16)**2 : Math.exp(-7*t)*Math.abs(Math.sin(17*t))*.45;
  const shrink=Math.max(0,(age-1.22)/.33);
  const size=r/22*(1-shrink*shrink);
  const lean=Math.max(-1,Math.min(1,vx/510));
  c.save();
  c.translate(x-r*(.12+lean*.24),y-r*(.91+fall+shrink*.53));
  c.rotate(-.16-lean*.19+.45*Math.sin(16*age)*Math.exp(-4*t));
  c.scale(size,size*(1-.18*Math.cos(21*t)*Math.exp(-6*t)));
  c.lineWidth=2.2;c.strokeStyle='#351a2c';c.lineJoin='round';
  const gold=c.createLinearGradient(-18,-16,16,2);
  gold.addColorStop(0,'#ffb32a');gold.addColorStop(.26,'#fffcb3');
  gold.addColorStop(.48,'#ffb627');gold.addColorStop(.8,'#de6714');gold.addColorStop(1,'#ffce48');
  c.fillStyle=gold;
  c.beginPath();c.moveTo(-14,0);c.lineTo(-19,-18);c.lineTo(-8,-11);c.lineTo(0,-24);
  c.lineTo(8,-11);c.lineTo(19,-18);c.lineTo(14,0);c.quadraticCurveTo(0,-4,-14,0);c.fill();c.stroke();
  c.beginPath();c.roundRect(-16,-5,32,6,3);c.fill();c.stroke();
  for(let i=-1;i<=1;i++){
    const px=i*18,py=i?-18:-23;
    c.fillStyle=gold;c.beginPath();c.arc(px,py,3.3,0,Math.PI*2);c.fill();c.stroke();
    c.fillStyle='#ff2872';c.beginPath();c.ellipse(i*10,i?-3:-9,i?2:4,i?2:5,0,0,Math.PI*2);c.fill();c.stroke();
  }
  c.fillStyle='white';c.fillRect(-2,-12,2,3);
  // A single glint sweeps across one point, with no global flash.
  const gleam=Math.sin(Math.PI*Math.min(1,t/.42));
  if(gleam>0.01) {
    c.translate(18,-18);c.rotate(t*4);c.scale(gleam,gleam);
    c.beginPath();c.moveTo(0,-12);
    for(let i=0;i<4;i++){c.quadraticCurveTo(1,-1,12,0);c.rotate(Math.PI/2)}
    c.fill();
  }
  c.restore();
}
