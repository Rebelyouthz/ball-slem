import { sfx } from '../../audio/AudioEngine';
import { H } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { cam } from '../../rendering/Camera2D';
import { rpg } from '../../rpg/Progression';
import type { GameSimulation } from '../GameSimulation';
import { damageBoss } from '../boss/Fight';
import { killEnemy } from './Enemies';
import { awardGold } from './Rewards';
import { fireProjectile } from './Weapons';

/** Fifteen relics that nobody in their right mind would have kept. What they do, all in one place. */
export const ODD = {
  tooth: 0.5, toothRest: 25, lidRest: 20, thermosEvery: 250, thermos: 8, watch: 0.8, adder: 11, manual: 0.8,
  bauble: 5, baubleDmg: 0.5, bite: 1.6, biteReach: 74, jar: 11, handleEvery: 300, flowerAfter: 3, flower: 1.4, button: 0.2, buttonDmg: 6,
} as const;

const s = { run: -1, tooth: -99, lid: -99, thermosAt: 0, handleAt: 0, kills: 0, drops: 0, still: 0, pressed: false, chew: 0 };
/** New dive, nothing used yet. */
export function freshOddities(): void {
  Object.assign(s, { tooth: -99, lid: -99, thermosAt: ODD.thermosEvery, handleAt: ODD.handleEvery, kills: 0, drops: 0, still: 0, pressed: false, chew: 0 });
}

/** How much of a blow comes through. */
export function oddShield(sim: GameSimulation, trap: boolean): number {
  let much = 1;
  if (rpg.hasRelic('rel_onetooth') && sim.time - s.tooth > ODD.toothRest) {
    s.tooth = sim.time;
    much *= ODD.tooth;
    fx.spawnText(sim.player.x, sim.player.y - 56, tr`Ettans tand tog hälften`, '#b6ff5a', 14);
  }
  if (trap && rpg.hasRelic('rel_manual')) much *= ODD.manual;
  return much;
}

/** The lid of the jam jar is held up in front of the first shot in a while. */
export function lidCatches(sim: GameSimulation, x: number, y: number, vx: number, vy: number, dmg: number): boolean {
  if (!rpg.hasRelic('rel_jamlid') || sim.time - s.lid < ODD.lidRest) return false;
  s.lid = sim.time;
  sfx.playArmorClang(x);
  fx.spawnShockwave(x, y, '#ff8ea0', 60, 0.22);
  fx.spawnText(x, y - 34, tr`Lock på`, '#ff8ea0', 16);
  fireProjectile(sim, x, y, Math.atan2(-vy, -vx), dmg * 3, 'pellet', '#ff8ea0', 760, 0, true, true);
  return true;
}

export function oddKill(sim: GameSimulation, x: number, y: number): void {
  if (rpg.hasRelic('rel_adder') && ++s.kills % ODD.adder === 0) {
    const gold = awardGold(sim, 11);
    sfx.sound('coin', x, 0.7);
    fx.spawnText(x, y - 44, tr`Elfte: +${gold} guld`, '#ffd76a', 17);
  }
  if (rpg.hasRelic('rel_jamjar') && ++s.drops >= ODD.jar && rpg.hp < rpg.maxHp) {
    s.drops = 0;
    rpg.heal(rpg.maxHp);
    sfx.sound('gulp', x, 0.8);
    fx.spawnShockwave(sim.player.x, sim.player.y, '#8dffb8', 120, 0.4);
    fx.spawnText(sim.player.x, sim.player.y - 60, tr`Burken är full. Skål.`, '#8dffb8', 18);
  }
}

/** A flip that was landed, or a head that was hit: the bauble goes off to look for somebody. */
export function oddFlip(sim: GameSimulation): void {
  if (!rpg.hasRelic('rel_bauble')) return;
  const p = sim.player;
  for (let i = 0; i < ODD.bauble; i++) fireProjectile(sim, p.x, p.y - 10, -Math.PI / 2 + (i - (ODD.bauble - 1) / 2) * 0.6, sim.stats.weaponDmg * ODD.baubleDmg, 'smart', '#ff5a6c', 560, 1, true, true);
  sfx.sound('glassbits', p.x, 0.5, 1.3);
}

function everybody(sim: GameSimulation, dmg: number, reach: number): void {
  const p = sim.player;
  for (const e of sim.enemies) {
    if (e.dead || e.isHoloDummy || e.type === 'gripen' || e.y < -40 || e.y > H + 40 || Math.hypot(e.x - p.x, e.y - p.y) > reach + e.r) continue;
    e.hp -= dmg;
    e.hurtTimer = 0.15;
    if (e.hp <= 0) killEnemy(sim, e, false);
  }
  const b = sim.activeBoss;
  if (b && Math.hypot(b.x - p.x, b.y - p.y) < reach + b.r) damageBoss(sim, dmg * 0.6);
}

/** One step of the ones that work by themselves. */
export function tickOddities(sim: GameSimulation, dt: number): void {
  if (!rpg.relics.length || sim.mode !== 'playing') return;
  const p = sim.player;
  if (sim.depth > s.thermosAt) {
    s.thermosAt = sim.depth + ODD.thermosEvery;
    if (rpg.hasRelic('rel_thermos') && rpg.hp < rpg.maxHp) {
      rpg.heal(ODD.thermos);
      sfx.sound('pour', p.x, 0.5);
      fx.spawnText(p.x, p.y - 50, tr`Ljummet kaffe +${ODD.thermos}`, '#ffcf8a', 15);
    }
  }
  if (sim.depth > s.handleAt) {
    s.handleAt = sim.depth + ODD.handleEvery;
    if (rpg.hasRelic('rel_handle')) {
      rpg.keys++;
      sfx.sound('unlock', p.x, 0.5);
      fx.spawnText(p.x, p.y - 50, tr`Handtaget blev en nyckel`, '#ffd76a', 15);
    }
  }
  if (!s.pressed && rpg.hp > 0 && rpg.hp < rpg.maxHp * ODD.button && rpg.hasRelic('rel_button')) {
    s.pressed = true;
    rpg.hp = Math.max(1, rpg.hp - 2);
    p.invulnTimer = Math.max(p.invulnTimer, 1);
    sfx.playExplosion(p.x, true);
    cam.addTrauma(0.8);
    cam.flash('#ff5a3c', 0.3);
    fx.spawnShockwave(p.x, p.y, '#ff5a3c', 460, 0.5);
    fx.spawnParticles(p.x, p.y, 40, '#ff9a3d', 520, 5, 200, false, null, Math.PI * 2, true);
    fx.spawnText(p.x, p.y - 70, tr`Rör inte knappen`, '#ff8a5a', 24);
    sim.slowMoTimer = Math.max(sim.slowMoTimer, 0.35);
    everybody(sim, sim.stats.weaponDmg * ODD.buttonDmg, 520);
  }
  if (rpg.hasRelic('rel_upper') && rpg.hasRelic('rel_lower')) {
    s.chew -= dt;
    if (s.chew <= 0 && sim.enemies.some((e) => !e.dead && !e.isHoloDummy && Math.hypot(e.x - p.x, e.y - p.y) < ODD.biteReach + e.r)) {
      s.chew = 0.7;
      sfx.sound('teeth', p.x, 0.6);
      fx.spawnShockwave(p.x, p.y, '#ff9ab0', ODD.biteReach, 0.18);
      everybody(sim, sim.stats.weaponDmg * ODD.bite, ODD.biteReach);
    }
  }
  if (rpg.hasRelic('rel_flower')) {
    s.still = p.onGround && Math.abs(p.vx) < 12 ? s.still + dt : 0;
    if (s.still > ODD.flowerAfter && rpg.hp < rpg.maxHp) {
      rpg.heal(ODD.flower * dt);
      if (Math.random() < dt * 5) fx.spawnParticles(p.x + (Math.random() - 0.5) * 30, p.y - p.r, 1, '#ffb8d0', 40, 3, -60, false, -Math.PI / 2, 0.6);
    }
  }
}

/** Slow motion lasts longer for whoever has a watch without hands. */
export const lazy = (): number => (rpg.hasRelic('rel_handless') ? ODD.watch : 1);
