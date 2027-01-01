import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import type { Enemy } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { killEnemy } from './Enemies';
import type { Projectile, Stats } from './Types';

/** What the outer rings of the tree do while he dives. */
export const RING = { fall: 520, skull: 2, pillow: 0.6, hang: 130, rope: 2, wet: 0.9, wetEvery: 0.3, stubAt: 20, stub: 0.85, echoEvery: 5, refill: 5, shop: 0.85, crateEvery: 10, soup: 1.5 } as const;

const has = (id: string): boolean => saveStore.getMetaLevel(id) > 0;
const s = { rope: 0, wetAt: -9, hits: 0, crates: 0 };
export function freshRings(): void {
  Object.assign(s, { rope: 0, wetAt: -9, hits: 0, crates: 0 });
}
/** After twenty metres of falling everything hits twice as hard. */
export const ringBlow = (drop: number): number => (drop > RING.fall && has('fall_head') ? RING.skull : 1);
export const ringPull = (sim: GameSimulation): number => (sim.player.onGround ? 1 : ringBlow(sim.player.drop));
export const ringPain = (soft: boolean): number => (saveStore.great('gr_fall') ? 0 : soft && has('fall_pillow') ? RING.pillow : 1);
export const ringCrit = (sim: GameSimulation): number => (!sim.player.onGround && !sim.player.grappleActive && Math.abs(sim.player.vy) < RING.hang && has('jump_hang') ? 2 : 1);
export const ringCost = (sim: GameSimulation): number => (sim.player.grappleActive && s.rope < RING.rope && has('rope_free') ? 0 : 1);
export const ringShield = (): number =>
  (rpg.hp < RING.stubAt && has('body_stub') ? RING.stub : 1) * (saveStore.great('gr_jump') ? 1.1 : 1) * (saveStore.great('gr_body') ? 1.12 : 1);
export const ringSoup = (): number => (has('body_soup') ? RING.soup : 1);
export const ringPrice = (): number => (has('pocket_shop') ? RING.shop : 1);
export function ringBounce(sim: GameSimulation): void {
  if (has('jump_dash')) sim.player.dashCdTimer = 0;
}
export function ringHit(sim: GameSimulation, e: Enemy, pj: Projectile): void {
  if (pj.shard || !has('shot_echo') || ++s.hits % RING.echoEvery || e.bite) return;
  e.bite = { at: sim.time + 0.5, dmg: pj.dmg };
}
export function ringKill(): void {
  if (has('shot_refill')) rpg.addPlasma(RING.refill);
}
export function ringCrate(x: number, y: number): void {
  if (!has('pocket_crate') || ++s.crates % RING.crateEvery) return;
  saveStore.data.coreShards++;
  fx.spawnText(x, y - 34, tr`+1 skärva`, '#ffd257', 14);
}
export function tickRings(sim: GameSimulation, stats: Stats, dt: number): void {
  const p = sim.player;
  if (!p.grappleActive) {
    s.rope = 0;
    return;
  }
  s.rope += dt;
  if (saveStore.great('gr_rope')) p.grappleTimer += dt * 0.5;
  if (!has('rope_wet') || sim.time - s.wetAt < RING.wetEvery) return;
  for (const e of sim.enemies) {
    if (e.dead || e.isHoloDummy || e.type === 'gripen' || Math.hypot(e.x - p.x, e.y - p.y) > p.r + e.r + 16) continue;
    s.wetAt = sim.time;
    e.hp -= stats.weaponDmg * RING.wet;
    e.hurtTimer = 0.16;
    fx.spawnParticles(e.x, e.y, 6, '#c8f04f', 170, 3, 260);
    if (e.hp <= 0) killEnemy(sim, e, false);
  }
}
