import { SHEET_DENSITY, sprites } from '../rendering/AssetFactory';
import { SlimeActor } from '../rendering/SlimeActor';
import { saveStore, SlimeClassId } from '../rpg/Progression';
import { slimeware } from '../slimeware/SlimewareSystem';
import type { EnemyType } from '../world/ChunkGenerator';

/** Portraits for the archive and the boss bar, cut from the same sprite sheets the game draws. */
const cache = new Map<string, string>();
const SIZE = 192;

function cut(key: string, sheet: { canvas: HTMLCanvasElement; fw: number; fh: number } | undefined, col: number, row: number): string {
  const known = cache.get(key);
  if (known !== undefined) return known;
  if (!sheet) return '';
  // Trim to what is drawn, so a small bat and a wide boss fill their frame equally.
  const fw = sheet.fw * SHEET_DENSITY;
  const fh = sheet.fh * SHEET_DENSITY;
  const src = document.createElement('canvas');
  src.width = fw;
  src.height = fh;
  const s = src.getContext('2d', { willReadFrequently: true })!;
  s.drawImage(sheet.canvas, col * fw, row * fh, fw, fh, 0, 0, fw, fh);
  const px = s.getImageData(0, 0, fw, fh).data;
  let x0 = fw, y0 = fh, x1 = 0, y1 = 0;
  for (let y = 0; y < fh; y++) {
    for (let x = 0; x < fw; x++) {
      if (px[(y * fw + x) * 4 + 3] < 24) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  const w = Math.max(1, x1 - x0 + 1);
  const h = Math.max(1, y1 - y0 + 1);
  const k = Math.min(SIZE / w, SIZE / h) * 0.94;
  const out = document.createElement('canvas');
  out.width = SIZE;
  out.height = SIZE;
  const g = out.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, x0, y0, w, h, (SIZE - w * k) / 2, (SIZE - h * k) / 2, w * k, h * k);
  const url = out.toDataURL();
  cache.set(key, url);
  return url;
}

export function enemyPortrait(type: EnemyType): string {
  return cut(type, sprites.sheets[type], 1, 0);
}

export function bossPortrait(tier: number): string {
  const sheet = sprites.sheets.boss;
  return cut(`boss${tier}`, sheet, 2, sheet ? tier % sheet.rows : 0);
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
