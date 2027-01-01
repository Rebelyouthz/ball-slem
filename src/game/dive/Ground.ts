import { sfx } from '../../audio/AudioEngine';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { slimeware } from '../../slimeware/SlimewareSystem';
import { rpg } from '../../rpg/Progression';
import { hazardDamage } from '../../rpg/Vitality';
import { saveStore } from '../../rpg/SaveStore';
import type { Platform } from '../../world/Entities';
import { onPatch, sharp, spikeRise } from '../../world/Ground';
import type { GameSimulation } from '../GameSimulation';
import { damagePlayer } from './Damage';
import type { Stats } from './Types';

/** px the water stands above the deck. */
export const WATER = 34;
/** Everything Vex does in water goes this much slower. */
export const WADE = 0.4;
export const WET_JUMP = 0.8;
const WET_FALL = 260;

function burn(sim: GameSimulation, stats: Stats): void {
  if (stats.setSupernovaLava || sim.player.invulnTimer > 0) return;
  const p = sim.player;
  damagePlayer(sim, hazardDamage(26, sim.depth) * (1 - stats.hazardRes), -410, { by: tr`Lavan`, look:'soup', end: 'lava' });
  fx.spawnParticles(p.x, p.y + p.r, 16, '#f97316', 240, 4.5, 320);
}

function corrode(sim: GameSimulation, stats: Stats, dt: number): void {
  const p = sim.player;
  if (saveStore.data.selectedClass === 'myco') {
    rpg.heal(8 * dt);
  } else if (p.invulnTimer <= 0) {
    damagePlayer(sim, hazardDamage(14, sim.depth) * (1 - stats.hazardRes), 0, { by: tr`Syran`, look:'soup', end: 'acid' });
    fx.spawnParticles(p.x, p.y + p.r, 10, '#84cc16', 155, 4, 240);
  }
}

/** What a ledge does to whoever stands on it. */
export function feelGround(sim: GameSimulation, pl: Platform, stats: Stats, dt: number): void {
  const p = sim.player;
  if (pl.type === 'lava') return burn(sim, stats);
  if (pl.type === 'poison') return corrode(sim, stats, dt);
  const patch = pl.patch;
  if (!patch || !onPatch(pl, p.x) || !sharp(patch)) return;
  if (patch.kind === 'lava') return burn(sim, stats);
  if (patch.kind === 'poison') return corrode(sim, stats, dt);
  if (p.invulnTimer > 0) return;
  sfx.playArmorClang(p.x);
  damagePlayer(sim, hazardDamage(34, sim.depth) * (1 - stats.hazardRes), -360, { by: tr`Spikarna`, end: 'spikes' });
  fx.spawnParticles(p.x, p.y + p.r, 14, '#e2e8f0', 260, 3, 420, false, -Math.PI / 2, 1.4, true);
}

/** Spikes keep their own time, so they slow down with the world. Tells when they are heard. */
export function updatePatch(sim: GameSimulation, pl: Platform, dt: number): void {
  const patch = pl.patch!;
  if (patch.kind !== 'spikes' || patch.rest <= 0) {
    patch.t += dt;
    return;
  }
  const before = spikeRise(patch);
  patch.t += dt;
  const now = spikeRise(patch);
  if (now <= before || Math.abs(pl.y - sim.player.y) > 260) return;
  const x = pl.x + pl.w / 2;
  if (before < 0.26 && now >= 0.26) sfx.playSpikes(x, true);
  if (before <= 0.8 && now > 0.8) sfx.playSpikes(x, false);
}

/** Vex wades: slower in every way, but the water takes any fall and cools the implants. */
export function wade(sim: GameSimulation, dt: number): void {
  const p = sim.player;
  let wet = false;
  for (const pl of sim.platforms) {
    if (pl.patch?.kind !== 'water' || pl.broken || p.y + p.r < pl.y - WATER || p.y > pl.y || !onPatch(pl, p.x, 0)) continue;
    wet = true;
    const top = pl.y - WATER;
    if (!p.wet) {
      const hard = Math.min(1, Math.abs(p.vy) / 700);
      sfx.playWater(p.x, p.vy);
      sfx.playSquish(1.5, 0.08 + hard * 0.1, p.x);
      fx.spawnParticles(p.x, top, 8 + Math.round(hard * 16), '#a5e8ff', 150 + hard * 190, 3.4, 620, false, -Math.PI / 2, 1.5);
      fx.spawnShockwave(p.x, top, '#7dd3fc', 46 + hard * 34, 0.24);
    } else if (Math.abs(p.vx) > 40 && Math.random() < 14 * dt) {
      fx.spawnParticles(p.x, top, 1, '#bdf0ff', 90, 2.6, 520, false, -Math.PI / 2, 1.2);
    }
    p.drop = 0;
    p.vy = Math.min(p.vy, WET_FALL);
    slimeware.coolOverheat(26 * dt);
    break;
  }
  p.wet = wet;
}
