import { SHAFT_L, SHAFT_R, SHAFT_W } from '../../core/Constants';
import type { Platform } from '../../world/Entities';

/** Stands in for the outpost bridge, which is not in the list of platforms. */
export const BRIDGE_DECK: Platform = {
  type: 'bridge',
  x: SHAFT_L,
  y: 0,
  w: SHAFT_W,
  h: 28,
  vx: 0,
  railMin: SHAFT_L,
  railMax: SHAFT_R,
  angle: 0,
  angVel: 0,
  crumbleTimer: 0,
  crumbling: false,
  broken: false,
  bounceSquish: 0,
  spots: [],
  icicles: [],
};

/** The shaft has a new width, and the bridge always reaches from wall to wall. */
export function fitDeck(): void {
  BRIDGE_DECK.x = BRIDGE_DECK.railMin = SHAFT_L;
  BRIDGE_DECK.railMax = SHAFT_R;
  BRIDGE_DECK.w = SHAFT_W;
}
