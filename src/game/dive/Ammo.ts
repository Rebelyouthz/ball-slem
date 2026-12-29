import { oddAmmo } from './Parts';
import { sfx } from '../../audio/AudioEngine';
import { fx } from '../../core/ParticlePool';
import type { ModId } from '../../rpg/catalog/WeaponMods';
import type { Enemy } from '../../world/Entities';
import { damageBoss } from '../boss/Fight';
import type { GameSimulation } from '../GameSimulation';
import { killEnemy } from './Enemies';

/** What special ammunition leaves behind in what it hits. */
export const AMMO = {
  /** Fire: seconds, and how much of the shot it does over that time. */
  burn: 2.4,
  burnShare: 0.6,
  /** How far the fire jumps when what burned is gone. */
  leap: 130,
  /** Acid: seconds, and what everything else does to the target meanwhile. */
  soft: 3,
  softMul: 1.3,
  shards: 3,
  shardShare: 0.3,
} as const;

/** Enemies and bosses can burn and be soft, so both carry these. */
export interface Ailing {
  burn?: number;
  /** Damage each second while it burns. */
  burnDps?: number;
  soft?: number;
}

export const softness = (e: Ailing): number => ((e.soft ?? 0) > 0 ? AMMO.softMul : 1);

export function ignite(e: Ailing, dmg: number): void {
  e.burnDps = Math.max((e.burn ?? 0) > 0 ? e.burnDps ?? 0 : 0, (dmg * AMMO.burnShare) / AMMO.burn);
  e.burn = AMMO.burn;
}

/** A shot with something in it got through. The damage of the hit itself is already done. */
export function infect(sim: GameSimulation, target: Ailing & { x: number; y: number }, ammo: ModId | undefined, dmg: number, x: number, y: number, ang: number): void {
  if (ammo === 'mod_fire') {
    ignite(target, dmg);
    fx.spawnParticles(x, y, 5, '#ff9a3c', 130, 3.2, -160, false, null, Math.PI * 2, true);
  } else if (ammo === 'mod_acid') {
    if (!((target.soft ?? 0) > 0)) sfx.playSquish(1.4, 0.16, x);
    target.soft = AMMO.soft;
    fx.spawnParticles(x, y, 5, '#b6e34a', 120, 3, 420);
  } else if (ammo === 'mod_frost' || ammo === 'mod_spark' || ammo === 'mod_egg') {
    oddAmmo(sim, target as Enemy, ammo, dmg, x, y);
  } else if (ammo === 'mod_shard') {
    for (let i = 0; i < AMMO.shards; i++) {
      const a = ang + (i - 1) * 0.55;
      sim.projectiles.push({
        x, y, vx: Math.cos(a) * 620, vy: Math.sin(a) * 620,
        r: 4, dmg: dmg * AMMO.shardShare, color: '#e3c4ff', life: 0.34, fromPlayer: true, kind: 'pellet', bounces: 0, last: target, shard: true,
      });
    }
    fx.spawnParticles(x, y, 4, '#e3c4ff', 210, 2.4, 240, false, ang, 0.8);
  }
}

const sparks = (x: number, y: number, r: number, color: string, lift: number) =>
  fx.spawnParticles(x + (Math.random() - 0.5) * r, y + (Math.random() - 0.3) * r, 1, color, 34, 3.4, lift, false, null, Math.PI * 2, true);

/** Fire and acid at work, once a step. */
export function tickAmmo(sim: GameSimulation, dt: number): void {
  for (const e of sim.enemies) {
    if ((e.soft ?? 0) > 0) e.soft! -= dt;
    if (!((e.burn ?? 0) > 0)) continue;
    if (e.dead) {
      spread(sim, e);
      e.burn = 0;
      continue;
    }
    e.burn! -= dt;
    e.hp -= e.burnDps! * dt * softness(e);
    if (Math.random() < dt * 26) sparks(e.x, e.y, e.r, Math.random() < 0.4 ? '#ffe08a' : '#ff7a3c', -230);
    if (e.hp <= 0) killEnemy(sim, e, false);
  }
  const b = sim.activeBoss;
  if (!b) return;
  if ((b.soft ?? 0) > 0) b.soft! -= dt;
  if (!((b.burn ?? 0) > 0)) return;
  const before = Math.ceil(b.burn! / 0.4);
  b.burn! -= dt;
  if (Math.random() < dt * 40) sparks(b.x, b.y, b.r, Math.random() < 0.4 ? '#ffe08a' : '#ff7a3c', -260);
  // In bites, so the numbers over a boss can be read.
  if (Math.ceil(b.burn! / 0.4) < before) damageBoss(sim, b.burnDps! * 0.4);
}

/** The nearest one catches fire from the one that is gone. */
function spread(sim: GameSimulation, from: Enemy): void {
  let next: Enemy | null = null;
  let least: number = AMMO.leap;
  for (const e of sim.enemies) {
    if (e.dead || e.isHoloDummy || (e.burn ?? 0) > 0) continue;
    const d = Math.hypot(e.x - from.x, e.y - from.y);
    if (d >= least) continue;
    least = d;
    next = e;
  }
  if (!next) return;
  next.burn = AMMO.burn;
  next.burnDps = from.burnDps;
  sim.beams.push({ x1: from.x, y1: from.y, x2: next.x, y2: next.y, color: '#ff9a3c', life: 0.16, maxLife: 0.16 });
}
