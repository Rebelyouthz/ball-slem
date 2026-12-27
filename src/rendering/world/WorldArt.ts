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

/** Path of a rounded rectangle. */
export function rrect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

/** Small word plate floating over something. */
export function drawSign(ctx: CanvasRenderingContext2D, text: string, color: string, x: number, y: number, size = 17): void {
  ctx.font = `800 ${size}px ${WORLD_FONT}`;
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(4,8,11,0.88)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/** Pictures the shaft needs besides those in the `world` folder. */
const SHARED = [
  'cur_gems', 'cur_gold', 'cur_key', 'cur_shards', 'cur_plasma', 'shop_heal', 'tab_genetics',
  'chest_wood', 'chest_gold', 'chest_cyber', 'chest_mythic',
  'chest_wood_open', 'chest_gold_open', 'chest_cyber_open', 'chest_mythic_open',
  'chest_lunch', 'chest_lunch_open', 'chest_tools', 'chest_tools_open', 'chest_mail', 'chest_mail_open', 'chest_pig', 'chest_pig_open', 'chest_organ', 'chest_organ_open', 'chest_clam', 'chest_clam_open', 'chest_hive', 'chest_hive_open', 'chest_safe', 'chest_safe_open', 'chest_clock', 'chest_clock_open', 'chest_fridge', 'chest_fridge_open', 'chest_bell', 'chest_bell_open', 'chest_ribs', 'chest_ribs_open', 'chest_hand', 'chest_hand_open', 'chest_teeth', 'chest_teeth_open',
  'film_foot', 'film_foot2', 'film_arm', 'wpn_pistol',
  'pk_clinic', 'pk_forge', 'pk_genelab', 'pk_mast', 'pk_refinery', 'pk_pods', 'pk_vault',
] as const;

const WORLD = [
  'pl_mine', 'pl_frost', 'pl_acid', 'pl_magma', 'pl_crystal', 'pl_moving', 'pl_crumble', 'pl_ice', 'pl_tipping',
  'pl_bounce', 'pl_rail', 'pl_lava', 'pl_poison', 'pl_bridge', 'pl_crusher',
  'wl_mine', 'wl_frost', 'wl_acid', 'wl_magma', 'wl_crystal',
  'saw_blade', 'spike', 'pr_tnt', 'pr_crate', 'pr_crystal', 'pr_vent', 'pr_autodoc', 'pr_altar', 'pr_lantern', 'pk_shield', 'pk_chrono',
  'en_bat', 'en_bat_wing', 'en_spore', 'en_drone', 'en_leech', 'en_prism', 'en_turret', 'en_mimic', 'en_spider', 'en_mech', 'en_beetle', 'en_crawler',
  'hz_icicle', 'bx_0', 'bx_1', 'bx_2', 'bx_3', 'bx_3_arm', 'bx_4', 'bx_4_wing', 'bx_5', 'bx_5_arm',
  'dv_weight', 'dv_icicle', 'dv_barrel', 'dv_vent', 'dv_mirror', 'dv_coil', 'sr_door', 'sr_rune', 'sh_keeper', 'sh_stand',
  'gear', 'sd_door', 'sd_hook', 'sd_tube', 'zone-tunnel', 'zone-surface', 'zone-gym', 'zone-slide', 'zone-street',
  'rb_shelf', 'rb_jar', 'rb_radio', 'rb_crawler', 'rb_cart', 'rb_frame', 'rb_lift', 'rb_pipe', 'rb_box', 'rb_door', 'rb_saw', 'rb_lamp', 'rb_chair', 'rb_boots', 'rb_photo', 'rb_swing', 'rb_brow',
  'hs_clinic', 'hs_forge', 'hs_genelab', 'hs_pods', 'hs_radio', 'hs_refinery', 'hs_vault', 'hs_tower', 'hs_lift',
  'nb_one', 'nb_kaelen', 'nb_ripper', 'nb_smith', 'nb_radio', 'nb_engineer',
  'st_key', 'st_hammer', 'st_crystal', 'st_valve', 'st_pod', 'st_seal', 'st_code', 'st_remains', 'st_memory',
  'en_gripen', 'gr_pod', 'en_puff', 'en_jelly', 'en_thorn', 'pl_glow', 'pl_city', 'pl_root', 'pl_heart', 'pl_moss', 'wl_glow', 'wl_city', 'wl_root', 'wl_heart', 'st_seed', 'st_song', 'st_heart',
  'sl_eye', 'sl_eye_string', 'sl_eye_red', 'sl_eye_wink', 'sl_eye_crack', 'sl_eye_hang', 'sl_hand', 'sl_fist', 'sl_thumb', 'sl_point', 'sl_crawl', 'sl_wave', 'sl_teeth', 'sl_teeth_open', 'sl_tongue', 'sl_brows', 'sl_blob', 'sl_blob_tail', 'sl_drop', 'sl_heart', 'sl_spl_1', 'sl_spl_2', 'sl_spl_hole', 'sl_spl_fan', 'sl_spl_hand', 'sl_spl_body', 'sl_spl_pool', 'sl_spl_run',
  'pl_arena0', 'pl_arena1', 'pl_arena2', 'pl_arena3', 'pl_arena4', 'pl_arena5',
] as const;

export type WorldPicture = `mc_${string}` | `mb_${string}` | `mo_${string}` | `mf_${string}` | (typeof WORLD)[number] | (typeof SHARED)[number] | `zone-${string}`;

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
    this.fetch([...WORLD, ...SHARED, ...zones]);
  }

  private asked = new Set<string>();
  /** Pictures that only one part of the game needs. Asking twice costs nothing. */
  fetch(ids: readonly string[]): void {
    for (const id of ids) {
      if (this.asked.has(id)) continue;
      this.asked.add(id);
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
        .catch(() => {
          this.asked.delete(id);
          console.warn(`[art] ${id} could not be loaded`);
        });
    }
  }

  /** The scene changed resolution: everything baked has to be made again at the new size. */
  setScale(scale: number): void {
    if (BAKE === scale) return;
    BAKE = scale;
    this.stamps.clear();
    this.revision++;
  }

  /** The stage changed shape: whatever was baked to its width has to be made again. */
  rebake(): void {
    this.revision++;
  }

  image(id: WorldPicture): HTMLImageElement | undefined {
    return this.images.get(id);
  }

  /** The picture fitted inside `size` world units, washed over with `tint` if there is one. */
  stamp(id: WorldPicture, size: number, tint = ''): HTMLCanvasElement | undefined {
    const key = `${id}@${size}${tint}`;
    const known = this.stamps.get(key);
    if (known) return known;
    const img = this.images.get(id);
    if (!img) return undefined;
    const k = (size * BAKE) / Math.max(img.width, img.height);
    const [c, g] = makeCanvas(img.width * k, img.height * k);
    g.drawImage(img, 0, 0, c.width, c.height);
    if (tint) {
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = tint;
      g.fillRect(0, 0, c.width, c.height);
    }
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
