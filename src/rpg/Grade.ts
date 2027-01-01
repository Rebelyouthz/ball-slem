/** Fixed identity, independent of trim, save order and localised names. */
export const grades = [
  { label: 'I Common', color: '#b4bdc7' },
  { label: 'II Uncommon', color: '#4fe07c' },
  { label: 'III Rare', color: '#4aa8ff' },
  { label: 'IV Epic', color: '#b978ff' },
  { label: 'V Legendary', color: '#ffb224' },
  { label: 'VI Mythical', color: '#ff4754' },
] as const;
/** Above everything. Only the few things that are at their very best in every other way can get there. */
export const mythicPlus = { label: 'VII Mythical+', color: '#ff4754', gold: '#ffd76a', oil: '#140a10' } as const;
const byGrade = [
  'ear core_naked core_biosync thr_naked thr_tendons wpn_pistol mem_naked mem_gel opt_naked opt_basic wet_none k1 e1 b1 v1 v6 k7 vex01 rel_shardlens rel_upper rel_lower skin_rose skin_honey paint_moss paint_rust mod_long mod_dot mod_price mod_rabbit hide bite legs core fall_soft fall_far meta_jump meta_air rope_long rope_swing meta_hp body_hard meta_weapon shot_crit meta_gold meta_magnet heal',
  'eg_static eg_charged eg_stubborn eg_hungry eg_slimy eg_patient eg_tired eg_boastful eg_glittery eg_expensive mod_hic dry lunch salvage silk k13 k14 k15 e13 e14 e15 b13 b14 b15 v13 v14 v15 k12 k11 k9 k10 core_airgyro thr_piston thr_hovergyro wpn_shotgun wpn_smartswarm wpn_orbitalsaw mem_smartgrip opt_kiroshi k2 e2 b2 v2 k6 e6 e7 v7 b8 obsidian pulse rel_icecoil rel_tollgate k22 rel_thermos rel_adder rel_lamp23 rel_handle rel_static rel_nitro rel_afterburn rel_greed rel_railcap rel_cryocool rel_meteorite rel_gelarmor rel_chronogel rel_hypertrigger rel_springcore rel_fluxcoil rel_shockboot rel_zerodrag skin_ink skin_milk skin_tiger paint_hazard paint_ice mod_flare mod_cool mod_kick spring nose brain pull heavy fall_time jump_spring rope_fly meta_chrome meta_stompdash meta_startkey key draft',
  'eg_chained eg_awake eg_nervous eg_smoky eg_glowing eg_toasted eg_corrosive eg_sticky eg_late eg_tough eg_heavy eg_rolling eg_curious eg_empty core_stitch opt_stalk mod_wrap drop frostline boot buckler k16 k17 k18 e16 e17 e18 b16 b17 b18 v16 v17 v18 e12 e11 e9 e10 b10 k3 e3 b3 v3 b6 b7 k8 e8 v8 volt9 myco foil b22 rel_sparkjar rel_onetooth rel_jamlid rel_manual rel_bauble rel_flower rel_scissors rel_vamp rel_prism rel_acid_nova rel_recoil rel_bioheart rel_gyrojet rel_slimewhip rel_venomtip rel_plasmacore rel_napalm rel_windwalk rel_bloodchrome rel_obsidian_t rel_tachyon rel_arcwelder rel_rubyprism rel_mutagen_x skin_ember skin_frost paint_berry paint_blood mod_scope mod_angle mod_quick mod_wing mod_vine mod_heart mod_board mod_cash mod_fork mod_both mod_trombone mod_fire mod_acid mod_shard mod_steady nerve glue cell tooth fall_bag jump_wall rope_reel meta_lives shot_pierce pocket_luck',
  'fall_head fall_pillow jump_dash jump_hang rope_wet rope_free body_soup body_stub shot_echo shot_refill pocket_shop pocket_crate eg_linked eg_hot eg_burst eg_yeast eg_contagious eg_rewound eg_borrowed eg_bouncy eg_slippery eg_greedy eg_sharp eg_mirrored thr_winch mem_panic mod_teeth word skates dynamo sleight k19 k20 k21 e19 e20 e21 b19 b20 b21 v19 v20 v22 v21 b12 b11 b9 v10 core_berserk thr_blinkwarp wpn_monowire wpn_graviton wpn_harpoon wpn_snot mem_razor wet_katamari wet_chatter k4 e4 b4 v4 chronozero rel_button rel_handless rel_jamjar rel_chrono_re rel_quantum rel_tesla rel_vulcan rel_hourglass rel_diamond rel_goldtooth rel_overwire rel_voidpearl rel_sporewing rel_sandechip rel_slagplate skin_circuit skin_abyss paint_night mod_xray mod_skull mod_breath mod_squint mod_eye mod_drum mod_last mod_spare mod_bucket mod_mini mod_bell mod_tag mod_globe mod_milk mod_urn mod_screw mod_frost mod_spark mod_chute mod_club mod_egg mod_third mod_feed brake heat fm_feather fm_anchor fm_ball jm_double jm_long jm_bounce rm_sling rm_hook rm_twin bm_tough bm_heal bm_reflex sm_heavy sm_fast sm_bounce pm_gems pm_chest pm_safe',
  'gr_fall gr_jump gr_rope gr_body gr_shot gr_pocket rc_rabbit rc_teeth rc_band rc_winter rc_calf rc_stamp rc_army rc_chair rc_eye rc_omelette rc_soup rc_eleven wpn_coffin jam veil bubble v12 v11 v9 core_sandevistan thr_microjets wpn_railgun mem_mirror opt_aircombo wet_mitosis wet_parasite k5 e5 b5 v5 rel_omegarelic skin_galaxy skin_gold paint_gold',
  'wet_eulogy skin_aurora skin_mother',
];
export const baseGrades = new Map(byGrade.flatMap((ids, i) => ids.split(' ').map(id => [id, i] as const)));
export function grade(id: string, variant = 0) {
  return grades[Math.max(baseGrades.get(id) ?? 0, variant)] ?? grades[0];
}
