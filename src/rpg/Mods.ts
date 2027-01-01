import { saveStore } from './SaveStore';
import { MOD_SLOTS, ModId, ModSlot, WEAPON_MODS } from './catalog/WeaponMods';

/** What sits on one weapon. */
export interface Fit {
  barrel?: ModId;
  ammo?: ModId;
  grip?: ModId;
  sight?: ModId;
  mag?: ModId;
  charm?: ModId;
  trait?: ModId;
  paint?: string;
  /** Another weapon, melted into this one: what happens in the hit is its. See Fusion.ts. */
  heart?: string;
}

const BARE: Fit = {};
/** A fit that is only held up in front of the mirror. */
let trying: { weapon: string; fit: Fit } | null = null;

export function fitOf(weapon: string): Fit {
  if (trying?.weapon === weapon) return trying.fit;
  return saveStore.data.fits[weapon] ?? BARE;
}

/** Runs `look` as if the weapon had this on it. */
export function withFit<T>(weapon: string, fit: Fit, look: () => T): T {
  const before = trying;
  trying = { weapon, fit };
  try {
    return look();
  } finally {
    trying = before;
  }
}

export const modSlotOpen = (slot: ModSlot): boolean => saveStore.getBuildingLevel('forge') >= MOD_SLOTS.find((s) => s.id === slot)!.level;
export const ownsMod = (id: ModId): boolean => saveStore.data.mods.includes(id);
export const modsOf = (slot: ModSlot) => WEAPON_MODS.filter((m) => m.slot === slot);

/** Everything the parts on a weapon change, in numbers. Anything that is 1 or 0 changes nothing. */
export function modNumbers(fit: Fit) {
  const { barrel, ammo, grip, sight, mag, heart } = fit;
  return {
    damage: (barrel === 'mod_long' ? 1.15 : barrel === 'mod_flare' ? 0.88 : 1) * (ammo === 'mod_shard' ? 0.9 : ammo === 'mod_wrap' ? .92 : 1) * (heart ? 1.1 : 1),
    interval: (mag === 'mod_drum' ? 0.8 : 1) * (barrel === 'mod_cool' ? 1 / 1.18 : barrel === 'mod_long' ? 1.06 : barrel === 'mod_both' ? 1.15 : 1),
    recoil: grip === 'mod_kick' ? 1.45 : grip === 'mod_steady' ? 0.75 : 1,
    crit: (grip === 'mod_steady' ? 0.1 : 0) + (sight === 'mod_xray' ? 0.12 : 0),
    plasma: (grip === 'mod_feed' ? 0.65 : grip === 'mod_teeth' ? 1.15 : 1) * (mag === 'mod_bucket' ? 0.4 : 1),
    /** How far and how fast a shot flies. */
    reach: (barrel === 'mod_long' ? 1.3 : 1) * (sight === 'mod_scope' ? 1.2 : 1),
    /** How much wider the help of the stick is. */
    steady: (grip === 'mod_steady' ? 1.7 : 1) * (sight === 'mod_dot' ? 1.35 : 1),
  };
}
