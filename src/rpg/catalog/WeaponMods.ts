import { tr } from '../../i18n';

/** Parts for the weapons. Bought once at the forge, then fitted to any weapon and taken off again for free. */
export type ModSlot = 'barrel' | 'ammo' | 'grip';

export type ModId =
  | 'mod_long' | 'mod_flare' | 'mod_cool'
  | 'mod_fire' | 'mod_acid' | 'mod_shard'
  | 'mod_kick' | 'mod_steady' | 'mod_feed' | 'mod_hic' | 'mod_wrap' | 'mod_teeth'
  | 'mod_trombone' | 'mod_fork' | 'mod_both' | 'mod_screw'
  | 'mod_frost' | 'mod_spark' | 'mod_egg' | 'mod_cash'
  | 'mod_board' | 'mod_chute' | 'mod_club' | 'mod_third';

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
  { id: 'barrel', name: tr`Pipa`, level: 1 },
  { id: 'ammo', name: 'Ammo', level: 2 },
  { id: 'grip', name: tr`Handtag`, level: 3 },
];

const ALL: readonly WeaponModDef[] = [
  { id: 'mod_long', slot: 'barrel', name: tr`Lång pipa`, short: tr`Längre och hårdare`, gain: tr`+15 % skada, skotten når längre`, loss: tr`6 % långsammare`, color: '#9fdcf4', shards: 22 },
  { id: 'mod_flare', slot: 'barrel', name: tr`Tratt`, short: tr`Skott åt sidorna`, gain: tr`Ett svagt skott extra åt varje sida`, loss: tr`12 % mindre skada rakt fram`, color: '#ffb04a', shards: 28 },
  { id: 'mod_cool', slot: 'barrel', name: tr`Kylmantel`, short: tr`Skjuter fortare`, gain: tr`Skjuter 18 % fortare`, color: '#5fd9f5', shards: 38 },
  { id: 'mod_fire', slot: 'ammo', name: tr`Brandammo`, short: tr`Sätter eld`, gain: tr`Målet brinner, och elden hoppar vidare`, color: '#ff7a3c', shards: 44 },
  { id: 'mod_acid', slot: 'ammo', name: tr`Syraammo`, short: tr`Löser upp`, gain: tr`Målet tar 30 % mer skada, och sköldar fräts igenom`, color: '#b6e34a', shards: 44 },
  { id: 'mod_shard', slot: 'ammo', name: tr`Splitter`, short: tr`Spricker i träffen`, gain: tr`Varje träff spricker i tre skärvor`, loss: tr`10 % mindre skada i själva träffen`, color: '#d7a6ff', shards: 52 },
  { id: 'mod_kick', slot: 'grip', name: tr`Kickkolv`, short: tr`Lyfter högre`, gain: tr`Rekylen lyfter 45 % högre`, color: '#ff7a86', shards: 48 },
  { id: 'mod_steady', slot: 'grip', name: tr`Stabil kolv`, short: tr`Siktar bättre`, gain: tr`+10 % kritisk chans, siktet drar hårdare mot målet`, loss: tr`25 % mindre rekyllyft`, color: '#7dffcf', shards: 54 },
  { id: 'mod_feed', slot: 'grip', name: tr`Bandmatare`, short: tr`Billigare skott`, gain: tr`Skotten kostar 35 % mindre plasma`, color: '#ffd257', shards: 48 },
  { id:'mod_hic',slot:'barrel',name:tr`Hicka`,short:tr`Ryckig rekyl`,gain:tr`Var fjärde salva ger 30 % mer lyft`,loss:tr`Övriga salvor lyfter 8 % mindre`,color:'#60f49d',shards:28 },
  { id:'mod_wrap',slot:'ammo',name:tr`Bubbelplast`,short:tr`En extra väggstuds`,gain:tr`Studsar en gång för 45 % skada. Monotråd får ett sidoskott.`,loss:tr`8 % mindre direktskada`,color:'#6ccaff',shards:46 },
  { id:'mod_teeth',slot:'grip',name:tr`Löständer`,short:tr`Bit efter flippen`,gain:tr`Perfekt flip ger nästa salva +24 % skada i 1,2 s`,loss:tr`15 % högre plasmakostnad`,color:'#db90ff',shards:53 },
  { id: 'mod_trombone', slot: 'barrel', name: tr`Trombon`, short: tr`Var tredje tutar`, gain: tr`Var tredje skott slår dubbelt så hårt, och falskt`, loss: tr`15 % mindre skada däremellan`, color: '#ffd257', shards: 46 },
  { id: 'mod_fork', slot: 'barrel', name: tr`Grenrör`, short: tr`Ett blir tre`, gain: tr`Skottet delar sig på halva vägen`, color: '#c4cdd4', shards: 58 },
  { id: 'mod_both', slot: 'barrel', name: tr`Baklänges`, short: tr`Åt båda hållen`, gain: tr`Skjuter bakåt också, och du hänger kvar i luften`, loss: tr`15 % långsammare`, color: '#ffcf8a', shards: 52 },
  { id: 'mod_screw', slot: 'barrel', name: tr`Korkskruv`, short: tr`Går igenom en till`, gain: tr`Skotten skruvar sig igenom en fiende till`, color: '#ff9aa8', shards: 56 },
  { id: 'mod_frost', slot: 'ammo', name: tr`Frostammo`, short: tr`Fryser och krossar`, gain: tr`Tredje träffen fryser, nästa krossar`, color: '#c9f4ff', shards: 58 },
  { id: 'mod_spark', slot: 'ammo', name: tr`Strömammo`, short: tr`Hoppar vidare`, gain: tr`Hoppar till två till, dubbelt i vatten`, color: '#8fd8ff', shards: 60 },
  { id: 'mod_egg', slot: 'ammo', name: tr`Äggammo`, short: tr`Kläcks strax`, gain: tr`Träffen lägger ett ägg. Fråga inte vad som är i.`, color: '#ffe9a8', shards: 62 },
  { id: 'mod_cash', slot: 'ammo', name: tr`Kontant`, short: tr`Skjuter pengar`, gain: tr`+40 % skada`, loss: tr`Varje skott kostar 1 guld`, color: '#ffd76a', shards: 40 },
  { id: 'mod_board', slot: 'grip', name: tr`Skateboardkolv`, short: tr`Skott ger fart`, gain: tr`Varje skott i farten på marken knuffar på dig`, color: '#ffa04a', shards: 44 },
  { id: 'mod_chute', slot: 'grip', name: tr`Fallskärmskolv`, short: tr`Skjut ner, fall sakta`, gain: tr`Skjut neråt i luften så bromsar skärmen fallet`, color: '#ff8ea0', shards: 56 },
  { id: 'mod_club', slot: 'grip', name: tr`Klubba`, short: tr`Dasha och slå`, gain: tr`Den du dashar in i får kolven i ansiktet`, color: '#c98a52', shards: 54 },
  { id: 'mod_third', slot: 'grip', name: tr`Tredje handen`, short: tr`Skjuter i volterna`, gain: tr`Skjuter åt dig medan du gör volter`, color: '#8dffb8', shards: 66 },
];

/** Built and tested, but their pictures are not painted yet. Take one out of here when its picture is in `assets/art/items`. */
const UNPAINTED: ReadonlySet<ModId> = new Set<ModId>(['mod_trombone', 'mod_fork', 'mod_both', 'mod_screw', 'mod_frost', 'mod_spark', 'mod_egg', 'mod_cash', 'mod_board', 'mod_chute', 'mod_club', 'mod_third']);
export const WEAPON_MODS: readonly WeaponModDef[] = ALL.filter((m) => !UNPAINTED.has(m.id));

export const modById = (id: string | undefined): WeaponModDef | undefined => ALL.find((m) => m.id === id);
