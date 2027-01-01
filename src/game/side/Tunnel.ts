import { CEIL_SPIKE_H, CLEAR_H, H, UPRIGHT, W } from '../../core/Constants';
import type { Enemy, FallingIcicle, Gear, Lantern, Pickup, Platform, SecretWallRoom, WorldProp } from '../../world/Entities';
import type { WallSpot } from '../../rendering/goo/Stains';
import type { GameSimulation } from '../GameSimulation';
import type { Projectile, RailBeam } from '../dive/Types';
import type { Door } from '../rooms/Door';
import type { Rooms } from '../rooms/Rooms';

/** From the ground of a tunnel to its roof. The rope reaches just that far. */
export const SPAN = 330;

export const floorLevel = (): number => Math.round(UPRIGHT ? Math.min(CLEAR_H - 84, H * 0.56) : H * 0.74);
/** Vex is held about here while running, so there is time to see what comes. */
export const lead = (): number => W * (UPRIGHT ? 0.36 : 0.38);
/** The teeth of the saws that follow. */
export const SAW_LINE = 50;
/** From the way out to the rock where the tunnel ends. */
export const END_WALL = 92;

export type PitKind = 'lava' | 'poison' | 'spikes';

export interface Pit {
  x: number;
  w: number;
  kind: PitKind;
  /** There is something to wait for here, so the saws take it easy. */
  wait?: boolean;
}

/** Everything in the shaft, put aside while Vex is in a tunnel. */
export interface Shelf {
  platforms: Platform[];
  enemies: Enemy[];
  projectiles: Projectile[];
  beams: RailBeam[];
  worldProps: WorldProp[];
  icicles: FallingIcicle[];
  gears: Gear[];
  secrets: SecretWallRoom[];
  lanterns: Lantern[];
  pickups: Pickup[];
  wallDecals: WallSpot[];
  rooms: Rooms;
}

/** What lies at the end. */
export interface Prize {
  x: number;
  /** A thing the story needs, or nothing: then there is a chest. */
  id: string | null;
  taken: boolean;
  /** Seconds since it was taken. */
  t: number;
  /** The step of the story that it finished. */
  step?: string;
}

/** A level that runs sideways through the rock. */
export interface Tunnel {
  scene?: import('./Scene').SceneRun;
  slide?: import('./Slide').Slide;
  street?: import('./Street').Street;
  mason?: import('./Beats').Mason;
  take?: import('./Nova').Take;
  door: Door;
  shelf: Shelf;
  floor: number;
  roof: number;
  roofRock: Platform;
  pits: Pit[];
  /** Up to where it has been built. */
  edge: number;
  /** px the world has moved left. */
  gone: number;
  /** px from the start to the way out. */
  length: number;
  /** Where the saws are: `SAW_LINE` while they hunt, outside the picture when they have given up. */
  saw: number;
  /** Seconds before they come. */
  grace: number;
  prize: Prize;
  exitX: number;
  /** Vex is on the way out alone, after the button. */
  leaving: boolean;
  exitHeld?: boolean;
  rewardChest?: WorldProp;
  /** Vex has reached the last room, and nothing hunts any more. */
  calm: boolean;
  /** px moved in the latest step. */
  slid: number;
}

/** A blink between two places. */
export interface Passage {
  t: number;
  /** Through a door, or over the edge at home and into the shaft. */
  way: 'in' | 'out' | 'dive';
  door: Door | null;
  swapped: boolean;
}

/** The highest Vex can go: the saws in the shaft, or the rock over a tunnel. At home there is only sky. */
export const roofOf = (sim: GameSimulation): number => (sim.home ? -H : sim.side ? sim.side.roof - 24 : CEIL_SPIKE_H);
