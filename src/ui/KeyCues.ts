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
  if (sinceReflection < .75) return 'shades';
  return incoming ? 'alert' : undefined;
}
