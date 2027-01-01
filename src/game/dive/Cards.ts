import { sfx } from '../../audio/AudioEngine';
import { H } from '../../core/Constants';
import { bus } from '../../core/EventBus';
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

/** The thirty-six cards that came with the new story. What each one does is here, and nowhere else. */
export const CARD = {
  spin: 0.08, meter: 520, meterPlasma: 10, bus: 780, busHit: 3, sole: 1.24, butt: 1, breath: 0.34, sneak: 2,
  domino: 0.7, bruise: 0.1, bruiseMost: 5, lid: 4, heavyMost: 0.8, echo: 0.5, tramp: 1.07, trampMost: 4, bellEvery: 3, bell: 0.55, hat: 6, feud: 0.35,
  hotAfter: 3, up: 1.7, down: 0.6, receipt: 3, back: 0.7, fork: 1.3, cough: 0.35, coughRest: 1.2, mine: 1.2, mineReach: 66, drill: 1.3, drillFor: 5, thanks: 2.5,
  belly: 20, sandwich: 0.1, sandwichMost: 5, lump: 380, scar: 2, scarMost: 20, sweat: 15, sweatShare: 0.85, knees: 2, near: 10, home: 0.3,
} as const;

const has = (id: string): boolean => rpg.hasSkill(id);
/** The card shows its face when it does something, but never twice in a short while and never two at once. */
const SIGN = { again: 9, gap: 1.15 } as const;
let now = 0, lastSign = -9;
const signed = new Map<string, number>();
function works(id: string): true {
  if (Math.abs(now - lastSign) < SIGN.gap || Math.abs(now - (signed.get(id) ?? -99)) < SIGN.again) return true;
  lastSign = now;
  signed.set(id, now);
  bus.emit('card:works', { id });
  return true;
}
const fresh = () => ({ far: 0, bus: false, bruise: 0, bruiseAt: -9, tramp: null as unknown, tramps: 0, bounces: 0, hot: 0, half: false, cough: -9, belly: 0, food: 0, scars: 0, feud: 0, dashing: null as Enemy | null, wasVy: 0, swung: -1 });
let s = fresh();
interface Echo { x: number; y: number; at: number; dmg: number }
const echoes: Echo[] = Array.from({ length: 4 }, () => ({ x: 0, y: 0, at: -1, dmg: 0 }));
interface Letter { x: number; y: number; until: number; dmg: number }
const letters: Letter[] = Array.from({ length: 8 }, () => ({ x: 0, y: 0, until: -1, dmg: 0 }));
export const addressed = (): readonly Letter[] => letters;

/** A new dive. Whoever died last may have left something behind. */
export function dealCards(sim: GameSimulation): void {
  s = fresh();
  signed.clear();
  now = 0;
  lastSign = -9;
  for (const e of echoes) e.at = -1;
  for (const l of letters) l.until = -1;
  const { heir } = saveStore.data;
  if (!heir || sim.isDailyRun || sim.race || sim.fall) return;
  rpg.unlockedSkills.add(heir);
  saveStore.data.heir = undefined;
}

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
const around = (sim: GameSimulation, x: number, y: number, reach: number, dmg: number, not?: unknown): void => {
  for (const e of sim.enemies) if (e !== not && Math.hypot(e.x - x, e.y - y) < reach + e.r) hurt(sim, e, dmg);
};

/** What one pull of the trigger is worth. */
export function cardPull(sim: GameSimulation): number {
  let much = 1;
  if (has('k14') && !sim.player.onGround && sim.tricks.air.count > 0 && works('k14')) much *= 1 + sim.tricks.air.count * CARD.spin;
  if (has('b14') && works('b14')) much *= (s.half = !s.half) ? CARD.up : CARD.down;
  if (has('b20') && sim.player.sinceHurt < CARD.drillFor && works('b20')) much *= CARD.drill;
  if (has('v14') && s.food > 0 && works('v14')) much *= 1 + s.food * CARD.sandwich;
  if (s.bus) {
    s.bus = false;
    works('k16');
    much *= CARD.busHit;
    fx.spawnText(sim.player.x, sim.player.y - 58, tr`Sista bussen`, '#ffd76a', 18);
  }
  return much;
}
/** What the shot costs, and what comes out when it cannot be paid. */
export const cardCost = (): number => (has('v19') && rpg.hp < CARD.near && works('v19') ? 0.5 : 1);
export function cardEmpty(sim: GameSimulation, stats: Stats): void {
  if (!has('b18') || sim.time - s.cough < CARD.coughRest) return;
  s.cough = sim.time;
  works('b18');
  const p = sim.player;
  sfx.sound('vex-sneeze', p.x, 0.7);
  for (let i = -2; i <= 2; i++) fireProjectile(sim, p.x, p.y, p.aimAngle + i * 0.17, stats.weaponDmg * CARD.cough, 'pellet', '#c6ff3d', 520, 0, true, true);
}

/** A shot has gone into somebody who is still there, or was. */
export function cardShot(sim: GameSimulation, e: Enemy, pj: Projectile, stats: Stats): void {
  e.shots = (e.shots ?? 0) + 1;
  if (has('b13') && s.hot > CARD.hotAfter && works('b13')) ignite(e, pj.dmg);
  if (has('b17') && pj.dmg >= stats.weaponDmg * CARD.fork && works('b17')) {
    e.flippedTimer = Math.max(e.flippedTimer, 1);
    e.soft = Math.max(e.soft ?? 0, 1.2);
  }
  if (e.hp > 0 || !has('b16') || pj.returned) return;
  const next = nearest(sim, e.x, e.y, 460, e);
  if (!next) return;
  works('b16');
  fireProjectile(sim, e.x, e.y, Math.atan2(next.y - e.y, next.x - e.x), pj.dmg * CARD.back, 'pellet', '#9dff6a', 640, 0, true, true);
  sim.projectiles[sim.projectiles.length - 1].returned = true;
}
/** One that hit nobody stays where it was, with a stamp on it. */
export function cardMiss(sim: GameSimulation, pj: Projectile): void {
  if (!has('b19') || pj.shard || pj.returned) return;
  const l = letters.find((o) => o.until < sim.time);
  if (l && works('b19')) Object.assign(l, { x: pj.x, y: pj.y + sim.travel, until: sim.time + 6, dmg: pj.dmg * CARD.mine });
}

/** On somebody's head. `drop` is how far he had fallen. */
export function cardStomp(sim: GameSimulation, e: Enemy, stomp: number, drop: number): void {
  const p = sim.player;
  let more = 0;
  if (has('e14')) {
    s.bruise = sim.time - s.bruiseAt < 4 ? Math.min(CARD.bruiseMost, s.bruise + 1) : 0;
    s.bruiseAt = sim.time;
    if (s.bruise) works('e14');
    more += s.bruise * CARD.bruise;
  }
  if (has('e16') && drop > 260 && works('e16')) more += Math.min(CARD.heavyMost, drop / 26 / 100);
  if (more) e.hp -= stomp * more;
  if (has('e13') && e.hp <= 0) {
    const next = nearest(sim, e.x, e.y, 150, e);
    if (next) {
      works('e13');
      hurt(sim, next, stomp * CARD.domino);
      fx.spawnText(next.x, next.y - 34, 'Domino', '#ffcf8a', 14);
    }
  }
  if (has('e17')) {
    const o = echoes.find((q) => q.at < 0);
    if (o && works('e17')) Object.assign(o, { x: e.x, y: e.y + sim.travel, at: sim.time + 1, dmg: stomp * CARD.echo });
  }
  if (has('e18')) {
    s.tramps = s.tramp === e ? Math.min(CARD.trampMost, s.tramps + 1) : 0;
    s.tramp = e;
    if (s.tramps) works('e18');
    p.vy *= CARD.tramp ** s.tramps;
  }
  if (has('e19') && ++s.bounces % CARD.bellEvery === 0) {
    works('e19');
    sfx.sound('bell', p.x, 0.6, 0.8);
    fx.spawnShockwave(p.x, p.y, '#ffd76a', 380, 0.5);
    for (const o of sim.enemies) if (!o.dead && o.y > 0 && o.y < H) o.flippedTimer = Math.max(o.flippedTimer, CARD.bell);
  }
  if (has('e20') && e.elite !== 'none' && e.hp <= 0) {
    works('e20');
    rpg.heart.shield += CARD.hat;
    fx.spawnText(p.x, p.y - 54, tr`Ny hatt: +${CARD.hat} sköld`, '#9fd8ff', 16);
  }
}

export function cardKill(sim: GameSimulation, e: Enemy): void {
  if (has('b15') && (e.shots ?? 0) > 0 && e.shots! <= 2 && works('b15')) {
    const gold = awardGold(sim, CARD.receipt);
    fx.spawnText(e.x, e.y - 40, tr`Kvitto: +${gold}`, '#ffe9b0', 13);
  }
}
/** A chest flew open, and the lid had to go somewhere. */
export function cardLid(sim: GameSimulation, x: number, y: number): void {
  if (!has('e15')) return;
  const e = nearest(sim, x, y, 560);
  if (!e) return;
  works('e15');
  fireProjectile(sim, x, y - 16, Math.atan2(e.y - y, e.x - x), sim.stats.weaponDmg * CARD.lid, 'pellet', '#d79a4a', 700, 0, true, true);
  sfx.sound('plate', x, 0.6);
}
/** Down after a long fall, without a scratch. */
export function cardLanding(sim: GameSimulation): void {
  const p = sim.player;
  if (has('k21') && works('k21')) for (const e of sim.enemies) if (!e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 520) e.blind = Math.max(e.blind ?? 0, CARD.sneak);
  if (has('v18') && rpg.hp < rpg.maxHp / 2 && works('v18')) rpg.heal(CARD.knees);
}
/** Something to eat. `before` is the health he had. */
export function cardFood(before: number, meal: number): void {
  if (has('v14')) s.food = Math.min(CARD.sandwichMost, s.food + 1);
  if (has('v13')) s.belly = Math.min(CARD.belly, s.belly + Math.max(0, before + meal - rpg.maxHp));
}
export const cardShield = (): number => (has('v17') && rpg.hp < CARD.sweat && works('v17') ? CARD.sweatShare : 1);
/** It hurt, and he is still here. */
export function cardHurt(sim: GameSimulation): void {
  const p = sim.player;
  if (rpg.hp <= 0) return;
  if (has('v16') && s.scars < CARD.scarMost) {
    works('v16');
    s.scars += CARD.scar;
    rpg.maxHp += CARD.scar;
    fx.spawnText(p.x, p.y - 64, tr`Ärr: +${CARD.scar} max HP`, '#ffb0c0', 13);
  }
  if (has('b21')) {
    const e = nearest(sim, p.x, p.y, 620);
    if (e && works('b21')) fireProjectile(sim, p.x, p.y, Math.atan2(e.y - p.y, e.x - p.x), sim.stats.weaponDmg * CARD.thanks, 'pellet', '#ff5a6c', 780, 0, true, true);
  }
}
/** The last thing that happens in a dive. */
export function cardDeath(sim: GameSimulation): void {
  if (has('v20')) awardGold(sim, Math.round(rpg.runGoldEarned * CARD.home));
  if (!has('v21')) return;
  const mine = [...rpg.unlockedSkills].filter((id) => id !== 'v21');
  saveStore.data.heir = mine[Math.floor(Math.random() * mine.length)];
}

/** One step of the ones that work by themselves. */
export function tickCards(sim: GameSimulation, stats: Stats, dt: number): void {
  const p = sim.player;
  now = sim.time;
  if (!rpg.unlockedSkills.size || sim.mode !== 'playing') return;
  if (has('k13') && p.onGround && p.groundPlat?.spots?.length && Math.abs(p.vx) > 100 && Math.abs(p.vx) < stats.moveSpeed * 1.25 && works('k13')) p.vx += Math.sign(p.vx) * 420 * dt;
  if (has('k15') && (s.far += Math.abs(p.vx) * dt) > CARD.meter) {
    s.far = 0;
    works('k15');
    rpg.addPlasma(CARD.meterPlasma);
    sfx.sound('coin', p.x, 0.22, 1.5);
  }
  if (has('k16') && !p.onGround && p.drop > CARD.bus && !s.bus) {
    s.bus = true;
    sfx.sound('cart-horn', p.x, 0.4);
  }
  if (has('k17') && p.wallTouchTimer > 0 && s.wasVy > -120 && p.vy < -200 && works('k17')) p.vy *= CARD.sole;
  s.wasVy = p.vy;
  if (has('k18') && p.dashTimer > 0 && (p.wet || p.groundPlat?.type === 'poison') && works('k18')) p.dashCdTimer = 0;
  if (has('k19')) {
    if (p.dashTimer <= 0) s.dashing = null;
    else for (const e of sim.enemies) {
      if (e.dead || e.isHoloDummy || e === s.dashing || Math.hypot(e.x - p.x, e.y - p.y) > p.r + e.r + 12) continue;
      s.dashing = e;
      works('k19');
      e.vx = Math.sign(p.vx || 1) * 380;
      sfx.sound('knock', e.x, 0.8, 0.7);
      const next = nearest(sim, e.x, e.y, 170, e);
      if (next) hurt(sim, next, stats.weaponDmg * CARD.butt);
      hurt(sim, e, stats.weaponDmg * CARD.butt);
      break;
    }
  }
  if (has('k20') && sim.perfectSwingAt > 0 && sim.perfectSwingAt !== s.swung) {
    s.swung = sim.perfectSwingAt;
    works('k20');
    sim.slowMoTimer = Math.max(sim.slowMoTimer, CARD.breath);
  }
  if (has('b13')) s.hot = p.fireCdTimer > 0 ? s.hot + dt : Math.max(0, s.hot - dt * 2);
  if (has('v13') && s.belly > 0 && rpg.hp > 0 && rpg.hp < rpg.maxHp * 0.5) {
    const take = Math.min(s.belly, 6 * dt);
    s.belly -= take;
    works('v13');
    rpg.heal(take);
  }
  if (has('v15')) for (const pk of sim.pickups) if (pk.kind === 'gold' && !pk.pull && Math.hypot(pk.x - p.x, pk.y - p.y) < CARD.lump && works('v15')) pk.pull = 0.2;
  if (has('e21') && (s.feud -= dt) <= 0) {
    s.feud = 0.8;
    for (const a of sim.enemies) {
      const b = a.dead || a.isHoloDummy ? null : nearest(sim, a.x, a.y, 74, a);
      if (!b) continue;
      works('e21');
      hurt(sim, b, stats.weaponDmg * CARD.feud);
      fx.spawnParticles((a.x + b.x) / 2, (a.y + b.y) / 2, 4, '#ffcf8a', 130, 2.6, 200);
    }
  }
  for (const o of echoes) if (o.at >= 0 && (o.at <= sim.time || o.at > sim.time + 3)) {
    if (o.at <= sim.time) {
      const y = o.y - sim.travel;
      fx.spawnShockwave(o.x, y, '#9ff0ff', 96, 0.26);
      sfx.sound('stamp', o.x, 0.4, 0.9);
      around(sim, o.x, y, 90, o.dmg);
    }
    o.at = -1;
  }
  for (const l of letters) if (l.until > sim.time && l.until < sim.time + 7) {
    const y = l.y - sim.travel;
    if (Math.random() < dt * 5) fx.spawnParticles(l.x, y, 1, '#ffb35c', 36, 2.4, -40, false, null, Math.PI * 2, true);
    if (!sim.enemies.some((e) => !e.dead && !e.isHoloDummy && Math.hypot(e.x - l.x, e.y - y) < CARD.mineReach)) continue;
    l.until = -1;
    fx.spawnShockwave(l.x, y, '#ffb35c', 84, 0.24);
    fx.spawnParticles(l.x, y, 12, '#ffcf8a', 240, 3.4, 260, false, null, Math.PI * 2, true);
    sfx.sound('death-pop', l.x, 0.5, 0.9);
    around(sim, l.x, y, 84, l.dmg);
  }
}
