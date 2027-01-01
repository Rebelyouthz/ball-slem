import { sfx } from '../../audio/AudioEngine';
import { H, SHAFT_L, SHAFT_R } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { cam } from '../../rendering/Camera2D';
import { powerForce, powerWorn, type PowerDef } from '../../rpg/catalog/Powers';
import { rpg } from '../../rpg/Progression';
import type { Enemy } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { killEnemy } from './Enemies';
import { fireProjectile } from './Weapons';

/** The eight super powers. All numbers are here. */
export const POWER = {
  full: 100, flip: 15, bounce: 4, landing: 11,
  drill: 3, drillSpeed: 1050, drillHit: 6, drillReach: 74, winter: 5, brittle: 0.12, pot: 2.4, potHit: 5, anvilIn: 0.55, anvil: 15, anvilReach: 170,
  mirror: 8, mirrorHit: 0.5, saws: 5, sawEvery: 0.3, saw: 2.4, giant: 8, giantReach: 185, family: 6, familyEvery: 0.16, familyHit: 1.3, familyHeal: 15,
} as const;

/** `charge` is 0 to 100, `left` how long the one that is loose has to go. */
const s = { charge: 0, left: 0, id: '', next: 0, y: 0, x: 0, force: 1 };
export const power = s as Readonly<typeof s>;
export function freshPower(): void {
  Object.assign(s, { charge: 0, left: 0, id: '', next: 0 });
}
export const powerReady = (): boolean => s.charge >= POWER.full && s.left <= 0;
/** Style, and nothing else, fills it. */
export function powerGains(sim: GameSimulation, how: 'flip' | 'bounce' | 'landing'): void {
  if (s.left > 0 || s.charge >= POWER.full || sim.home || sim.school || sim.race || !powerWorn()) return;
  s.charge = Math.min(POWER.full, s.charge + POWER[how]);
  if (s.charge < POWER.full) return;
  bus.emit('power:full', undefined);
  sfx.playSkillUnlock();
}

const seen = (e: Enemy): boolean => !e.dead && !e.isHoloDummy && e.type !== 'gripen' && e.y > -40 && e.y < H + 60;
function hurt(sim: GameSimulation, e: Enemy, dmg: number): void {
  e.hp -= dmg;
  e.hurtTimer = 0.2;
  if (e.hp <= 0) killEnemy(sim, e, true);
}
/** A boss is hit by the same rules as always, so it gets a shot from very close by. */
function boss(sim: GameSimulation, times: number): void {
  const b = sim.activeBoss;
  if (b) fireProjectile(sim, b.x, b.y - 90, Math.PI / 2, sim.stats.weaponDmg * times * s.force, 'pellet', '#fff2a8', 900, 0, true, true);
}

/** Everything he has saved up, at once. False when there is nothing to let loose. */
export function unleash(sim: GameSimulation): boolean {
  const d: PowerDef | undefined = powerWorn();
  if (!d || !powerReady() || sim.mode !== 'playing' || sim.home || sim.school) return false;
  const p = sim.player;
  s.force = powerForce(d);
  Object.assign(s, { charge: 0, id: d.id, next: 0, y: p.y, x: p.x });
  s.left = { kr_drill: POWER.drill, kr_winter: 0.5, kr_pot: POWER.pot, kr_anvil: POWER.anvilIn, kr_mirror: POWER.mirror, kr_saws: POWER.saws, kr_giant: POWER.giant, kr_family: POWER.family }[d.id as string] ?? 1;
  if (d.id !== 'kr_winter' && d.id !== 'kr_anvil') s.left *= s.force;
  p.invulnTimer = Math.max(p.invulnTimer, 1.2);
  sim.freeze(0.16);
  cam.addTrauma(0.7);
  cam.kickZoom(1.12);
  fx.spawnShockwave(p.x, p.y, d.color, 420, 0.6);
  sfx.jingle('new-move', 0.9);
  bus.emit('power:go', { id: d.id });
  if (d.id === 'kr_winter') {
    sfx.playCrystalBreak(p.x);
    for (const e of sim.enemies) if (seen(e)) {
      e.iced = Math.max(e.iced ?? 0, POWER.winter * s.force);
      e.flippedTimer = Math.max(e.flippedTimer, POWER.winter * s.force);
      e.hp = Math.min(e.hp, Math.max(1, e.maxHp * POWER.brittle));
      fx.spawnParticles(e.x, e.y, 6, '#d6f7ff', 150, 3, 120);
    }
    boss(sim, 8);
  } else if (d.id === 'kr_family') rpg.heal(POWER.familyHeal);
  else if (d.id === 'kr_anvil') {
    let best: Enemy | undefined;
    for (const e of sim.enemies) if (seen(e) && (!best || e.hp > best.hp)) best = e;
    s.x = sim.activeBoss?.x ?? best?.x ?? p.x;
    s.y = sim.activeBoss?.y ?? best?.y ?? p.y + 120;
  } else if (d.id === 'kr_pot') boss(sim, 9);
  return true;
}

/** One step of whatever is loose. */
export function tickPower(sim: GameSimulation, dt: number): void {
  if (s.left <= 0) return;
  const p = sim.player, w = sim.stats.weaponDmg * s.force;
  s.left -= dt;
  s.next -= dt;
  switch (s.id) {
    case 'kr_drill':
      p.vy = Math.max(p.vy, POWER.drillSpeed);
      p.invulnTimer = Math.max(p.invulnTimer, 0.3);
      p.drop = 0;
      p.onGround = false;
      // Not the floor of an arena, and not the last thing under him when it stops.
      for (const pl of sim.platforms) {
        if (pl.broken || pl.type === 'arena' || pl.type === 'bridge' || pl.rock || p.x < pl.x - 8 || p.x > pl.x + pl.w + 8 || pl.y < p.y - 20 || pl.y > p.y + p.r + 60 || s.left < 0.12) continue;
        pl.broken = true;
        fx.spawnParticles(p.x, pl.y, 14, '#ffb35c', 300, 4, 480);
        sfx.playExplosion(p.x, false);
        cam.addTrauma(0.3);
      }
      for (const e of sim.enemies) if (seen(e) && Math.hypot(e.x - p.x, e.y - p.y) < POWER.drillReach + e.r) hurt(sim, e, w * POWER.drillHit);
      if (sim.activeBoss && s.next <= 0) {
        s.next = 0.3;
        boss(sim, 2);
      }
      if (s.left <= 0) {
        p.vy = 220;
        p.invulnTimer = Math.max(p.invulnTimer, 1);
      }
      break;
    case 'kr_pot': {
      const from = s.y;
      s.y += (H / 1.6) * dt;
      for (let i = 0; i < 3; i++) fx.spawnParticles(SHAFT_L + Math.random() * (SHAFT_R - SHAFT_L), s.y, 1, '#2ef79f', 120, 6, 700, true);
      for (const e of sim.enemies) if (seen(e) && e.y >= from - 30 && e.y < s.y + 30) hurt(sim, e, w * POWER.potHit * dt * 8);
      break;
    }
    case 'kr_anvil':
      if (s.left > 0) break;
      fx.spawnShockwave(s.x, s.y, '#ffcf8a', POWER.anvilReach * 1.6, 0.5);
      fx.spawnParticles(s.x, s.y, 26, '#c4cdd4', 420, 5, 640);
      cam.addTrauma(1);
      sim.freeze(0.12);
      sfx.sound('stamp', s.x, 1, 0.6);
      sfx.playExplosion(s.x, true);
      for (const e of sim.enemies) if (seen(e) && Math.hypot(e.x - s.x, e.y - s.y) < POWER.anvilReach + e.r) hurt(sim, e, w * POWER.anvil);
      boss(sim, POWER.anvil);
      break;
    case 'kr_mirror':
      for (let i = sim.projectiles.length - 1; i >= 0; i--) {
        const pj = sim.projectiles[i];
        if (!pj.fromPlayer || pj.shard || pj.returned || pj.mirrored) continue;
        pj.mirrored = true;
        const a = Math.atan2(pj.vy, pj.vx);
        for (const side of [-2, -1, 1, 2]) {
          fireProjectile(sim, pj.x - Math.sin(a) * side * 26, pj.y + Math.cos(a) * side * 26, a, pj.dmg * POWER.mirrorHit, 'pellet', '#ff6fe0', 640, 0, true, true);
          sim.projectiles[sim.projectiles.length - 1].shard = true;
        }
      }
      break;
    case 'kr_saws':
    case 'kr_family': {
      if (s.next > 0) break;
      const saws = s.id === 'kr_saws';
      s.next = saws ? POWER.sawEvery : POWER.familyEvery;
      let near: { x: number; y: number } | null = sim.activeBoss, d = near ? Infinity : 1e9;
      for (const e of sim.enemies) if (seen(e) && Math.random() < 0.7) {
        const r = Math.hypot(e.x - p.x, e.y - p.y);
        if (r < d || !near) [near, d] = [e, r];
      }
      if (!near) break;
      const x = saws ? SHAFT_L + Math.random() * (SHAFT_R - SHAFT_L) : Math.random() < 0.5 ? SHAFT_L + 10 : SHAFT_R - 10, y = saws ? 8 : p.y + (Math.random() - 0.5) * 260;
      fireProjectile(sim, x, y, Math.atan2(near.y - y, near.x - x), w * (saws ? POWER.saw : POWER.familyHit), saws ? 'saw' : 'pellet', saws ? '#ff4a4a' : ['#ff6b6b', '#5ad1ff', '#ffd76a', '#c79bff', '#9dff4a'][Math.floor(Math.random() * 5)], saws ? 720 : 860, 0, true, true);
      break;
    }
    case 'kr_giant':
      p.invulnTimer = Math.max(p.invulnTimer, 0.2);
      if (s.next > 0) break;
      s.next = 0.09;
      for (const e of sim.enemies) if (seen(e) && Math.hypot(e.x - p.x, e.y - p.y) < POWER.giantReach + e.r) {
        fx.spawnText(e.x, e.y - 30, 'NOM', '#9dffcf', 18);
        sfx.sound('suck', e.x, 0.5);
        hurt(sim, e, e.elite === 'none' ? 1e6 : w * 6);
        break;
      }
      if (sim.activeBoss) boss(sim, 0.6);
  }
}
