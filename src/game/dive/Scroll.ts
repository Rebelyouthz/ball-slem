import { capChests } from './Hoard';
import { chunks } from './Chunks';
import { backSplats } from '../../core/BackSplats';
import { sfx } from '../../audio/AudioEngine';
import { DEPTH_LINE, H, SHAFT_L, SHAFT_R, SHAFT_W, UPRIGHT } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { slime } from '../../core/SlimeDrops';
import { rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import { storyRewards } from '../../rpg/StoryAndRewards';
import { chunkDirector } from '../../world/ChunkGenerator';
import { approachSpeed, limitToFloor } from '../boss/Arena';
import { buildRoom, hurryOf, scrollRooms } from '../rooms/Rooms';
import { placeLump } from './Lump';
import type { GameSimulation } from '../GameSimulation';
import { scrollTunnel } from '../side/Run';
import { CATCH_UP } from '../Gravity';
import { triggerCheckpointBridge } from './Checkpoints';

/** How fast the saws come, in px per second, before the difficulty mode. */
export function scrollAt(depth: number): number {
  // Steeply down to a thousand metres. From there Vex and the bosses do the rest, but the saws never stop gaining.
  const d = Math.min(depth, 1000);
  const pace = 46 + d * 0.105 + Math.pow(d / 950, 1.48) * 13 + (Math.min(depth, 3000) - d) * 0.055 + Math.max(0, depth - 3000) * 0.06;
  // A wide shaft has more ways down in every row, so there the saws have to hurry more.
  return UPRIGHT ? pace : pace * 1.16;
}

/** The shaft moves up past Vex: the saw ceiling sets the pace, and falling fast catches up. */
export function scrollWorld(sim: GameSimulation, dt: number, worldScale: number): void {
  if (sim.side) return scrollTunnel(sim, sim.side, dt, worldScale);
  const p = sim.player;
  if (sim.crusherGraceTimer > 0) sim.crusherGraceTimer -= dt;

  // Scroll Speed & Checkpoint Outpost Bridges (Smooth 6-Biome Ramp 0m -> 3000m+ & 3 Difficulty Modes!)
  const diff = storyRewards.getDifficulty();
  const overloadMult = (sim.riskOverloadActive ? 1.38 : 1.0) * diff.scrollSpeedMult;
  const targetBaseSpeed =
    sim.crusherGraceTimer > 0
      ? 0
      : scrollAt(sim.depth) * overloadMult * hurryOf(sim);

  if (sim.checkpointPhase === 'lab_intro') {
    sfx.safeMode = true;
    sim.scrollSpeed = 0;
  } else if (sim.checkpointPhase === 'active_bridge') {
    sfx.safeMode = true;
    sim.scrollSpeed = sim.bridge.y <= sim.bridge.targetY ? 0 : 132;
  } else if (sim.arena) {
    // Down to the floor where the boss is, and then the shaft stands still.
    sfx.safeMode = false;
    sim.scrollSpeed += ((sim.arena.stage === 'fall' ? approachSpeed(p.y) : 0) - sim.scrollSpeed) * Math.min(1, dt * 4);
  } else {
    sfx.safeMode = false;
    sim.scrollSpeed += (targetBaseSpeed - sim.scrollSpeed) * Math.min(1, dt * 3);
  }

  if (sim.checkpointPhase === 'none' && !sim.arena && sim.depth >= sim.nextCheckpointDepth) {
    triggerCheckpointBridge(sim);
  }

  const canCatchUp =
    sim.checkpointPhase !== 'active_bridge' &&
    sim.checkpointPhase !== 'lab_intro' &&
    p.y > DEPTH_LINE;
  const catchUpSpeed = canCatchUp ? (p.y - DEPTH_LINE) * CATCH_UP : 0;
  const worldStep = limitToFloor(sim, (sim.scrollSpeed * worldScale + catchUpSpeed) * dt);

  sim.scrolled = worldStep;
  sim.travel += worldStep;

  if (worldStep > 0) {
    sim.depth += worldStep / 26;
    sim.score += Math.floor(worldStep * (rpg.feverTimer > 0 ? 0.3 : 0.15));
  }

  // Scroll World Entities
  if (worldStep !== 0) {
    for (const pl of sim.platforms) pl.y -= worldStep;
    for (const e of sim.enemies) {
      e.y -= worldStep;
      e.baseY -= worldStep;
    }
    for (const pr of sim.worldProps) pr.y -= worldStep;
    for (const ic of sim.icicles) ic.y -= worldStep;
    for (const sc of sim.secrets) sc.y -= worldStep;
    for (const g of sim.gears) {
      g.y -= worldStep;
      g.midY -= worldStep;
    }
    scrollRooms(sim, worldStep);
    for (const lt of sim.lanterns) lt.ay -= worldStep;
    for (const pk of sim.pickups) pk.y -= worldStep;
    for (const pj of sim.projectiles) pj.y -= worldStep;
    for (const bm of sim.beams) {
      bm.y1 -= worldStep;
      bm.y2 -= worldStep;
    }
    for (const wd of sim.wallDecals) wd.y -= worldStep;
    if (p.grappleActive) p.grappleY -= worldStep;
    if (!p.onGround) p.y -= worldStep;
    if (p.mitosisTimer > 0) p.cloneY -= worldStep;
    fx.scrollAll(worldStep);
    slime.scroll(worldStep);
    chunks.scroll(worldStep);
    backSplats.scroll(worldStep);
  }

  // Bridge Mechanics
  if (sim.checkpointPhase === 'active_bridge') {
    sim.bridge.y = Math.max(sim.bridge.targetY, sim.bridge.y - worldStep);
  } else if (sim.checkpointPhase === 'retracting') {
    sim.bridge.y -= worldStep;
    sim.bridge.openGap += 820 * dt;
    if (Math.random() < 42 * dt) {
      const lx = SHAFT_L + Math.max(0, SHAFT_W / 2 - sim.bridge.openGap / 2);
      const rx = SHAFT_R - Math.max(0, SHAFT_W / 2 - sim.bridge.openGap / 2);
      fx.spawnParticles(lx, sim.bridge.y, 2, '#fbbf24', 120, 3, 320);
      fx.spawnParticles(rx, sim.bridge.y, 2, '#fbbf24', 120, 3, 320);
    }
    if (sim.bridge.openGap >= SHAFT_W + 30 || sim.bridge.y < -40) {
      sim.checkpointPhase = 'none';
    }
  }

  // Spawn Seeded Chunks seamlessly below viewport.
  sim.lastSpawnY -= worldStep;
  if (sim.checkpointPhase === 'none' && !sim.arena) {
    const diffId = saveStore.data.difficulty || 'standard';
    const had = sim.worldProps.length;
    while (sim.lastSpawnY < H + 340) {
      const below = buildRoom(sim, sim.lastSpawnY);
      if (below !== null) {
        sim.lastSpawnY = below;
        continue;
      }
      sim.lastSpawnY = chunkDirector.spawnNextChunk(
        sim.rng,
        sim.lastSpawnY,
        sim.depth,
        diffId,
        sim.platforms,
        sim.worldProps,
        sim.lanterns,
        sim.pickups,
        sim.enemies,
        sim.secrets,
        sim.icicles,
        sim.gears
      );
    }
    capChests(sim, sim.worldProps, had);
    placeLump(sim);
  }
}
