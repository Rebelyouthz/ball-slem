import type { GameSimulation } from '../../game/GameSimulation';
import type { Platform } from '../../world/Entities';
import { part } from './Parts';
import { drawGlow } from '../GlowSprites';
import { type WorldPicture, worldArt } from './WorldArt';

/** Things somebody left in the mine a hundred years ago: the picture, how wide it stands, and whether it glows. */
const THINGS: readonly (readonly [WorldPicture, number, string?])[] = [
  ['left_lockers', 74], ['left_coffee', 46, '#ff9a4a'], ['left_board', 60], ['left_barrow', 68], ['left_safe', 54], ['left_plant', 50],
  ['left_tub', 66, '#7dff5a'], ['left_boots', 50], ['left_cage', 78], ['left_bench', 78, '#fff0c8'], ['left_bird', 40], ['left_accordion', 46],
  ['left_wheels', 54], ['left_aid', 48], ['left_candles', 40, '#ffb45a'], ['left_dummy', 58],
  // From the deeper places.
  ['left_house', 66, '#ffd76a'],
  ['left_snail', 60],
  ['left_chicken', 58],
  ['left_sledge', 74],
  ['left_barrel', 58],
  ['left_boot', 52, '#9dff5a'],
  ['left_lamp', 46, '#ffd76a'],
  ['left_doll', 62],
  ['left_shoe', 50, '#ff8a3c'],
  ['left_teapot', 56],
  ['left_ball', 48, '#c79bff'],
  ['left_dancer', 54],
  ['left_cables', 60],
  ['left_shredder', 58],
  ['left_cradle', 68],
  ['left_nest', 62, '#ffd76a'],
  ['left_bones', 40],
  ['left_piano', 70],
  ['left_desk', 70],
  ['left_bear', 50, '#ffe9b0'],
  ['left_scale', 56],
  ['left_fish', 64],
  ['left_rocker', 58],
  ['left_coat', 48],
  ['left_vending', 56],
  ['left_cannon', 74],
  ['left_clock', 50],
  ['left_letters', 58],
  ['left_chess', 72],
  ['left_sewing', 64],
  ['left_plates', 58],
  ['left_trophy', 60],
  // Signs. They hang on the wall behind.
  ['sign_slime', 62],
  ['sign_hand', 62],
  ['sign_press', 62],
  ['sign_skull', 62],
  ['sign_floor', 62],
  ['sign_down', 62],
  ['sign_hat', 62],
  ['sign_toilet', 62],
  ['sign_coffee', 62],
  ['sign_beetle', 62],
  ['sign_umbrella', 62],
  ['sign_clock', 62],
  ['sign_fire', 62],
  ['sign_ladder', 62],
  ['sign_mother', 62],
  ['sign_exit', 62],
];
const SIGNS = 16;
interface Left { thing: number; x: number; turned: boolean }
/** One platform in four has something on it. It is never in the way, so the simulation knows nothing about it. */
const SHARE = 0.32;
const stands = new WeakMap<Platform, Left | null>();
const bag: number[] = [];

/** Every thing comes once before any of them comes again. */
function next(): number {
  if (!bag.length) {
    for (let i = 0; i < THINGS.length; i++) bag.push(i);
    for (let i = bag.length - 1; i > 0; i--) {
      const k = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[k]] = [bag[k], bag[i]];
    }
  }
  return bag.pop()!;
}

function furnish(sim: GameSimulation, pl: Platform): Left | null {
  if (sim.home || sim.school || sim.side || sim.arena || sim.race || sim.fall) return null;
  if (pl.type !== 'normal' || pl.rock || pl.vx || pl.angle || pl.w < 200 || Math.random() > SHARE) return null;
  const right = Math.random() < 0.5;
  const x = right ? pl.w - 48 : 48;
  if (sim.worldProps.some((p) => Math.abs(p.x - pl.x - x) < 66 && Math.abs(p.y - pl.y) < 90)) return null;
  return { thing: next(), x, turned: !right && Math.random() < 0.5 };
}

/** Behind everything that lives, and a little darker, so that nobody tries to pick it up. */
export function leftBehind(ctx: CanvasRenderingContext2D, sim: GameSimulation, pl: Platform, time: number): void {
  let left = stands.get(pl);
  if (left === undefined) stands.set(pl, (left = furnish(sim, pl)));
  if (!left || pl.angle || pl.crumbling) return;
  const [id, w, light] = THINGS[left.thing], img = worldArt.image(id);
  if (!img) return;
  const h = (w * img.height) / img.width, x = pl.x + left.x;
  if (light) drawGlow(ctx, light, x, pl.y - h * 0.6, w * 0.8, 0.2 + Math.sin(time * 5 + left.x + pl.w) * 0.05);
  ctx.save();
  const hangs = left.thing >= THINGS.length - SIGNS;
  ctx.translate(x, pl.y + 2 - (hangs ? 46 : 0));
  if (hangs) ctx.rotate(((left.thing % 5) - 2) * 0.035);
  if (left.turned && !hangs) ctx.scale(-1, 1);
  ctx.globalAlpha = hangs ? 0.6 : 0.72;
  part(ctx, id, Math.max(w, h), 0.5, 1);
  ctx.restore();
}
