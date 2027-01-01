import { sfx } from '../../audio/AudioEngine';
import { SHAFT_L, SHAFT_R } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { cam } from '../../rendering/Camera2D';
import { rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import { storyRewards } from '../../rpg/StoryAndRewards';
import type { Enemy, EnemyType } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { hitDamage } from '../../rpg/Vitality';
import { fireProjectile } from './Weapons';

/** Eight late arrivals. Each of them is a small test of a move one has just learnt. */
export const NEW_FOES = ['stamp', 'scissor', 'floor', 'frog', 'clerk', 'worm', 'fake', 'hush'] as const satisfies readonly EnemyType[];
const NEW = new Set<EnemyType>(NEW_FOES);
export const isNewFoe = (t: EnemyType): boolean => NEW.has(t);
/** The share of his gold a bookkeeper runs away with, and what comes back with it. */
export const TAX = { share: 0.12, most: 60, interest: 1.5 } as const;

/** Keeps somebody with feet on what they stand on. */
function stay(e: Enemy): void {
  const pl = e.plat!;
  if (e.x < pl.x + 20) e.x = pl.x + 20, e.vx = Math.abs(e.vx);
  if (e.x > pl.x + pl.w - 20) e.x = pl.x + pl.w - 20, e.vx = -Math.abs(e.vx);
}

const shot = (sim: GameSimulation, base: number): number => Math.round(hitDamage(base, sim.depth) * storyRewards.getDifficulty().enemyDmgMult);

/** One step of one of them. `dx` and `dy` point at what it thinks is Vex. */
export function moveNewFoe(sim: GameSimulation, e: Enemy, dx: number, dy: number, dt: number): void {
  const p = sim.player, dist = Math.hypot(dx, dy), way = Math.sign(dx) || 1;
  const stands = e.plat && !e.plat.broken;
  if (e.type === 'stamp' || e.type === 'floor' || e.type === 'frog' || e.type === 'clerk' || e.type === 'fake') {
    if (!stands) {
      e.y += 330 * dt;
      return;
    }
    e.y = e.plat!.y - 21;
    if (e.flippedTimer > 0) return;
  }
  switch (e.type) {
    case 'stamp': {
      // Up, over, and EXIT.
      if (e.stateTimer > 0) {
        const before = e.stateTimer;
        e.stateTimer = Math.max(0, e.stateTimer - dt);
        const k = 1 - e.stateTimer / 0.62;
        e.y -= Math.sin(k * Math.PI) * 92;
        e.x += e.vx * dt;
        if (before > 0 && e.stateTimer === 0) {
          sfx.sound('stamp', e.x, 0.7);
          cam.addTrauma(0.16);
          fx.spawnShockwave(e.x, e.plat!.y, '#ff5a6c', 62, 0.2);
          fx.spawnText(e.x, e.plat!.y - 8, tr`UTGÅNGEN`, '#ff5a6c', 15);
          e.attackTimer = 0.75;
        }
      } else if (e.telegraphTimer > 0) {
        e.telegraphTimer -= dt;
        if (e.telegraphTimer <= 0) {
          e.stateTimer = 0.62;
          e.vx = way * Math.min(230, Math.max(60, Math.abs(dx) / 0.62));
        }
      } else if ((e.attackTimer -= dt) <= 0 && dist < 300) e.telegraphTimer = 0.36;
      stay(e);
      break;
    }
    case 'floor': {
      // Only a floor. Until somebody lands on it with a thud.
      if (e.stateTimer > 0) {
        e.stateTimer -= dt;
        e.vx = way * 185;
        e.x += e.vx * dt;
        e.y -= Math.abs(Math.sin(sim.time * 13)) * 7;
      } else {
        e.vx = way * 0.001;
        if ((e.attackTimer -= dt) <= 0 && dist < 120 && p.onGround && Math.abs(p.vx) > 90) {
          e.stateTimer = 1.5;
          e.attackTimer = 1.4;
          fx.spawnText(e.x, e.y - 40, tr`Knak`, '#ffd76a', 16);
        }
      }
      stay(e);
      break;
    }
    case 'frog': {
      e.vx = way * 0.001;
      // Whatever is shot at its throat is dinner. It can hold three.
      if (e.flippedTimer <= 0 && (e.meal ?? 0) < 3) for (const q of sim.projectiles) {
        if (!q.fromPlayer || q.life <= 0 || q.kind === 'graviton' || q.cargo || Math.sign(q.vx) === way || Math.hypot(q.x - e.x - way * 14, q.y - e.y) > e.r + 16) continue;
        q.life = 0;
        e.meal = (e.meal ?? 0) + 1;
        e.attackTimer = 0.55;
        sfx.sound('gulp', e.x, 0.6, 1.2);
        fx.spawnText(e.x, e.y - 38, tr`Gulp`, '#8dff5a', 14);
        if (e.meal >= 3) break;
      }
      if ((e.attackTimer -= dt) <= 0 && (e.meal ?? 0) > 0 && dist < 460) {
        e.meal!--;
        e.attackTimer = e.meal! > 0 ? 0.2 : 1.6;
        sfx.sound('vex-spit', e.x, 0.6, 0.8);
        fireProjectile(sim, e.x + way * 20, e.y - 6, Math.atan2(dy, dx), shot(sim, 19), 'laser_orb', '#8dff5a', 330, 0, false);
      }
      break;
    }
    case 'clerk': {
      if (e.loot) {
        // Gone with the money, as fast as such short legs can.
        e.vx = (e.vx < 0 ? -1 : 1) * 215;
        if (Math.random() < dt * 9) fx.spawnParticles(e.x, e.y - 6, 1, '#ffd76a', 90, 3, 500);
      } else if (dist < 210 && Math.abs(dy) < 60) e.vx = way * 120;
      e.x += e.vx * dt;
      stay(e);
      break;
    }
    case 'fake': {
      // A bad copy, with a good gun.
      e.vx = way * 46;
      e.x += e.vx * dt;
      stay(e);
      if (e.telegraphTimer > 0) {
        e.telegraphTimer -= dt;
        if (e.telegraphTimer <= 0) {
          sfx.playCyberWeapon('pistol', e.x);
          const n = sim.stats.sw.weaponKind === 'shotgun' ? 3 : sim.stats.sw.weaponKind === 'smart' ? 2 : 1;
          for (let i = 0; i < n; i++) fireProjectile(sim, e.x + way * 22, e.y - 6, Math.atan2(dy, dx) + (i - (n - 1) / 2) * 0.2, shot(sim, n > 1 ? 15 : 23), 'laser_orb', '#c6ff3d', 350, 0, false);
        }
      } else if ((e.attackTimer -= dt) <= 0 && dist < 440) {
        e.attackTimer = 1.9;
        e.telegraphTimer = 0.4;
      }
      break;
    }
    case 'scissor': {
      // It wants the rope. When there is none it settles for Vex.
      const rope = p.grappleActive && dist < 330;
      if (rope) {
        const mx = (p.x + p.grappleX) / 2, my = (p.y + p.grappleY) / 2, a = Math.atan2(my - e.y, mx - e.x);
        e.x += Math.cos(a) * 250 * dt;
        e.y += Math.sin(a) * 250 * dt;
        e.baseY = e.y;
        e.vx = Math.cos(a) * 100;
        if (Math.hypot(mx - e.x, my - e.y) < 26) {
          p.grappleActive = false;
          e.attackTimer = 2.6;
          e.vx = -way * 170;
          sfx.sound('slice', e.x, 0.8, 1.4);
          fx.spawnParticles(mx, my, 9, '#8dffd6', 190, 3, 300);
          fx.spawnText(mx, my - 20, tr`Klipp`, '#ff9a8a', 18);
        }
      } else {
        e.x += e.vx * dt;
        e.y = e.baseY + Math.sin(sim.time * 5.2 + e.x * 0.02) * 16;
        if (e.x < SHAFT_L + 30 || e.x > SHAFT_R - 30) e.vx = Math.abs(e.vx) * (e.x < SHAFT_L + 30 ? 1 : -1);
        if ((e.attackTimer -= dt) <= 0 && dist < 170) {
          e.attackTimer = 2.4;
          e.vx = way * 205;
          e.baseY += Math.sign(dy) * 26;
        }
      }
      break;
    }
    case 'worm': {
      // Out of one wall and into the other.
      if (e.stateTimer > 0) {
        e.stateTimer -= dt;
        e.x += e.vx * dt;
        if (Math.random() < dt * 30) fx.spawnParticles(e.x - Math.sign(e.vx) * 30, e.y, 1, '#c9a26a', 130, 4, 420);
        if (e.x < SHAFT_L - 60 || e.x > SHAFT_R + 60) {
          e.stateTimer = 0;
          e.attackTimer = 1.5;
          e.x = e.x < SHAFT_L ? SHAFT_L + 6 : SHAFT_R - 6;
        }
      } else if (e.telegraphTimer > 0) {
        e.telegraphTimer -= dt;
        e.y += Math.max(-70, Math.min(70, dy)) * dt * 2.4;
        if (Math.random() < dt * 40) fx.spawnParticles(e.x, e.y + (Math.random() - 0.5) * 40, 1, '#c9a26a', 150, 4, 500);
        if (e.telegraphTimer <= 0) {
          e.vx = (e.x < (SHAFT_L + SHAFT_R) / 2 ? 1 : -1) * 520;
          e.stateTimer = 3;
          sfx.sound('drill', e.x, 0.7);
          cam.addTrauma(0.25);
        }
      } else {
        // Between two goes it waits in the wall with only the drill out.
        const left = e.x < (SHAFT_L + SHAFT_R) / 2, home = left ? SHAFT_L + 6 : SHAFT_R - 6;
        e.x += (home - e.x) * Math.min(1, dt * 6);
        e.vx = left ? 1 : -1;
        if ((e.attackTimer -= dt) <= 0 && Math.abs(dy) < 150) e.telegraphTimer = 0.7;
      }
      break;
    }
    case 'hush': {
      // She only shows when there is something to be hushed at.
      const loud = p.weaponRecoil > 0.05 || p.dashTimer > 0 || p.meteorSlamActive;
      if (loud) e.stateTimer = 1.3;
      else e.stateTimer = Math.max(0, e.stateTimer - dt);
      const speed = e.stateTimer > 0 ? 128 : 26, a = Math.atan2(dy, dx);
      e.x += Math.cos(a) * speed * dt;
      e.y += Math.sin(a) * speed * dt + Math.sin(sim.time * 3) * 12 * dt;
      e.vx = Math.cos(a) * speed;
      if (loud && (e.attackTimer -= dt) <= 0) {
        e.attackTimer = 2.5;
        fx.spawnText(e.x, e.y - 44, tr`Schhh!`, '#e8e2d0', 18);
      }
      break;
    }
  }
}

/** It has touched him. The bookkeeper does not hurt anybody, it only takes its share. */
export function taxed(sim: GameSimulation, e: Enemy): boolean {
  if (e.type !== 'clerk') return false;
  if (e.loot) return true;
  const sum = Math.min(TAX.most, Math.floor(saveStore.data.gold * TAX.share), Math.max(0, saveStore.data.gold));
  e.loot = Math.max(1, sum);
  if (sum > 0) {
    saveStore.data.gold -= sum;
    rpg.runGoldEarned = Math.max(0, rpg.runGoldEarned - sum);
  }
  e.vx = -(Math.sign(sim.player.x - e.x) || 1) * 215;
  sfx.sound('coin', e.x, 0.8, 0.8);
  fx.spawnText(e.x, e.y - 40, sum > 0 ? tr`−${sum} guld: ta den!` : tr`Tomt? Skandal.`, '#ffd76a', 17);
  return true;
}

/** What a caught bookkeeper has to give back, with interest. */
export const refund = (e: Enemy): number => (e.loot && e.loot > 1 ? Math.ceil(e.loot * TAX.interest) : 0);
