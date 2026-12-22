import { H } from '../../core/Constants';
import type { Enemy, FallingIcicle, Platform, WorldProp } from '../../world/ChunkGenerator';

/**
 * Drops what has left the shaft without making a new list. These run every tick, and a fresh
 * array 120 times a second is garbage the browser has to stop and clean up.
 */
export function prune<T>(list: T[], stays: (item: T) => boolean): void {
  let n = 0;
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    if (stays(item)) list[n++] = item;
  }
  list.length = n;
}
export const platformStays = (o: Platform) => !o.broken && o.y > -120;
export const lanternStays = (o: { ay: number }) => o.ay > -110;
export const propStays = (o: WorldProp) => !o.broken && o.y > -110;
export const secretStays = (o: { y: number; h: number }) => o.y + o.h > -100;
export const decalStays = (o: { y: number }) => o.y > -80;
export const icicleStays = (o: FallingIcicle) => !o.broken && o.y > -80 && o.y < H + 220;
export const enemyStays = (o: Enemy) => (!o.dead || o.deadTimer > 0) && o.y > -130 && o.y < H + 380;
