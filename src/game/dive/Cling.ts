import { sfx } from '../../audio/AudioEngine';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import { tilts } from '../../world/Ground';
import type { Platform } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { roofOf } from '../side/Tunnel';
import { feel, impulseSquish } from './Moves';

/** How long Vex can hold on under a ledge while the button is held. */
export const HOLD = 0.85;
/** The hands meet the rock this far before the body would, so Vex hangs a little squashed below them. */
const ARMS = 0.7;
const CRAWL = 165;
/** The shortest touch, in seconds: enough to be seen. */
const TOUCH = 0.07;
/** Closer to the saws than this nobody stops. */
const ROOM = 96;

const underside = (pl: Platform, x: number): number => pl.y + pl.h + (tilts(pl) ? Math.tan(pl.angle) * (x - pl.x - pl.w / 2) : 0);

/**
 * An ordinary hop that meets the underside of a ledge: Vex takes it with the hands, and hangs on for a
 * moment if the jump button is held. Whatever throws harder than a hop goes through and over the edge.
 */
export function meetCeiling(sim: GameSimulation, prevY: number): void {
  const p = sim.player;
  if (!p.hop || p.vy >= 0) return;
  for (const pl of sim.platforms) {
    if (pl.broken || pl.slack || pl.type === 'arena' || pl.rock === 'floor') continue;
    if (p.x < pl.x - p.r * 0.5 || p.x > pl.x + pl.w + p.r * 0.5) continue;
    const stop = underside(pl, p.x) + p.r * ARMS;
    if (prevY < stop - 2 || p.y >= stop || stop - p.r < roofOf(sim) + ROOM) continue;
    // Just past the corner Vex slips by.
    if (p.x < pl.x + 4 || p.x > pl.x + pl.w - 4) {
      p.x += p.x < pl.x + pl.w / 2 ? -2.4 : 2.4;
      continue;
    }
    const hard = Math.min(1, -p.vy / 560);
    p.y = stop;
    p.vy = 0;
    p.hop = false;
    p.drop = 0;
    p.clingTo = pl;
    p.cling = input.isHeld('jump') ? HOLD : TOUCH;
    impulseSquish(sim, 1.16 + hard * 0.3, 0.84 - hard * 0.26);
    feel(sim, 'strain', 0.35);
    sfx.playSquish(1.25, 0.1 + hard * 0.12, p.x);
    cam.kickDir(0, -4 * hard);
    input.rumble(0.1 + hard * 0.15, 0.2, 50);
    fx.spawnParticles(p.x, pl.y + pl.h + 2, 7 + Math.round(hard * 6), '#94a3b8', 90, 2.8, 520, false, Math.PI / 2, 2.4);
    if (pl.type === 'crumble') pl.crumbling = true;
    // Whatever stands right above gets the knock.
    for (const e of sim.enemies) {
      if (e.dead || e.plat !== pl || Math.abs(e.x - p.x) > e.r + 34) continue;
      e.flippedTimer = 3.2;
      e.vy = -190;
      fx.spawnText(e.x, e.y - 26, tr`Underifrån`, '#38e8ff', 14);
    }
    return;
  }
}

/** Hanging under a ledge: hand over hand to the side, until the button or the strength lets go. */
export function hold(sim: GameSimulation, dt: number, push: number): void {
  const p = sim.player;
  if (p.cling <= 0) return;
  const pl = p.clingTo;
  p.cling -= dt;
  if (!pl || pl.broken || p.onGround || p.grappleActive || p.dashTimer > 0 || p.meteorSlamActive) {
    p.cling = 0;
    return;
  }
  const stop = underside(pl, p.x) + p.r * ARMS;
  const off = p.x < pl.x || p.x > pl.x + pl.w;
  const asked = !input.isHeld('jump') && p.cling > TOUCH && p.cling < HOLD - TOUCH;
  if (off || p.cling <= 0 || stop - p.r < roofOf(sim) + ROOM * 0.7 || asked) {
    p.cling = 0;
    p.vy = 60;
    impulseSquish(sim, 0.8, 1.26);
    return;
  }
  p.y = stop;
  p.vy = 0;
  p.vx = push * CRAWL;
  p.drop = 0;
  if (Math.random() < 14 * dt) fx.spawnParticles(p.x + (Math.random() - 0.5) * p.r, pl.y + pl.h + 2, 1, '#94a3b8', 30, 2.2, 520);
}
