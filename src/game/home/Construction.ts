import { saveStore } from '../../rpg/SaveStore';
import type { BuildingId } from '../../rpg/Settlement';
import type { House } from './Layout';

/** The purchase is saved immediately. Only the time taken to install it is transient. */
export interface Build {
  id: BuildingId;
  tier: number;
  from: number;
  to: number;
  t: number;
  duration: number;
}

export const SEALED = 0.9;
export const CONNECTED = .95;

/** A part is commissioned whole. A deposit that stops in the middle of a lift
 * must not start lowering a slab that will vanish at the end of the animation. */
export function liftProgress(p: number, work: Build | null, start: number, stop: number): number {
  if (p >= stop) return 1;
  if (!work || work.to < stop || work.t >= work.duration) return 0;
  const pickup = Math.max(start, work.from);
  return p > pickup ? (p - pickup) / (stop - pickup) : 0;
}

/** Sample from the build clock so the house replay and live plot settle alike.
 * Heavy loads stretch the line and kick the block down as their weight transfers.
 * Only the small seat bounce reaches the slab itself. */
export function hoistPose(k: number, side: number, width = 120, height = 90) {
  const fall = Math.min(1, k / .82);
  const remaining = 1 - fall * fall * (3 - 2 * fall);
  const settle = Math.max(0, (k - .82) / .18);
  const load = Math.min(1, Math.sqrt(width * height) / 190);
  const bounce = Math.abs(Math.sin(2 * Math.PI * settle)) * (1 - settle) ** 2;
  const lift = 112 * remaining + (5.8 - 3.2 * load) * bounce;
  const roll = remaining * (.094 - .046 * load) * Math.sin(k * 8 + side);
  // A bottom corner cannot sink into its seat as the slab swings.
  const clearance = lift + Math.abs(Math.sin(roll)) * width / 2;
  const unload = Math.min(1, settle * 3);
  const slack = unload * (6 + load * 8 + bounce * 8);
  return {
    lift: clearance,
    drift: side * remaining * 42,
    roll,
    contact: 1 / (1 + clearance / 16),
    slack,
    blockDrop: 5 * load * (1 - unload) + slack,
    release: Math.max(0, (settle - .5) * 2) ** 2,
    recoil: bounce * (1 + 3 * load),
  };
}

// Keep the final lift and commissioning for the last payment.
const PARTIAL = .88;
const constructionShare = (value: number) => value * PARTIAL;

export function paidPercent(work: Build): number {
  const start = work.from / PARTIAL;
  const goal = work.to === 1 ? 1 : work.to / PARTIAL;
  if (work.t >= work.duration && work.to === 1) return 100;
  return Math.min(99, Math.round(100 * (start + (goal - start) * Math.min(1, work.t / work.duration))));
}

export function project(id: BuildingId, from: number, complete: boolean): Build {
  const tier = saveStore.getBuildingLevel(id) + (complete ? 0 : 1);
  from = constructionShare(from);
  const to = complete ? 1 : constructionShare(saveStore.getBuildingDone(id));
  const duration = 0.55 + (to - from) * (tier === 1 ? 4.65 : 2.45);
  return { id, tier, from, to, duration, t: 0 };
}

export function progress(work: Build): number {
  return work.t >= work.duration ? work.to : work.from + (work.to - work.from) * (work.t / work.duration);
}

export function installed(id: BuildingId, tier: number, work: Build | null): number {
  if (work?.id === id && work.tier === tier) return progress(work);
  const level = saveStore.getBuildingLevel(id);
  return level >= tier ? 1 : level + 1 === tier ? constructionShare(saveStore.getBuildingDone(id)) : 0;
}

/** Never leave a roof in midair on a partly paid plot. */
export function hasRoof(id: BuildingId, work: Build | null): boolean {
  return saveStore.getBuildingLevel(id) > 0 && installed(id, 1, work) >= SEALED;
}

export function signHeight(o: House, work: Build | null): number {
  const height = o.size * 0.9;
  return 142 + (height - 142) * Math.min(1, installed(o.id, 1, work) * 2.6);
}

export function power(id: BuildingId, work: Build | null): number {
  if (!saveStore.getBuildingLevel(id)) return 0;
  const phase = work?.id === id ? work : null;
  if (!phase || phase.to !== 1) return saveStore.getBuildingLevel(id);
  const start = phase.tier === 1 ? CONNECTED : SEALED;
  return phase.tier - 1 + Math.max(0, (progress(phase) - start) / (1 - start));
}
