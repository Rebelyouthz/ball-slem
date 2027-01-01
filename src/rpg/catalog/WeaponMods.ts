import { tr } from '../../i18n';
import { TRAITS } from './Traits';

/** Parts for the weapons. Bought once at the forge, then fitted to any weapon and taken off again for free. */
export type ModSlot = 'barrel' | 'ammo' | 'grip' | 'sight' | 'mag' | 'charm' | 'trait';

export type ModId = `eg_${string}`
  | 'mod_long' | 'mod_flare' | 'mod_cool'
  | 'mod_fire' | 'mod_acid' | 'mod_shard'
  | 'mod_kick' | 'mod_steady' | 'mod_feed' | 'mod_hic' | 'mod_wrap' | 'mod_teeth'
  | 'mod_trombone' | 'mod_fork' | 'mod_both' | 'mod_screw'
  | 'mod_frost' | 'mod_spark' | 'mod_egg' | 'mod_cash'
  | 'mod_board' | 'mod_chute' | 'mod_club' | 'mod_third'
  | 'mod_dot' | 'mod_scope' | 'mod_xray' | 'mod_angle' | 'mod_skull' | 'mod_breath' | 'mod_squint' | 'mod_eye' | 'mod_drum' | 'mod_quick' | 'mod_wing' | 'mod_vine' | 'mod_last' | 'mod_heart' | 'mod_spare' | 'mod_bucket' | 'mod_rabbit' | 'mod_mini' | 'mod_bell' | 'mod_tag' | 'mod_price' | 'mod_globe' | 'mod_milk' | 'mod_urn';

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
  { id: 'charm', name: tr`Berlock`, level: 1 },
  { id: 'sight', name: tr`Sikte`, level: 2 },
  { id: 'mag', name: tr`Magasin`, level: 3 },
  { id: 'trait', name: tr`Drag`, level: 3 },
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
  { id: 'mod_dot', slot: 'sight', name: tr`Pricken`, short: tr`Hjälper dig sikta`, gain: tr`Siktet drar 35 % hårdare mot målet`, color: '#ff5a6c', shards: 26 },
  { id: 'mod_scope', slot: 'sight', name: tr`Kikare`, short: tr`Bäst när du står still`, gain: tr`+18 % skada när du står still, och skotten når längre`, color: '#ffcf8a', shards: 40 },
  { id: 'mod_xray', slot: 'sight', name: tr`Röntgen`, short: tr`Hittar svaga punkter`, gain: tr`+12 % kritisk chans`, color: '#7dffe0', shards: 52 },
  { id: 'mod_angle', slot: 'sight', name: tr`Vinkelhaken`, short: tr`Räknar på studsen`, gain: tr`Skotten studsar en gång extra`, color: '#ffd257', shards: 46 },
  { id: 'mod_skull', slot: 'sight', name: tr`Dödskallen`, short: tr`Avslutar`, gain: tr`+35 % skada på den som nästan är död`, color: '#ff9a3d', shards: 54 },
  { id: 'mod_breath', slot: 'sight', name: tr`Andetaget`, short: tr`Tiden håller andan`, gain: tr`Tiden saktar ett ögonblick när du skjuter i luften`, color: '#c9a2ff', shards: 60 },
  { id: 'mod_squint', slot: 'sight', name: tr`Skelögt`, short: tr`Siktar på två`, gain: tr`Ett svagare skott går till nån annan`, color: '#d79bff', shards: 58 },
  { id: 'mod_eye', slot: 'sight', name: tr`Glasögat`, short: tr`Vart tionde väljer själv`, gain: tr`Vart tionde skott väljer själv, slår hårt och blinkar först`, color: '#9ff0ff', shards: 64 },
  { id: 'mod_drum', slot: 'mag', name: tr`Trumma`, short: tr`Fyrtio skott, sen paus`, gain: tr`Skjuter 25 % fortare`, loss: tr`En sekunds paus vart fyrtionde skott`, color: '#b48cff', shards: 50 },
  { id: 'mod_quick', slot: 'mag', name: tr`Snabbladdare`, short: tr`Laddas av landningar`, gain: tr`Skjuter 30 % fortare i fem sekunder efter en perfekt landning`, color: '#ffcf5e', shards: 48 },
  { id: 'mod_wing', slot: 'mag', name: tr`Fallmagasin`, short: tr`Laddas medan du faller`, gain: tr`Plasman fylls på medan du faller`, color: '#ffe28a', shards: 44 },
  { id: 'mod_vine', slot: 'mag', name: tr`Svingmagasin`, short: tr`Laddas i repet`, gain: tr`Plasman fylls på medan du hänger i repet`, color: '#8dffb8', shards: 44 },
  { id: 'mod_last', slot: 'mag', name: tr`Sista kulan`, short: tr`Den sjätte är enorm`, gain: tr`Vart sjätte skott är tre gånger så hårt`, loss: tr`10 % mindre skada däremellan`, color: '#ffb04a', shards: 62 },
  { id: 'mod_heart', slot: 'mag', name: tr`Öppet sår`, short: tr`Betalar med hälsan`, gain: tr`När plasman är slut skjuter du med hälsan`, loss: tr`1 HP per skott`, color: '#ff5a78', shards: 46 },
  { id: 'mod_spare', slot: 'mag', name: tr`Reservpistolen`, short: tr`Aldrig helt tomt`, gain: tr`Svaga skott gratis när plasman är slut`, color: '#c98a52', shards: 50 },
  { id: 'mod_bucket', slot: 'mag', name: tr`Bottenlös hink`, short: tr`Nästan gratis`, gain: tr`Skotten kostar 60 % mindre plasma`, loss: tr`Vart tjugofemte smäller i ansiktet`, color: '#9aa6b0', shards: 56 },
  { id: 'mod_rabbit', slot: 'charm', name: tr`Kaninfoten`, short: tr`Ibland tur`, gain: tr`Fiender tappar ibland extra guld. Kaninen hade ingen tur.`, color: '#fff6dc', shards: 36 },
  { id: 'mod_mini', slot: 'charm', name: tr`Mini-Vex`, short: tr`Hänger med och skjuter`, gain: tr`Skjuter små skott på egen hand`, color: '#5dff9a', shards: 60 },
  { id: 'mod_bell', slot: 'charm', name: tr`Bjällran`, short: tr`Var fjärde plingar`, gain: tr`Vart fjärde skott slår 55 % hårdare`, color: '#ffd76a', shards: 52 },
  { id: 'mod_tag', slot: 'charm', name: tr`Ettans hundbricka`, short: tr`Växer om du är hel`, gain: tr`Starkare ju längre du klarar dig utan en smäll, upp till 30 %`, color: '#c4cdd4', shards: 58 },
  { id: 'mod_price', slot: 'charm', name: tr`Prislappen`, short: tr`Mer guld, argare folk`, gain: tr`+20 % guld`, loss: tr`Du tar 15 % mer skada`, color: '#e9b98a', shards: 34 },
  { id: 'mod_globe', slot: 'charm', name: tr`Snögloben`, short: tr`Volter fryser`, gain: tr`En landad volt fryser alla nära dig`, color: '#d6f7ff', shards: 64 },
  { id: 'mod_milk', slot: 'charm', name: tr`Mjölktanden`, short: tr`Tre snabba läker`, gain: tr`Tre döda på två sekunder läker 4 HP`, color: '#fff6dc', shards: 56 },
  { id: 'mod_urn', slot: 'charm', name: tr`Urnan`, short: tr`Var åttonde blir aska`, gain: tr`Var åttonde fiende blir ett moln av aska som skadar de andra`, color: '#c79bff', shards: 60 },
];

export const WEAPON_MODS = ALL;

export const modById = (id: string | undefined): WeaponModDef | undefined => ALL.find((m) => m.id === id) ?? TRAITS.find((m) => m.id === id);
