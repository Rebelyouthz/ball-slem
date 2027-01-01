import { sfx } from '../../audio/AudioEngine';
import { H, SHAFT_L, SHAFT_R } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { cam } from '../../rendering/Camera2D';
import { SHARDS } from '../../rpg/Economy';
import { saveStore } from '../../rpg/SaveStore';
import { hear, heard } from '../Moments';
import { MINERS, minerDepth, minerKey, minersHome, minersKnown, FIRST_LOT } from '../../story/Miners';
import type { Pickup } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { feel } from './Moves';

/** Hangs out the next lamp when the dive comes near it. One look at the depth and it is done. */
export function hangLamps(sim: GameSimulation): void {
  if (sim.depth < sim.nextLampAt || sim.race || sim.isDailyRun) return;
  if (!heard('elva')) {
    sim.nextLampAt = Infinity;
    return;
  }
  sim.nextLampAt = Infinity;
  for (let i = 0, all = minersKnown(); i < all; i++) {
    const at = minerDepth(i);
    if (at > sim.depth) {
      sim.nextLampAt = at;
      return;
    }
    if (heard(minerKey(i)) || at < sim.depth - 40 || sim.pickups.some((p) => p.lamp === i)) continue;
    // Above a floor that is on its way up into the picture.
    let x = (SHAFT_L + SHAFT_R) / 2, y = H + 60;
    for (const pl of sim.platforms) if (!pl.broken && pl.y > H * 0.75 && pl.y < H + 320 && pl.w > 90) {
      x = pl.x + pl.w / 2;
      y = pl.y - 46;
      break;
    }
    sim.pickups.push({ x, y, kind: 'lamp', anim: 0, lamp: i });
    // Three knocks, a pause, two knocks.
    for (const t of [0, 0.3, 0.6, 1.3, 1.6]) sfx.sound('knock', x, 0.8, 1, 0.03, 'sfx', t);
  }
}

/** Somebody gets to go home. */
export function takeLamp(sim: GameSimulation, pk: Pickup): void {
  const i = pk.lamp ?? 0, who = MINERS[i];
  if (!who || heard(minerKey(i))) return;
  hear(minerKey(i));
  saveStore.addCoreShards(SHARDS.memory);
  sim.runShardsEarned += SHARDS.memory;
  const home = minersHome();
  sfx.playSkillUnlock();
  sfx.react('triumph');
  cam.kickZoom(1.07);
  feel(sim, 'proud', 1.6);
  fx.spawnShockwave(pk.x, pk.y, '#ffcf5e', 170);
  fx.spawnParticles(pk.x, pk.y, 34, '#ffcf5e', 300, 4.6, 120, false, null, Math.PI * 2, true);
  bus.emit('lamp:home', { name: who.name, line: who.line, art: who.art, home, all: i < FIRST_LOT ? FIRST_LOT : MINERS.length });
  if (home === FIRST_LOT) fx.spawnText(pk.x, pk.y - 90, tr`Tre slag. Två slag. Det är ännu fler.`, '#ffe9a8', 19);
}
