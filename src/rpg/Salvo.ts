import { FIXED_DT, FIXED_HZ } from '../core/FixedLoop';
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
    : kind === 'shotgun' ? 5 : kind === 'smart' ? 3 : kind === 'snot' ? 2 : kind === 'monowire' ? WIRE_SHARE + (stats.fit.ammo==='mod_wrap'?.45:0) : 1;
  const flanks = kind !== 'monowire' && stats.fit.barrel === 'mod_flare' ? 2 * FLANK_SHARE : 0;
  // The trombone on average, and money for as long as there is any.
  const odd = (stats.fit.barrel === 'mod_trombone' ? (2.1 + 0.85 * 2) / 3 : 1) * (stats.fit.ammo === 'mod_cash' ? 1.4 : 1);
  return stats.weaponDmg * (weight + flanks) * odd;
}

export function plasmaPerShot(stats: FullPlayerStats, shortCircuit: boolean): number {
  const kind = stats.sw.weaponKind;
  const base = kind === 'pistol' ? 3.2 : kind === 'railgun' ? 14 : kind === 'graviton' ? 15 : 5.5;
  return base * (shortCircuit ? 0.75 : 1) * stats.mods.plasma * (stats.perks.mode.shot === 'sm_fast' ? 0.72 : 1);
}

/** One dry, stationary reference target. Excludes crits, kills, fever and secondary effects. */
export const heatRate = (overclock:number) => overclock>0 ? 4.5+overclock*12 : -18;
export const plasmaRate = (regen:number, airborne:boolean) => 14*regen*(airborne?1.35:1);

export function testBurst(stats:FullPlayerStats,capacity:number,discount:boolean,startHeat=0) {
  const cost=plasmaPerShot(stats,discount);
  const regen=plasmaRate(stats.sw.plasmaRegenMult,false);
  const heatSpeed=heatRate(stats.sw.overclockPct);
  let heat=startHeat, plasma=capacity, wait=0, shorts=0;
  const shots:number[]=[];
  for(let tick=0;tick<5*FIXED_HZ;tick++) {
    heat=Math.max(0,heat+heatSpeed*FIXED_DT);
    if(heat>=100){shorts++;heat=45}
    plasma=Math.min(capacity,plasma+regen*FIXED_DT);
    if(wait>0) wait-=FIXED_DT;
    if(wait>0 || plasma<cost) continue;
    plasma-=cost;
    wait=stats.fireInterval;
    shots.push(tick*FIXED_DT);
  }
  const volley=salvoDamage(stats);
  return {volley,total:volley*shots.length,shots,plasma,heat,shorts};
}
