/** Parts for the weapons. Bought once at the forge, then fitted to any weapon and taken off again for free. */
export type ModSlot = 'barrel' | 'ammo' | 'grip';

export type ModId =
  | 'mod_long' | 'mod_flare' | 'mod_cool'
  | 'mod_fire' | 'mod_acid' | 'mod_shard'
  | 'mod_kick' | 'mod_steady' | 'mod_feed';

export interface WeaponModDef {
  id: ModId;
  slot: ModSlot;
  name: string;
  /** Two words for the list. */
  short: string;
  /** What it is good for, and what it costs in the shaft. */
  gain: string;
  loss?: string;
  color: string;
  shards: number;
}

/** Each slot opens with a level of the forge. */
export const MOD_SLOTS: readonly { id: ModSlot; name: string; level: number }[] = [
  { id: 'barrel', name: 'Pipa', level: 1 },
  { id: 'ammo', name: 'Ammo', level: 2 },
  { id: 'grip', name: 'Handtag', level: 3 },
];

export const WEAPON_MODS: readonly WeaponModDef[] = [
  { id: 'mod_long', slot: 'barrel', name: 'Lång pipa', short: 'Längre och hårdare', gain: '+15 % skada, skotten når längre', loss: '6 % långsammare', color: '#9fdcf4', shards: 14 },
  { id: 'mod_flare', slot: 'barrel', name: 'Tratt', short: 'Skott åt sidorna', gain: 'Ett svagt skott extra åt varje sida', loss: '12 % mindre skada rakt fram', color: '#ffb04a', shards: 18 },
  { id: 'mod_cool', slot: 'barrel', name: 'Kylmantel', short: 'Skjuter fortare', gain: 'Skjuter 18 % fortare', color: '#5fd9f5', shards: 24 },
  { id: 'mod_fire', slot: 'ammo', name: 'Brandammo', short: 'Sätter eld', gain: 'Målet brinner, och elden hoppar vidare', color: '#ff7a3c', shards: 28 },
  { id: 'mod_acid', slot: 'ammo', name: 'Syraammo', short: 'Löser upp', gain: 'Målet tar 30 % mer skada, och sköldar fräts igenom', color: '#b6e34a', shards: 28 },
  { id: 'mod_shard', slot: 'ammo', name: 'Splitter', short: 'Spricker i träffen', gain: 'Varje träff spricker i tre skärvor', loss: '10 % mindre skada i själva träffen', color: '#d7a6ff', shards: 32 },
  { id: 'mod_kick', slot: 'grip', name: 'Kickkolv', short: 'Lyfter högre', gain: 'Rekylen lyfter 45 % högre', color: '#ff7a86', shards: 30 },
  { id: 'mod_steady', slot: 'grip', name: 'Stabil kolv', short: 'Siktar bättre', gain: '+10 % kritisk chans, siktet drar hårdare mot målet', loss: '25 % mindre rekyllyft', color: '#7dffcf', shards: 34 },
  { id: 'mod_feed', slot: 'grip', name: 'Bandmatare', short: 'Billigare skott', gain: 'Skotten kostar 35 % mindre plasma', color: '#ffd257', shards: 30 },
];

export const modById = (id: string | undefined): WeaponModDef | undefined => WEAPON_MODS.find((m) => m.id === id);
