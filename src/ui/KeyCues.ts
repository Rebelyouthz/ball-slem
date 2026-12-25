import type { TouchKey } from '../input/TouchLayout';
import type { Expression } from './GelKey';
import { dropDanger } from '../game/Landing';
import { perfectWindow } from '../game/Swing';
import type { GameSimulation } from '../game/GameSimulation';

type Vex = GameSimulation['player'];

export function ropeFace(p: Pick<Vex,'grappleActive'|'x'|'y'|'vx'|'vy'|'grappleX'|'grappleY'>, ease:number, sincePerfect:number) {
  if (!p.grappleActive) return sincePerfect < .65 ? 'smitten' : undefined;
  if (perfectWindow(p,ease)) return 'stars';
  return undefined;
}

export function jumpFace(p: Pick<Vex,'onGround'|'drop'|'flipTimer'>, reach:number) {
  if (p.onGround) return undefined;
  const danger = dropDanger(p.drop,reach);
  if (danger >= 1) return 'panic';
  if (danger > 0) return 'gulp';
  return p.flipTimer > 0 ? 'spin' : undefined;
}

export function shieldFace(incoming:boolean, sinceReflection:number) {
  if (incoming) return 'alert';
  return sinceReflection < .75 ? 'shades' : undefined;
}

/** Show a short punchline after a real proc. Never hide a timing cue or a fall warning. */
export function cardFace(key: TouchKey, sim: GameSimulation, cue?: Expression): Expression | undefined {
  if (sim.race) return;
  const { time, mutations: m } = sim;
  switch (key) {
    case 'dash':
      if (time - m.kickAt < .48) return 'wired';
      if (time < m.lootUntil) return 'coins';
      break;
    case 'jump':
      if (cue === 'panic' || cue === 'gulp') return cue;
      if (time - m.teethAt < .68) return 'gaps';
      if (time - m.punchAt < .58) return 'skull';
      break;
    case 'chrono':
      if (cue === 'alert') return cue;
      if (time - m.mailAt < .68) return 'posted';
      if (time - m.refundAt < .58) return 'smitten';
      if (!cue && time < m.freeParryUntil && !sim.hasScrapVolley) return 'clock';
      break;
    case 'grapple':
      if (cue !== 'stars' && time - m.slugAt < .56) return 'spit';
  }
  return cue;
}
