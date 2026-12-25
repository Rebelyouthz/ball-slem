import { drawHearse } from './Hearse';
import { drawTrain } from './Spirits';
import { drawBite } from './Chatterbox';
import type { GameSimulation } from '../game/GameSimulation';
import { rpg } from '../rpg/Progression';

export function comboArt(c: CanvasRenderingContext2D, sim: GameSimulation): void {
  if (sim.home) return;
  drawTrain(c,sim);
  drawBite(c,sim);
  drawHearse(c, sim);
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
