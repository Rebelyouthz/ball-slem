import { grade, grades } from './Grade';
import { saveStore } from './SaveStore';

/** The finest colour anything can have, by how many bosses have been beaten: green, blue, blue, purple, purple, gold, red. */
const OPEN = [1, 2, 2, 3, 3, 4, 5] as const;
export const ceilingAfter = (bosses: number): number => OPEN[Math.max(0, Math.min(OPEN.length - 1, bosses))];

/** A game from before the pieces lay in the shaft has no ceiling: nothing old gets worse. */
export const ceiling = (): number => (saveStore.data.limbs ? ceilingAfter(saveStore.data.highestBossCleared || 0) : 5);

const PLACE = new Map<unknown, number>(grades.map((g, i) => [g, i]));
export const gradeOf = (id: string): number => PLACE.get(grade(id)) ?? 0;

/** What may turn up at all. When nothing under the ceiling is left, anything may. */
export function under<T extends { id: string }>(pool: readonly T[], top = ceiling()): readonly T[] {
  if (top >= 5) return pool;
  const ok = pool.filter((o) => gradeOf(o.id) <= top);
  return ok.length ? ok : pool;
}
