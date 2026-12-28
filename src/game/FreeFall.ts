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

/** Eight things to be proud of. `won` looks at a fall that is over. */
export interface FallMedal {
  id: string;
  name: string;
  how: string;
  won: (f: FreeFall, r: FallRecord, falls: number, by: string | undefined) => boolean;
}
export const FALL_MEDALS: readonly FallMedal[] = [
  { id: 'fd_1', name: tr`Kometen`, how: tr`Fall 300 m`, won: (_, r) => r.metres >= 300 },
  { id: 'fd_2', name: tr`Två är bättre än en`, how: tr`Få dubbla pistoler tre gånger i samma fall`, won: (f) => f.armed >= 3 },
  { id: 'fd_3', name: tr`Missade med en hårsmån`, how: tr`Smit undan tio gånger i samma fall`, won: (_, r) => r.dodges >= 10 },
  { id: 'fd_4', name: tr`Bråttom hem`, how: tr`500 m på under 90 sekunder`, won: (f) => f.fast },
  { id: 'fd_5', name: tr`Den tog en tugga`, how: tr`Dö av sågen djupare än 600 m`, won: (_, r, _n, by) => r.metres >= 600 && (by === 'saw' || by === 'headless') },
  { id: 'fd_6', name: tr`Upp och ner och bäst`, how: tr`Stå på x5 i 15 sekunder`, won: (f) => f.hot >= 15 },
  { id: 'fd_7', name: tr`Festdöd`, how: tr`Dö 25 gånger i Fritt fall`, won: (_, _r, n) => n >= 25 },
  { id: 'fd_8', name: tr`Rakt igenom`, how: tr`Fall 2 000 m`, won: (_, r) => r.metres >= 2000 },
];
/** Shards for each of them, once. */
export const MEDAL_PAY = 15;
export const fallMedals = (): readonly string[] => saveStore.data.fallMedals ?? [];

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
  /** For the medals: how often there were two guns, seconds at the very top, and 500 m in no time. */
  armed = 0;
  hot = 0;
  fast = false;
  /** Won in this very fall. */
  won: FallMedal[] = [];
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
    if (this.mult >= FALL.top) this.hot += dt;
    if (!this.fast && sim.depth >= 500 && this.t < 90) this.fast = true;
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
    this.armed++;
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
    const n = (saveStore.data.fallCount = (saveStore.data.fallCount ?? 0) + 1), has = (saveStore.data.fallMedals ??= []);
    this.won = FALL_MEDALS.filter((m) => !has.includes(m.id) && m.won(this, r, n, sim.lastEnd));
    has.push(...this.won.map((m) => m.id));
    saveStore.data.coreShards += this.won.length * MEDAL_PAY;
    saveStore.save();
    return (this.record = r);
  }
}

export const falls = (): readonly FallRecord[] => (Array.isArray(saveStore.data.falls) ? saveStore.data.falls.filter((f) => f && Number.isFinite(f.points)) : []);
