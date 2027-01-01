import { sfx } from '../../audio/AudioEngine';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { rpg } from '../../rpg/Progression';
import type { Enemy } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { killEnemy } from './Enemies';
import { awardGold } from './Rewards';
import type { Stats } from './Types';
import { fireProjectile } from './Weapons';

/** Sights, magazines and what hangs in a chain from the weapon. */
export const TRINKET = {
  still: 1.18, skullAt: 0.35, skull: 1.35, breathRest: 3, breath: 0.24, squint: 0.35, eyeEvery: 10, eye: 2.6,
  drum: 40, drumPause: 1, quick: 5, quickRate: 0.7, wing: 22, vine: 40, lastEvery: 6, last: 3.2, before: 0.9, spare: 0.45, backfire: 25,
  rabbit: 0.14, mini: 0.28, miniEvery: 0.9, reach: 430, bellEvery: 4, bell: 1.55, tagEvery: 3, tag: 0.02, tagMost: 0.3, price: 1.2, priceHurt: 1.15,
  globe: 120, frozen: 1.5, milk: 4, urnEvery: 8, urn: 1.4, urnReach: 115,
} as const;

const s = { breath: -9, quickUntil: -1, mini: -9, kills: 0, near: 0, times: [-9, -9, -9], free: false };
export function freshTrinkets(): void {
  Object.assign(s, { breath: -9, quickUntil: -1, mini: -9, kills: 0, free: false });
  s.times.fill(-9);
}

function nearest(sim: GameSimulation, x: number, y: number, reach: number, not?: unknown): Enemy | null {
  let best: Enemy | null = null, near = reach;
  for (const e of sim.enemies) {
    const d = Math.hypot(e.x - x, e.y - y);
    if (e.dead || e.isHoloDummy || e === not || d >= near) continue;
    near = d;
    best = e;
  }
  return best;
}

/** Paying for the shot. Some magazines have their own ideas about what to do when there is nothing left. */
export function pay(sim: GameSimulation, stats: Stats, cost: number): boolean {
  const { mag } = stats.fit, p = sim.player;
  s.free = false;
  if (rpg.usePlasma(cost)) return true;
  if (mag === 'mod_heart' && rpg.hp > 6) {
    rpg.hp -= 1;
    fx.spawnParticles(p.x, p.y, 3, '#ff3358', 120, 3, 300, true);
    return true;
  }
  if (mag !== 'mod_spare') return false;
  s.free = true;
  return true;
}

/** What one pull of the trigger is worth with these on it. */
export function trinketPull(sim: GameSimulation, stats: Stats): number {
  const { sight, mag, charm } = stats.fit, p = sim.player, n = sim.gear.shots;
  let much = s.free ? TRINKET.spare : 1;
  if (sight === 'mod_scope' && p.onGround && Math.abs(p.vx) < 40) much *= TRINKET.still;
  if (sight === 'mod_breath' && !p.onGround && sim.time - s.breath > TRINKET.breathRest) {
    s.breath = sim.time;
    sim.slowMoTimer = Math.max(sim.slowMoTimer, TRINKET.breath);
    sfx.sound('gasp', p.x, 0.35);
  }
  if (sight === 'mod_eye' && n % TRINKET.eyeEvery === 0) {
    const e = nearest(sim, p.x, p.y, 620);
    if (e) p.aimAngle = Math.atan2(e.y - p.y, e.x - p.x);
    much *= TRINKET.eye;
    sfx.sound('vex-blink', p.x, 0.5);
    fx.spawnText(p.x, p.y - 48, tr`Blink`, '#9ff0ff', 14);
  }
  if (sight === 'mod_squint') {
    const first = nearest(sim, p.x + Math.cos(p.aimAngle) * 140, p.y + Math.sin(p.aimAngle) * 140, 260), other = nearest(sim, p.x, p.y, 520, first);
    if (other) fireProjectile(sim, p.x, p.y, Math.atan2(other.y - p.y, other.x - p.x), stats.weaponDmg * TRINKET.squint, 'pellet', '#d79bff', 690, 0, true, true);
  }
  if (mag === 'mod_drum' && n % TRINKET.drum === 0) {
    p.fireCdTimer = Math.max(p.fireCdTimer, TRINKET.drumPause);
    sfx.sound('reload', p.x, 0.6, 0.8);
    fx.spawnText(p.x, p.y - 48, tr`Laddar om`, '#c9a2ff', 13);
  } else if (mag === 'mod_quick' && sim.time < s.quickUntil) p.fireCdTimer *= TRINKET.quickRate;
  else if (mag === 'mod_last') {
    const big = n % TRINKET.lastEvery === 0;
    much *= big ? TRINKET.last : TRINKET.before;
    if (big) sfx.sound('coffin', p.x, 0.5, 1.2);
  } else if (mag === 'mod_bucket' && n % TRINKET.backfire === 0) {
    rpg.hp = Math.max(1, rpg.hp - 2);
    sfx.sound('burst-goo', p.x, 0.5);
    fx.spawnParticles(p.x, p.y, 12, '#2b2b2b', 180, 4, -60, false, null, Math.PI * 2);
    fx.spawnText(p.x, p.y - 48, tr`Den small i ansiktet`, '#c4cdd4', 14);
  }
  if (charm === 'mod_bell' && n % TRINKET.bellEvery === 0) {
    much *= TRINKET.bell;
    sfx.sound('bell', p.x, 0.32, 1.5);
  } else if (charm === 'mod_tag') much *= 1 + Math.min(TRINKET.tagMost, Math.floor(p.sinceHurt / TRINKET.tagEvery) * TRINKET.tag);
  return much;
}

/** What a hit is worth on this one in particular. */
export const executes = (stats: Stats, e: Enemy): number => (stats.fit.sight === 'mod_skull' && e.hp < e.maxHp * TRINKET.skullAt ? TRINKET.skull : 1);

export function trinketKill(sim: GameSimulation, e: Enemy): void {
  const { charm } = sim.stats.fit;
  if (!charm) return;
  s.kills++;
  if (charm === 'mod_rabbit' && Math.random() < TRINKET.rabbit) {
    const gold = awardGold(sim, 6);
    fx.spawnText(e.x, e.y - 40, tr`Tur: +${gold}`, '#ffe28a', 14);
  } else if (charm === 'mod_milk') {
    s.times.shift();
    s.times.push(sim.time);
    if (s.times[2] - s.times[0] < 2 && s.times[0] > 0) {
      rpg.heal(TRINKET.milk);
      s.times.fill(-9);
      sfx.sound('teeth', e.x, 0.5, 1.3);
      fx.spawnText(sim.player.x, sim.player.y - 50, `+${TRINKET.milk} HP`, '#fff6dc', 15);
    }
  } else if (charm === 'mod_urn' && s.kills % TRINKET.urnEvery === 0) {
    sfx.sound('gust', e.x, 0.6);
    fx.spawnShockwave(e.x, e.y, '#c79bff', TRINKET.urnReach, 0.4);
    fx.spawnParticles(e.x, e.y, 22, '#b9aec4', 170, 6, -40, false, null, Math.PI * 2);
    for (const o of sim.enemies) if (o !== e && !o.dead && !o.isHoloDummy && Math.hypot(o.x - e.x, o.y - e.y) < TRINKET.urnReach + o.r) {
      o.hp -= sim.stats.weaponDmg * TRINKET.urn;
      o.hurtTimer = 0.15;
      if (o.hp <= 0) killEnemy(sim, o, false);
    }
  }
}

/** A landing that sat loads the quick loader. */
export function trinketLanding(sim: GameSimulation): void {
  if (sim.stats.fit.mag !== 'mod_quick') return;
  s.quickUntil = sim.time + TRINKET.quick;
  sfx.sound('reload', sim.player.x, 0.6, 1.2);
}
/** A flip that was paid out shakes the snow globe. */
export function trinketFlip(sim: GameSimulation): void {
  if (sim.stats.fit.charm !== 'mod_globe') return;
  const p = sim.player;
  sfx.sound('ice-crack', p.x, 0.5, 1.3);
  fx.spawnShockwave(p.x, p.y, '#d6f7ff', TRINKET.globe, 0.36);
  fx.spawnParticles(p.x, p.y, 18, '#ffffff', 210, 2.6, 60, false, null, Math.PI * 2, true);
  for (const e of sim.enemies) if (!e.dead && !e.isHoloDummy && Math.hypot(e.x - p.x, e.y - p.y) < TRINKET.globe + e.r) {
    e.iced = sim.time + TRINKET.frozen;
    e.flippedTimer = Math.max(e.flippedTimer, TRINKET.frozen);
  }
}

export function tickTrinkets(sim: GameSimulation, stats: Stats, dt: number): void {
  const p = sim.player, { mag, charm } = stats.fit;
  if (mag === 'mod_wing' && !p.onGround && p.vy > 120) rpg.addPlasma(TRINKET.wing * dt);
  else if (mag === 'mod_vine' && p.grappleActive) rpg.addPlasma(TRINKET.vine * dt);
  if (charm === 'mod_mini' && Math.abs(sim.time - s.mini) > TRINKET.miniEvery) {
    const e = nearest(sim, p.x, p.y, TRINKET.reach);
    if (!e) return;
    s.mini = sim.time;
    fireProjectile(sim, p.x, p.y + 8, Math.atan2(e.y - p.y, e.x - p.x), stats.weaponDmg * TRINKET.mini, 'pellet', '#5dff9a', 560, 0, true, true);
    sfx.sound('vex-spit', p.x, 0.22, 1.7);
  }
}
