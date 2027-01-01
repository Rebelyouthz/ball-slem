import { bus } from '../core/EventBus';
import { type Emblem, emblemById, EMBLEMS, EMBLEM_SETS, inSet, type SetId } from './catalog/Emblems';
import { giveLook } from './Looks';
import { saveStore } from './SaveStore';

/** What is written in the save: how far along everything is, what has been won, and what has been cashed in. */
export interface EmblemLog {
  /** Counters, and the day of the last count for those that start over every day. */
  n: Record<string, number>;
  /** Different things seen, for those that want one of each. */
  seen: Record<string, string[]>;
  /** Emblem to day won. */
  got: Record<string, string>;
  /** New since the album was last opened. Old saves have only got and paid. */
  unread?: string[];
  paid: string[];
  /** Sets whose gift has been given. */
  sets: (SetId | 'all')[];
}

export const freshLog = (): EmblemLog => ({ n: {}, seen: {}, got: {}, paid: [], sets: [] });
export const SUPREME = 'skin_supreme';
const log = (): EmblemLog => (saveStore.data.emblems ??= freshLog());
const today = (): string => new Date().toISOString().slice(0, 10);

/** Gold for a tap on an emblem that has just been won, and for the rare ones a few shards too. */
export const PAY: Readonly<Record<Emblem['worth'], readonly [gold: number, shards: number]>> = { 1: [5, 0], 2: [15, 1], 3: [40, 5] };

/** Nothing is won in a race, in the school or while an old save is only being shown. */
let muted = false;
export const quietly = <T>(f: () => T): T => {
  const was = muted;
  muted = true;
  try {
    return f();
  } finally {
    muted = was;
  }
};

export const hasEmblem = (id: string): boolean => !!saveStore.data.emblems?.got[id];
export const hasSet = (id: SetId): boolean => !!saveStore.data.emblems?.sets.includes(id);
export const emblemCount = (): number => Object.keys(saveStore.data.emblems?.got ?? {}).length;
export const setProgress = (id: SetId): number => inSet(id).filter((e) => hasEmblem(e.id)).length;
/** Won, but nobody has touched it yet. */
export const isWaiting = (id: string): boolean => hasEmblem(id) && !log().paid.includes(id);
export const emblemsWaiting = (): number => EMBLEMS.filter((e) => isWaiting(e.id)).length;
export function readEmblems(ids: readonly string[]): void {
  const l = saveStore.data.emblems;
  if (!l?.unread?.length || !ids.length) return;
  l.unread = l.unread.filter(id => !ids.includes(id));
  saveStore.saveSoon();
}

/** Whole and not yet opened. */
export const setReady = (id: SetId): boolean => setProgress(id) === inSet(id).length && !hasSet(id);

/** How far along an emblem is, 0 to 1. */
export function emblemProgress(e: Emblem): number {
  if (hasEmblem(e.id)) return 1;
  if (!e.at) return 0;
  const l = saveStore.data.emblems;
  return Math.min(1, Math.max(l?.n[e.id] ?? 0, l?.seen[e.id]?.length ?? 0) / e.at);
}

function win(e: Emblem): void {
  const l = log();
  if (l.got[e.id]) return;
  l.got[e.id] = today();
  (l.unread ??= []).push(e.id);
  delete l.n[e.id];
  delete l.seen[e.id];
  saveStore.saveSoon();
  bus.emit('emblem:won', { id: e.id });
}

/** It happened, `n` times. Those that need more than one count. */
export function feat(id: string, n = 1): void {
  const e = emblemById(id);
  if (!e || muted || hasEmblem(id)) return;
  if (!e.at) return win(e);
  const l = log();
  l.n[id] = (l.n[id] ?? 0) + n;
  if (l.n[id] >= e.at) win(e);
}

/** As many as this at once, or in a row. Lower numbers change nothing. */
export function best(id: string, value: number): void {
  const e = emblemById(id);
  if (!e || muted || hasEmblem(id)) return;
  const l = log();
  if (value <= (l.n[id] ?? 0)) return;
  l.n[id] = value;
  if (value >= (e.at ?? 1)) win(e);
}

/** One of several different things. */
export function another(id: string, what: string): void {
  const e = emblemById(id);
  if (!e || muted || hasEmblem(id)) return;
  const l = log();
  const seen = (l.seen[id] ??= []);
  if (seen.includes(what)) return;
  seen.push(what);
  if (seen.length >= (e.at ?? 1)) win(e);
}

/** Only what happens on one day counts together. */
export function daily(id: string): void {
  const e = emblemById(id);
  if (!e || muted || hasEmblem(id)) return;
  const l = log();
  const day = today();
  if (l.seen[id]?.[0] !== day) {
    l.seen[id] = [day];
    l.n[id] = 0;
  }
  feat(id);
}

/** What a set gives, or nothing. Twice as much for whoever has them all. */
export const fromSet = (id: SetId, much: number): number => (hasSet(id) ? much * (supreme() ? 2 : 1) : 0);
export const supreme = (): boolean => !!saveStore.data.emblems?.sets.includes('all');
export const supremeReady = (): boolean => !supreme() && EMBLEM_SETS.every((s) => hasSet(s.id));

/** All eight sets: the rarest colour there is, and everything the sets give counts twice. */
export function openSupreme(): boolean {
  if (!supremeReady()) return false;
  log().sets.push('all');
  giveLook(SUPREME);
  saveStore.save();
  return true;
}

/** A tap on a new emblem. Returns what it gave. */
export function cashEmblem(id: string): { gold: number; shards: number } | null {
  const e = emblemById(id);
  if (!e || !isWaiting(id)) return null;
  log().paid.push(id);
  const unread = log().unread;
  if (unread?.includes(id)) unread.splice(unread.indexOf(id), 1);
  const [gold, shards] = PAY[e.worth];
  saveStore.data.gold += gold;
  saveStore.data.coreShards += shards;
  saveStore.save();
  return { gold, shards };
}

/** The gift of a whole set: a perk for good, and a colour nobody else has. */
export function openSet(id: SetId): boolean {
  if (!setReady(id)) return false;
  log().sets.push(id);
  const skin = EMBLEM_SETS.find((s) => s.id === id)!.gift.skin;
  giveLook(skin);
  saveStore.save();
  return true;
}
