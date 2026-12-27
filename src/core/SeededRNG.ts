/**
 * Deterministic Seeded PRNG (Mulberry32 + FNV-1a String Hash)
 * Ensures 100% reproducible level chunks, Daily Seeded Dives, and fair weighted drops.
 */
export class SeededRNG {
  private state: number;
  public readonly seedString: string;

  constructor(seed: string | number = SeededRNG.randomSeedCode()) {
    this.seedString = String(seed);
    this.state = typeof seed === 'number' ? (seed >>> 0) : SeededRNG.hashString(seed);
    if (this.state === 0) this.state = 0x9e3779b9;
  }

  static hashString(str: string): number {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  static randomSeedCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = 'SLM-';
    for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }

  static dailySeedCode(): string {
    const now = new Date();
    const y = now.getUTCFullYear();
    const m = String(now.getUTCMonth() + 1).padStart(2, '0');
    const d = String(now.getUTCDate()).padStart(2, '0');
    return `DAILY-${y}${m}${d}`;
  }

  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  int(min: number, maxInclusive: number): number {
    return Math.floor(this.range(min, maxInclusive + 1));
  }

  chance(prob: number): boolean {
    return this.next() < prob;
  }

  sign(): number {
    return this.next() < 0.5 ? -1 : 1;
  }

  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }

  weightedPick<T>(entries: readonly { item: T; weight: number }[]): T {
    let total = 0;
    for (let i = 0; i < entries.length; i++) total += entries[i].weight;
    let roll = this.next() * total;
    for (let i = 0; i < entries.length; i++) {
      roll -= entries[i].weight;
      if (roll <= 0) return entries[i].item;
    }
    return entries[entries.length - 1].item;
  }
}

/** The top cards of a shuffled deck: every order is as likely as any other, and the deck itself is left alone. */
export function deal<T>(deck: readonly T[], count: number, dice: () => number): T[] {
  const cards = [...deck];
  const n = Math.min(count, cards.length);
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(dice() * (cards.length - i));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards.slice(0, n);
}
