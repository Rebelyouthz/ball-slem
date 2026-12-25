import type { FullPlayerStats } from './Progression';

const single = [1] as const;
const twin = [0.78, 0.78] as const;
const magnum = [0.95, 0.65, 0.65] as const;
export const pistolRounds = (mk: number) => mk >= 5 ? magnum : mk >= 3 ? twin : single;
export const FLANK_SHARE = 0.45;
export const WIRE_SHARE = 1.25;

/** All direct hits on a normal enemy. No crits, secondary effects or situational bonuses. */
export function salvoDamage(stats: FullPlayerStats): number {
  const kind = stats.sw.weaponKind;
  const weight = kind === 'pistol' ? pistolRounds(stats.pistolMk).reduce<number>((sum, x) => sum + x, 0)
    : kind === 'shotgun' ? 5 : kind === 'smart' ? 3 : kind === 'monowire' ? WIRE_SHARE + (stats.fit.ammo==='mod_wrap'?.45:0) : 1;
  const flanks = kind !== 'monowire' && stats.fit.barrel === 'mod_flare' ? 2 * FLANK_SHARE : 0;
  return stats.weaponDmg * (weight + flanks);
}

export function plasmaPerShot(stats: FullPlayerStats, shortCircuit: boolean): number {
  const kind = stats.sw.weaponKind;
  const base = kind === 'pistol' ? 3.2 : kind === 'railgun' ? 14 : kind === 'graviton' ? 15 : 5.5;
  return base * (shortCircuit ? 0.75 : 1) * stats.mods.plasma * (stats.perks.mode.shot === 'sm_fast' ? 0.72 : 1);
}
