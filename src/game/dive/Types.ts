import type { ModId } from '../../rpg/catalog/WeaponMods';
import { rpg } from '../../rpg/Progression';
import type { Moves } from '../../world/Entities';

export interface Projectile extends Moves {
  signature?: 'tooth' | 'mail' | 'slug' | 'interest';
  volley?: object;
  /** The lamp it has already hit, so that one shot is one hit. */
  lamp?: object;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  color: string;
  life: number;
  fromPlayer: boolean;
  reflected?: boolean;
  /** This particular round was returned during Bank Shot. */
  banked?: boolean;
  kind: 'pellet' | 'smart' | 'graviton' | 'saw' | 'cryo' | 'laser_orb' | 'hook' | 'snot';
  bounces: number;
  /** What it bounced off last, so it does not hit the same one again. */
  last?: unknown;
  /** Enemies it still goes through. */
  pierce?: number;
  /** What it is loaded with, and whether it is a splinter of another shot. */
  ammo?: ModId;
  shard?: boolean;
  /** Four others have already done the same. */
  mirrored?: boolean;
  /** Has been given its extra bounce. */
  sprung?: boolean;
  /** Already on its way from somebody who is dead. */
  returned?: boolean;
  /** Becomes three on the way. */
  fork?: boolean;

  /** The weapon that is melted into the one it came from, and when that last did its part. */
  heart?: string;
  heartAt?: number;
  coffin?: boolean;
  cargo?: {body:import('../../world/Entities').Enemy; hit:Set<unknown>};
}

export interface RailBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
}

/** Everything upgrades add up to, and the part of it that comes from implants. */
export type Stats = ReturnType<typeof rpg.getStats>;
export type Implants = Stats['sw'];
