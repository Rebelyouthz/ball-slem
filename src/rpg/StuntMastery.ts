import { tr } from '../i18n';

/** Profile credit is derived from lifetime counts, including those saved before ranks existed. */
export const stuntRanks = [
  { at: 1, name: tr`Brons`, color: '#ffb483' },
  { at: 5, name: tr`Silver`, color: '#d3e6fb' },
  { at: 15, name: tr`Guld`, color: '#ffd568' },
] as const;

export function stuntCount(value?: number): number {
  return value !== undefined && Number.isSafeInteger(value) && value > 0 ? value : 0;
}

export function stuntMerit(value?: number): number {
  const count = stuntCount(value);
  let earned = 0;
  for (const rank of stuntRanks) if (count >= rank.at) earned++;
  return earned;
}

/** One shared label for the Archive, the tracked stunt and the dive log. */
export function stuntGoal(value?: number) {
  const count = stuntCount(value);
  const earned = stuntMerit(count);
  const next = stuntRanks[earned];
  const rank = next ?? stuntRanks[stuntRanks.length - 1];
  return {
    earned,
    color: rank.color,
    progress: Math.min(1, count / rank.at),
    label: next ? tr`${count}/${next.at} → ${next.name}` : tr`Guld säkrat`,
  };
}
