import { ZONES, ZONE_LORE } from '../core/Constants';
import type { Line } from './catalog/Story';
import { saveStore } from './SaveStore';
import { ASIDES, MEMORIES, type Memory } from './catalog/Memories';

const got = (): string[] => saveStore.data.memories;

export const hasMemory = (id: string): boolean => got().includes(id);
export const memoriesFound = (): Memory[] => MEMORIES.filter((m) => hasMemory(m.id));

/** The next one to be told in an area, or null when it has none left. */
export const memoryIn = (zone: string): Memory | null => MEMORIES.find((m) => m.zone === zone && !hasMemory(m.id)) ?? null;

export function keepMemory(m: Memory): void {
  if (hasMemory(m.id)) return;
  got().push(m.id);
  saveStore.save();
}

/** Found, but nobody has read them in the archive yet. */
export const memoriesUnread = (): number => Math.max(0, got().length - saveStore.data.memoriesRead);
export function readMemories(): void {
  if (!memoriesUnread()) return;
  saveStore.data.memoriesRead = got().length;
  saveStore.saveSoon();
}

/** Play found fragments in catalogue order. Attach each conversation once, after its last clue. */
export function memoryLines(id: string): Line[] {
  if (id === 'radio') {
    // Older saves can recover transmissions they passed before the radio was voiced.
    const { bestDepth } = saveStore.data;
    return ZONE_LORE.filter((_, i) => bestDepth >= ZONES[i].min).map(([, , text, who]) => [who, text]);
  }
  const lines: Line[] = [];
  const told = saveStore.data.story.told;
  for (const m of memoriesFound()) {
    if (id !== 'all' && m.id !== id) continue;
    lines.push(['vex', m.text]);
    for (const aside of ASIDES) {
      if (aside.needs.at(-1) !== m.id || !told.includes(aside.id) || !aside.needs.every(hasMemory)) continue;
      lines.push(...aside.lines);
    }
  }
  return lines;
}
