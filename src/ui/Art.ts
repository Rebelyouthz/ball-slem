import type { RewardChestTier } from '../rpg/catalog/Chests';
import type { DifficultyId } from '../rpg/catalog/Difficulty';
import type { SynergyTag } from '../rpg/catalog/Relics';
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

/** Fetches pictures ahead of time so a ceremony never opens on an empty frame. */
export function preload(ids: readonly string[]): void {
  for (const id of ids) {
    const url = artUrl(id);
    if (url) new Image().src = url;
  }
}
