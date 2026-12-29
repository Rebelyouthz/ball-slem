import { sfx } from '../../audio/AudioEngine';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import type { ModId } from '../../rpg/catalog/WeaponMods';
import type { BossEntity, Enemy } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { damageBoss } from '../boss/Fight';
import { killEnemy } from './Enemies';
import { impulseSquish } from './Moves';
import type { Projectile, Stats } from './Types';
import { fireProjectile } from './Weapons';

/** What the odder parts of a weapon do. The plain ones are numbers, see rpg/Mods.ts. */
export const PART = {
  tromboneHard: 2.1, tromboneSoft: 0.85, back: 0.6, fork: 0.35, forkAt: 0.62, noShot: 1.12,
  frost: 3, shatter: 1.2, iced: 1.8, spark: 0.3, sparkReach: 200, egg: 0.9, eggSeconds: 1.1, eggReach: 95, cash: 1.4, broke: 0.8,
  board: 74, chute: 130, chuteSeconds: 0.45, club: 1.6, third: 0.4, thirdEvery: 0.2, thirdReach: 430,
} as const;

/** What one pull of the trigger is worth with this on it. */
export function pull(sim: GameSimulation, stats: Stats): number {
  const { fit } = stats, p = sim.player;
  let much = 1;
  if (fit.barrel === 'mod_trombone') {
    const hard = sim.gear.shots % 3 === 0;
    much *= hard ? PART.tromboneHard : PART.tromboneSoft;
    if (hard) {
      sfx.sound('cart-horn', p.x, 0.5, 0.7 + (sim.gear.shots % 4) * 0.13);
      impulseSquish(sim, 1.2, 0.84);
    }
  }
  const beams = stats.sw.weaponKind === 'railgun' || stats.sw.weaponKind === 'monowire';
  if (beams && (fit.barrel === 'mod_fork' || fit.barrel === 'mod_screw')) much *= PART.noShot;
  if (fit.ammo === 'mod_cash') {
    if (saveStore.data.gold >= 1) {
      saveStore.data.gold--;
      rpg.runGoldEarned = Math.max(0, rpg.runGoldEarned - 1);
      much *= PART.cash;
      fx.spawnParticles(p.x, p.y, 1, '#ffd76a', 170, 3, 640, false, p.aimAngle + Math.PI, 0.6);
    } else much *= PART.broke;
  }
  return much;
}

/** After the shot has left: what the barrel and the stock do on top. */
export function kick(sim: GameSimulation, stats: Stats, x: number, y: number, angle: number, dmg: number): void {
  const { fit } = stats, p = sim.player;
  if (fit.barrel === 'mod_both') {
    fireProjectile(sim, p.x - Math.cos(angle) * (p.r + 8), p.y - Math.sin(angle) * (p.r + 8), angle + Math.PI, dmg * PART.back, 'pellet', '#ffcf8a', 700);
    fx.spawnParticles(p.x * 2 - x, p.y * 2 - y, 5, '#ffcf8a', 210, 3, 0, false, angle + Math.PI, 0.5);
    // Kicked from both sides he goes nowhere at all.
    if (!p.onGround && p.vy > 0) p.vy *= 0.35;
  }
  if (fit.grip === 'mod_board' && p.onGround && Math.abs(p.vx) > 60) {
    p.vx += Math.sign(p.vx) * PART.board;
    fx.spawnParticles(p.x - Math.sign(p.vx) * p.r, p.y + p.r, 3, '#ffd0a0', 160, 2.4, 260, false, p.vx > 0 ? Math.PI : 0, 0.5);
  }
  if (fit.grip === 'mod_chute' && !p.onGround && Math.sin(angle) > 0.3) {
    if (sim.time > sim.gear.chuteUntil) sfx.sound('stretch', p.x, 0.4, 1.5);
    sim.gear.chuteUntil = sim.time + PART.chuteSeconds;
  }
}

/** Half way there the shot becomes three. */
export function fork(sim: GameSimulation, pj: Projectile): void {
  pj.fork = false;
  const a = Math.atan2(pj.vy, pj.vx), v = Math.hypot(pj.vx, pj.vy);
  for (const side of [-1, 1]) {
    sim.projectiles.push({ ...pj, fork: false, volley: undefined, vx: Math.cos(a + side * 0.24) * v, vy: Math.sin(a + side * 0.24) * v, dmg: pj.dmg * PART.fork, r: pj.r * 0.8, heart: undefined });
  }
}

type Target = Enemy | BossEntity;
const isBoss = (sim: GameSimulation, t: Target): t is BossEntity => t === sim.activeBoss;
function hurt(sim: GameSimulation, t: Target, dmg: number): void {
  if (isBoss(sim, t)) return void damageBoss(sim, dmg);
  if (t.dead) return;
  t.hp -= dmg;
  t.hurtTimer = 0.16;
  if (t.hp <= 0) killEnemy(sim, t, false);
}

interface Egg { x: number; y: number; at: number; on: Target | null; dx: number; dy: number; dmg: number }
const eggs: Egg[] = Array.from({ length: 10 }, () => ({ x: 0, y: 0, at: -1, on: null, dx: 0, dy: 0, dmg: 0 }));
export const laid = (): readonly Egg[] => eggs;

/** A shot with something odd in it got through. */
export function oddAmmo(sim: GameSimulation, target: Target, ammo: ModId, dmg: number, x: number, y: number): void {
  if (ammo === 'mod_frost') {
    if ((target.iced ?? 0) > sim.time) {
      target.iced = 0;
      target.cold = 0;
      hurt(sim, target, dmg * PART.shatter);
      sfx.sound('glass-break', x, 0.6, 1.2);
      fx.spawnGibs(x, y, 7, '#d6f7ff', '#7fd9f5');
      return;
    }
    target.cold = (target.cold ?? 0) + 1;
    fx.spawnParticles(x, y, 4, '#c9f4ff', 120, 2.6, 60, false, null, Math.PI * 2, true);
    if (target.cold < PART.frost) return;
    target.iced = sim.time + PART.iced;
    if (!isBoss(sim, target)) target.flippedTimer = Math.max(target.flippedTimer, PART.iced);
    sfx.sound('ice-crack', x, 0.6);
    fx.spawnShockwave(target.x, target.y, '#c9f4ff', target.r + 34, 0.3);
  } else if (ammo === 'mod_spark') {
    let last: Target = target;
    for (let n = 0; n < 2; n++) {
      let next: Enemy | null = null, near: number = PART.sparkReach;
      for (const e of sim.enemies) {
        const d = Math.hypot(e.x - last.x, e.y - last.y);
        if (e.dead || e.isHoloDummy || e === target || e === last || d >= near) continue;
        near = d;
        next = e;
      }
      if (!next) break;
      sim.beams.push({ x1: last.x, y1: last.y, x2: next.x, y2: next.y, color: '#8fd8ff', life: 0.12, maxLife: 0.12 });
      hurt(sim, next, dmg * PART.spark * (sim.player.wet ? 2 : 1));
      last = next;
    }
    if (last !== target) sfx.sound('zap', x, 0.35, 1.2);
  } else if (ammo === 'mod_egg') {
    // One at a time on each of them, or it would be nothing but eggs.
    if (eggs.some((g) => g.at > sim.time && g.on === target)) return;
    const g = eggs.find((o) => o.at < 0);
    if (!g) return;
    Object.assign(g, { on: target, dx: x - target.x, dy: y - target.y, x, y, at: sim.time + PART.eggSeconds, dmg });
    sfx.sound('squelch', x, 0.4, 1.3);
  }
}

function hatch(sim: GameSimulation, g: Egg): void {
  g.at = -1;
  g.on = null;
  sfx.sound('death-pop', g.x, 0.5, 1.4);
  fx.spawnShockwave(g.x, g.y, '#ffe9a8', PART.eggReach, 0.24);
  fx.spawnGibs(g.x, g.y, 6, '#fff6dc', '#e2d2a4');
  fx.spawnParticles(g.x, g.y, 14, '#ffd76a', 260, 3.6, 380, false, null, Math.PI * 2, true);
  fx.spawnText(g.x, g.y - 26, tr`Kläckt`, '#ffe9a8', 14);
  for (const e of sim.enemies) if (!e.dead && !e.isHoloDummy && Math.hypot(e.x - g.x, e.y - g.y) < PART.eggReach + e.r) hurt(sim, e, g.dmg * PART.egg);
  const b = sim.activeBoss;
  if (b && Math.hypot(b.x - g.x, b.y - g.y) < PART.eggReach + b.r) hurt(sim, b, g.dmg * PART.egg);
}

let lastDash = 0, clubbed: Enemy | null = null, thirdAt = 0;
/** One step of what hangs on the weapon and goes on by itself. */
export function tickParts(sim: GameSimulation, stats: Stats): void {
  const p = sim.player, { grip } = stats.fit;
  for (const g of eggs) {
    if (g.at < 0) continue;
    if (g.at > sim.time + 5) g.at = -1; // From another dive.
    else if (g.at <= sim.time) hatch(sim, g);
    else if (g.on && !(g.on as Enemy).dead) {
      g.x = g.on.x + g.dx;
      g.y = g.on.y + g.dy;
    }
  }
  if (grip === 'mod_chute' && sim.time < sim.gear.chuteUntil && p.vy > PART.chute) p.vy = PART.chute;
  if (grip === 'mod_club') {
    if (p.dashTimer > lastDash) clubbed = null;
    lastDash = p.dashTimer;
    if (p.dashTimer > 0) for (const e of sim.enemies) {
      if (e.dead || e.isHoloDummy || e === clubbed || Math.hypot(e.x - p.x, e.y - p.y) > p.r + e.r + 14) continue;
      clubbed = e;
      e.vx = Math.sign(p.vx || 1) * 260;
      sfx.sound('anvil', e.x, 0.5, 1.25);
      fx.spawnShockwave(e.x, e.y, '#ffcf8a', 62, 0.2);
      fx.spawnText(e.x, e.y - 34, tr`Bonk`, '#ffcf8a', 16);
      sim.freeze(0.04);
      hurt(sim, e, stats.weaponDmg * PART.club);
      break;
    }
  } else if (grip === 'mod_third' && sim.tricks.current && !p.onGround && Math.abs(sim.time - thirdAt) > PART.thirdEvery) {
    let best: Target | null = sim.activeBoss, near: number = best ? Math.hypot(best.x - p.x, best.y - p.y) : PART.thirdReach;
    if (near > PART.thirdReach) best = null, near = PART.thirdReach;
    for (const e of sim.enemies) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (!e.dead && !e.isHoloDummy && d < near) near = d, best = e;
    }
    if (!best) return;
    thirdAt = sim.time;
    fireProjectile(sim, p.x, p.y - p.r, Math.atan2(best.y - p.y, best.x - p.x), stats.weaponDmg * PART.third, 'pellet', '#8dffb8', 720, 0, true, true);
    sfx.sound('pistol', p.x, 0.24, 1.4);
  }
}
