import { sfx } from '../audio/AudioEngine';
import { openWalls, setStage, stageShape } from '../core/Constants';
import { bus } from '../core/EventBus';
import { fx } from '../core/ParticlePool';
import { input } from '../input/InputManager';
import { rpg } from '../rpg/Progression';
import { slimeware } from '../slimeware/SlimewareSystem';
import { reshapeStage } from './dive/Reshape';
import { resetSlime } from './dive/Slime';
import type { GameSimulation } from './GameSimulation';

/** Everything something is made of, as it was. Lists are copied, because the gym empties some of them in place. */
function keep<T extends object>(from: T, skip: readonly string[] = []): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(from)) {
    if (typeof v === 'function' || skip.includes(key)) continue;
    out[key] = Array.isArray(v) ? v.slice() : v instanceof Set ? new Set(v) : v instanceof Map ? new Map(v) : v;
  }
  return out as Partial<T>;
}

/** Puts the whole dive aside, for something else in between. Returns the way back to the very same spot. */
export function suspend(sim: GameSimulation): () => void {
  const inside = !!(sim.home || sim.side);
  const shape = stageShape();
  // Lists in the world are let go by whatever comes in between and not emptied, so they stay the same ones.
  const world: Partial<GameSimulation> = Object.fromEntries(Object.entries(sim).filter(([k, v]) => typeof v !== 'function' && k !== 'player' && k !== 'time'));
  const player = keep(sim.player);
  const hero = keep(rpg);
  const heat = slimeware.overheat;
  const { zone, safeMode, hasBoss } = sfx;
  return () => {
    const now = stageShape() === shape ? null : stageShape();
    if (now) setStage(shape);
    Object.assign(sim, world, { school: null, cart: null });
    Object.assign(sim.player, player);
    Object.assign(rpg, hero);
    slimeware.overheat = heat;
    Object.assign(sfx, { zone, safeMode, hasBoss });
    openWalls(inside);
    sim.tricks.reset();
    sim.hands.clear();
    resetSlime();
    fx.clearAll();
    input.clearPresses();
    const p = sim.player;
    p.vx = 0;
    p.prevX = p.x;
    p.prevY = p.y;
    p.invulnTimer = Math.max(p.invulnTimer, 1.4);
    sim.hitstop = 0;
    // The ceiling has been standing still too, and has forgotten where it was.
    sim.crusherGraceTimer = Math.max(sim.crusherGraceTimer, 2.6);
    if (now) reshapeStage(sim, now);
    bus.emit('hud:dirty', undefined);
  };
}
