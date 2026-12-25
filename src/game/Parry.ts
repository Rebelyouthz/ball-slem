import type { Projectile } from './dive/Types';

export const BANK_SECONDS = 1;
export const PARRY_COST = 28;
export const PARRY_RANGE = 165;

export function reflectable(shot: Pick<Projectile,'x'|'y'|'fromPlayer'>, x: number, y: number, radius = PARRY_RANGE) {
  return !shot.fromPlayer && Math.hypot(shot.x - x, shot.y - y) < radius;
}

type Shot = Pick<Projectile,'x'|'y'|'fromPlayer'|'vx'|'vy'|'life'>;

/** Show one cue even in a volley. The ability still reflects every nearby shot. */
export function nearestIncoming<T extends Shot>(shots:readonly T[], x:number, y:number, radius = PARRY_RANGE): T | undefined {
  let nearest:T|undefined;
  let best=Infinity;
  for(const shot of shots){
    if(shot.life<=0 || !reflectable(shot,x,y,radius)) continue;
    const dx=shot.x-x, dy=shot.y-y;
    if(dx*shot.vx + dy*shot.vy >= 0) continue;
    const distance=dx*dx+dy*dy;
    if(distance<best){
      best=distance;
      nearest=shot;
    }
  }
  return nearest;
}
