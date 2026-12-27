import { H } from '../../core/Constants';
import { knows } from '../../rpg/Mastery';
import { coach } from '../../ui/TutorialCoach';
import { doorHere } from '../rooms/Door';
import type { GameSimulation } from '../GameSimulation';

/** Shows a short tip the first time something new is close, and slows time while it is read. */
export function showTips(sim: GameSimulation): void {
  if (sim.side?.slide || sim.side?.street) return;
  const p = sim.player;
  // Contextual First-Time Shaft Tutorial Triggers (with Pointing Hand/Arrow!)
  if (sim.checkpointPhase === 'none') {
    for (const pr of sim.worldProps) {
      if (!pr.broken && pr.y > 70 && pr.y < H - 70 && Math.abs(pr.y - p.y) < 210) {
        if (pr.type === 'chest_wood' && !coach.hasSeen('tut_chest_wood')) {
          if (coach.tryTrigger('tut_chest_wood')) sim.slowMoTimer = Math.max(sim.slowMoTimer, 0.9);
          break;
        }
        if ((pr.type === 'chest_gold' || pr.type === 'chest_cyber') && !coach.hasSeen('tut_chest_locked')) {
          if (coach.tryTrigger('tut_chest_locked')) sim.slowMoTimer = Math.max(sim.slowMoTimer, 1.1);
          break;
        }
      }
    }
    if (!coach.hasSeen('tut_key_pickup')) {
      for (const pk of sim.pickups) {
        if (pk.kind === 'key' && pk.y > 70 && pk.y < H - 70 && Math.abs(pk.y - p.y) < 220) {
          if (coach.tryTrigger('tut_key_pickup')) sim.slowMoTimer = Math.max(sim.slowMoTimer, 1.0);
          break;
        }
      }
    }
    if (sim.depth >= 85 && knows('rope') && !coach.hasSeen('tut_shaft_grapple_slam')) {
      coach.tryTrigger('tut_shaft_grapple_slam');
    }
    if (sim.depth >= 45 && knows('flip') && !p.onGround && p.vy < 0 && !coach.activeStep) coach.tryTrigger('tut_air_trick');
    if (sim.depth >= 130 && knows('whirl') && !coach.activeStep && sim.enemies.filter((e) => !e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 360).length >= 2) {
      if (coach.tryTrigger('tut_whirl')) sim.slowMoTimer = Math.max(sim.slowMoTimer, 1.1);
    }
    if (!coach.hasSeen('tut_shaft_beetle')) {
      for (const e of sim.enemies) {
        if (!e.dead && e.type === 'beetle' && e.y > 60 && e.y < H - 40 && Math.abs(e.y - p.y) < 250) {
          if (coach.tryTrigger('tut_shaft_beetle')) sim.slowMoTimer = Math.max(sim.slowMoTimer, 1.1);
          break;
        }
      }
    }
    if (!coach.hasSeen('tut_shaft_door') && doorHere(sim) && coach.tryTrigger('tut_shaft_door')) {
      sim.slowMoTimer = Math.max(sim.slowMoTimer, 1.2);
    }
    if (!coach.hasSeen('tut_shaft_secret')) {
      for (const sc of sim.secrets) {
        if (!sc.crackedOpen && sc.y > 60 && sc.y < H - 60 && Math.abs(sc.y - p.y) < 240) {
          if (coach.tryTrigger('tut_shaft_secret')) sim.slowMoTimer = Math.max(sim.slowMoTimer, 1.1);
          break;
        }
      }
    }
  }
}
