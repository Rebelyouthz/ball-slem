import { sfx } from '../audio/AudioEngine';
import { fx } from '../core/ParticlePool';
import { tr } from '../i18n';
import { input } from '../input/InputManager';
import { cam } from '../rendering/Camera2D';
import { saveStore } from '../rpg/SaveStore';
import { feel, impulseSquish } from './dive/Moves';
import type { GameSimulation } from './GameSimulation';

/** One fall on the list. */
export interface FallRecord {
  points: number;
  metres: number;
  seconds: number;
  dodges: number;
  /** When, so that the newest can be pointed out. */
  at: number;
}

export const FALL = { top: 5, cool: 0.075, dual: 8, near: 17, wait: 1.1, keep: 10 } as const;

/**
 * Straight down for as long as it lasts. Metres are worth more the hotter it is, and what makes it hot is style:
 * tricks, heads, and things that miss by a hair.
 */
export class FreeFall {
  t = 0;
  points = 0;
  /** 0 to 1. Cools all the time. */
  heat = 0;
  dodges = 0;
  dual = 0;
  /** The best multiplier so far. */
  best = 1;
  record: FallRecord | null = null;
  place = 0;
  private deep = 0;
  private score = 0;
  private calm = 0;

  get mult(): number {
    return 1 + Math.min(FALL.top - 1, Math.floor(this.heat * FALL.top));
  }

  warm(by: number): void {
    const before = this.mult;
    this.heat = Math.min(1, this.heat + by);
    if (this.mult > before) {
      this.best = Math.max(this.best, this.mult);
      sfx.playComboMilestone(Math.min(4, this.mult));
    }
  }

  update(sim: GameSimulation, dt: number): void {
    if (sim.mode !== 'playing' || sim.side) return;
    this.t += dt;
    this.heat = Math.max(0, this.heat - FALL.cool * dt);
    if (this.dual > 0) this.dual -= dt;
    if (this.calm > 0) this.calm -= dt;
    const down = sim.depth - this.deep;
    if (down > 0) {
      this.points += down * 10 * this.mult;
      this.deep = sim.depth;
      // Whoever keeps falling stays warm.
      this.heat = Math.min(1, this.heat + down * 0.0028);
    }
    const style = sim.score - this.score;
    this.score = sim.score;
    if (style > 0) {
      this.points += style * this.mult;
      this.warm(Math.min(0.24, style / 1100));
    }
    if (this.heat > 0.78 && this.dual <= 0) this.arm(sim);
    this.near(sim);
  }

  /** Two are better than one. */
  private arm(sim: GameSimulation): void {
    const p = sim.player;
    this.dual = FALL.dual;
    sfx.sound('reload', p.x, 0.9);
    sfx.sound('reload', p.x, 0.7, 1.2);
    feel(sim, 'fierce', 1.4);
    fx.spawnText(p.x, p.y - 62, tr`Dubbla pistoler`, '#ffd76a', 24);
    fx.spawnShockwave(p.x, p.y, '#ffd76a', 130);
  }

  /** What went by close enough to be felt. */
  private near(sim: GameSimulation): void {
    const p = sim.player;
    if (this.calm > 0 || p.invulnTimer > 0) return;
    for (const q of sim.projectiles) {
      if (q.fromPlayer || q.life <= 0) continue;
      const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) - p.r - q.r;
      // Past him, and only just.
      if (d > 0 && d < FALL.near && dx * (q.vx - p.vx) + dy * (q.vy - p.vy) > 0) return this.dodge(sim, q.vx);
    }
    for (const g of sim.gears) {
      const dx = g.x - p.x, dy = g.y - p.y, d = Math.hypot(dx, dy) - p.r - g.r;
      if (d > 0 && d < FALL.near * 0.8 && !p.onGround && dy * -p.vy > 0 && Math.abs(p.vy) > 160) return this.dodge(sim, -dx);
    }
  }

  private dodge(sim: GameSimulation, way: number): void {
    const p = sim.player;
    this.calm = FALL.wait;
    this.dodges++;
    this.points += 150 * this.mult;
    this.warm(0.26);
    sim.slowMoTimer = Math.max(sim.slowMoTimer, 0.42);
    p.invulnTimer = Math.max(p.invulnTimer, 0.3);
    p.slipX -= Math.sign(way || 1) * 6;
    impulseSquish(sim, 1.5, 0.62);
    feel(sim, 'cool', 1);
    cam.chroma = Math.max(cam.chroma, 0.6);
    cam.kickZoom(1.05);
    sfx.sound('slow-in', p.x, 0.8);
    input.rumble(0.2, 0.5, 90);
    fx.spawnText(p.x, p.y - 52, tr`En hårsmån`, '#8df3ff', 21);
    fx.spawnShockwave(p.x, p.y, '#8df3ff', 88, 0.3);
  }

  /** Written down once, when it is over. */
  finish(sim: GameSimulation): FallRecord {
    if (this.record) return this.record;
    const r: FallRecord = { points: Math.round(this.points), metres: Math.floor(sim.depth), seconds: Math.round(this.t), dodges: this.dodges, at: Date.now() };
    const list = [...falls(), r].sort((a, b) => b.points - a.points).slice(0, FALL.keep);
    this.place = list.indexOf(r) + 1;
    saveStore.data.falls = list;
    saveStore.save();
    return (this.record = r);
  }
}

export const falls = (): readonly FallRecord[] => (Array.isArray(saveStore.data.falls) ? saveStore.data.falls.filter((f) => f && Number.isFinite(f.points)) : []);
