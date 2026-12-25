import { answerBeat, BEAT, NEAR } from '../side/Scene';
import { post } from './Letters';
import { sfx } from '../../audio/AudioEngine';
import { ZONES } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { cam } from '../../rendering/Camera2D';
import { rpg } from '../../rpg/Progression';
import type { GameSimulation } from '../GameSimulation';

/** At the bottom the mountain has a pulse. A jump on the beat goes higher. */
export { BEAT };
const LIFT = 1.17;

const beats = (sim: GameSimulation): boolean => !sim.home && (sim.side?.scene ? sim.side.scene.id==='tale_answer' : ZONES[sim.zoneIdx].id === 'heart');

/** 1 right on the beat, and fading until the next one. 0 everywhere else. */
export function pulseOf(sim: GameSimulation): number {
  if (!beats(sim)) return 0;
  const k = ((sim.side?.scene?.clock ?? sim.time) % BEAT) / BEAT;
  return Math.exp(-k * 5);
}

export function updateHeartbeat(sim: GameSimulation, dt: number): void {
  if (!beats(sim) || (sim.side?.scene?.clock ?? sim.time) % BEAT >= dt) return;
  sfx.playPulse();
  if (!sim.facingBoss) cam.kickZoom(1.012);
}

/** How much higher a jump right now goes. */
export function beatLift(sim: GameSimulation): number {
  if (!beats(sim)) return 1;
  const t = (sim.side?.scene?.clock ?? sim.time) % BEAT;
  if (sim.side?.scene) {
    if (!answerBeat(sim,sim.side.scene)) return 1;
  } else if (Math.min(t, BEAT - t) > NEAR) return 1;
  const p = sim.player;
  fx.spawnText(p.x, p.y - 46, tr`I takt`, '#8dffd0', 17);
  fx.spawnShockwave(p.x, p.y + p.r, '#34f5a0', 92, 0.26);
  if (!sim.side?.scene) {
    sim.tricks.flight.pulse = true;
    post(sim, 'beat');
  }
  rpg.addPlasma(8);
  return LIFT;
}
