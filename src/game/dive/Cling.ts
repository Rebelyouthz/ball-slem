import { can } from '../../rpg/Mastery';
import { ARMS, HOLD, KNOCK_RANGE, PALM, TOUCH } from '../CeilingRules';
export { HOLD } from '../CeilingRules';
import { awardStunt } from './Stunts';
import { sfx } from '../../audio/AudioEngine';
import { sheetOffset, sheetX, sheetY, slime } from '../../core/SlimeDrops';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import { tilts } from '../../world/Ground';
import type { Platform } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { saveStore } from '../../rpg/SaveStore';
import { roofOf } from '../side/Tunnel';
import { feel, impulseSquish } from './Moves';

const CRAWL = 165;
/** Closer to the saws than this nobody stops. */
const ROOM = 96;

/** Seconds he can hang. Only what has been found counts: nobody is given palms for free. */
const palms = (sim: GameSimulation): boolean => !!saveStore.data.limbs && can(sim, 'palms');
const strength = (sim: GameSimulation): number => HOLD * (palms(sim) ? PALM.hold : 1);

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
    p.cling = input.isHeld('jump') ? strength(sim) : TOUCH;
    impulseSquish(sim, 1.16 + hard * 0.3, 0.84 - hard * 0.26);
    feel(sim, 'strain', 0.35);
    sfx.playStick(p.x);
    cam.kickDir(0, -4 * hard);
    input.rumble(0.1 + hard * 0.15, 0.2, 50);
    const contact = sheetOffset(pl, p.x, pl.h);
    fx.spawnParticles(p.x, sheetY(pl, contact, pl.h) + 2, 7 + Math.round(hard * 6), '#94a3b8', 90, 2.8, 520, false, Math.PI / 2, 2.4);
    // A flat fan leaves each side of the crown along the wetted underside.
    const sn = Math.sin(pl.angle), cs = Math.cos(pl.angle);
    for (const dir of [-1, 1]) {
      const rx = contact + dir * p.r;
      if (rx < 0 || rx > pl.w) continue;
      const along = dir * (65 + hard * 110);
      const vx = (pl.surfaceVx ?? 0) + p.vx * .22;
      const x = sheetX(pl, rx, pl.h + 3), y = sheetY(pl, rx, pl.h + 3);
      const head = slime.spawn(x, y, vx + along * cs - 50 * sn, along * sn + 50 * cs, 2.4 + hard * 1.4);
      slime.spawn(x, y, vx + along * cs * .54 - 22 * sn, along * sn * .54 + 22 * cs, 1.7, head);
    }
    if (pl.type === 'crumble') pl.crumbling = true;
    // One complaint per impact, even on a crowded ledge. Refreshing a stun does not count.
    let knocked = false;
    for (const e of sim.enemies) {
      if (e.dead || e.plat !== pl || Math.abs(e.x - p.x) > e.r + KNOCK_RANGE) continue;
      if (e.flippedTimer <= 0 && !e.isHoloDummy && !e.hijacked && !e.latched) {
        e.knock = { at: sim.time, dir: Math.sign(e.x - p.x) || p.facing };
        knocked = true;
      }
      e.flippedTimer = 3.2;
      e.vy = -190;
    }
    if (knocked) {
      const badge = awardStunt(sim, 'knock', p.x, pl.y);
      fx.spawnText(p.x, pl.y - 84, badge?.name ?? tr`Underifrån`, badge?.color ?? '#38e8ff', 16);
      sfx.playArmorClang(p.x);
      feel(sim, 'smug', .44);
    }
    return;
  }
}

/** Hanging under a ledge: hand over hand to the side, until the button or the strength lets go. */
export function hold(sim: GameSimulation, dt: number, push: number): void {
  const p = sim.player;
  if (p.ambush > 0) p.ambush = p.onGround ? 0 : p.ambush - dt;
  if (p.cling <= 0) return;
  const pl = p.clingTo;
  p.cling -= dt;
  if (!pl || pl.broken || p.onGround || p.grappleActive || p.dashTimer > 0 || p.meteorSlamActive) {
    p.cling = 0;
    return;
  }
  const stop = underside(pl, p.x) + p.r * ARMS;
  const off = p.x < pl.x || p.x > pl.x + pl.w;
  const asked = !input.isHeld('jump') && p.cling > TOUCH && p.cling < strength(sim) - TOUCH;
  if (off || p.cling <= 0 || stop - p.r < roofOf(sim) + ROOM * 0.7 || asked) {
    p.cling = 0;
    const quiet = palms(sim) && !off;
    // Let go without a sound, right over somebody.
    if (quiet) p.ambush = PALM.seconds;
    if (!quiet) sfx.playTear(p.x);
    p.vy = 60;
    impulseSquish(sim, 0.8, 1.26);
    return;
  }
  p.y = stop;
  p.vy = 0;
  p.vx = push * CRAWL * (palms(sim) ? PALM.crawl : 1);
  p.drop = 0;
  if (Math.random() < 14 * dt) {
    const x = p.x + (Math.random() - .5) * p.r;
    fx.spawnParticles(x, sheetY(pl, sheetOffset(pl, x, pl.h), pl.h) + 2, 1, '#94a3b8', 30, 2.2, 520);
  }
}
