import { H, W } from '../../core/Constants';
import type { GameSimulation } from '../../game/GameSimulation';
import type { Platform } from '../../world/Entities';
import { flares } from '../../core/Flares';
import { drawGlow } from '../GlowSprites';

/** A bulb in a cage that somebody once hung under a ledge. Only light: nothing in the dive knows it is there. */
export interface MineLamp {
  /** From the left end of the ledge. */
  dx: number;
  len: number;
  angle: number;
  speed: number;
  seed: number;
  /** Some of them are on their last night. */
  tired: boolean;
}

const none = {} as MineLamp;
/** One colour for every place, in the order of the zones. */
export const LAMP_COLORS = ['#ffab4d', '#8dffd0', '#bfe9ff', '#d8f56a', '#ffc98a', '#ff9a4d', '#f3b4ff', '#c79bff', '#ffc45e', '#9dffc2'] as const;
const { sin, cos, max, min, abs, floor } = Math;

export class MineLamps {
  private lamps = new WeakMap<Platform, MineLamp>();
  /** The ones in the picture right now. */
  readonly seen: { lamp: MineLamp; pl: Platform }[] = [];

  private of(pl: Platform): MineLamp {
    let l = this.lamps.get(pl);
    if (l) return l;
    // The same ledge always gets the same lamp, or none.
    const s = sin(pl.w * 12.9898 + (pl.railMin || pl.x) * 78.233) * 43758.5453;
    const roll = s - floor(s);
    const fits = pl.w > 104 && !pl.rock && (pl.type === 'normal' || pl.type === 'ice' || pl.type === 'moving') && !pl.hasLaserGate;
    l = !fits || roll > 0.5 ? none : {
      dx: pl.w * (roll < 0.25 ? 0.18 + roll : 0.58 + (roll - 0.25)), len: 30 + ((roll * 1000) % 17), angle: (roll - 0.2) * 0.8, speed: 0, seed: roll * 100, tired: (roll * 100) % 1 > 0.82,
    };
    this.lamps.set(pl, l);
    return l;
  }

  update(sim: GameSimulation, dt: number, hit: number): void {
    this.seen.length = 0;
    if (sim.home || sim.school || sim.cart || sim.side) return;
    const p = sim.player;
    for (const pl of sim.platforms) {
      if (pl.broken || pl.y < -60 || pl.y > H + 160 || pl.x > W + 60) continue;
      const l = this.of(pl);
      if (l === none) continue;
      this.seen.push({ lamp: l, pl });
      const x = pl.x + l.dx, y = pl.y + pl.h + l.len;
      // A draught that never stops, whoever rushes past, the gun, and the ground shaking.
      let push = 2.1 * sin(sim.time * 0.83 + l.seed) + 2.3 * sin(sim.time * 2.6 + l.seed * 3.1);
      const dx = p.x - x, dy = p.y - y, d2 = dx * dx + dy * dy;
      if (d2 < 9800) push += (p.vx * 0.05 + p.vy * 0.02 * (dx > 0 ? -1 : 1)) * (1 - d2 / 9800);
      if (d2 < 44000 && flares.muzzle.flame > 0.9) push -= (dx > 0 ? 1 : -1) * 26 * flares.muzzle.power * (1 - d2 / 44000);
      push += hit * 34 * sin(l.seed * 7 + sim.time * 31);
      if (pl.surfaceVx) push -= pl.surfaceVx * 0.012;
      l.speed += (push - sin(l.angle) * (640 / l.len) - l.speed * 0.55) * dt;
      l.speed = max(-7, min(7, l.speed));
      l.angle = max(-1.15, min(1.15, l.angle + l.speed * dt));
      if (abs(l.angle) === 1.15) l.speed *= -0.4;
    }
  }

  static x = (pl: Platform, l: MineLamp): number => pl.x + l.dx + sin(l.angle) * l.len;
  static y = (pl: Platform, l: MineLamp): number => pl.y + pl.h - 3 + cos(l.angle) * l.len;
  /** 0..1. A tired one stutters now and then. */
  static burns(l: MineLamp, t: number): number {
    const calm = 0.9 + 0.06 * sin(t * 7.3 + l.seed) + 0.04 * sin(t * 17.1 + l.seed * 2);
    if (!l.tired) return calm;
    const at = (t * 0.31 + l.seed) % 1;
    return at < 0.16 ? calm * (0.35 + 0.65 * abs(sin(at * 90))) : calm;
  }

  draw(ctx: CanvasRenderingContext2D, pl: Platform, l: MineLamp, t: number, color: string): void {
    const top = pl.y + pl.h - 5, at = pl.x + l.dx;
    const x = MineLamps.x(pl, l), y = MineLamps.y(pl, l);
    const on = MineLamps.burns(l, t);
    ctx.save();
    ctx.lineCap = 'round';
    // A cord with a little sag in it when it swings.
    ctx.beginPath();
    ctx.moveTo(at, top);
    ctx.quadraticCurveTo(at + (x - at) * 0.36 - l.speed * 1.2, top + (y - top) * 0.55, x, y - 10);
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = '#05090c';
    ctx.stroke();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = '#6f8087';
    ctx.stroke();
    ctx.translate(x, y);
    ctx.rotate(-l.angle * 0.9);
    // The shade, which keeps the light from going up.
    const tin = ctx.createLinearGradient(-13, 0, 13, 0);
    tin.addColorStop(0, '#7f9299');
    tin.addColorStop(0.35, '#4a5a61');
    tin.addColorStop(1, '#172126');
    ctx.fillStyle = tin;
    ctx.strokeStyle = '#04080a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-3.5, -13);
    ctx.lineTo(3.5, -13);
    ctx.quadraticCurveTo(5, -6, 13, -2.5);
    ctx.lineTo(-13, -2.5);
    ctx.quadraticCurveTo(-5, -6, -3.5, -13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawGlow(ctx, color, 0, 3, 17, 0.8 * on);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 2.6, 5, 6.2, 0, 0, 7);
    ctx.fill();
    ctx.globalAlpha = on;
    ctx.fillStyle = '#fffbe8';
    ctx.beginPath();
    ctx.ellipse(0, 2.2, 3.2, 4.3, 0, 0, 7);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = '#1b262b';
    ctx.beginPath();
    for (const side of [-1, 0, 1]) {
      ctx.moveTo(side * 6, -2.5);
      ctx.quadraticCurveTo(side * 7.6, 6, 0, 10.5);
    }
    ctx.stroke();
    ctx.restore();
  }
}
