import { drawGlow } from './GlowSprites';

/** The wings fold behind the crown, leaving both roots free to grip the loot. */
export function toothFairy(c:CanvasRenderingContext2D,x:number,y:number,t:number,dir:number,loaded:boolean) {
  const ink='#19273c';
  c.save();
  c.translate(x,y);
  c.scale(dir||1,1);
  c.lineJoin='round';c.lineCap='round';
  drawGlow(c,'#5fffdc',0,0,50,.6);
  for(const s of [-1,1]){
    c.save();
    c.scale(s,1);c.translate(9,0);
    c.rotate(-.25+.56*Math.sin(38*t));
    c.beginPath();c.moveTo(0,0);c.bezierCurveTo(13,-26,34,-15,14,-4);
    c.bezierCurveTo(28,-3,19,9,0,4);c.closePath();
    c.fillStyle='#78f5f4dc';c.fill();c.lineWidth=2;c.strokeStyle=ink;c.stroke();
    c.strokeStyle='#e3ffff';c.beginPath();c.moveTo(3,-2);c.lineTo(15,-11);c.stroke();
    c.restore();
  }
  c.rotate(loaded?-.05:.22);
  const enamel=c.createLinearGradient(-6,-11,6,11);
  enamel.addColorStop(0,'#fff');enamel.addColorStop(.48,'#ffefcc');enamel.addColorStop(1,'#82ded7');
  c.beginPath();c.moveTo(0,-10);c.bezierCurveTo(-17,-18,-17,-4,-11,6);
  c.bezierCurveTo(-8,24,-3,15,-3,8);c.quadraticCurveTo(0,2,3,8);
  c.bezierCurveTo(3,15,8,24,11,6);c.bezierCurveTo(17,-4,17,-18,0,-10);
  c.fillStyle=enamel;c.strokeStyle=ink;c.lineWidth=2.3;c.fill();c.stroke();
  for(const s of [-1,1]){
    const a=5*s+1;
    c.beginPath();
    if(loaded){c.moveTo(a-2,-2);c.quadraticCurveTo(a,-6,a+2,-2);c.stroke();}
    else{c.ellipse(a,-3,2,3,0,0,Math.PI*2);c.fillStyle=ink;c.fill();}
    c.fillStyle='#ff8389';c.fillRect(8*s-1,1,3,2);
  }
  c.beginPath();c.moveTo(-2,1);c.quadraticCurveTo(1,loaded?6:3,4,1);c.stroke();
  c.beginPath();c.ellipse(0,-16+Math.sin(7*t),9,2.4,-.17,0,Math.PI*2);
  c.strokeStyle=ink;c.lineWidth=4;c.stroke();c.strokeStyle='#ffd064';c.lineWidth=2;c.stroke();
  c.restore();
}
