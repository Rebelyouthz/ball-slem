import { fromSet } from './Emblems';
import { saveStore } from './SaveStore';
import type { BranchId } from './catalog/MetaUpgrades';

/** What the tree in the lab does to a dive, as numbers the rules can use. The texts are in catalog/MetaUpgrades. */
export interface Perks {
  /** Share left of what a missed landing costs. */
  fallPain: number;
  /** Times how far Vex falls without harm. */
  fallReach: number;
  /** Times the time there is to press before the ground. */
  landing: number;
  /** 0 no airbag, 1 one for the dive, 2 a new one at every outpost. */
  airbag: number;
  /** Times how high a press in time throws. */
  spring: number;
  /** Kicks off a wall in one jump. */
  wallKicks: number;
  /** Times how far the line reaches. */
  reach: number;
  /** 0..1 how much is forgiven when the line is let go. */
  ease: number;
  /** Times how long Vex flies after letting go. */
  flight: number;
  /** Plasma for a perfect release. */
  reel: number;
  /** Enemies a shot goes through. */
  pierce: number;
  /** Share left of burns, acid, spikes and lasers. */
  burnPain: number;
  crit: number;
  /** Chance that a chest gives twice the gold. */
  luck: number;
  /** The tip that is on in each branch, or ''. */
  mode: Readonly<Record<BranchId, string>>;
}

export function readPerks(): Perks {
  const lvl = (id: string) => saveStore.getMetaLevel(id);
  return {
    fallPain: (1 - lvl('fall_soft') * 0.1) * (1 - fromSet('death', 0.15)),
    fallReach: 1 + lvl('fall_far') * 0.08,
    landing: 1 + lvl('fall_time') * 0.12 + fromSet('landing', 0.15),
    airbag: lvl('fall_bag'),
    spring: 1 + lvl('jump_spring') * 0.06,
    wallKicks: lvl('jump_wall') + fromSet('deep', 1),
    reach: 1 + lvl('rope_long') * 0.08 + fromSet('style', 0.1) + (saveStore.great('gr_rope') ? 0.3 : 0),
    ease: lvl('rope_swing') * 0.1,
    flight: 1 + lvl('rope_fly') * 0.15 + fromSet('silly', 0.15),
    reel: lvl('rope_reel') * 12,
    pierce: lvl('shot_pierce'),
    burnPain: (1 - lvl('body_hard') * 0.12) * (1 - fromSet('village', 0.15)),
    crit: lvl('shot_crit') * 0.04 + fromSet('works', 0.05),
    luck: lvl('pocket_luck') * 0.06 + fromSet('chests', 0.1),
    mode: {
      fall: saveStore.modeOf('fall'),
      jump: saveStore.modeOf('jump'),
      rope: saveStore.modeOf('rope'),
      body: saveStore.modeOf('body'),
      shot: saveStore.modeOf('shot'),
      pocket: saveStore.modeOf('pocket'),
    },
  };
}
