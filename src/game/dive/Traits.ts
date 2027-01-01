import { sfx } from '../../audio/AudioEngine';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import type { Enemy } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { ignite } from './Ammo';
import { killEnemy } from './Enemies';
import { awardGold } from './Rewards';
import type { Projectile, Stats } from './Types';
import { fireProjectile } from './Weapons';

/** The thirty-six traits a weapon can have. What each one does is here, and all the numbers are at the top. */
export const TRAIT = {
  spark: 0.45, sparks: 6, chainEvery: 3, chain: 0.6, awake: 0.4, awakeAt: 0.3, parry: 40, link: 0.25, linkReach: 115, nervous: 0.7, nervousEvery: 0.9,
  hot: 0.4, hotIn: 4, smoke: 62, burst: 1.1, burstReach: 95, glow: 88, stubbornEvery: 5, toast: 2,
  hungryEvery: 10, hungry: 3, slipEvery: 6, slip: 0.9, elite: 1.6, yeast: 1, yeastIn: 4, spread: 130, bite: 0.35, biteIn: 0.8,
  patient: 2, rest: 1, lateEvery: 4, late: 0.9, back: 0.7, chew: 150, chewy: 0.33, tired: 1.6, slower: 0.28,
  boast: 1.25, boastFor: 3, fall: 0.5, fallFull: 1200, speed: 0.35, speedFull: 900, curious: 0.04, curiousMost: 0.4, slideEvery: 8,
  greedy: 0.04, glitterEvery: 5, glitter: 5, sharpEvery: 6, sharp: 0.3, empty: 1.7, emptyAt: 0.2, mirror: 0.16, dear: 1.3,
} as const;

const fresh = () => ({ hits: 0, kills: 0, blows: 0, hot: 0, idle: 9, flipAt: -9, undone: false, nervousAt: -9, glowAt: -9 });
let s = fresh();
const met = new Set<string>();
export function freshTraits(): void {
  s = fresh();
  met.clear();
}
const is = (stats: Stats, id: string): boolean => stats.fit.trait === `eg_${id}`;

function hurt(sim: GameSimulation, e: Enemy, dmg: number): void {
  if (e.dead || e.isHoloDummy || e.type === 'gripen') return;
  e.hp -= dmg;
  e.hurtTimer = 0.16;
  if (e.hp <= 0) killEnemy(sim, e, false);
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

/** What one pull of the trigger is worth. */
export function traitPull(sim: GameSimulation, stats: Stats): number {
  const p = sim.player, { idle } = s;
  s.idle = 0;
  switch (stats.fit.trait) {
    case 'eg_hot': return 1 + Math.min(1, s.hot / TRAIT.hotIn) * TRAIT.hot;
    case 'eg_yeast': return 1 + Math.min(1, idle / TRAIT.yeastIn) * TRAIT.yeast;
    case 'eg_patient': return idle > TRAIT.rest ? TRAIT.patient : 1;
    case 'eg_tired': return TRAIT.tired;
    case 'eg_boastful': return sim.time - s.flipAt < TRAIT.boastFor ? TRAIT.boast : 1;
    case 'eg_heavy': return 1 + (p.onGround ? 0 : Math.min(1, Math.max(0, p.drop) / TRAIT.fallFull)) * TRAIT.fall;
    case 'eg_rolling': return 1 + Math.min(1, Math.abs(p.vx) / TRAIT.speedFull) * TRAIT.speed;
    case 'eg_curious': return 1 + Math.min(TRAIT.curiousMost, met.size * TRAIT.curious);
    case 'eg_empty': return rpg.plasma < rpg.maxPlasma * TRAIT.emptyAt ? TRAIT.empty : 1;
    case 'eg_expensive': return TRAIT.dear;
    default: return 1;
  }
}
export const traitCost = (stats: Stats): number => (is(stats, 'expensive') ? TRAIT.dear : 1);

/** A shot has gone in. Its own damage is already done. */
export function traitHit(sim: GameSimulation, e: Enemy, pj: Projectile, stats: Stats): void {
  const { trait } = stats.fit;
  if (!trait || pj.shard) return;
  const n = ++s.hits;
  if (trait === 'eg_curious') met.add(e.type);
  else if (trait === 'eg_corrosive' && e.elite !== 'none') e.hp -= pj.dmg * (TRAIT.elite - 1);
  else if (trait === 'eg_stubborn' && n % TRAIT.stubbornEvery === 0) ignite(e, pj.dmg);
  else if (trait === 'eg_slimy' && n % TRAIT.slipEvery === 0) e.flippedTimer = Math.max(e.flippedTimer, TRAIT.slip);
  else if (trait === 'eg_sticky' && !e.bite) e.bite = { at: sim.time + TRAIT.biteIn, dmg: pj.dmg * TRAIT.bite };
  else if (trait === 'eg_late' && n % TRAIT.lateEvery === 0) e.bite = { at: sim.time + 1, dmg: pj.dmg * TRAIT.late };
  else if (trait === 'eg_linked') {
    for (const o of sim.enemies) if (o !== e && Math.hypot(o.x - e.x, o.y - e.y) < TRAIT.linkReach) hurt(sim, o, pj.dmg * TRAIT.link);
  } else if (trait === 'eg_chained' && n % TRAIT.chainEvery === 0) {
    const next = nearest(sim, e.x, e.y, 260, e);
    if (next) {
      fx.spawnParticles((e.x + next.x) / 2, (e.y + next.y) / 2, 7, '#5ad1ff', 150, 2.6, 0, false, null, Math.PI * 2, true);
      hurt(sim, next, pj.dmg * TRAIT.chain);
    }
  } else if (trait === 'eg_sharp' && n % TRAIT.sharpEvery === 0) {
    const a = Math.atan2(pj.vy, pj.vx);
    for (let i = -1; i <= 1; i++) splinter(sim, e.x, e.y, a + i * 0.5, pj.dmg * TRAIT.sharp, '#ff8ad8');
  }
}
function splinter(sim: GameSimulation, x: number, y: number, a: number, dmg: number, color: string): void {
  fireProjectile(sim, x, y, a, dmg, 'pellet', color, 620, 0, true, true);
  sim.projectiles[sim.projectiles.length - 1].shard = true;
}

export function traitMiss(sim: GameSimulation, pj: Projectile, stats: Stats): void {
  if (!is(stats, 'rewound') || pj.shard || pj.returned) return;
  const e = nearest(sim, pj.x, pj.y, 700);
  if (e) splinter(sim, pj.x, pj.y, Math.atan2(e.y - pj.y, e.x - pj.x), pj.dmg * TRAIT.back, '#ffd76a');
}

export function traitKill(sim: GameSimulation, e: Enemy): void {
  const { trait } = sim.stats.fit;
  if (!trait) return;
  const p = sim.player, n = ++s.kills;
  if (trait === 'eg_hungry' && n % TRAIT.hungryEvery === 0) rpg.heal(TRAIT.hungry);
  else if (trait === 'eg_toasted' && (e.burn ?? 0) > 0) rpg.heal(TRAIT.toast);
  else if (trait === 'eg_glittery' && n % TRAIT.glitterEvery === 0) awardGold(sim, TRAIT.glitter);
  else if (trait === 'eg_greedy' && Math.random() < TRAIT.greedy) {
    saveStore.data.coreShards++;
    fx.spawnText(e.x, e.y - 40, tr`+1 skärva`, '#ff8ad8', 14);
    sfx.playCrystalBreak(p.x);
  } else if (trait === 'eg_contagious' && (e.burn ?? 0) > 0) {
    for (const o of sim.enemies) if (o !== e && !o.dead && Math.hypot(o.x - e.x, o.y - e.y) < TRAIT.spread) ignite(o, sim.stats.weaponDmg);
  } else if (trait === 'eg_burst' && (e.shots ?? 0) > 0) {
    fx.spawnShockwave(e.x, e.y, '#ff8a3c', TRAIT.burstReach, 0.24);
    sfx.sound('death-pop', e.x, 0.4, 0.9);
    for (const o of sim.enemies) if (o !== e && Math.hypot(o.x - e.x, o.y - e.y) < TRAIT.burstReach) hurt(sim, o, sim.stats.weaponDmg * TRAIT.burst);
  }
}

export function traitFlip(sim: GameSimulation): void {
  s.flipAt = sim.time;
  if (!is(sim.stats, 'static')) return;
  const p = sim.player;
  for (let i = 0; i < TRAIT.sparks; i++) splinter(sim, p.x, p.y, (i / TRAIT.sparks) * Math.PI * 2, sim.stats.weaponDmg * TRAIT.spark, '#5ad1ff');
  sfx.sound('zap', p.x, 0.4);
}
export function traitParry(sim: GameSimulation): void {
  if (is(sim.stats, 'charged')) rpg.addPlasma(TRAIT.parry);
}

/** The blow never arrived. */
export function traitDodges(sim: GameSimulation, stats: Stats): boolean {
  if (!is(stats, 'slippery') || ++s.blows % TRAIT.slideEvery) return false;
  fx.spawnText(sim.player.x, sim.player.y - 50, tr`Halt`, '#7df0e0', 17);
  return true;
}
/** It did arrive, and he is still here. */
export function traitHurt(sim: GameSimulation, stats: Stats, before: number): void {
  if (!is(stats, 'borrowed') || s.undone || rpg.hp <= 0 || rpg.hp >= before) return;
  s.undone = true;
  rpg.hp = before;
  fx.spawnShockwave(sim.player.x, sim.player.y, '#ffd76a', 130, 0.4);
  fx.spawnText(sim.player.x, sim.player.y - 58, tr`Lånad tid tillbaka`, '#ffd76a', 18);
}

/** One step of the ones that work by themselves. */
export function tickTraits(sim: GameSimulation, stats: Stats, dt: number): void {
  const p = sim.player, { trait } = stats.fit;
  for (const e of sim.enemies) if (e.bite && e.bite.at <= sim.time) {
    const { dmg } = e.bite;
    e.bite = undefined;
    fx.spawnParticles(e.x, e.y, 6, '#9dff4a', 150, 3, 240);
    hurt(sim, e, dmg);
  }
  if (!trait) return;
  s.idle += dt;
  s.hot = p.fireCdTimer > 0 ? s.hot + dt : Math.max(0, s.hot - dt * 3);
  switch (trait) {
    case 'eg_awake': if (rpg.hp < rpg.maxHp * TRAIT.awakeAt) p.fireCdTimer -= dt * TRAIT.awake; break;
    case 'eg_tired': if (p.fireCdTimer > 0) p.fireCdTimer += dt * TRAIT.slower; break;
    case 'eg_smoky':
      if (p.dashTimer > 0) for (const e of sim.enemies) if (!e.dead && !(e.burn! > 0) && Math.hypot(e.x - p.x, e.y - p.y) < TRAIT.smoke + e.r) ignite(e, stats.weaponDmg);
      break;
    case 'eg_glowing':
      if (sim.time - s.glowAt < 0.5) break;
      s.glowAt = sim.time;
      for (const e of sim.enemies) if (!e.dead && !(e.burn! > 0) && Math.hypot(e.x - p.x, e.y - p.y) < TRAIT.glow + e.r) ignite(e, stats.weaponDmg * 0.6);
      break;
    case 'eg_tough':
      for (const e of sim.enemies) if (!e.dead && Math.hypot(e.x - p.x, e.y - p.y) < TRAIT.chew) e.x -= e.vx * dt * TRAIT.chewy;
      break;
    case 'eg_nervous': {
      if (sim.time - s.nervousAt < TRAIT.nervousEvery) break;
      const e = nearest(sim, p.x, p.y, 260);
      if (!e || Math.cos(Math.atan2(e.y - p.y, e.x - p.x) - p.aimAngle) > -0.2) break;
      s.nervousAt = sim.time;
      splinter(sim, p.x, p.y, Math.atan2(e.y - p.y, e.x - p.x), stats.weaponDmg * TRAIT.nervous, '#5ad1ff');
      break;
    }
    case 'eg_bouncy':
    case 'eg_mirrored':
      for (let i = sim.projectiles.length - 1; i >= 0; i--) {
        const pj = sim.projectiles[i];
        if (!pj.fromPlayer || pj.sprung || pj.shard) continue;
        pj.sprung = true;
        if (trait === 'eg_bouncy') pj.bounces++;
        else if (Math.random() < TRAIT.mirror) splinter(sim, pj.x, pj.y, Math.atan2(pj.vy, pj.vx) + 0.14, pj.dmg, '#ff8ad8');
      }
  }
}
