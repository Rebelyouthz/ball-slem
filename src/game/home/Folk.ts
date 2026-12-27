import { sfx } from '../../audio/AudioEngine';
import { W } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import type { Speaker } from '../../rpg/catalog/Story';
import { isHome } from '../../rpg/Story';
import type { GameSimulation } from '../GameSimulation';
import type { Home } from './Home';
import { PEOPLE_AT } from './Layout';

export type Act = 'stand' | 'walk' | 'work' | 'laugh' | 'look' | 'stretch' | 'greet';

/** Somebody who lives in Randen, between two talks. */
export interface Villager {
  readonly kind: 'person';
  readonly x: number;
  who: Speaker;
  /** px from where they belong. */
  off: number;
  to: number;
  dir: 1 | -1;
  act: Act;
  /** Seconds into it, and how long it takes. */
  t: number;
  dur: number;
  /** How far the legs have come. Only moves when they do. */
  step: number;
  greeted: boolean;
}

/** As far as anybody goes from their own door. */
const ROAM = 44;
const PACE = 34;
/** What each of them would rather be doing. */
const TASTE: Partial<Record<Speaker, readonly Act[]>> = {
  smith: ['work', 'work', 'walk', 'laugh', 'look'], kaelen: ['look', 'work', 'walk', 'stand', 'look'], ripper: ['look', 'stand', 'walk', 'work'], radio: ['work', 'laugh', 'work', 'walk', 'stretch'], engineer: ['work', 'stretch', 'walk', 'look', 'stand'],
};
const LAST: Record<Act, readonly [number, number]> = { stand: [1.5, 3], walk: [1, 4], work: [3.2, 6], laugh: [1.4, 2.2], look: [2, 3.6], stretch: [2.4, 3], greet: [1.5, 1.5] };

// Rendering, speech and interaction all use this same moving spot, even after refreshHome.
export const gather = (): Villager[] => PEOPLE_AT.map(({ who, x }, i): Villager => ({
  kind: 'person', who,
  get x() { return x + this.off; },
  off: 0, to: 0, dir: 1, act: 'stand', t: 0, dur: 0.6 + i * 0.7, step: 0, greeted: false,
}));

function next(v: Villager): void {
  const list = TASTE[v.who] ?? ['stand', 'walk', 'look'];
  let act = list[Math.floor(Math.random() * list.length)];
  if (act === v.act && act !== 'work') act = 'stand';
  v.act = act;
  v.t = 0;
  const [a, b] = LAST[act];
  v.dur = a + Math.random() * (b - a);
  if (act !== 'walk') return;
  // Never the same place twice, and always a walk worth taking.
  v.to = v.off > 0 ? -12 - Math.random() * (ROAM - 12) : 12 + Math.random() * (ROAM - 12);
  v.dur = Math.abs(v.to - v.off) / PACE;
}

/** Everybody goes about their day, until Vex comes. Then they stop, turn and look, like anybody would. */
export function live(sim: GameSimulation, h: Home, dt: number): void {
  const px = sim.player.x - h.left;
  for (const v of h.folk) {
    if (!isHome(v.who)) continue;
    const x = v.x;
    const near = Math.abs(px - x) < 120;
    const busy = near || h.say?.who === v.who || h.caller === v.who;
    v.t += dt;
    if (busy) {
      if (Math.abs(px - x) > 14) v.dir = px > x ? 1 : -1;
      if (near && !v.greeted) {
        v.greeted = true;
        v.act = 'greet';
        v.t = 0;
        v.dur = LAST.greet[0];
      } else if (v.act === 'walk' || v.t > v.dur) {
        v.act = 'stand';
        v.t = 0;
        v.dur = 1.4;
      }
    } else {
      if (Math.abs(px - x) > 420) v.greeted = false;
      if (v.t > v.dur) next(v);
      if (v.act === 'walk') {
        v.dir = v.to > v.off ? 1 : -1;
        const go = Math.min(Math.abs(v.to - v.off), PACE * dt);
        v.off += go * v.dir;
        v.step += go;
        if (Math.abs(v.to - v.off) < 0.5) v.t = v.dur;
      } else if (v.act === 'look' && v.t > v.dur * 0.55 && v.t - dt <= v.dur * 0.55) v.dir = -v.dir as 1 | -1;
      else if (v.act === 'work' && v.who === 'smith') strike(h, v, x, dt);
    }
  }
}

/** Seconds between two blows. */
export const BLOW = 0.86;
/** Rost has brought something along to hit. */
function strike(h: Home, v: Villager, x: number, dt: number): void {
  const before = Math.floor((v.t - dt) / BLOW + 0.36);
  if (Math.floor(v.t / BLOW + 0.36) === before) return;
  const sx = h.left + x + v.dir * 46;
  if (sx < -60 || sx > W + 60) return;
  sfx.sound('anvil', sx, 0.16, 0.95 + Math.random() * 0.1);
  fx.spawnParticles(sx, h.floor - 30, 9, '#ffb24a', 210, 2.6, 460, false, -Math.PI / 2, 1.9, true);
}
