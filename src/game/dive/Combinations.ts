import { discoverBuild } from './WildBuilds';
import { updateTeeth } from './Chatterbox';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { rpg } from '../../rpg/Progression';
import type { GameSimulation } from '../GameSimulation';
import type { Enemy } from '../../world/Entities';
import { killEnemy } from './Enemies';

export interface Wheel {
  x: number; y: number; vx: number; vy: number; phase: number; life: number;
  hit: Set<Enemy>; power: number;
}

export function hearse(sim: GameSimulation, y: number): void {
  const p = sim.player;
  if (sim.wheel || p.katamariStacks < 8 || !rpg.hasSkill('e7') || sim.stats.sw.wetwareKind !== 'katamari') return;
  discoverBuild(sim, 'hearse');
  p.katamariStacks = 0;
  sim.wheel = { x: p.x, y: y - 18, vx: (p.facing || 1) * 405, vy: -115, phase: 0, life: 1.15,
    hit: new Set(), power: sim.stats.stompDmg * 0.6 };
  fx.spawnText(p.x, y - 90, tr`Likbil`, '#ffbe3b', 22);
}

export function landHeart(sim: GameSimulation): void {
  const h = rpg.heart;
  if (!rpg.hasSkill('v6') || h.grade < 2) return;
  if (h.zone !== sim.zoneIdx) { h.zone = sim.zoneIdx; h.used = 0; h.shield = 0; }
  if (h.used >= (h.grade === 3 ? 2 : 1)) return;
  h.used++;
  if (h.grade < 4) rpg.heal(2);
  if (h.grade === 4) h.shield = 5;
  if (h.grade === 5) {
    const p = sim.player;
    sim.looseHeart = { x: p.x, y: p.y, vx: (p.facing || 1) * 125, vy: -345, age: 0 };
  }
}

export function combinations(sim: GameSimulation, dt: number): void {
  const h = rpg.heart;
  if (h.zone !== sim.zoneIdx) { h.shield = 0; sim.looseHeart = null; }
  updateTeeth(sim,dt);
  const b = sim.looseHeart;
  if (b) {
    b.age += dt;
    b.x += b.vx * dt;
    b.y += (b.vy += 830 * dt) * dt - sim.scrolled;
    const caught = b.age > 0.24 && Math.hypot(sim.player.x - b.x, sim.player.y - b.y) < 38;
    if (caught || b.age > 1.28) {
      h.shield = caught ? 8 : 3;
      fx.spawnText(sim.player.x, sim.player.y - 46, tr`Sköld +${h.shield}`, '#ff8799', 18);
      sim.looseHeart = null;
    }
  }
  const w = sim.wheel;
  if (!w) return;
  w.life -= dt;
  w.x += w.vx * dt;
  w.phase += w.vx * dt / 18;
  const prev = w.y + 18 - sim.scrolled;
  w.y += (w.vy += 925 * dt) * dt - sim.scrolled;
  for (const pl of sim.platforms) {
    if (pl.broken || w.x < pl.x || w.x > pl.x + pl.w || prev > pl.y || w.y + 18 < pl.y) continue;
    w.y = pl.y - 18;
    w.vy = -Math.min(85, Math.abs(w.vy) * .28);
  }
  for (const e of sim.enemies) {
    if (w.hit.size >= 3) break;
    if (e.dead || w.hit.has(e) || Math.hypot(w.x - e.x, w.y - e.y) > 36) continue;
    w.hit.add(e);
    e.hp -= w.power;
    fx.spawnShockwave(e.x, e.y, '#ffbe3b', 40);
    if (e.hp <= 0) killEnemy(sim, e, false, false);
  }
  if (w.life <= 0 || w.hit.size >= 3) {
    fx.spawnParticles(w.x, w.y, 10, '#ffc655', 124, 3, 240);
    fx.spawnText(w.x, w.y - 15, tr`Vila i plåt`, '#fff3cf', 15);
    sim.wheel = null;
  }
}
