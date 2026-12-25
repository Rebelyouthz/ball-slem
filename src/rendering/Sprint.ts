import { worldArt } from './world/WorldArt';
import { drawGlow } from './GlowSprites';
import { inSight } from '../race/Rivals';
import type { Sprint } from '../race/Online';
import { tr } from '../i18n';
import { metres } from '../race/Rules';

export function drawSprint(c: CanvasRenderingContext2D,s:Sprint) {
  const r=s.state;
  c.save();
  for(const p of r.rows){
    const y=p.y-r.cam;
    if(y < -40 || y>950 || p.half>=900)continue;
    const left=p.centre-p.half,right=p.centre+p.half;
    const metal=c.createLinearGradient(0,y,0,y+26);
    metal.addColorStop(0,p.glass?'#daffff':'#879e9f');
    metal.addColorStop(.14,p.glass?'#34b6e4':'#4a6066');
    metal.addColorStop(.25,p.glass?'#287998':'#273b40');
    metal.addColorStop(1,'#0e1a20');
    for (const [x,w,dir] of [[45,left-45,-1],[right,855-right,1]]) {
      const tip=dir===1?x:x+w;
      c.fillStyle='#061116b0';c.fillRect(x,y+6,w,26);
      c.fillStyle=metal;c.fillRect(x,y,w,24);
      c.fillStyle=p.glass?'#baf4ff':'#8ba4aa';c.fillRect(x,y,w,2);
      c.fillStyle=p.glass?'#7decff':'#ffc15f';
      for(let j=0;j<3;j++)c.fillRect(tip+dir*(5+j*11),y+3,dir*6,17);
      for(let j=50;j<w-15;j+=66){
        c.fillStyle='#112126';c.fillRect(tip+dir*j,y+7,7,8);
        c.fillStyle='#81959a';c.fillRect(tip+dir*j+1,y+7,5,4);
      }
      if(p.glass){
        c.strokeStyle='#b9feff';c.lineWidth=2;c.beginPath();c.moveTo(x+w*.6,y);
        c.lineTo(x+w*.6-10,y+10);c.lineTo(x+w*.6+3,y+12);c.lineTo(x+w*.6-4,y+24);c.stroke();
      }
    }
    if(p.gem){
      const size=15+1.6*Math.sin(r.step*.036+p.index);
      drawGlow(c,'#00ffa8',p.gem,y,55,.62);
      c.save();
      c.translate(p.gem,y);
      c.rotate(Math.PI/4);
      c.fillStyle='#0c695c';c.fillRect(-size,-size,2*size,2*size);
      c.fillStyle='#38ef9d';c.fillRect(-size,-size,1.66*size,1.66*size);
      c.fillStyle='#d5fff3';c.fillRect(-size,-size,size*.6,size*.6);
      c.strokeStyle='#acffce';c.lineWidth=2;c.strokeRect(-size,-size,2*size,2*size);
      c.restore();
    }
    if(p.hazard){
      const x=p.hazard,blade=worldArt.image('saw_blade');
      drawGlow(c,'#ff3142',x,y-24,63,.75);
      c.save();c.translate(x,y-24);c.rotate(r.step*.058);
      c.beginPath();
      for(let i=0;i<24;i++){c.rotate(Math.PI/12);c.lineTo(i%2?18:26,0)}
      c.closePath();c.fillStyle='#fa3443';c.fill();c.strokeStyle='#ffc894';c.lineWidth=2;c.stroke();
      if(blade){c.globalAlpha=.72;c.drawImage(blade,-22,-22,44,44);c.globalAlpha=1}
      c.fillStyle='#370e24';c.beginPath();c.arc(0,0,10,0,7);c.fill();
      c.fillStyle='#ff4254';c.beginPath();c.arc(0,0,7,0,7);c.fill();
      c.fillStyle='#ffe0b6';c.fillRect(-4,-2,8,4);
      c.restore();
      drawGlow(c,'#ff3142',x,y+3,49,.55,10);
    }
  }
  const target=s.target?.metres??s.best;
  const y=target*26+296-r.cam;
  const left=target-metres(r);
  if(target && inSight(left)) {
    const edge=Math.min(863,Math.max(108,y));
    const ink=left ? '#ffd67a' : '#75ffc3';
    if(y<900 && y>72) {
      c.strokeStyle=ink;
      c.setLineDash([12,10]); c.lineWidth=3;
      c.beginPath(); c.moveTo(48,y); c.lineTo(852,y); c.stroke();
      c.setLineDash([]);
    }
    const label=(s.target?.alias??tr`Rekord`)+' · '+target+' m';
    c.font='bold 23px sans-serif';
    const width=c.measureText(label).width+36;
    const x=r.x<width+90 ? 844-width : 56;
    c.fillStyle='#06121eee'; c.beginPath(); c.roundRect(x,edge-43,width,38,8); c.fill();
    c.fillStyle=ink; c.textAlign='left'; c.fillText(label,x+18,edge-16);
    c.beginPath(); c.moveTo(49,edge-10); c.lineTo(68,edge); c.lineTo(49,edge+10); c.fill();
  }
  c.restore();
}
