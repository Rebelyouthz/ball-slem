import { BOOT_FLIGHT, type SceneRun } from '../../game/side/Scene';
import { W } from '../../core/Constants';
import { WORLD_FONT } from './WorldArt';

type Pen = CanvasRenderingContext2D;
const {sin, cos, exp, PI, min, max} = Math;
const ink = '#221931';

function oval(c:Pen,x:number,y:number,w:number,h:number,color:string) {
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,PI*2);c.fill();
}

/** One boot, no owner. The little stowaway blinks even after the boot reaches the mast. */
export function echoBoot(c:Pen,t:number) {
  const hide=c.createLinearGradient(-24,0,28,0);
  hide.addColorStop(0,'#66323a');hide.addColorStop(.35,'#c86429');hide.addColorStop(.7,'#ffb347');hide.addColorStop(1,'#ae4327');
  c.fillStyle=hide;c.strokeStyle=ink;c.lineWidth=3.5;
  c.beginPath();c.moveTo(-22,-47);c.lineTo(8,-47);c.lineTo(11,-25);
  c.bezierCurveTo(25,-28,35,-19,32,-6);c.lineTo(-23,-6);c.closePath();c.fill();c.stroke();
  c.fillStyle=ink;
  c.beginPath();c.roundRect(-26,-10,62,8,4);c.fill();
  for(let i=-23;i<29;i+=12)c.fillRect(i,-6,9,6);
  c.strokeStyle='#ffd476';c.lineWidth=3;c.beginPath();
  for(let i=0;i<3;i++){c.moveTo(-3,-35+i*6);c.lineTo(10,-38+i*6)}
  c.stroke();
  oval(c,21,-20,5,2,'#fff6b8');
  oval(c,-7,-47,21,8,ink);oval(c,-7,-49,19,6,'#ffc450');oval(c,-7,-49,16,4,ink);
  const y=-51-3*sin(t*5);
  oval(c,-8,y,11,9,ink);oval(c,-8,y,9,7,'#82ea65');
  const blink=min(1,Math.abs(sin(t*2.7)) * 6);
  oval(c,-7,y,5,5*blink,'#fffddf');oval(c,-5,y,2.7,3*blink,ink);
  oval(c,-18,-46,3,7+2*sin(7*t),'#91ef63');
}

function launch(c:Pen,t:number) {
  const u=min(1,t/BOOT_FLIGHT), after=max(0,t-BOOT_FLIGHT);
  const x=72*u+7*(1-exp(-11*after));
  const rebound=after<.24?4*(after/.24)*(1-after/.24)*15:0;
  const h=4*u*(1-u)*158+rebound;
  oval(c,x,-4,30-h*.09,5,'#13283a88');
  // Shards leave the seam on different trajectories and vanish back into the ice.
  if(t<.74)for(let i=0;i<12;i++){
    const a=sin(i*4.9),y=t*(530*t-240-130*cos(i*7.7));
    if(y>=0)continue;
    c.save();c.translate(a*(19+t*142),y-6);c.rotate(a*t*12);
    c.fillStyle=i%2?'#98efff':'#e6f9ff';c.beginPath();c.moveTo(-3,4);c.lineTo(0,-8);c.lineTo(4,1);c.fill();
    c.restore();
  }
  c.translate(x,-33-h);
  c.rotate(PI*2*u+.25*sin(34*after)*exp(-9*after));
  const squash=.23*exp(-16*after)*sin(32*after);
  c.translate(0,29);c.scale(1+squash,1-squash);
  echoBoot(c,t);
}

function tuck(c:Pen,t:number,away:number) {
  const fold=min(1,t/.5),drop=min(1,away/.38);
  const snug=(1-(1-fold)**3)*(1-drop*drop);
  const rise=snug*(18+2*sin(t*4))+sin(PI*fold)*7;
  const span=9+59*(1-(1-fold)**3)+drop*8;
  oval(c,0,1,span+6,7,'#16203896');
  const wool=c.createLinearGradient(0,-rise-12,0,4);
  wool.addColorStop(0,'#e1aeff');wool.addColorStop(.4,'#a46de4');wool.addColorStop(1,'#542390');
  c.fillStyle=wool;c.strokeStyle=ink;c.lineWidth=3;
  c.beginPath();c.moveTo(-span,3);
  c.bezierCurveTo(-span,-21,-span*.42,-12-rise*.55,0,-rise-1);
  c.bezierCurveTo(span*.42,-12-rise*.55,span,-21,span,3);
  c.quadraticCurveTo(0,11,-span,3);c.fill();c.stroke();
  c.save();c.clip();c.lineWidth=1.6;c.strokeStyle='#f8c5ff99';
  for(let x=-90;x<95;x+=17) {
    c.beginPath();c.moveTo(x,10);c.lineTo(x+32,-29);c.moveTo(x,10);c.lineTo(x-32,-29);c.stroke();
  }
  c.restore();
  c.strokeStyle='#fff4d8';c.lineWidth=5;c.beginPath();
  c.moveTo(-span+3,-5);c.quadraticCurveTo(-span*.7,-13,0,-rise-4);
  c.quadraticCurveTo(span*.7,-13,span-3,-5);c.stroke();
  if(snug>.75)for(let i=0;i<3;i++){
    const v=(t*.68+i/3)%1;
    c.save();c.translate(22+v*22+5*sin(v*6),-50-v*63);
    c.rotate(.23*sin(v*8));c.globalAlpha*=sin(v*PI);
    c.font='900 '+(14+v*16)+'px '+WORLD_FONT;
    c.strokeStyle=ink;c.lineWidth=4;c.fillStyle='#ffedfb';
    c.strokeText('Z',0,0);c.fillText('Z',0,0);c.restore();
  }
}

// Keep the boot and pillow behind Vex, then tuck the quilt over his belly in the front pass.
export function paintEcho(c:Pen,s:SceneRun,gone:number) {
  const echo=s.echo;
  if (!echo || echo.x-gone < -150 || echo.x-gone > W+150) return;
  c.save();c.translate(echo.x-gone,0);
  const t=s.clock-s.finishedAt;
  if (s.pick) {
    const unfold=min(1,t/.28);
    const lift=echo.left===undefined?1:exp(-9*(s.clock-echo.left));
    c.translate(0,-8);c.scale(unfold,unfold*(.4+.6*lift));
    c.rotate(-.08);
    c.fillStyle='#efe6ff';c.strokeStyle='#483476';c.lineWidth=3;
    c.beginPath();c.roundRect(-42,-31,84,38,12);c.fill();c.stroke();
    c.strokeStyle='#b38ad6';c.lineWidth=2;
    c.beginPath();c.roundRect(-38,-27,76,30,8);c.stroke();
  } else {
    c.scale(echo.dir,1);
    launch(c,t);
  }
  c.restore();
}

export function paintQuilt(c:Pen,s:SceneRun,gone:number,floor:number) {
  const echo=s.echo;
  if (!echo || echo.x-gone < -90 || echo.x-gone > W+90) return;
  c.save();c.translate(echo.x-gone,floor);c.lineCap=c.lineJoin='round';
  tuck(c,s.clock-s.finishedAt,echo.left===undefined?0:s.clock-echo.left);
  c.restore();
}
