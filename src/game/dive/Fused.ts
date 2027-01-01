import { sfx } from '../../audio/AudioEngine';
import { fx } from '../../core/ParticlePool';
import { FUSE, heartOf } from '../../rpg/Fusion';
import type { Enemy } from '../../world/Entities';
import { damageBoss } from '../boss/Fight';
import type { GameSimulation } from '../GameSimulation';
import { softness } from './Ammo';
import { killEnemy } from './Enemies';

/** How much of the hit each of them passes on, and how far it reaches. */
export const HIT = {
  hook: 0.27, glob: 0.27,
  again: 0.24,
  pellet: 0.12, fan: 0.5,
  needle: 0.34,
  ray: 0.26, rayLength: 430, rayWidth: 34,
  wire: 0.13, wireReach: 112,
  pull: 0.115, pullReach: 165, tug: 0.2,
  blade: 0.17,
  /** The most that death itself adds, when it is only a hair away. */
  last: 0.48,
  body: 0.9,
  near: 260,
} as const;

/** The same sound is not made five times for five pellets. */
let rang = -1;

function near(sim: GameSimulation, from: object, x: number, y: number, reach: number): Enemy | null {
  let best: Enemy | null = null;
  for (const e of sim.enemies) {
    if (e === from || e.dead) continue;
    const d = Math.hypot(e.x - x, e.y - y);
    if (d >= reach) continue;
    reach = d;
    best = e;
  }
  return best;
}

function bite(sim: GameSimulation, e: Enemy, dmg: number, color: string, sliced = false): void {
  fx.spawnParticles(e.x, e.y, 3, color, 150, 2.8, 200, false, null, Math.PI * 2, true);
  e.hp -= dmg * softness(e);
  e.hurtTimer = 0.18;
  if (e.hp <= 0) killEnemy(sim, e, sliced);
}

/** The hook is in: home it comes, and it does not know which way is up. */
export function reel(sim: GameSimulation, e: Enemy, dmg: number): void {
  const p = sim.player, dx = p.x - e.x, far = Math.abs(dx), step = Math.sign(dx) * Math.max(0, Math.min(150, far - p.r - e.r - 26));
  const from = e.x;
  e.x += step;
  if (e.plat) e.x = Math.max(e.plat.x + 18, Math.min(e.plat.x + e.plat.w - 18, e.x));
  if (e.type !== 'spore') e.flippedTimer = Math.max(e.flippedTimer, 1.1);
  sfx.sound('harpoon-hit', e.x, 0.6);
  // Whoever stood in between gets the whole package.
  for (const o of sim.enemies) if (o !== e && !o.dead && Math.abs(o.y - e.y) < 46 && o.x > Math.min(from, e.x) - o.r && o.x < Math.max(from, e.x) + o.r) bite(sim, o, dmg * 0.4, '#ffb04a');
}

/** Right in the eyes, and everything that comes afterwards goes in deeper. */
export function smear(e: Enemy): void {
  e.blind = Math.max(e.blind ?? 0, 1.5);
  e.soft = Math.max(e.soft ?? 0, 1.5);
}

/**
 * The other weapon in the one that is held does its part. The hit itself is already done, and whoever calls
 * looks afterwards whether the target is still alive.
 */
export function fuse(sim: GameSimulation, target: Enemy | NonNullable<GameSimulation['activeBoss']>, weapon: string | undefined, dmg: number, x: number, y: number, ang: number): void {
  const def = heartOf(weapon);
  if (!def) return;
  const { id, color } = def;
  const boss = target === sim.activeBoss;
  const self = (share: number): void => {
    if (boss) damageBoss(sim, dmg * share);
    else target.hp -= dmg * share * softness(target);
  };
  if (rang > sim.time || sim.time - rang > 0.09) {
    rang = sim.time;
    if (id === 'saw' || id === 'monowire') sfx.playArmorClang(x);
    else sfx.playSquish(id === 'graviton' ? 0.6 : 1.5, 0.14, x);
  }
  if (id === 'pistol') {
    self(HIT.again);
    fx.spawnShockwave(x, y, color, 24, 0.12);
    fx.spawnParticles(x, y, 3, color, 210, 2.6, 120, false, ang, 0.5, true);
    return;
  }
  if (id === 'coffin') {
    self(HIT.last * (1 - Math.max(0, Math.min(1, target.hp / Math.max(1, target.maxHp)))));
    fx.spawnParticles(x, y, 4, color, 120, 3, 460);
    if (boss || target.hp > 0) return;
    const body = target as Enemy;
    if (body.r > 32 || body.elite !== 'none') return;
    // Free delivery.
    sim.projectiles.push({ x: body.x, y: body.y, vx: Math.cos(ang) * 620, vy: Math.sin(ang) * 620, r: body.r, dmg: dmg * HIT.body, color, life: 0.9, fromPlayer: true, kind: 'pellet', bounces: 0, last: body, shard: true, cargo: { body, hit: new Set() } });
    return;
  }
  const next = near(sim, target, x, y, HIT.near);
  if (!next) {
    // Nobody else about: then the target gets it all.
    self(FUSE.alone);
    fx.spawnParticles(x, y, 4, color, 170, 2.8, 160, false, null, Math.PI * 2, true);
    return;
  }
  const to = Math.atan2(next.y - y, next.x - x);
  if (id === 'shotgun') {
    for (let i = -1; i <= 1; i++) {
      const a = to + i * HIT.fan;
      sim.projectiles.push({ x, y, vx: Math.cos(a) * 640, vy: Math.sin(a) * 640, r: 5, dmg: dmg * HIT.pellet * (i ? 1 : 1.6), color, life: 0.34, fromPlayer: true, kind: 'pellet', bounces: 0, last: target, shard: true });
    }
  } else if (id === 'smart') {
    sim.projectiles.push({ x, y, vx: Math.cos(ang + 1.9) * 520, vy: Math.sin(ang + 1.9) * 520, r: 5, dmg: dmg * HIT.needle, color, life: 0.8, fromPlayer: true, kind: 'smart', bounces: 0, last: target, shard: true });
  } else if (id === 'saw') {
    sim.projectiles.push({ x, y, vx: Math.cos(to) * 560, vy: Math.sin(to) * 560, r: 7, dmg: dmg * HIT.blade, color, life: 0.7, fromPlayer: true, kind: 'saw', bounces: 1, last: target, shard: true });
  } else if (id === 'harpoon') {
    sim.beams.push({ x1: x, y1: y, x2: next.x, y2: next.y, color, life: 0.14, maxLife: 0.14 });
    next.x += (x - next.x) * 0.34;
    if (next.plat) next.x = Math.max(next.plat.x + 18, Math.min(next.plat.x + next.plat.w - 18, next.x));
    bite(sim, next, dmg * HIT.hook, color);
    self(HIT.hook * 0.3);
  } else if (id === 'snot') {
    // Only the eyes: what softens as well is the gun itself.
    if (!boss) (target as Enemy).blind = Math.max((target as Enemy).blind ?? 0, 1.5);
    next.blind = Math.max(next.blind ?? 0, 1.5);
    fx.spawnParticles(x, y, 6, color, 190, 4, 520);
    bite(sim, next, dmg * HIT.glob, color);
    self(HIT.glob * 0.5);
  } else if (id === 'railgun') {
    const dx = Math.cos(to), dy = Math.sin(to);
    sim.beams.push({ x1: x, y1: y, x2: x + dx * HIT.rayLength, y2: y + dy * HIT.rayLength, color, life: 0.16, maxLife: 0.16 });
    for (const e of sim.enemies) {
      if (e === target || e.dead) continue;
      const along = (e.x - x) * dx + (e.y - y) * dy;
      if (along > 0 && along < HIT.rayLength && Math.abs((e.x - x) * dy - (e.y - y) * dx) < e.r + HIT.rayWidth) bite(sim, e, dmg * HIT.ray, color);
    }
  } else if (id === 'monowire') {
    // A cross, right through everything.
    for (const side of [-0.85, 0.85]) fx.spawnSlash(x, y, color, HIT.wireReach * 1.7, ang + side);
    for (const e of sim.enemies) if (e !== target && !e.dead && Math.hypot(e.x - x, e.y - y) < HIT.wireReach + e.r) bite(sim, e, dmg * HIT.wire, color, true);
    for (const q of sim.projectiles) if (!q.fromPlayer && Math.hypot(q.x - x, q.y - y) < HIT.wireReach) q.life = 0;
  } else {
    fx.spawnShockwave(x, y, color, 78, 0.2);
    for (const e of sim.enemies) {
      if (e === target || e.dead || Math.hypot(e.x - x, e.y - y) > HIT.pullReach) continue;
      e.x += (x - e.x) * HIT.tug;
      if (e.plat) e.x = Math.max(e.plat.x + 18, Math.min(e.plat.x + e.plat.w - 18, e.x));
      else e.y += (y - e.y) * HIT.tug;
      bite(sim, e, dmg * HIT.pull, color);
    }
  }
}
