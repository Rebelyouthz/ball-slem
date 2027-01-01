import { sfx } from '../../audio/AudioEngine';
import { H } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { foundRecipe, recipeOf } from '../../rpg/catalog/Recipes';
import { rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import { slimeware } from '../../slimeware/SlimewareSystem';
import type { Enemy } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { killEnemy } from './Enemies';
import { awardGold } from './Rewards';
import { fireProjectile } from './Weapons';

/** What the twelve secret recipes do. */
export const RECIPE = {
  shards: 15, biteEvery: 0.8, bite: 1.3, biteReach: 170, eatEvery: 0.35, eatReach: 74, beat: 4, frozen: 2.4, gold: 3,
  stampEvery: 5, stampIn: 3, armyEvery: 0.7, army: 0.6, armyReach: 460, fall: 260, sees: 1.25, eighth: 8, breakfast: 3, soup: 2, soupFor: 60, eleven: 1.2,
} as const;
const s = { id: '', shots: 0, kills: 0, next: 0, from: 0 };

/** A new dive: what sleeps in the weapon wakes up, and the first time it is a discovery. */
export function wakeRecipe(sim: GameSimulation): void {
  const plain = sim.isDailyRun || sim.race || sim.fall;
  const r = plain ? undefined : recipeOf(slimeware.equipped.weapon, sim.stats.fit);
  Object.assign(s, { id: r?.id ?? '', shots: 0, kills: 0, next: 0, from: sim.time });
  if (!r || foundRecipe(r.id)) return;
  (saveStore.data.recipes ??= []).push(r.id);
  saveStore.data.coreShards += RECIPE.shards;
  saveStore.saveSoon();
  bus.emit('recipe:found', { name: r.name, color: r.color, art: r.id });
}
export const awake = (): string => s.id;

const seen = (e: Enemy): boolean => !e.dead && !e.isHoloDummy && e.type !== 'gripen' && e.y > -20 && e.y < H + 20;
function near(sim: GameSimulation, reach: number): Enemy | null {
  let best: Enemy | null = null, d = reach;
  for (const e of sim.enemies) {
    const r = Math.hypot(e.x - sim.player.x, e.y - sim.player.y);
    if (seen(e) && r < d) [best, d] = [e, r];
  }
  return best;
}

export function recipePull(sim: GameSimulation): number {
  switch (s.id) {
    case 'rc_band': return ++s.shots % RECIPE.beat ? 1 : 2;
    case 'rc_eye': return RECIPE.sees;
    case 'rc_soup': return sim.time - s.from < RECIPE.soupFor ? RECIPE.soup : 1;
    case 'rc_eleven': return RECIPE.eleven;
    default: return 1;
  }
}
export function recipeHit(sim: GameSimulation, e: Enemy): void {
  if (s.id !== 'rc_stamp' || e.stamped || e.elite !== 'none' || sim.time < s.next) return;
  s.next = sim.time + RECIPE.stampEvery;
  e.stamped = sim.time + RECIPE.stampIn;
  sfx.sound('stamp', e.x, 0.6);
  fx.spawnText(e.x, e.y - 44, tr`Avstämplad`, '#ff5a5a', 17);
}
export function recipeKill(sim: GameSimulation, e: Enemy): void {
  if (s.id === 'rc_calf') awardGold(sim, RECIPE.gold);
  else if (s.id === 'rc_omelette' && ++s.kills % RECIPE.eighth === 0) {
    rpg.heal(RECIPE.breakfast);
    fx.spawnText(e.x, e.y - 40, `+${RECIPE.breakfast} HP`, '#ffe08a', 15);
  }
}
export function recipeFlip(sim: GameSimulation): void {
  if (s.id !== 'rc_winter') return;
  sfx.playCrystalBreak(sim.player.x);
  fx.spawnShockwave(sim.player.x, sim.player.y, '#d6f7ff', 520, 0.5);
  for (const e of sim.enemies) if (seen(e)) {
    e.iced = Math.max(e.iced ?? 0, RECIPE.frozen);
    e.flippedTimer = Math.max(e.flippedTimer, RECIPE.frozen);
  }
}
export function tickRecipe(sim: GameSimulation): void {
  if (!s.id) return;
  const p = sim.player, w = sim.stats.weaponDmg;
  if (s.id === 'rc_stamp') {
    for (const e of sim.enemies) if (e.stamped && e.stamped <= sim.time && !e.dead) {
      e.stamped = undefined;
      killEnemy(sim, e, false);
    }
    return;
  }
  if (s.id === 'rc_chair') {
    if (p.fireCdTimer > 0 && !p.onGround && p.vy > RECIPE.fall) p.vy = RECIPE.fall;
    return;
  }
  if (sim.time < s.next) return;
  if (s.id === 'rc_teeth') {
    const pj = sim.projectiles.find((o) => !o.fromPlayer && Math.hypot(o.x - p.x, o.y - p.y) < RECIPE.eatReach);
    if (!pj) return;
    s.next = sim.time + RECIPE.eatEvery;
    pj.life = 0;
    sfx.sound('teeth', p.x, 0.6);
    fx.spawnParticles(pj.x, pj.y, 8, '#fff0d0', 150, 3, 240);
  } else if (s.id === 'rc_rabbit') {
    const e = near(sim, RECIPE.biteReach);
    if (!e) return;
    s.next = sim.time + RECIPE.biteEvery;
    e.hp -= w * RECIPE.bite;
    e.hurtTimer = 0.2;
    sfx.sound('teeth', e.x, 0.5, 1.4);
    fx.spawnParticles(e.x, e.y, 7, '#ff9a9a', 170, 3, 260, true);
    if (e.hp <= 0) killEnemy(sim, e, false);
  } else if (s.id === 'rc_army') {
    const e = near(sim, RECIPE.armyReach);
    if (!e) return;
    s.next = sim.time + RECIPE.armyEvery;
    for (let i = 0; i < 3; i++) {
      const x = p.x - (i - 1) * 34, y = p.y - 34;
      fireProjectile(sim, x, y, Math.atan2(e.y - y, e.x - x), w * RECIPE.army, 'pellet', '#c4cdd4', 640, 0, true, true);
      sim.projectiles[sim.projectiles.length - 1].shard = true;
    }
  }
}
