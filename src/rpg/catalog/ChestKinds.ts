import { tr } from '../../i18n';
import type { RewardChestTier } from './Chests';

export type ChestKind =
  | 'wood' | 'lunch' | 'tools' | 'mail'
  | 'gold' | 'pig' | 'organ' | 'clam' | 'hive'
  | 'cyber' | 'safe' | 'clock' | 'fridge'
  | 'mythic' | 'bell' | 'ribs' | 'hand' | 'teeth';

/** What a container does with itself before it gives in. */
export type ChestAct = 'hop' | 'panic' | 'chomp' | 'tick' | 'swing' | 'crack' | 'breathe' | 'float' | 'lean' | 'grab';

export interface ChestKindDef {
  name: string;
  tier: RewardChestTier;
  /** Place in `grades`. A finer one than the rest of its worth is seldom seen and pays more. */
  grade: number;
  act: ChestAct;
  /** The middle of the opening, in shares of the open picture from its upper left corner. */
  mouth: readonly [number, number];
  light: string;
  heavy: number;
}

/** Every container has its own look, its own way to open and its own sound. Which ones there are says how fine the find is. */
export const CHEST_KINDS: Record<ChestKind, ChestKindDef> = {
  wood: { name: tr`Träkista`, tier: 'wood', grade: 0, act: 'hop', mouth: [0.5, 0.47], light: '#ffc24d', heavy: 0.3 },
  lunch: { name: tr`Matlåda, biten`, tier: 'wood', grade: 0, act: 'hop', mouth: [0.5, 0.56], light: '#ffc24d', heavy: 0.2 },
  tools: { name: tr`Verktygslåda`, tier: 'wood', grade: 1, act: 'hop', mouth: [0.55, 0.42], light: '#ffb04a', heavy: 0.5 },
  mail: { name: tr`Brevlåda`, tier: 'wood', grade: 1, act: 'lean', mouth: [0.5, 0.36], light: '#ffd98a', heavy: 0.25 },
  gold: { name: tr`Guldkista`, tier: 'gold', grade: 2, act: 'hop', mouth: [0.49, 0.5], light: '#ffdc6b', heavy: 0.6 },
  pig: { name: tr`Spargris i chock`, tier: 'gold', grade: 2, act: 'panic', mouth: [0.42, 0.18], light: '#ffb3c8', heavy: 0.35 },
  organ: { name: tr`Kylväska. Den slår.`, tier: 'gold', grade: 2, act: 'breathe', mouth: [0.42, 0.5], light: '#bdf3ff', heavy: 0.4 },
  clam: { name: tr`Mussla med åsikter`, tier: 'gold', grade: 2, act: 'chomp', mouth: [0.5, 0.5], light: '#ffd0b8', heavy: 0.55 },
  hive: { name: tr`Bikupa`, tier: 'gold', grade: 2, act: 'swing', mouth: [0.5, 0.5], light: '#ffc83a', heavy: 0.3 },
  cyber: { name: tr`Cyberkista`, tier: 'cyber', grade: 3, act: 'hop', mouth: [0.49, 0.53], light: '#5df0ff', heavy: 0.75 },
  safe: { name: tr`Kassaskåp`, tier: 'cyber', grade: 3, act: 'crack', mouth: [0.68, 0.5], light: '#ffd76a', heavy: 1 },
  clock: { name: tr`Urverkskista`, tier: 'cyber', grade: 3, act: 'tick', mouth: [0.5, 0.42], light: '#ffcf70', heavy: 0.7 },
  fridge: { name: tr`Kylskåp från personalrummet`, tier: 'cyber', grade: 3, act: 'lean', mouth: [0.66, 0.42], light: '#fff1c4', heavy: 0.95 },
  mythic: { name: tr`Mytisk kista`, tier: 'mythic', grade: 4, act: 'hop', mouth: [0.53, 0.58], light: '#d79bff', heavy: 1 },
  bell: { name: tr`Glasklocka`, tier: 'mythic', grade: 4, act: 'float', mouth: [0.48, 0.68], light: '#d79bff', heavy: 0.4 },
  ribs: { name: tr`Hjärtkista`, tier: 'mythic', grade: 4, act: 'breathe', mouth: [0.5, 0.55], light: '#ff8a8a', heavy: 0.8 },
  hand: { name: tr`Någons hand`, tier: 'mythic', grade: 5, act: 'grab', mouth: [0.48, 0.55], light: '#b8ff5a', heavy: 0.9 },
  teeth: { name: tr`Kista som bits`, tier: 'mythic', grade: 5, act: 'chomp', mouth: [0.5, 0.45], light: '#ffcf6a', heavy: 0.85 },
};

const BY_TIER = Object.entries(CHEST_KINDS).reduce(
  (all, [kind, def]) => {
    (all[def.tier] ??= []).push(kind as ChestKind);
    return all;
  },
  {} as Record<RewardChestTier, ChestKind[]>,
);

/** The four that were first. Their pictures are cut differently, with a lid that can be lifted. */
export const isClassic = (kind: ChestKind): kind is RewardChestTier => kind === CHEST_KINDS[kind].tier;

let last: ChestKind | undefined;
/** One of the kinds of that worth, and never the same twice in a row. */
export function anyChest(tier: RewardChestTier, random = Math.random): ChestKind {
  const list = BY_TIER[tier].filter((k) => k !== last);
  const least = Math.min(...BY_TIER[tier].map((k) => CHEST_KINDS[k].grade));
  const odds = list.map((k) => (CHEST_KINDS[k].grade > least ? 0.4 : 1));
  let left = random() * odds.reduce((a, b) => a + b, 0);
  last = list.find((_, i) => (left -= odds[i]) < 0) ?? list[0];
  return last;
}
/** How much more than the plainest of its worth it has in it. */
export const chestExtra = (kind: ChestKind): number =>
  1 + 0.4 * (CHEST_KINDS[kind].grade - Math.min(...BY_TIER[CHEST_KINDS[kind].tier].map((k) => CHEST_KINDS[k].grade)));
export const chestsOf = (tier: RewardChestTier): readonly ChestKind[] => BY_TIER[tier];
