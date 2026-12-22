import { SlimeActor } from '../rendering/SlimeActor';
import { drawPortrait } from '../rendering/world/CreatureArt';
import { saveStore } from '../rpg/SaveStore';
import type { SlimeClassId } from '../rpg/catalog/Species';
import { slimeware } from '../slimeware/SlimewareSystem';
import type { EnemyType } from '../world/Entities';

/** Pictures of creatures and of Vex for the menus, drawn by the same code as in the shaft. */
const cache = new Map<string, string>();
const SIZE = 192;

/** Trimmed to what is drawn, so a small bat and a wide boss fill their frame equally. */
function creature(key: string, who: EnemyType | number): string {
  const known = cache.get(key);
  if (known !== undefined) return known;
  const room = SIZE * 2.5;
  const src = document.createElement('canvas');
  src.width = src.height = room;
  const s = src.getContext('2d', { willReadFrequently: true })!;
  s.imageSmoothingQuality = 'high';
  s.translate(room / 2, room / 2);
  const k = typeof who === 'number' ? 1.9 : 3.6;
  s.scale(k, k);
  // Not kept while the picture is still on its way.
  if (!drawPortrait(s, who)) return '';
  const px = s.getImageData(0, 0, room, room).data;
  let x0 = room, y0 = room, x1 = 0, y1 = 0;
  for (let y = 0; y < room; y++) {
    for (let x = 0; x < room; x++) {
      if (px[(y * room + x) * 4 + 3] < 24) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  const w = Math.max(1, x1 - x0 + 1);
  const h = Math.max(1, y1 - y0 + 1);
  const fit = Math.min(SIZE / w, SIZE / h) * 0.94;
  const out = document.createElement('canvas');
  out.width = out.height = SIZE;
  const g = out.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, x0, y0, w, h, (SIZE - w * fit) / 2, (SIZE - h * fit) / 2, w * fit, h * fit);
  const url = out.toDataURL();
  cache.set(key, url);
  return url;
}

export function enemyPortrait(type: EnemyType): string {
  return creature(type, type);
}

export function bossPortrait(tier: number): string {
  return creature(`boss${tier}`, tier % 6);
}

function drawVex(key: string, species?: SlimeClassId): string {
  const known = cache.get(key);
  if (known) return known;
  const actor = new SlimeActor();
  actor.sync();
  if (species) actor.state.species = species;
  actor.update(1 / 60);
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  actor.draw(c.getContext('2d')!, SIZE / 2, SIZE * 0.84, SIZE / 64);
  const url = c.toDataURL();
  cache.set(key, url);
  return url;
}

/** Vex as they look right now, for the radio and the report. */
export function vexPortrait(): string {
  return drawVex(`vex:${saveStore.data.selectedClass}:${Object.values(slimeware.equipped).join()}`);
}

export function speciesPortrait(id: SlimeClassId): string {
  return drawVex(`species:${id}`, id);
}
