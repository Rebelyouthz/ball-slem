import { slimeware } from '../slimeware/SlimewareSystem';
import type { GameSimulation } from '../game/GameSimulation';
import { safeTarget } from '../game/dive/Mutations';

export function mutationFx(ctx:CanvasRenderingContext2D, sim:GameSimulation):void {
  const {husk,eye,echo} = sim.mutations;
  const {player:p,time:t} = sim;
  if (sim.home || sim.race) return;
  const gear=sim.gear;
  if (sim.stats.fit.barrel==='mod_hic' || slimeware.equipped.weapon==='wpn_coffin') {
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.aimAngle);
    for(let i=0;i<4;i++) {
      ctx.fillStyle=i<=gear.shots%4?(gear.shots%4===3?'#ffee66':'#7dfadc'):'#283e4a';
      ctx.fillRect(p.r+8+i*5,-13,3,7);
    }
    ctx.restore();
  }
  if (gear.cushion>t || gear.urn || gear.teeth>t) {
    ctx.save();ctx.strokeStyle=gear.urn?'#bafa46':gear.cushion>t?'#e7a5ff':'#fff3d4';
    ctx.lineWidth=3;ctx.setLineDash([6,5]);ctx.lineDashOffset=-t*24;
    ctx.beginPath();ctx.arc(p.x,p.y,p.r+8,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  if (gear.mark && gear.mark.until>t && safeTarget(sim,gear.mark.enemy)) {
    const e=gear.mark.enemy;
    ctx.save();ctx.translate(e.x,e.y-e.r-14+3*Math.sin(t*23));
    ctx.strokeStyle='#7edfff';ctx.lineWidth=4;
    ctx.beginPath();ctx.moveTo(-14,-9);ctx.lineTo(0,0);ctx.lineTo(14,-9);ctx.stroke();
    ctx.restore();
  }
  if (husk && husk.until>t) {
    ctx.save();
    const left = husk.until-t;
    ctx.translate(husk.x,husk.y-sim.travel+21);
    ctx.scale(1+.07*Math.sin(t*15), Math.min(1,left*4)*(1-.05*Math.cos(t*14)));
    ctx.globalAlpha *= .88;
    const skin = ctx.createRadialGradient(-7,-27,1,0,-18,25);
    skin.addColorStop(0,'#fff3cd');
    skin.addColorStop(.38,'#ffa345');
    skin.addColorStop(1,'#963e28');
    ctx.fillStyle = skin;
    ctx.strokeStyle = '#ffda80';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-24,0);
    ctx.bezierCurveTo(-17,-62,21,-45,22,0);
    ctx.quadraticCurveTo(2,-8,-24,0);
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle='#4c231e';
    ctx.beginPath();
    for (const x of [-7,7]) {
      ctx.moveTo(x-3,-25); ctx.lineTo(x+3,-19);
      ctx.moveTo(x+3,-25); ctx.lineTo(x-3,-19);
    }
    ctx.moveTo(-7,-15); ctx.quadraticCurveTo(0,-7,7,-15); ctx.stroke();
    ctx.translate(22,-12);
    ctx.rotate(.17*Math.sin(13*t));
    ctx.lineCap='round'; ctx.strokeStyle='#ffcb73'; ctx.lineWidth=7;
    ctx.beginPath();
    ctx.moveTo(0,0);ctx.lineTo(9,-3);ctx.lineTo(8,-14);ctx.moveTo(9,-6);ctx.lineTo(14,-6);
    ctx.lineTo(14,0);ctx.stroke();ctx.restore();
  }
  if (eye && t<eye.until && safeTarget(sim,eye.enemy)) {
    const e=eye.enemy;
    const u=Math.min(1,(t+.9-eye.until)*5);
    ctx.save();
    ctx.translate(p.x+(e.x-p.x)*u,p.y+(e.y-e.r-p.y)*u-28-32*Math.sin(Math.PI*u)+4*Math.cos(16*t));
    ctx.fillStyle='#edffff';ctx.strokeStyle='#27abff';ctx.lineWidth=2;
    ctx.beginPath();ctx.ellipse(0,0,13,10,0,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle='#103350';
    ctx.beginPath();ctx.arc(0,4,5,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fff';ctx.fillRect(-2,1,3,3);
    ctx.restore();
  }
  if (echo) {
    ctx.save();
    ctx.translate(p.x,p.y);ctx.rotate(p.aimAngle);
    ctx.fillStyle='#ebadff';
    ctx.beginPath();ctx.moveTo(-p.r-17,0);ctx.lineTo(-p.r-7,-5);ctx.lineTo(-p.r-7,5);ctx.fill();
    ctx.restore();
  }
}
