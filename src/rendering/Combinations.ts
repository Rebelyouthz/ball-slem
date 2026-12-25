import { drawTrain } from './Spirits';
import { drawBite } from './Chatterbox';
import type { GameSimulation } from '../game/GameSimulation';
import { rpg } from '../rpg/Progression';

export function comboArt(c: CanvasRenderingContext2D, sim: GameSimulation): void {
  if (sim.home) return;
  drawTrain(c,sim);
  drawBite(c,sim);
  const w = sim.wheel;
  if (w) {
    c.save();
    c.translate(w.x, w.y);
    c.rotate(w.phase);
    c.fillStyle = '#081619';
    c.beginPath(); c.arc(0,0,17,0,Math.PI*2); c.fill();
    for (let i=0;i<8;i++) {
      c.rotate(Math.PI/4);
      c.fillStyle = i%2 ? '#ee9441' : '#c7e4f2';
      c.fillRect(-6,-20,12,8);
      c.fillStyle = '#364353'; c.fillRect(-5,-17,10,5);
      c.fillStyle = '#ffcb65'; c.fillRect(-1,-16,2,2);
    }
    c.fillStyle = '#ffdb8d'; c.fillRect(-2,-9,4,18); c.fillRect(-7,-5,14,4);
    c.restore();
  }
  const b = sim.looseHeart;
  if (b) {
    c.save(); c.translate(b.x,b.y); c.rotate(.28*Math.sin(b.age*14));
    c.beginPath(); c.moveTo(0,11); c.bezierCurveTo(-27,-5,-9,-18,0,-8);
    c.bezierCurveTo(9,-18,27,-5,0,11);
    c.fillStyle='#ff446b'; c.fill(); c.strokeStyle='#ffecd4'; c.lineWidth=2; c.stroke();
    c.restore();
  }
  if (rpg.heart.shield && sim.mode === 'playing') {
    const p=sim.player;
    c.save(); c.strokeStyle='#ff91a9'; c.lineWidth=2;
    for(let i=0;i<rpg.heart.shield;i++){
      const angle=Math.PI*.5 + (i-(rpg.heart.shield-1)/2)*.22;
      c.beginPath(); c.arc(p.x,p.y,p.r+8,angle-.08,angle+.08); c.stroke();
    }
    c.restore();
  }
}
