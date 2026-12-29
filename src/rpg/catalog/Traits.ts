import { tr } from '../../i18n';
import type { WeaponModDef } from './WeaponMods';

/** What kind of person a weapon is. One at a time, learned once, and free to move between the weapons. */
export const ELEMENTS: readonly { id: string; name: string; color: string }[] = [
  { id: 'blixt', name: tr`Blixt`, color: '#5ad1ff' },
  { id: 'magma', name: 'Magma', color: '#ff8a3c' },
  { id: 'syra', name: tr`Syra`, color: '#9dff4a' },
  { id: 'krono', name: tr`Krono`, color: '#ffd76a' },
  { id: 'kinetik', name: tr`Kinetik`, color: '#7df0e0' },
  { id: 'kristall', name: tr`Kristall`, color: '#ff8ad8' },
];

const rows: readonly (readonly [id: `eg_${string}`, name: string, gain: string, shards: number])[] = [
  ['eg_static', tr`Statisk`, tr`En landad volt skjuter gnistor åt alla håll`, 34],
  ['eg_chained', tr`Kedjad`, tr`Var tredje träff hoppar vidare till nästa`, 46],
  ['eg_awake', tr`Vaken`, tr`Du skjuter 40 % fortare under 30 % hälsa`, 40],
  ['eg_charged', tr`Laddad`, tr`En lyckad parering ger 40 plasma`, 30],
  ['eg_linked', tr`Kopplad`, tr`Alla som står nära målet får en fjärdedel av skadan`, 58],
  ['eg_nervous', tr`Nervös`, tr`Skjuter själv när någon står bakom dig`, 44],
  ['eg_hot', tr`Hetsig`, tr`Skadan växer medan du skjuter, upp till +40 %`, 48],
  ['eg_smoky', tr`Rökig`, tr`Dashen tänder dem du passerar`, 38],
  ['eg_burst', tr`Sprängd`, tr`Den du skjuter till döds smäller`, 60],
  ['eg_glowing', tr`Glödande`, tr`Den som kommer för nära börjar brinna`, 46],
  ['eg_stubborn', tr`Envis`, tr`Var femte träff tänder eld`, 32],
  ['eg_toasted', tr`Rostad`, tr`Fiender som brinner upp läker dig 2 HP`, 40],
  ['eg_hungry', tr`Hungrig`, tr`Var tionde död läker 3 HP`, 34],
  ['eg_slimy', tr`Slemmig`, tr`Var sjätte träff får fienden att halka`, 36],
  ['eg_corrosive', tr`Fräten`, tr`60 % mer skada på eliter`, 44],
  ['eg_yeast', tr`Jäst`, tr`Sluta skjuta så växer nästa skott, upp till dubbelt`, 50],
  ['eg_contagious', tr`Smittsam`, tr`Dör någon som brinner hoppar elden till grannarna`, 52],
  ['eg_sticky', tr`Klibbig`, tr`Skottet sitter kvar och biter en gång till`, 42],
  ['eg_patient', tr`Tålmodig`, tr`Första skottet efter en sekunds vila är dubbelt`, 38],
  ['eg_late', tr`Sen`, tr`Var fjärde träff kommer en gång till, mycket hårdare`, 46],
  ['eg_rewound', tr`Spolad`, tr`Skott som missar vänder till närmaste fiende`, 56],
  ['eg_tough', tr`Seg`, tr`Fiender nära dig rör sig en tredjedel långsammare`, 44],
  ['eg_borrowed', tr`Lånad`, tr`En smäll per dyk blir ogjord`, 64],
  ['eg_tired', tr`Trött`, tr`Skjuter långsammare men slår 60 % hårdare`, 40],
  ['eg_boastful', tr`Skrytsam`, tr`25 % mer skada i tre sekunder efter en volt`, 40],
  ['eg_heavy', tr`Tung`, tr`Fall gör skotten hårdare, upp till +50 %`, 44],
  ['eg_rolling', tr`Rullig`, tr`Fart gör skotten hårdare, upp till +35 %`, 38],
  ['eg_bouncy', tr`Studsig`, tr`Varje skott studsar en gång till`, 52],
  ['eg_curious', tr`Nyfiken`, tr`4 % starkare för varje ny sorts fiende i dyket`, 48],
  ['eg_slippery', tr`Hal`, tr`Var åttonde smäll glider förbi`, 50],
  ['eg_greedy', tr`Girig`, tr`Ibland tappar en fiende en skärva`, 56],
  ['eg_glittery', tr`Glittrig`, tr`Var femte fiende är värd 5 guld extra`, 34],
  ['eg_sharp', tr`Skarp`, tr`Var sjätte träff spricker i tre splitter`, 50],
  ['eg_empty', tr`Tom`, tr`70 % mer skada när plasman nästan är slut`, 40],
  ['eg_mirrored', tr`Speglad`, tr`Ibland kommer två av samma skott`, 54],
  ['eg_expensive', tr`Dyr`, tr`Skotten kostar 30 % mer och slår 30 % hårdare`, 36],
];

/** Six for each element, in the order of the elements. */
export const TRAITS: readonly WeaponModDef[] = rows.map(([id, name, gain, shards], i) => {
  const kind = ELEMENTS[Math.floor(i / 6)];
  return { id, slot: 'trait', name, short: kind.name, gain, color: kind.color, shards };
});
