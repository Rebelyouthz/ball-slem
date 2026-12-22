import { artUrl } from '../../assets/artFiles';

/**
 * Pixels per world unit in baked bitmaps. Follows the resolution of the scene, so a frame copies
 * pixels one to one instead of scaling them.
 */
export let BAKE = 1;

/** Condensed display face used for every word that is part of the world. */
export const WORLD_FONT = "'Big Shoulders Variable', 'Arial Narrow', sans-serif";

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  return [c, g];
}

/** Pictures the shaft needs besides those in the `world` folder. */
const SHARED = [
  'cur_gems', 'cur_gold', 'cur_key', 'cur_shards', 'cur_plasma', 'shop_heal', 'tab_genetics',
  'chest_wood', 'chest_gold', 'chest_cyber', 'chest_mythic',
  'chest_wood_open', 'chest_gold_open', 'chest_cyber_open', 'chest_mythic_open',
] as const;

const WORLD = [
  'pl_mine', 'pl_frost', 'pl_acid', 'pl_magma', 'pl_crystal', 'pl_moving', 'pl_crumble', 'pl_ice', 'pl_tipping',
  'pl_bounce', 'pl_rail', 'pl_lava', 'pl_poison', 'pl_bridge', 'pl_crusher',
  'wl_mine', 'wl_frost', 'wl_acid', 'wl_magma', 'wl_crystal',
  'saw_blade', 'spike', 'pr_tnt', 'pr_crate', 'pr_crystal', 'pr_vent', 'pr_autodoc', 'pr_altar', 'pr_lantern', 'pk_shield', 'pk_chrono',
] as const;

export type WorldPicture = (typeof WORLD)[number] | (typeof SHARED)[number] | `zone-${string}`;

/**
 * Loads the painted sprites and hands out copies scaled to the size they are drawn at. Drawing a
 * large picture small every frame shimmers and costs fill rate; a copy at the right size does not.
 */
class WorldArt {
  private images = new Map<string, HTMLImageElement>();
  private stamps = new Map<string, HTMLCanvasElement>();
  /** Goes up whenever a picture arrives, so baked sprites know when to redo themselves. */
  revision = 0;

  load(zones: readonly string[]): void {
    for (const id of [...WORLD, ...SHARED, ...zones]) {
      const url = artUrl(id);
      if (!url) continue;
      const img = new Image();
      img.src = url;
      img
        .decode()
        .then(() => {
          this.images.set(id, img);
          this.revision++;
        })
        .catch(() => console.warn(`[art] ${id} could not be loaded`));
    }
  }

  /** The scene changed resolution: everything baked has to be made again at the new size. */
  setScale(scale: number): void {
    if (BAKE === scale) return;
    BAKE = scale;
    this.stamps.clear();
    this.revision++;
  }

  image(id: WorldPicture): HTMLImageElement | undefined {
    return this.images.get(id);
  }

  /** The picture fitted inside `size` world units. */
  stamp(id: WorldPicture, size: number): HTMLCanvasElement | undefined {
    const key = `${id}@${size}`;
    const known = this.stamps.get(key);
    if (known) return known;
    const img = this.images.get(id);
    if (!img) return undefined;
    const k = (size * BAKE) / Math.max(img.width, img.height);
    const [c, g] = makeCanvas(img.width * k, img.height * k);
    g.drawImage(img, 0, 0, c.width, c.height);
    this.stamps.set(key, c);
    return c;
  }
}

export const worldArt = new WorldArt();

/** Draws a stamp centred on a point. Returns false while the picture is still loading. */
export function drawStamp(ctx: CanvasRenderingContext2D, id: WorldPicture, size: number, x: number, y: number): boolean {
  const s = worldArt.stamp(id, size);
  if (!s) return false;
  const w = s.width / BAKE;
  const h = s.height / BAKE;
  ctx.drawImage(s, x - w / 2, y - h / 2, w, h);
  return true;
}

/** Same, but `y` is where the picture stands. */
export function drawStanding(ctx: CanvasRenderingContext2D, id: WorldPicture, size: number, x: number, y: number): boolean {
  const s = worldArt.stamp(id, size);
  if (!s) return false;
  const w = s.width / BAKE;
  const h = s.height / BAKE;
  ctx.drawImage(s, x - w / 2, y - h, w, h);
  return true;
}
