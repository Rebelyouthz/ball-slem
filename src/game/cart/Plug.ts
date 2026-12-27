import { bus } from '../../core/EventBus';
import { cam } from '../../rendering/Camera2D';
import { CART_ART } from '../../rendering/world/CartArt';
import { worldArt } from '../../rendering/world/WorldArt';
import { saveStore } from '../../rpg/SaveStore';
import { stepsDone } from '../../rpg/Story';
import { sfx } from '../../audio/AudioEngine';
import type { GameSimulation } from '../GameSimulation';

/** Metres where the Drill Warden has got stuck, a little below its arena, and the chapter before it. */
export const PLUG = { depth: 384, step: 2 } as const;

/** The shaft is full of drilling machine, once. The only way past is the old ore line. */
export const plugged = (sim: GameSimulation): boolean =>
  !saveStore.data.cart && stepsDone() >= PLUG.step && !sim.isDailyRun && !sim.race && !sim.side && !sim.arena && !sim.activeBoss && !sim.wreck && sim.checkpointPhase === 'none';

export function updatePlug(sim: GameSimulation): void {
  if (sim.depth < PLUG.depth - 90 || !plugged(sim)) return;
  // The pictures have half a minute to get here.
  worldArt.fetch(CART_ART);
  if (sim.depth < PLUG.depth || sim.passage || !sim.player.onGround || sim.limb || sim.player.judge > 0 || sim.script.busy) return;
  sfx.sound('rocks', sim.player.x, 0.9);
  cam.addTrauma(0.6);
  bus.emit('cart:called', undefined);
}

export function dropCart(sim: GameSimulation): void {
  if (!sim.cart) return;
  sim.cart = null;
  sfx.loop('loop-cart-slow', 0);
  sfx.loop('loop-cart-fast', 0);
}
