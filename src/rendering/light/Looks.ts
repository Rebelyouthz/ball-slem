import { saveStore } from '../../rpg/SaveStore';

/** How the light behaves. The first one is how it was in the beginning. */
export interface Look {
  /** What is left of the light that comes from nowhere. */
  dark: number;
  /** How much a shadow takes away, 0..1. */
  shade: number;
  /** How strong lamps are on what they hit, and in the dust in the air. */
  gain: number;
  air: number;
  /** Vex's own glow: how far, and how strong. */
  own: number;
  ownPower: number;
  bloom: number;
}

export const LOOKS: readonly (Look | null)[] = [
  null,
  { dark: 0.76, shade: 0.62, gain: 1.05, air: 0.035, own: 1.1, ownPower: 0.8, bloom: 1 },
  { dark: 0.5, shade: 0.84, gain: 1.45, air: 0.07, own: 1.45, ownPower: 1, bloom: 1 },
  { dark: 0.27, shade: 0.95, gain: 1.9, air: 0.1, own: 1.75, ownPower: 1.15, bloom: 0.92 },
];

/** The mine as it is meant to be. */
export const DEFAULT_LIGHT = 2;
export const lookNow = (): Look | null => LOOKS[saveStore.data.settings.light ?? DEFAULT_LIGHT] ?? null;

const set = { ...LOOKS[1]! };
interface Where {
  home: unknown;
  school: unknown;
  cart: { leg: { view: string } } | null;
  side: { street?: unknown } | null;
}
/** How much of the darkness there is in a place. It is the same mine everywhere, only with more or fewer lamps. */
const placeShare = (at: Where): number => (at.home || at.school ? 0.45 : at.cart ? (at.cart.leg.view === 'front' ? 0.5 : 0.85) : at.side?.street ? 0.75 : 1);
/** At home and in the school people live with the light on, but it is never another world. */
export function placed(look: Look, sim: Where): Look {
  const share = placeShare(sim);
  if (share === 1) return look;
  Object.assign(set, look);
  set.dark = 1 + (look.dark - 1) * share;
  set.gain = 0.88 + (look.gain - 0.88) * share;
  set.air = look.air * share;
  return set;
}
