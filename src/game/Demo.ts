import { bus } from '../core/EventBus';
import { DEMO, DEMO_END } from '../edition';
import { achievements } from '../platform/Achievements';
import { sfx } from '../audio/AudioEngine';
import { cam } from '../rendering/Camera2D';
import { saveStore } from '../rpg/SaveStore';
import { earnGrowth } from '../rpg/Growth';
import type { GameSimulation } from './GameSimulation';

/** The demo is over in the middle of a jump. Everything that was won is kept, and everything above can be played again. */
export function updateDemo(sim: GameSimulation, on: boolean = DEMO): void {
  if (!on || sim.depth < DEMO_END || sim.mode !== 'playing') return;
  if (sim.home || sim.school || sim.side || sim.cart || sim.arena || sim.activeBoss || sim.wreck || sim.checkpointPhase !== 'none') return;
  sim.demoOver = true;
  sim.mode = 'gameover';
  sfx.isPlaying = false;
  sfx.sound('gears', sim.player.x, 1);
  cam.addTrauma(0.4);
  if (sim.usesStoryStop) achievements.clearSuspendedRun();
  saveStore.data.runsPlayed++;
  saveStore.recordRunStats(DEMO_END, sim.score, sim.maxCombo);
  sim.watch.over(sim, false);
  // Nothing stays behind: nobody could come and get it.
  sim.ending = { left: 0, grew: earnGrowth(sim.depth - sim.startDepth), short: 0 };
  saveStore.save();
  bus.emit('screen:changed', { top: 'gameover' });
}
