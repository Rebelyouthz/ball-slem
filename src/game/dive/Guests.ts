import type { EnemyType } from '../../world/Entities';

/** Who takes the place of somebody ordinary this far down. `r` is the roll that was made anyway. */
export function guest(type: EnemyType, depth: number, r: number, air: boolean): EnemyType {
  // The last decimals of the roll: nothing else in the shaft is moved by asking.
  const roll = (r * 997) % 1;
  if (roll > 0.24) return type;
  const from: readonly (readonly [EnemyType, number])[] = air ? [['scissor', 450], ['worm', 1600], ['hush', 3400]] : [['stamp', 200], ['floor', 600], ['frog', 900], ['clerk', 1100], ['fake', 2100]];
  const here = from.filter(([, d]) => depth >= d);
  return here.length ? here[Math.floor((roll / 0.24) * here.length)][0] : type;
}
