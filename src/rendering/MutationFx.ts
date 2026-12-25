import { pairFx } from './PairFx';
import { quakeRadius } from '../rpg/Variants';
import { W } from '../core/Constants';
import { freeSeconds } from '../rpg/Variants';
import { rpg } from '../rpg/Progression';
import { drawSawBlade } from './SlimeGear';
import { slimeware } from '../slimeware/SlimewareSystem';
import type { GameSimulation } from '../game/GameSimulation';
import { safeTarget } from '../game/dive/Mutations';

export function mutationFx(ctx:CanvasRenderingContext2D, sim:GameSimulation):void {
  const {husk,eye,echo} = sim.mutations;
  const {player:p,time:t} = sim;
  if (sim.home || sim.race) return;
  pairFx(ctx, sim);
  const { shards, quakes } = sim.mutations;
  if (shards && t - shards.at < .64) {
    brokenHeart(ctx, shards.x - (sim.side?.gone ?? 0), shards.y - sim.travel, t - shards.at);
  }
  for (const q of quakes) {
    if (q.room !== sim.side) continue;
    // A dotted fuse contracts to the impact point before the damage ring travels out.
    ctx.save();
    ctx.translate(q.x - (sim.side?.gone ?? 0), q.y - sim.travel);
    ctx.strokeStyle = '#ffcb57';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 9]);
    ctx.beginPath();
    ctx.arc(0, 0, 12 + (quakeRadius - 12) * q.delay / .18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  const left = sim.mutations.freeParryUntil - t;
  if (left > 0) {
    // Stay on the inside of the shaft. The gold rim and hand run on simulation time.
    const x = p.x + (p.x > W / 2 ? -1 : 1) * (p.r + 10);
    watch(ctx, x, p.y - p.r - 9 + Math.sin(t * 5) * 2, left / freeSeconds(rpg.variant('v11')), left <= 1);
  }
  const gear=sim.gear;
  const {blade,runner,ghost,muteUntil}=sim.chains;
  if (blade) drawSawBlade(ctx,blade.x,blade.y,16,t*23,'#63ffc8');
  if (runner) {
    ctx.save();ctx.translate(runner.x,runner.y-8*Math.abs(Math.sin(runner.age*Math.PI/.16)));
    ctx.scale(runner.side,1);
    ctx.strokeStyle='#c2df75';ctx.lineWidth=5;
    const kick=9*Math.sin(runner.age*Math.PI/.16);
    ctx.beginPath();ctx.moveTo(-kick,22);ctx.lineTo(0,7);ctx.lineTo(kick,22);ctx.stroke();
    ctx.fillStyle='#618232';ctx.fillRect(-13,-12,26,24);
    ctx.fillStyle='#ebff92';ctx.fillRect(1,-6,9,5);ctx.restore();
  }
  if (ghost) {
    ctx.save();ctx.translate(ghost.x,ghost.y);
    ctx.strokeStyle='#d5bcff';ctx.fillStyle='#cca6ff70';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(0,0,ghost.age<0?22:9,0,Math.PI*2);ctx.fill();ctx.stroke();
    if(ghost.age<0){ctx.rotate(Math.atan2(ghost.vy,ghost.vx));ctx.fillRect(13,-4,25,8)}
    ctx.restore();
  }
  if (p.mitosisTimer>0 && t<muteUntil) {
    ctx.save();ctx.translate(p.cloneX+18,p.cloneY-28);ctx.rotate(-.18);
    ctx.fillStyle='#feeac2';ctx.fillRect(0,-29,26,34);
    ctx.fillStyle='#6d3027';for(let i=0;i<4;i++)ctx.fillRect(4,-23+5*i,i%2?17:12,2);
    ctx.fillStyle='#de4f3a';ctx.fillRect(13,-6,9,7);ctx.restore();
  }
  if (sim.stats.fit.barrel==='mod_hic' || slimeware.equipped.weapon==='wpn_coffin') {
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.aimAngle);
    for(let i=0;i<4;i++) {
      ctx.fillStyle=i<=gear.shots%4?(gear.shots%4===3?'#ffee66':'#7dfadc'):'#283e4a';
      ctx.fillRect(p.r+8+i*5,-13,3,7);
    }
    ctx.restore();
  }
  if (gear.priest) {
    const {x,y,age,side}=gear.priest;
    const k=age/.58;
    ctx.save();
    ctx.translate(x+side*(20+115*k),y-13-325*age+565*age*age);
    ctx.rotate(side*k*5);
    ctx.globalAlpha=Math.min(1,(1-k)*5);
    ctx.fillStyle='#1f1830'; ctx.strokeStyle='#e2d4ff';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.moveTo(-6,-6);ctx.lineTo(6,-6);ctx.lineTo(10,11);ctx.lineTo(-10,11);ctx.closePath();
    ctx.fill();ctx.stroke();
    ctx.fillStyle='#fef5cc';ctx.fillRect(-3,-6,6,4);
    ctx.fillStyle='#9cc955';ctx.beginPath();ctx.arc(0,-14,8,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle='#fff';ctx.fillRect(-6,-17,12,5);
    ctx.fillStyle='#151221';ctx.fillRect(-4,-17,2,4);ctx.fillRect(2,-17,2,4);
    ctx.fillRect(-2,-11,4,3);
    ctx.fillStyle='#ffcb53';ctx.fillRect(-1,0,2,8);ctx.fillRect(-3,2,6,2);
    ctx.restore();
  }
  if (gear.cushion>t || gear.urn || gear.teeth>t) {
    ctx.save();ctx.strokeStyle=gear.urn?'#bafa46':gear.cushion>t?'#e7a5ff':'#fff3d4';
    ctx.lineWidth=3;ctx.setLineDash([6,5]);ctx.lineDashOffset=-t*24;
    ctx.beginPath();ctx.arc(p.x,p.y,p.r+8,-Math.PI/2,-Math.PI/2+Math.PI*2*(gear.urn?gear.urnLeft/6:1));ctx.stroke();ctx.restore();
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

function watch(ctx: CanvasRenderingContext2D, x: number, y: number, fraction: number, urgent: boolean) {
  const rim = urgent ? '#ff8b67' : '#ffe07a';
  const noon = -Math.PI / 2;
  const hand = noon + (1 - fraction) * 2 * Math.PI;
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  ctx.fillStyle = rim;
  ctx.fillRect(-3.5, -17, 7, 5);
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fillStyle = '#12243d';
  ctx.fill();
  ctx.strokeStyle = '#071521';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 11, hand, noon + 2 * Math.PI);
  ctx.strokeStyle = rim;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-4, 3);
  ctx.lineTo(0, 0);
  ctx.lineTo(Math.cos(hand) * 8, Math.sin(hand) * 8);
  ctx.strokeStyle = '#faffff';
  ctx.lineWidth = 2.8;
  ctx.stroke();
  ctx.restore();
}

/** Two halves of a sugar-glass heart. The crack edges match before they separate. */
function brokenHeart(ctx: CanvasRenderingContext2D, x: number, y: number, age: number) {
  const fall = Math.max(0, age - .06);
  const spread = 26 * (1 - Math.exp(-fall * 18)) + 74 * fall;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.globalAlpha *= Math.min(1, (.64 - age) * 4);
    ctx.translate(x + side * spread, y - 214 * fall + 534 * fall * fall);
    ctx.rotate(side * fall * 2.4);
    const glass = ctx.createLinearGradient(0,-39,0,45);
    glass.addColorStop(0, '#fff3ff');
    glass.addColorStop(.24, '#ff53bacc');
    glass.addColorStop(.6, '#af126c99');
    glass.addColorStop(1, '#ffadf6');
    ctx.fillStyle = glass;
    ctx.strokeStyle = '#ffd8f2';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0,-21);
    ctx.bezierCurveTo(side*26,-63, side*77,-19, side*26,23);
    ctx.lineTo(0,45);
    ctx.lineTo(-5,21);
    ctx.lineTo(7,12);
    ctx.lineTo(-6,-3);
    ctx.lineTo(3,-9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(side*29,-24,9,4,side*.4,0,Math.PI*2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.restore();
  }
}
