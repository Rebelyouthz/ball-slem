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

/** Pictures the menus have too. */
const SHARED = [
  'cur_gems', 'cur_gold', 'cur_key', 'cur_shards', 'cur_plasma', 'shop_heal', 'tab_genetics', 'film_foot', 'film_foot2', 'film_arm', 'wpn_pistol', 'wpn_harpoon', 'wpn_snot', 'mod_trombone', 'mod_fork', 'mod_both', 'mod_screw', 'mod_frost', 'mod_spark', 'mod_egg', 'mod_cash', 'mod_board', 'mod_chute', 'mod_club', 'mod_third', 'mod_dot', 'mod_scope', 'mod_xray', 'mod_angle', 'mod_skull', 'mod_breath', 'mod_squint', 'mod_eye', 'mod_drum', 'mod_quick', 'mod_wing', 'mod_vine', 'mod_last', 'mod_heart', 'mod_spare', 'mod_bucket', 'mod_rabbit', 'mod_mini', 'mod_bell', 'mod_tag', 'mod_price', 'mod_globe', 'mod_milk', 'mod_urn', 'sp_hook', 'sp_snot',
  'pk_clinic', 'pk_forge', 'pk_genelab', 'pk_mast', 'pk_refinery', 'pk_pods', 'pk_vault',
] as const;

export const CHESTS = [
  'chest_wood', 'chest_gold', 'chest_cyber', 'chest_mythic',
  'chest_wood_open', 'chest_gold_open', 'chest_cyber_open', 'chest_mythic_open',
  'chest_lunch', 'chest_lunch_open', 'chest_tools', 'chest_tools_open', 'chest_mail', 'chest_mail_open', 'chest_pig', 'chest_pig_open', 'chest_organ', 'chest_organ_open', 'chest_clam', 'chest_clam_open', 'chest_hive', 'chest_hive_open', 'chest_safe', 'chest_safe_open', 'chest_clock', 'chest_clock_open', 'chest_fridge', 'chest_fridge_open', 'chest_bell', 'chest_bell_open', 'chest_ribs', 'chest_ribs_open', 'chest_hand', 'chest_hand_open', 'chest_teeth', 'chest_teeth_open',
] as const;

/** What belongs together, so it can be fetched when somebody is on the way there. */
export const PLACES = {
  home: [
    'zone-surface', 'hs_clinic', 'hs_forge', 'hs_genelab', 'hs_pods', 'hs_radio', 'hs_refinery', 'hs_vault', 'hs_tower', 'hs_lift',
    'nb_one', 'nb_kaelen', 'nb_ripper', 'nb_smith', 'nb_radio', 'nb_engineer', 'pr_crate', 'pr_lantern', 'chest_wood',
  ],
  /** Where each boss lives. */
  halls: ['arena-0', 'arena-1', 'arena-2', 'arena-3', 'arena-4', 'arena-5'],
  slide: ['zone-slide', 'rb_shelf', 'rb_jar', 'rb_radio', 'rb_crawler', 'rb_cart', 'rb_frame', 'rb_lift', 'rb_pipe', 'rb_box', 'rb_door', 'rb_saw', 'rb_lamp', 'rb_chair', 'rb_boots', 'rb_photo', 'rb_swing', 'rb_brow'],
  school: ['zone-gym', 'nb_one_v1'],
  street: ['zone-street'],
  dive: [
    ...SHARED,
    'saw_blade', 'spike', 'gear', 'pl_crusher', 'pl_moving', 'pl_crumble', 'pl_ice', 'pl_tipping', 'pl_bounce', 'pl_rail', 'pl_lava', 'pl_poison', 'pl_bridge', 'pl_moss',
    'pr_tnt', 'pr_crate', 'pr_crystal', 'pr_vent', 'pr_autodoc', 'pr_altar', 'pr_lantern', 'pk_shield', 'pk_chrono',
    'en_bat', 'en_bat_wing', 'en_spore', 'en_drone', 'en_leech', 'en_prism', 'en_turret', 'en_mimic', 'en_spider', 'en_mech', 'en_beetle', 'en_crawler', 'en_gripen', 'gr_calm', 'gr_scared', 'gr_empty', 'gr_pod', 'en_puff', 'en_jelly', 'en_thorn', 'en_stamp', 'en_floor', 'en_frog', 'en_clerk', 'en_fake', 'en_scissor', 'en_worm', 'en_hush', 'en_bat_go', 'en_bat_ow', 'en_spider_go', 'en_spider_ow', 'en_drone_go', 'en_drone_ow', 'en_leech_go', 'en_leech_ow', 'en_prism_go', 'en_prism_ow', 'en_spore_go', 'en_spore_ow', 'elite_crown_go', 'elite_crown_ow', 'sign_slime', 'sign_hand', 'sign_press', 'sign_skull', 'sign_floor', 'sign_down', 'sign_hat', 'sign_toilet', 'sign_coffee', 'sign_beetle', 'sign_umbrella', 'sign_clock', 'sign_fire', 'sign_ladder', 'sign_mother', 'sign_exit', 'left_lockers', 'left_house', 'left_snail', 'left_chicken', 'left_sledge', 'left_barrel', 'left_boot', 'left_lamp', 'left_doll', 'left_shoe', 'left_teapot', 'left_ball', 'left_dancer', 'left_cables', 'left_shredder', 'left_cradle', 'left_nest', 'left_bones', 'left_piano', 'left_desk', 'left_bear', 'left_scale', 'left_fish', 'left_rocker', 'left_coat', 'left_vending', 'left_cannon', 'left_clock', 'left_letters', 'left_chess', 'left_sewing', 'left_plates', 'left_trophy', 'left_coffee', 'left_board', 'left_barrow', 'left_safe', 'left_plant', 'left_tub', 'left_boots', 'left_cage', 'left_bench', 'left_bird', 'left_accordion', 'left_wheels', 'left_aid', 'left_candles', 'left_dummy', 'en_beetle_go', 'en_beetle_ow', 'en_mimic_go', 'en_mimic_ow', 'en_puff_go', 'en_puff_ow', 'en_crawler_go', 'en_crawler_ow', 'en_turret_go', 'en_turret_ow', 'en_mech_go', 'en_mech_ow', 'en_thorn_go', 'en_thorn_ow', 'en_jelly_go', 'en_jelly_ow', 'en_stamp_go', 'en_stamp_ow', 'en_floor_go', 'en_floor_ow', 'en_frog_go', 'en_frog_ow', 'en_clerk_go', 'en_clerk_ow', 'en_fake_go', 'en_fake_ow', 'en_scissor_go', 'en_scissor_ow', 'en_worm_go', 'en_worm_ow', 'en_hush_go', 'en_hush_ow', 'pk_lamp', 'hz_icicle',
    'sl_eye', 'sl_eye_string', 'sl_eye_red', 'sl_eye_wink', 'sl_eye_crack', 'sl_eye_hang', 'sl_hand', 'sl_fist', 'sl_thumb', 'sl_point', 'sl_crawl', 'sl_wave', 'sl_teeth', 'sl_teeth_open', 'sl_tongue', 'sl_brows', 'sl_blob', 'sl_blob_tail', 'sl_drop', 'sl_heart', 'sl_spl_1', 'sl_spl_2', 'sl_spl_hole', 'sl_spl_fan', 'sl_spl_hand', 'sl_spl_body', 'sl_spl_pool', 'sl_spl_run',
    'sr_door', 'sr_rune', 'sh_keeper', 'sh_stand', 'sd_door', 'sd_hook', 'sd_tube', 'zone-tunnel',
    'st_key', 'st_hammer', 'st_crystal', 'st_valve', 'st_pod', 'st_seal', 'st_code', 'st_remains', 'st_memory', 'st_seed', 'st_song', 'st_heart',
  ],
  poses: ['bx_0_go', 'bx_0_bad', 'bx_0_done', 'bx_1_go', 'bx_1_bad', 'bx_1_done', 'bx_2_go', 'bx_2_bad', 'bx_2_done', 'bx_3_go', 'bx_3_bad', 'bx_3_done', 'bx_4_go', 'bx_4_bad', 'bx_4_done', 'bx_5_go', 'bx_5_bad', 'bx_5_done'],
  bosses: ['bx_0', 'bx_1', 'bx_2', 'bx_3', 'bx_3_arm', 'bx_4', 'bx_4_wing', 'bx_5', 'bx_5_arm', 'dv_weight', 'dv_icicle', 'dv_barrel', 'dv_vent', 'dv_mirror', 'dv_coil', 'pl_arena0', 'pl_arena1', 'pl_arena2', 'pl_arena3', 'pl_arena4', 'pl_arena5'],
} as const;

export type WorldPicture = `mc_${string}` | `mb_${string}` | `mo_${string}` | `mf_${string}` | `pl_${string}` | `wl_${string}` | (typeof CHESTS)[number] | (typeof PLACES)[keyof typeof PLACES][number] | `zone-${string}`;

/**
 * Loads the painted sprites and hands out copies scaled to the size they are drawn at. Drawing a
 * large picture small every frame shimmers and costs fill rate; a copy at the right size does not.
 */
class WorldArt {
  private images = new Map<string, HTMLImageElement>();
  private stamps = new Map<string, HTMLCanvasElement>();
  /** Goes up whenever a picture arrives, so baked sprites know when to redo themselves. */
  revision = 0;

  private asked = new Set<string>();
  /** Somebody has already been drawn without these. Only then is anything baked again when they arrive. */
  private missed = new Set<string>();
  private waiting: string[] = [];
  private busy = 0;

  /** Pictures that are needed soon. Asking twice costs nothing. */
  fetch(ids: readonly string[]): void {
    for (const id of ids) this.get(id);
  }

  /** Pictures that are needed later: a few at a time, and behind everything that is in a hurry. */
  queue(ids: readonly string[]): void {
    for (const id of ids) if (!this.asked.has(id) && !this.waiting.includes(id)) this.waiting.push(id);
    this.next();
  }

  private next = (): void => {
    while (this.busy < 4 && this.waiting.length) {
      const id = this.waiting.shift()!;
      if (this.asked.has(id)) continue;
      this.busy++;
      void this.get(id, true)?.finally(() => {
        this.busy--;
        this.next();
      });
    }
  };

  private get(id: string, later = false): Promise<void> | undefined {
    if (this.asked.has(id) || typeof Image === 'undefined') return undefined;
    this.asked.add(id);
    const url = artUrl(id);
    if (!url) return undefined;
    const img = new Image();
    if (later) img.fetchPriority = 'low';
    img.decoding = 'async';
    img.src = url;
    return img
      .decode()
      .then(() => {
        this.images.set(id, img);
        if (this.missed.delete(id)) this.renew();
      })
      .catch(() => {
        this.asked.delete(id);
        console.warn(`[art] ${id} could not be loaded`);
      });
  }

  private renewing = 0;
  /** Everything that came within a moment is baked in one go, not once for every picture. */
  private renew(): void {
    if (this.renewing) return;
    this.renewing = window.setTimeout(() => {
      this.renewing = 0;
      this.revision++;
    }, 90);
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

  /** Undefined while it is on its way. Whatever nobody thought of beforehand is fetched now. */
  image(id: WorldPicture): HTMLImageElement | undefined {
    const img = this.images.get(id);
    if (img) return img;
    this.missed.add(id);
    this.get(id);
    return undefined;
  }

  /** The picture fitted inside `size` world units, washed over with `tint` if there is one. */
  stamp(id: WorldPicture, size: number, tint = ''): HTMLCanvasElement | undefined {
    const key = `${id}@${size}${tint}`;
    const known = this.stamps.get(key);
    if (known) return known;
    const img = this.image(id);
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
