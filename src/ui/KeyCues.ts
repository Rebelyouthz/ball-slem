import { dropDanger } from '../game/Landing';
import { releaseIsPerfect } from '../game/Tricks';
import { reflectable } from '../game/Parry';
import type { GameSimulation } from '../game/GameSimulation';
import type { Projectile } from '../game/dive/Types';

type Vex = GameSimulation['player'];

export function ropeFace(p: Pick<Vex,'grappleActive'|'x'|'y'|'vx'|'vy'|'grappleX'|'grappleY'>, ease:number, sincePerfect:number) {
  if (!p.grappleActive) return sincePerfect < .65 ? 'smitten' : undefined;
  if (releaseIsPerfect(p.x-p.grappleX,p.y-p.grappleY,p.vx,p.vy,ease)) return 'stars';
  return undefined;
}

export function jumpFace(p: Pick<Vex,'onGround'|'drop'|'flipTimer'>, reach:number) {
  if (p.onGround) return undefined;
  const danger = dropDanger(p.drop,reach);
  if (danger >= 1) return 'panic';
  if (danger > 0) return 'gulp';
  return p.flipTimer > 0 ? 'spin' : undefined;
}

type Shot = Pick<Projectile,'x'|'y'|'fromPlayer'|'vx'|'vy'|'life'>;
export function shieldFace(p: Pick<Vex,'x'|'y'>, shots: readonly Shot[], canReflect:boolean, sinceReflection:number) {
  if (sinceReflection < .75) return 'shades';
  if (!canReflect) return undefined;
  for (const shot of shots) {
    if (shot.life <= 0 || !reflectable(shot,p.x,p.y)) continue;
    if ((shot.x-p.x)*shot.vx + (shot.y-p.y)*shot.vy < 0) return 'alert';
  }
  return undefined;
}
