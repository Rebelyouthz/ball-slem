/**
 * What a dive pays, and how prices grow. The aim, measured with `npm run balance`: a couple of cheap
 * things after the first dives, then one or two real steps per dive, and something left to want for a
 * long time. Deeper always pays better than more often.
 */
export const GOLD = {
  coin: (depth: number): number => 1 + Math.floor(depth / 900),
  kill: 1,
  timedKill: 2,
  eliteKill: 4,
  mimic: 7,
  woodChest: (depth: number): number => 4 + Math.floor(depth / 450),
  goldChest: (depth: number): number => 9 + Math.floor(depth / 300),
  cyberChest: 12,
  mythicChest: 26,
  secret: 10,
  outpost: 8,
  record: 15,
  /** More of everything, per level of the gene. */
  gene: 0.08,
} as const;

export const SHARDS = {
  boss: (tier: number): number => 6 + tier * 4,
  arenaKill: (tier: number): number => 2 + tier,
  elite: 1,
  combo: 2,
  pickup: 1,
  cyberChest: 4,
  /** On top when there is no blueprint left to find. */
  noBlueprint: 3,
  mythicChest: 9,
  secret: 3,
} as const;

/** Each level costs so many times more than the one before. Always an even five. */
export function levelPrice(base: number, growth: number, level: number): number {
  return Math.round((base * growth ** level) / 5) * 5;
}
