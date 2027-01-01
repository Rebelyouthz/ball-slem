import { sfx } from '../../audio/AudioEngine';
import { CEIL_SPIKE_H, SHAFT_L, SHAFT_R } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { cam } from '../../rendering/Camera2D';
import { storyRewards } from '../../rpg/StoryAndRewards';
import { hitDamage } from '../../rpg/Vitality';
import { BOSS_ENDS } from '../../rpg/Ends';
import type { Moves } from '../../world/Entities';
import { damagePlayer } from '../dive/Damage';
import type { GameSimulation } from '../GameSimulation';

/**
 * What a boss leaves in the arena: it warns first, then hurts, then is gone. One fixed set of objects
 * is used over and over, so a long fight makes no garbage.
 *
 * wave: runs along the floor. spike, column: come up out of it. rock, bomb: fall on it. glob: flies in
 * an arc and becomes a pool. claw: comes down from the ceiling. ray: a beam between two points.
 * blast: a burst around a point.
 */
export type StrikeKind = 'wave' | 'spike' | 'column' | 'rock' | 'bomb' | 'glob' | 'pool' | 'claw' | 'ray' | 'blast';

export interface Strike extends Moves {
  alive: boolean;
  kind: StrikeKind;
  x: number;
  y: number;
  /** The far end of a ray. */
  x2: number;
  y2: number;
  vx: number;
  vy: number;
  /** Width, or the radius of a blast. */
  w: number;
  h: number;
  /** Seconds of warning before it hurts, and all of it from the start. */
  warn: number;
  warned: number;
  /** Seconds left once it hurts. */
  life: number;
  full: number;
  dmg: number;
  /** Has hit already. A pool hits again. */
  spent: boolean;
}

const MOST = 56;

export function makeStrikes(): Strike[] {
  return Array.from({ length: MOST }, () => ({
    alive: false, kind: 'wave' as StrikeKind, x: 0, y: 0, x2: 0, y2: 0, vx: 0, vy: 0, w: 0, h: 0,
    warn: 0, warned: 0, life: 0, full: 0, dmg: 0, spent: false,
  }));
}

type Plan = { x: number; y: number; life: number } & Partial<Pick<Strike, 'x2' | 'y2' | 'vx' | 'vy' | 'w' | 'h' | 'warn' | 'dmg'>>;

/** Takes a free one, or the one that is closest to its end. */
export function strike(list: Strike[], kind: StrikeKind, plan: Plan): Strike {
  let s = list[0];
  for (const o of list) {
    if (!o.alive) {
      s = o;
      break;
    }
    if (o.life < s.life) s = o;
  }
  s.alive = true;
  s.kind = kind;
  s.x = plan.x;
  s.y = plan.y;
  s.fromX = s.fromY = undefined;
  s.x2 = plan.x2 ?? 0;
  s.y2 = plan.y2 ?? 0;
  s.vx = plan.vx ?? 0;
  s.vy = plan.vy ?? 0;
  s.w = plan.w ?? 30;
  s.h = plan.h ?? 40;
  s.warn = s.warned = plan.warn ?? 0;
  s.life = s.full = plan.life;
  s.dmg = plan.dmg ?? 20;
  s.spent = false;
  return s;
}

export function clearStrikes(list: Strike[]): void {
  for (const s of list) s.alive = false;
}

/** How far a point is from the line between two others. */
export function toSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/** Does it reach something round? */
export function strikeHits(s: Strike, x: number, y: number, r: number): boolean {
  const beside = Math.abs(x - s.x) < s.w / 2 + r * 0.6;
  switch (s.kind) {
    case 'wave':
    case 'spike':
    case 'column':
      return beside && y + r > s.y - s.h && y - r < s.y;
    case 'pool':
      return beside && y + r > s.y - 6 && y < s.y;
    case 'claw':
      return beside && y - r < s.y;
    case 'ray':
      return toSegment(x, y, s.x, s.y, s.x2, s.y2) < s.w / 2 + r * 0.7;
    case 'blast':
      return Math.hypot(x - s.x, y - s.y) < s.w + r * 0.6;
    default:
      return Math.hypot(x - s.x, y - s.y) < s.w / 2 + r * 0.8;
  }
}

export function updateStrikes(sim: GameSimulation, list: Strike[], floorY: number, dt: number): void {
  const p = sim.player;
  const might = storyRewards.getDifficulty().enemyDmgMult;
  for (const s of list) {
    if (!s.alive) continue;
    s.fromX = s.x;
    s.fromY = s.y;
    if (s.warn > 0) {
      s.warn -= dt;
      if (s.warn <= 0) begin(sim, s, floorY);
      continue;
    }
    s.life -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.kind === 'rock' || s.kind === 'bomb' || s.kind === 'glob') {
      s.vy += (s.kind === 'glob' ? 900 : 1250) * dt;
      if (s.y > floorY - 12) {
        land(sim, list, s, floorY);
        continue;
      }
    }
    if (s.life <= 0 || (s.kind === 'wave' && (s.x < SHAFT_L + 8 || s.x > SHAFT_R - 8))) {
      s.alive = false;
      continue;
    }
    if (s.kind === 'wave' && Math.random() < 40 * dt) fx.spawnParticles(s.x, s.y - 4, 1, '#cbd5e1', 120, 3, 420, false, -Math.PI / 2, 1);
    // Whoever is a puddle lies under a ray that is level.
    if (s.kind === 'ray' && p.puddle > 0 && s.y === s.y2) continue;
    if (s.spent || p.invulnTimer > 0 || p.dashTimer > 0 || !strikeHits(s, p.x, p.y, p.r)) continue;
    damagePlayer(sim, hitDamage(s.dmg * 1.2, sim.depth) * might * (1 - sim.stats.hazardRes * 0.5), s.kind === 'pool' ? 0 : -300, { by: sim.activeBoss?.name ?? tr`Bossen`, end: s.kind === 'rock' || s.kind === 'bomb' ? [BOSS_ENDS[sim.activeBoss?.tier ?? 0], s.kind === 'rock' ? 'rocks' : 'bomb'] : BOSS_ENDS[sim.activeBoss?.tier ?? 0] });
    if (s.kind !== 'pool') s.spent = true;
  }
}

/** The warning is over. */
function begin(sim: GameSimulation, s: Strike, floorY: number): void {
  if (s.kind === 'rock' || s.kind === 'bomb') {
    s.y = CEIL_SPIKE_H + 20;
    s.vy = 120;
  } else if (s.kind === 'claw') {
    sfx.playExplosion(s.x, false);
    cam.addTrauma(0.35);
    fx.spawnParticles(s.x, floorY, 16, '#cbd5e1', 260, 4, 480, false, -Math.PI / 2, 2.4);
    fx.spawnShockwave(s.x, floorY, '#ff3358', 90);
  } else if (s.kind === 'column') {
    sfx.playExplosion(s.x, false);
    cam.addTrauma(0.2);
    fx.spawnParticles(s.x, floorY - 10, 14, '#fb923c', 420, 5, 520, false, -Math.PI / 2, 0.5, true);
  } else if (s.kind === 'spike') {
    fx.spawnParticles(s.x, floorY - 6, 4, '#a5f3fc', 170, 3, 420, false, -Math.PI / 2, 1.2);
    if (Math.random() < 0.4) sfx.playCrystalBreak(s.x);
  }
  void sim;
}

function land(sim: GameSimulation, list: Strike[], s: Strike, floorY: number): void {
  s.alive = false;
  if (s.kind === 'glob') {
    sfx.playSquish(0.8, 0.12, s.x);
    fx.spawnParticles(s.x, floorY - 4, 8, '#b8ff2e', 170, 3.6, 420, false, -Math.PI / 2, 2);
    strike(list, 'pool', { x: s.x, y: floorY, w: 74, life: 3.6, dmg: s.dmg * 0.8 });
    return;
  }
  const lava = s.kind === 'bomb';
  sfx.playExplosion(s.x, false);
  cam.addTrauma(0.22);
  fx.spawnGibs(s.x, floorY - 8, 5, lava ? '#f97316' : '#64748b', '#334155');
  fx.spawnParticles(s.x, floorY - 6, 10, lava ? '#fb923c' : '#94a3b8', 230, 4, 480, false, -Math.PI / 2, 2.2, lava);
  if (lava) strike(list, 'blast', { x: s.x, y: floorY - 14, w: 46, life: 0.14, dmg: s.dmg });
  void sim;
}
