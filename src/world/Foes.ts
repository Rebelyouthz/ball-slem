import type { EnemyType } from './ChunkGenerator';

/** What a creature is made of, which decides what flies off when it is hit and what it leaves behind. */
export interface Matter {
  /** Colour of the wet spots it leaves. Crystals leave none. */
  spill: string | null;
  spray: string;
  /** Bright sparks for machines and splinters for crystals. */
  sparks: string | null;
  gibs: readonly [string, string];
}

export const BLOOD = '#c8162a';
export const SLIME = '#2ef79f';
const OIL = '#26313b';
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
  mimic: { spill: BLOOD, spray: '#dc2626', sparks: '#9bf3ff', gibs: ['#7ff0ff', '#64748b'] },
};
