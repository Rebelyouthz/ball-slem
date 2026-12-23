import { sfx } from '../../audio/AudioEngine';
import { BRIDGE_LINE, H, W } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { input } from '../../input/InputManager';
import { achievements } from '../../platform/Achievements';
import { cam } from '../../rendering/Camera2D';
import { rpg } from '../../rpg/Progression';
import { slimeware } from '../../slimeware/SlimewareSystem';
import { coach } from '../../ui/TutorialCoach';
import { PLATFORM_CLEARANCE } from '../../world/PlatformLayout';
import type { GameSimulation } from '../GameSimulation';
import { clearRoomsBelow, storyDepth } from '../rooms/Rooms';

export function retractBridgeAndDrop(sim: GameSimulation, overloadRisk = false): void {
  if (sim.checkpointPhase !== 'active_bridge' && sim.checkpointPhase !== 'lab_intro') return;
  coach.completeIfActive('tut_outpost_station');
  const wasLab = sim.checkpointPhase === 'lab_intro';
  sim.riskOverloadActive = overloadRisk;
  sim.checkpointPhase = 'retracting';
  sfx.safeMode = false;
  sfx.playBridgeRetract();
  cam.addTrauma(0.6);
  input.rumble(0.7, 0.4, 240);

  fx.spawnText(
    W / 2,
    sim.bridge.y - 38,
    wasLab
      ? 'Schakt 9 är öppet'
      : overloadRisk
      ? 'Riskdyk: dubbelt guld'
      : 'Bron dras undan',
    overloadRisk ? '#ff3358' : '#ffbe3b',
    20
  );

  if (wasLab) {
    // Remove Lab 9 Holo-Dummy when dropping into Shaft 9
    sim.enemies = sim.enemies.filter((e) => !e.isHoloDummy);
  } else {
    sim.nextCheckpointDepth += 310 + Math.floor(sim.depth * 0.16);
  }
  bus.emit('hud:dirty', undefined);
}

export function triggerCheckpointBridge(sim: GameSimulation): void {
  sim.checkpointPhase = 'active_bridge';
  sim.riskOverloadActive = false;
  // Dock the bridge below the last platform the player can already see, then clear what was
  // generated further down so nothing sticks through the deck.
  let above = H - 60;
  for (const pl of sim.platforms) if (pl.y <= H + 60) above = Math.max(above, pl.y);
  const deckY = above + PLATFORM_CLEARANCE + 24;
  sim.bridge = { y: deckY, targetY: BRIDGE_LINE, openGap: 0, triggered: false };
  clearWorldBelow(sim, deckY - 70);
  sim.lastSpawnY = deckY + 130;
  sim.enemies = sim.enemies.filter((e) => e.y < BRIDGE_LINE * 0.69);
  fx.spawnText(W / 2, BRIDGE_LINE * 0.69, 'Utpostens bro fälls ut', '#2ef79f', 22);
  bus.emit('comms:show', {
    speaker: 'Dr Kaelen',
    avatar: 'DK',
    text: 'Landa på bron. Där finns läkning, nycklar och reliker.',
    dur: 4.5,
    tone: 'kaelen',
  });
  bus.emit('hud:dirty', undefined);
}

export function clearWorldBelow(sim: GameSimulation, y: number): void {
  sim.platforms = sim.platforms.filter((o) => o.y < y);
  sim.worldProps = sim.worldProps.filter((o) => o.y < y && (!o.plat || o.plat.y < y));
  sim.enemies = sim.enemies.filter((o) => o.y < y);
  sim.pickups = sim.pickups.filter((o) => o.y < y);
  sim.icicles = sim.icicles.filter((o) => o.y < y);
  sim.gears = sim.gears.filter((o) => o.midY + o.chain + o.r < y);
  sim.lanterns = sim.lanterns.filter((o) => o.ay + o.len < y);
  sim.secrets = sim.secrets.filter((o) => o.y + o.h < y);
  clearRoomsBelow(sim, y);
}

export function saveCheckpointSuspend(sim: GameSimulation): void {
  achievements.saveSuspendedRun({
    seed: sim.rng.seedString,
    depth: sim.depth,
    score: sim.score,
    kills: sim.kills,
    zoneIdx: sim.zoneIdx,
    nextCheckpointDepth: sim.nextCheckpointDepth,
    nextBossRosterIdx: sim.nextBossRosterIdx,
    level: rpg.level,
    xp: rpg.xp,
    xpNext: rpg.xpNext,
    sp: rpg.sp,
    gems: rpg.gems,
    lives: rpg.lives,
    hp: rpg.hp,
    maxHp: rpg.maxHp,
    unlockedSkills: [...rpg.unlockedSkills],
    relics: [...rpg.relics],
    equippedSlimeware: { ...slimeware.equipped },
    slimewareLevels: { ...slimeware.levels },
  });
}

export function resumeSuspendedRun(sim: GameSimulation): boolean {
  const snap = achievements.loadSuspendedRun();
  if (!snap) return false;
  sim.startRun(snap.seed, false);
  // startRun() built the shaft mouth. An outpost deck replaces it.
  sim.platforms = [];
  sim.worldProps = [];
  sim.enemies = [];
  sim.pickups = [];
  sim.lanterns = [];
  sim.icicles = [];
  sim.gears = [];
  sim.secrets = [];
  sim.depth = snap.depth;
  sim.travel = snap.depth * 26;
  sim.storyAt = storyDepth(snap.depth);
  sim.score = snap.score;
  sim.displayedScore = snap.score;
  sim.kills = snap.kills;
  sim.zoneIdx = snap.zoneIdx;
  sim.nextCheckpointDepth = snap.nextCheckpointDepth;
  sim.nextBossRosterIdx = snap.nextBossRosterIdx;
  sim.checkpointPhase = 'active_bridge';
  sim.bridge = { y: BRIDGE_LINE, targetY: BRIDGE_LINE, openGap: 0, triggered: true };
  sim.lastSpawnY = sim.bridge.y + 130;
  sim.player.x = W / 2;
  sim.player.y = sim.bridge.y - sim.player.r;
  sim.player.prevX = sim.player.x;
  sim.player.prevY = sim.player.y;

  rpg.level = snap.level;
  rpg.xp = snap.xp;
  rpg.xpNext = snap.xpNext;
  rpg.sp = snap.sp;
  rpg.gems = snap.gems;
  rpg.lives = snap.lives;
  rpg.hp = snap.hp;
  rpg.maxHp = snap.maxHp;
  rpg.unlockedSkills = new Set(snap.unlockedSkills);
  rpg.relics = [...snap.relics];
  Object.assign(slimeware.equipped, snap.equippedSlimeware);
  Object.values(snap.equippedSlimeware).forEach((id) => slimeware.unlocked.add(id));
  slimeware.levels = { ...snap.slimewareLevels };

  sfx.zone = sim.zoneIdx;
  bus.emit('outpost:arrived', undefined);
  bus.emit('hud:dirty', undefined);
  return true;
}
