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
  level: 3,
  levelHeal: 14,
  /** The first body mutation. */
  membrane: 20,
  membraneHeal: 10,
  biogel: 30,
  autodoc: 18,
  combo: 18,
  pickup: 16,
  chest: 16,
  woodChest: 9,
  kill: 3,
  flipKill: 6,
  vamp: 5,
  vampFever: 9,
} as const;

/** Health at the start of a dive: the species, the gene and the lab at home. */
export function startingHp(species: string = saveStore.data.selectedClass, geneLevel = saveStore.getMetaLevel('meta_hp')): number {
  return (species === 'obsidian' ? HP.obsidian : HP.base) + geneLevel * HP.gene + saveStore.getBuildingBonus('genelab');
}

/** Spare lives at once. More than this would make every mistake free. */
export const MAX_LIVES = 3;

/**
 * What the saws and spikes in the ceiling do. More than all but the toughest builds can hold: a touch costs a life
 * unless something takes the hit instead.
 */
export function ceilingDamage(depth: number): number {
  return 200 + Math.min(150, Math.floor(depth / 130) * 20);
}
