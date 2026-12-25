import { sfx } from '../../audio/AudioEngine';
import { tr } from '../../i18n';
import { GOLD } from '../../rpg/Economy';
import { W, ZONES, ZONE_LORE } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { achievements } from '../../platform/Achievements';
import { cam } from '../../rendering/Camera2D';
import { BOSS_ROSTER } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { openArena } from '../boss/Arena';
import { feel } from './Moves';
import { awardGold } from './Rewards';

/** Bosses wait at fixed depths. Past the last one they come back stronger, every 600 metres. */
export function meetBosses(sim: GameSimulation): void {
  // Multi-Phase Biome Boss Trigger (+ Endless Abyss Omega Loop every 600m!)
  if (!sim.arena && !sim.side && sim.checkpointPhase === 'none') {
    if (sim.nextBossRosterIdx < BOSS_ROSTER.length && sim.depth >= BOSS_ROSTER[sim.nextBossRosterIdx].depth) {
      openArena(sim, sim.nextBossRosterIdx);
      sim.nextBossRosterIdx++;
    } else if (sim.nextBossRosterIdx >= BOSS_ROSTER.length && sim.depth >= sim.nextEndlessBossDepth) {
      const loopTier = sim.endlessLoopCount % BOSS_ROSTER.length;
      const endlessScale = 1.45 + sim.endlessLoopCount * 0.25;
      sim.endlessLoopCount++;
      sim.nextEndlessBossDepth += 600;
      openArena(sim, loopTier, endlessScale, true);
    }
  }
}

/** Names the zone and lets someone comment on it when Vex reaches a new one. */
export function enterZones(sim: GameSimulation): void {
  // The boss guards the way into the next one.
  if (sim.arena) return;
  // Biome Zone Transitions
  for (let i = ZONES.length - 1; i >= 0; i--) {
    if (sim.depth >= ZONES[i].min) {
      if (sim.zoneIdx !== i) {
        sim.zoneIdx = i;
        sfx.zone = i;
        fx.spawnText(W / 2, 155, ZONES[i].name, ZONES[i].accent, 23);
        const lore = ZONE_LORE[i];
        if (lore) {
          bus.emit('comms:show', { who: lore[3], speaker: lore[0], avatar: lore[1], text: lore[2], dur: 6.2, tone: lore[3] });
        }
        bus.emit('zone:entered', { index: i, name: ZONES[i].name, accent: ZONES[i].accent });
      }
      break;
    }
  }
}

/** Crossing the best depth from before this dive. */
export function passRecord(sim: GameSimulation): void {
  const p = sim.player;
  if (sim.depth >= 1000) achievements.unlock('ach_depth1000');

  // Check Best-Depth Record Laser Line Crossing.
  if (
    !sim.passedBestRecordThisRun &&
    sim.prevBestDepthAtRunStart >= 25 &&
    sim.depth >= sim.prevBestDepthAtRunStart
  ) {
    sim.passedBestRecordThisRun = true;
    feel(sim, 'stars', 1.4);
    awardGold(sim, GOLD.record);
    sfx.playDopamineReward('epic');
    cam.kickZoom(1.06);
    cam.triggerShockwave(p.x, p.y);
    fx.spawnShockwave(p.x, p.y, '#fde047', 190);
    fx.spawnParticles(p.x, p.y, 34, '#fde047', 340, 5, 220, false, null, Math.PI * 2, true);
    fx.spawnText(p.x, p.y - 48, tr`Nytt djuprekord: +${GOLD.record} guld`, '#fde047', 21);
  }
}
