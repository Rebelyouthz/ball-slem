import type { AchievementDef } from '../platform/Achievements';
import type { DifficultyId, RewardChestTier } from '../rpg/StoryAndRewards';
import type { SynergyTag } from '../rpg/Progression';
import { artUrl } from '../assets/artFiles';
import { icon, IconName } from './Icons';

export { artUrl };

/** An illustration, or a symbol if the picture is missing. The text beside it names the thing. */
export function art(id: string, cls = '', fallback: IconName = 'orb'): string {
  const url = artUrl(id);
  if (!url) return `<span class="art art--none ${cls}">${icon(fallback)}</span>`;
  return `<img class="art ${cls}" src="${url}" alt="" draggable="false" decoding="async">`;
}

export function chestArt(tier: RewardChestTier, open = false, cls = ''): string {
  return art(`chest_${tier}${open ? '_open' : ''}`, cls, 'chest');
}

const TAG_FILE: Record<SynergyTag, string> = {
  Blixt: 'tag_blixt',
  Magma: 'tag_magma',
  Syra: 'tag_syra',
  Krono: 'tag_krono',
  Kinetik: 'tag_kinetik',
  Kristall: 'tag_kristall',
};

export function tagArt(tag: SynergyTag, cls = ''): string {
  return art(TAG_FILE[tag], cls);
}

const DIFFICULTY_FILE: Record<DifficultyId, string> = {
  standard: 'diff_standard',
  hard: 'diff_hard',
  very_hard: 'diff_brutal',
};

export function difficultyArt(id: DifficultyId, cls = ''): string {
  return art(DIFFICULTY_FILE[id], cls);
}

/** Bosses give gold, the hard feats silver, everything else bronze. */
export function trophyArt(def: AchievementDef, cls = ''): string {
  const gold = def.id.startsWith('ach_boss') || ['ach_omega', 'ach_heat1', 'ach_combo25'].includes(def.id);
  const silver = ['ach_combo10', 'ach_combo18', 'ach_mk5', 'ach_maxchrome', 'ach_set4', 'ach_relics6', 'ach_depth1000', 'ach_class2'];
  return art(gold ? 'medal_gold' : silver.includes(def.id) ? 'medal_silver' : 'medal_bronze', cls, 'trophy');
}

/** Fetches pictures ahead of time so a ceremony never opens on an empty frame. */
export function preload(ids: readonly string[]): void {
  for (const id of ids) {
    const url = artUrl(id);
    if (url) new Image().src = url;
  }
}
