import { sfx } from '../../audio/AudioEngine';
import { SHAFT_L, SHAFT_R } from '../../core/Constants';
import { vexGel } from '../../rpg/Looks';
import type { Platform } from '../../world/Entities';
import { tilts } from '../../world/Ground';
import { addSurfaceDecal } from './Decals';
import { feel } from './Moves';
import { awardStunt, eligible } from './Stunts';
import { discoverBuild } from './WildBuilds';
import { updateTeeth } from './Chatterbox';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { rpg } from '../../rpg/Progression';
import type { GameSimulation } from '../GameSimulation';
import type { Enemy } from '../../world/Entities';
import { killEnemy } from './Enemies';

export interface Farewell {
  x: number; y: number; age: number; side: GameSimulation['side']; facing: number;
}

export interface Wheel {
  side: GameSimulation['side']; banked: boolean; spin: number;
  contact?: Platform; shadow?: number; tread: number;
  x: number; y: number; vx: number; vy: number; phase: number; life: number;
  hit: Set<Enemy>; power: number;
}

export function hearse(sim: GameSimulation, y: number): void {
  const p = sim.player;
  if (sim.wheel || p.katamariStacks < 8 || !rpg.hasSkill('e7') || sim.stats.sw.wetwareKind !== 'katamari') return;
  discoverBuild(sim, 'hearse');
  p.katamariStacks = 0;
  sim.wheel = { x: p.x, y: y - 18, vx: (p.facing || 1) * 405, vy: -115, phase: 0, life: 1.15,
    side: sim.side, banked: false, spin: (p.facing || 1) * 405 / 18, tread: 0,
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
  const f = sim.farewell;
  if (f) {
    f.y -= sim.scrolled;
    f.age += dt;
    if (sim.side !== f.side || f.age >= 1.05) sim.farewell = null;
  }
  const w = sim.wheel;
  if (!w) return;
  const regular = eligible(sim);
  if (regular && w.side !== sim.side) { sim.wheel = null; return; }
  w.life -= dt;
  if (regular) roll(sim, w, dt);
  else classicRoll(sim, w, dt);
  for (const e of sim.enemies) {
    if (w.hit.size >= 3) break;
    if (e.dead || w.hit.has(e) || Math.hypot(w.x - e.x, w.y - e.y) > 36) continue;
    w.hit.add(e);
    e.hp -= w.power;
    if (regular) {
      e.hurtTimer = .15;
      sfx.playSquish(.8 + .17 * w.hit.size, .25, e.x);
      fx.spawnParticles(e.x, e.y, 7, vexGel().rim, 162, 3, 380);
    }
    fx.spawnShockwave(e.x, e.y, '#ffbe3b', 40);
    if (e.hp <= 0) killEnemy(sim, e, false, false);
  }
  if (w.life <= 0 || w.hit.size >= 3) {
    fx.spawnParticles(w.x, w.y, 10, '#ffc655', 124, 3, 240);
    fx.spawnText(w.x, w.y - (regular ? 45 : 15), tr`Vila i plåt`, '#fff3cf', 15);
    if (regular) {
      if (w.hit.size === 3 && [...w.hit].every(e => !e.isHoloDummy)) {
        awardStunt(sim, 'group', w.x, w.y);
      }
      sim.farewell = { x: w.x, y: w.y, age: 0, side: sim.side, facing: w.x < sim.player.x ? -1 : 1 };
      if (!sim.burst && sim.player.mood !== 'hurt') feel(sim, 'weary', .85);
      sfx.playRune(-3, w.x, .7);
    }
    sim.wheel = null;
  }
}

// The challenge simulation retains its original trajectory.
function classicRoll(sim: GameSimulation, w: Wheel, dt: number) {
  w.x += w.vx * dt;
  w.phase += w.vx * dt / 18;
  const prev = w.y + 18 - sim.scrolled;
  w.y += (w.vy += 925 * dt) * dt - sim.scrolled;
  for (const pl of sim.platforms) {
    if (pl.broken || w.x < pl.x || w.x > pl.x + pl.w || prev > pl.y || w.y + 18 < pl.y) continue;
    w.y = pl.y - 18;
    w.vy = -Math.min(85, Math.abs(w.vy) * .28);
  }
}

function roll(sim: GameSimulation, w: Wheel, dt: number) {
  const r = 18, left = SHAFT_L + r, right = SHAFT_R - r;
  const prevX = w.x, prevY = w.y + r - sim.scrolled;
  w.x += w.vx * dt;
  w.vy += 925 * dt;
  w.y += w.vy * dt - sim.scrolled;
  if (w.x < left || w.x > right) {
    w.x = Math.min(right, Math.max(left, w.x));
    if (w.banked) w.life = 0;
    else {
      w.banked = true;
      w.vx *= -.84;
      w.vy = Math.min(w.vy, -108);
      w.contact = undefined;
      sfx.playArmorClang(w.x);
      fx.spawnParticles(w.x, w.y, 8, '#ffce67', 184, 2.5, 490);
    }
  }

  // Follow the surface under the axle. Test both ends of a step against the
  // slope so a fast uphill wheel cannot tunnel through the deck.
  let floor = Infinity, slope = 0, deck: Platform | undefined;
  w.shadow = undefined;
  for (const pl of sim.platforms) {
    if (pl.broken || w.x < pl.x || w.x > pl.x + pl.w) continue;
    const m = tilts(pl) ? Math.tan(pl.angle) : 0;
    const y = pl.y + m * (w.x - pl.x - pl.w / 2);
    const previous = y + m * (prevX - w.x + (pl.vx || 0) * dt);
    if (prevY > previous + (w.contact === pl ? 7 : 1) || y >= floor) continue;
    floor = y; slope = m; deck = pl;
  }
  if (floor - w.y < 85) w.shadow = floor;
  if (deck && w.y + r >= floor) {
    const speed = deck.vx || 0;
    const normal = (w.vy - slope * (w.vx - speed)) / (1 + slope * slope);
    const bounce = deck.type === 'bounce' ? 238 : normal > 100 ? Math.min(115, normal * .28) : 0;
    w.y = floor - r;
    w.vx = Math.max(-540, Math.min(540, w.vx + slope * (normal + bounce)));
    w.vy = slope * (w.vx - speed) - bounce;
    if (w.contact !== deck || w.tread >= 26) {
      addSurfaceDecal(deck, w.x, vexGel().mid);
      w.tread = 0;
    }
    w.tread += Math.abs(w.vx - speed) * dt;
    w.contact = deck;
    w.spin += ((w.vx - speed) * Math.hypot(1, slope) / r - w.spin) * Math.min(1, 26 * dt);
    if (normal > 175) sfx.playSquish(.73, .19, w.x);
  } else w.contact = undefined;
  w.phase += w.spin * dt;
}
