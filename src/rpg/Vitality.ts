import { grown } from './Growth';
import { saveStore } from './SaveStore';

/**
 * How much Vex can take. Every number and every text about health comes from here, so what the
 * cards promise is always what the dive gives.
 */
export const HP = {
  base: 70,
  obsidian: 95,
  /** Per level of the gene. */
  gene: 10,
  /** Per level gained during a dive. */
  level: 2,
  levelHeal: 8,
  /** The first body mutation. */
  membrane: 20,
  membraneHeal: 5,
  biogel: 30,
  autodoc: 18,
  combo: 18,
  /** At least this much. A heart always makes the film whole again. */
  pickup: 16,
  chest: 16,
  woodChest: 9,
  kill: 1,
  flipKill: 4,
  vamp: 4,
  vampFever: 7,
  /** For a fast landing that was timed right on the ground. */
  landing: 2,
} as const;

/** Health at the start of a dive: the species, the gene, the lab at home and what the tank has added. */
export function startingHp(species: string = saveStore.data.selectedClass, geneLevel = saveStore.getMetaLevel('meta_hp')): number {
  const all = (species === 'obsidian' ? HP.obsidian : HP.base) + geneLevel * HP.gene + saveStore.getBuildingBonus('genelab') + grown('hide');
  return saveStore.great('gr_fall') ? Math.round(all / 2) : all;
}

/** Lives at once: the one Vex has and one spare core. More would make mistakes free. */
export const MAX_LIVES = 2;

/**
 * The last film. With this much health or more no single mistake kills: whatever hits leaves
 * `sliver` behind. Below it the next one does. So one mistake nearly ends the dive, two do.
 */
export const FILM = { from: 42, sliver: 9 } as const;

export const hasFilm = (hp: number): boolean => hp >= FILM.from;

/** What a heart gives somebody with `hp` left: enough to survive one more mistake. */
export const heartHeal = (hp: number): number => Math.max(HP.pickup, Math.ceil(FILM.from - hp));

/** Times what a hit cost before every jump had to count. */
export const FIVEFOLD = 5;

/** What an enemy, a shot or a gear costs. Never stops growing. */
export function hitDamage(base: number, depth: number): number {
  return (base + depth * 0.034) * FIVEFOLD;
}

/** Lava, acid, steam and laser gates. They sit where Vex can see them, and burn for as long as Vex stays. */
export function hazardDamage(base: number, depth: number): number {
  return base * 2.6 + depth * 0.03;
}

/** What the saws in the ceiling and the gears do: always all there is. The film holds for one touch. */
export function ceilingDamage(depth: number): number {
  return (200 + Math.min(150, Math.floor(depth / 130) * 20)) * FIVEFOLD;
}

/**
 * The most a single hit takes, unless it comes from a saw. A Vex straight out of the tank has nothing
 * left to speak of after one, and that is what every gene bought at home moves: more health is one more
 * mistake. Deeper down everything bites harder.
 */
export const bite = (depth: number): number => HP.base - FILM.sliver + depth * 0.012;

/** Health left after a hit. `most` is what one hit can take at the very most. */
export function hpAfter(hp: number, amount: number, most = Infinity): number {
  const left = hp - Math.min(amount, most);
  return left < FILM.sliver && hasFilm(hp) ? FILM.sliver : left;
}

export const membraneHeal = (grade: number) => HP.membraneHeal + grade;
