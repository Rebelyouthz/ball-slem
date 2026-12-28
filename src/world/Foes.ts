import type { EnemyType } from './Entities';

/** What a creature is made of, which decides what flies off when it is hit and what it leaves behind. */
export interface Matter {
  /** Colour of the wet spots it leaves. Crystals leave none. */
  spill: string | null;
  spray: string;
  /** Bright sparks for machines and splinters for crystals. */
  sparks: string | null;
  gibs: readonly [string, string];
}

/** Fraction of the death animation when the eviction suitcase snaps shut. */
export const CASE_CLOSE = .4;

export const BLOOD = '#c8162a';
export const SLIME = '#2ef79f';
const OIL = '#17212c';
const ACID = '#84cc16';

export const MATTER: Record<EnemyType, Matter> = {
  bat: { spill: BLOOD, spray: '#dc2626', sparks: null, gibs: ['#43307f', '#dc2626'] },
  spider: { spill: OIL, spray: OIL, sparks: '#d08bff', gibs: ['#5b21b6', '#46505c'] },
  beetle: { spill: '#0f9f9a', spray: '#14b8a6', sparks: '#ff6b81', gibs: ['#38e8ff', '#ff3358'] },
  crawler: { spill: ACID, spray: ACID, sparks: null, gibs: ['#a3e635', '#4d7c0f'] },
  spore: { spill: ACID, spray: '#a3e635', sparks: null, gibs: ['#bef264', '#4d7c0f'] },
  drone: { spill: OIL, spray: OIL, sparks: '#ffb35c', gibs: ['#64748b', '#f97316'] },
  turret: { spill: OIL, spray: OIL, sparks: '#a5f3fc', gibs: ['#5b7c99', '#a5f3fc'] },
  mech: { spill: OIL, spray: OIL, sparks: '#ffb35c', gibs: ['#475569', '#f97316'] },
  leech: { spill: '#b01fc4', spray: '#d946ef', sparks: null, gibs: ['#e879f9', '#86198f'] },
  prism: { spill: null, spray: '#d8b4fe', sparks: '#f0abfc', gibs: ['#e9d5ff', '#a855f7'] },
  puff: { spill: '#1fb6a6', spray: '#5eead4', sparks: null, gibs: ['#f472b6', '#5eead4'] },
  jelly: { spill: '#1d6fd1', spray: '#60a5fa', sparks: '#fef08a', gibs: ['#93c5fd', '#fef08a'] },
  thorn: { spill: '#b7791f', spray: '#fbbf24', sparks: null, gibs: ['#d6c6a5', '#7c5a2c'] },
  stamp: { spill: BLOOD, spray: '#dc2626', sparks: null, gibs: ['#b45a34', '#dc2626'] },
  scissor: { spill: BLOOD, spray: '#dc2626', sparks: '#ffb35c', gibs: ['#8a5a4a', '#b45309'] },
  floor: { spill: OIL, spray: '#6b7280', sparks: null, gibs: ['#8b8f88', '#4b5563'] },
  frog: { spill: ACID, spray: '#8dff5a', sparks: null, gibs: ['#7dff8a', '#15803d'] },
  clerk: { spill: null, spray: '#e5e7eb', sparks: '#ffd76a', gibs: ['#f3f4f6', '#ffd76a'] },
  worm: { spill: OIL, spray: '#c08497', sparks: '#ffb35c', gibs: ['#c08497', '#57534e'] },
  fake: { spill: ACID, spray: '#a3b63a', sparks: null, gibs: ['#a3a13a', '#6b6a2a'] },
  hush: { spill: null, spray: '#e8e2d0', sparks: null, gibs: ['#e8e2d0', '#a8a294'] },
  gripen: { spill: OIL, spray: OIL, sparks: '#ffd75e', gibs: ['#facc15', '#1f2937'] },
  mimic: { spill: BLOOD, spray: '#dc2626', sparks: '#9bf3ff', gibs: ['#7ff0ff', '#64748b'] },
};
