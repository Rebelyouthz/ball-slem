import type { GameSimulation } from '../../game/GameSimulation';
import type { GelPalette } from './gel';
import { TAU } from './shared';

const { sin, min } = Math;

/** His own skin, stretched between his hands and down to where his feet would be. Drawn behind him, so the face stays free. */
export function drawSail(ctx: CanvasRenderingContext2D, sim: GameSimulation, x: number, y: number, gel: GelPalette): void {
  const p = sim.player, open = p.sail;
  if (open <= 0) return;
  const t = sim.time, k = open * open * (3 - 2 * open), fast = min(1, Math.abs(p.vx) / 690), wave = (i: number) => sin(t * (13 + fast * 16) + i * 1.9) * (2.6 - fast * 1.3);
  const span = 50 * k, hand = -7 - 9 * k, foot = 27 + 5 * k - fast * 6;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(p.sailTilt);
  // The edge: hand, foot, the bow under him, foot, hand, and up over his back.
  const skin = new Path2D();
  skin.moveTo(-span, hand);
  skin.quadraticCurveTo(-span * 0.93 + wave(0), 11, -span * 0.74 + wave(1), foot);
  skin.quadraticCurveTo(-span * 0.36, foot - 14 + wave(2), 0, foot - 5 + wave(3));
  skin.quadraticCurveTo(span * 0.36, foot - 14 + wave(4), span * 0.74 + wave(5), foot);
  skin.quadraticCurveTo(span * 0.93 + wave(6), 11, span, hand);
  skin.quadraticCurveTo(span * 0.4, hand - 15 - 5 * k, 0, hand - 9);
  skin.quadraticCurveTo(-span * 0.4, hand - 15 - 5 * k, -span, hand);
  skin.closePath();
  const g = ctx.createLinearGradient(0, hand - 12, 0, foot);
  g.addColorStop(0, gel.hi);
  g.addColorStop(0.42, gel.mid);
  g.addColorStop(1, gel.deep);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.strokeStyle = gel.outline;
  ctx.lineWidth = 5;
  ctx.stroke(skin);
  ctx.globalAlpha *= 0.86;
  ctx.fillStyle = g;
  ctx.fill(skin);
  ctx.save();
  ctx.clip(skin);
  // Folds run from the hands, where it is pulled the hardest.
  ctx.strokeStyle = gel.deep;
  ctx.lineWidth = 1.7;
  ctx.globalAlpha *= 0.55;
  ctx.beginPath();
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
    ctx.moveTo(side * span, hand);
    ctx.quadraticCurveTo(side * span * (0.72 - i * 0.12), 6 + i * 3 + wave(i), side * span * (0.66 - i * 0.2), foot + 2);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (const side of [-1, 1]) {
    ctx.moveTo(side * span * 0.92, hand + 3);
    ctx.quadraticCurveTo(side * span * 0.55, hand - 8, side * span * 0.28, hand - 6);
  }
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
  // Two fists that hold on for dear life.
  for (const side of [-1, 1]) {
    ctx.fillStyle = gel.outline;
    ctx.beginPath();
    ctx.arc(side * span, hand, 8.4 * k, 0, TAU);
    ctx.fill();
    ctx.fillStyle = gel.mid;
    ctx.beginPath();
    ctx.arc(side * span, hand, 6.5 * k, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.arc(side * span - 2, hand - 2.4, 1.8 * k, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}
