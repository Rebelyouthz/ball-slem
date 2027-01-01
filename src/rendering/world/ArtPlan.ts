import { ZONES } from '../../core/Constants';
import { plugged, PLUG } from '../../game/cart/Plug';
import type { GameSimulation } from '../../game/GameSimulation';
import { needsPrologue } from '../../rpg/Mastery';
import { saveStore } from '../../rpg/SaveStore';
import { CART_ART } from './CartArt';
import { DECK_ART } from './PlatformArt';
import { WALL_ART } from './ShaftArt';
import { SECOND, ZONE_PICTURES } from './Backdrop';
import { CHESTS, PLACES, worldArt } from './WorldArt';

/** Metres ahead of Vex that are fetched, painted walls and all. Half a minute at least. */
const AHEAD = 170;
const zonePictures = (i: number): string[] => [ZONE_PICTURES[i], ...(i < SECOND.count ? [ZONE_PICTURES[SECOND.first + i]] : i === 8 ? ['zone-root2', 'zone-vault', 'zone-vault2'] : ['zone-well', 'zone-well2', 'zone-heart2']), WALL_ART[i], DECK_ART[i]].filter(Boolean);

/** Somebody who pays for every megabyte only gets what is needed next. */
const thrifty = (): boolean => {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!c?.saveData || c?.effectiveType === '2g' || c?.effectiveType === 'slow-2g' || c?.effectiveType === '3g';
};

/** What this player sees first comes first. The start screen needs nothing at all from here. */
export function planArt(): void {
  const d = saveStore.data;
  const start = needsPrologue() ? [PLACES.slide, PLACES.home] : [PLACES.home];
  worldArt.queue([...start.flat(), ...zonePictures(0), ...PLACES.dive]);
  if (thrifty()) return;
  const deep = ZONES.filter((z) => z.min <= d.bestDepth + AHEAD).length;
  for (let i = 1; i < Math.max(2, deep); i++) worldArt.queue(zonePictures(i));
  worldArt.queue([...CHESTS, ...PLACES.bosses, ...PLACES.halls, ...PLACES.poses, ...PLACES.school]);
}

/** Called now and then during a dive: the next zone, the ore line and whatever else is coming up. */
export function followArt(sim: GameSimulation): void {
  if (sim.side?.slide) worldArt.fetch(PLACES.slide);
  if (sim.school) worldArt.fetch(PLACES.school);
  if (sim.home) worldArt.fetch(PLACES.home);
  if (sim.mode !== 'playing') return;
  if (!sim.home && !sim.school && !sim.side) {
    worldArt.fetch(zonePictures(sim.zoneIdx));
    const next = sim.zoneIdx + 1;
    if (ZONES[next] && sim.depth > ZONES[next].min - AHEAD) worldArt.fetch(zonePictures(next));
    if (sim.depth > 900) worldArt.fetch(PLACES.street);
  }
  if (sim.depth > PLUG.depth - 130 && sim.depth < PLUG.depth + 40 && plugged(sim)) worldArt.fetch(CART_ART);
}
