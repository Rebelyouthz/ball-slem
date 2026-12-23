import type { AchievementDef } from '../platform/Achievements';
import type { EnemyType } from '../world/Entities';
import { art } from './Art';
import { bossPortrait, enemyPortrait } from './Portraits';

/** What each trophy was won with, so no two look the same. */
const MOTIF: Record<string, string> = {
  ach_chrome: 'bld_clinic',
  ach_mk5: 'meta_chrome',
  ach_overclock: 'rel_overwire',
  ach_maxchrome: 'rel_mutagen_x',
  ach_combo5: 'rel_static',
  ach_combo10: 'rel_gyrojet',
  ach_combo18: 'rel_sporewing',
  ach_combo25: 'rel_windwalk',
  ach_fever: 'rel_afterburn',
  ach_mitosis: 'wet_mitosis',
  ach_parasite: 'wet_parasite',
  ach_katamari: 'wet_katamari',
  ach_wavedash: 'thr_piston',
  ach_blink: 'thr_blinkwarp',
  ach_railgun: 'wpn_railgun',
  ach_graviton: 'wpn_graviton',
  ach_parry: 'core_sandevistan',
  ach_whirl: 'wpn_orbitalsaw',
  ach_air3: 'rel_gyrojet',
  ach_top_trick: 'rel_sporewing',
  ach_meteor: 'rel_meteorite',
  ach_arena: 'rel_goldtooth',
  ach_icebounce: 'rel_cryocool',
  ach_secret: 'blueprint',
  ach_tntchain: 'rel_napalm',
  ach_set4: 'tag_kristall',
  ach_relics6: 'rel_voidpearl',
  ach_class2: 'bld_pods',
  ach_daily: 'tab_daily',
  ach_depth1000: 'record',
  ach_heat1: 'diff_brutal',
};
const ENEMY: Record<string, EnemyType> = { ach_beetleflip: 'beetle', ach_elite: 'mech' };
const BOSS: Record<string, number> = { ach_boss1: 0, ach_boss2: 1, ach_boss3: 2, ach_boss4: 3, ach_boss5: 4, ach_omega: 5 };

const GOLD = new Set(['ach_omega', 'ach_heat1', 'ach_combo25', ...Object.keys(BOSS)]);
const SILVER = new Set(['ach_top_trick', 'ach_combo10', 'ach_combo18', 'ach_mk5', 'ach_maxchrome', 'ach_set4', 'ach_relics6', 'ach_depth1000', 'ach_class2']);

/** Bosses give gold, the hard feats silver, everything else bronze. */
export function trophyRank(def: AchievementDef): 'gold' | 'silver' | 'bronze' {
  return GOLD.has(def.id) ? 'gold' : SILVER.has(def.id) ? 'silver' : 'bronze';
}

/** The motif on a coin of its metal. */
export function trophyArt(def: AchievementDef): string {
  const { id } = def;
  const url = id in BOSS ? bossPortrait(BOSS[id]) : id in ENEMY ? enemyPortrait(ENEMY[id]) : '';
  const motif = url ? `<img class="art" src="${url}" alt="">` : art(MOTIF[id] ?? `medal_${trophyRank(def)}`, '', 'trophy');
  return `<span class="coin coin--${trophyRank(def)}">${motif}</span>`;
}
