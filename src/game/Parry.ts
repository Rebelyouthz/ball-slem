import type { Projectile } from './dive/Types';

export const PARRY_COST = 28;
export const PARRY_RANGE = 165;

export function reflectable(shot: Pick<Projectile,'x'|'y'|'fromPlayer'>, x: number, y: number) {
  return !shot.fromPlayer && Math.hypot(shot.x - x, shot.y - y) < PARRY_RANGE;
}
