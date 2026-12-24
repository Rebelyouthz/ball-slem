import { saveStore } from './SaveStore';
import { MEMORIES, type Memory } from './catalog/Memories';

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
