import { saveStore } from './SaveStore';

/** The four branches of the line in the skill tree. Everything bought there can be seen on it. */
const GENES = ['rope_long', 'rope_swing', 'rope_fly', 'rope_reel', 'rope_wet', 'rope_free'] as const;
const INKS: Readonly<Record<string, string>> = { rm_sling: '#ffb347', rm_hook: '#9fd8ff', rm_twin: '#ff8af0' };
/** Points for one more step: beads, a strand around it, two strands with light, and gold for the whole branch. */
export const LINE_STEPS = [2, 5, 10] as const;

export function lineTier(): number {
  if (saveStore.great('gr_rope')) return 4;
  const { metaLevels, settlement } = saveStore.data;
  let points = Math.max(0, (settlement.genelab ?? 0) - 1);
  for (const id of GENES) points += metaLevels[id] ?? 0;
  return LINE_STEPS.filter((n) => points >= n).length;
}
export const lineInk = (): string => (saveStore.great('gr_rope') ? '#ffcf4d' : INKS[saveStore.modeOf('rope')] ?? '#d9ff6a');
