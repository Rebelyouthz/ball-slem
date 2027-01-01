import { decimals, tr } from '../i18n';
import { saveStore } from './SaveStore';

/**
 * What the tank adds. Every time Vex dies, Kaelen grows a new one from the jam jar, and one small thing
 * about it is better than before. It costs nothing but the life, so no dive is ever for nothing.
 */
export type TraitId = 'hide' | 'bite' | 'legs' | 'spring' | 'nose' | 'core' | 'brain' | 'pull' | 'heavy' | 'nerve' | 'glue' | 'cell' | 'tooth' | 'brake' | 'heat' | 'ear' | 'dry' | 'drop' | 'word'
  | 'silk' | 'buckler' | 'sleight' | 'bubble' | 'boot' | 'salvage' | 'jam' | 'dynamo' | 'frostline' | 'skates' | 'lunch' | 'veil' | 'pulse' | 'foil';

export interface Trait {
  id: TraitId;
  art?: string;
  name: string;
  /** What one step of it gives, in the unit the text uses. */
  per: number;
  text(total: string): string;
  /** What Kaelen says about it. */
  note: string;
}

export function traitChange(t: Trait, rank: number): string {
  const value = (level: number) => decimals(Math.round(t.per * level * 10) / 10);
  if (rank >= RANKS) return t.text(value(RANKS));
  return t.text(rank ? `${value(rank)} → ${value(rank + 1)}` : value(1));
}

export const TRAITS: readonly Trait[] = [
  { id: 'hide', name: tr`Segare hinna`, per: 2, text: (n) => `+${n} max HP`, note: tr`Lite mindre soppa, lite mer gelé.` },
  { id: 'bite', name: tr`Vassare skott`, per: 1.5, text: (n) => tr`+${n} % vapenskada`, note: tr`Du spottar hårdare än förut.` },
  { id: 'legs', name: tr`Snabbare rull`, per: 1, text: (n) => tr`+${n} % fart`, note: tr`Rundare. Jag mätte.` },
  { id: 'spring', name: tr`Mer spänst`, per: 0.6, text: (n) => tr`+${n} % hoppkraft`, note: tr`Du studsade ur skålen två gånger.` },
  { id: 'nose', name: tr`Klibbiga fingrar`, per: 2, text: (n) => tr`+${n} % guld`, note: tr`Mynten fastnar nästan av sig själva.` },
  { id: 'core', name: tr`Större kärna`, per: 3, text: (n) => `+${n} max plasma`, note: tr`Den lyser när du sover. Fint, faktiskt.` },
  { id: 'brain', name: tr`Fler veck`, per: 2, text: (n) => `+${n} % XP`, note: tr`Var de sitter vet jag inte. Men de är fler.` },
  { id: 'pull', name: tr`Starkare dragning`, per: 4, text: (n) => tr`+${n} % räckvidd för magneten`, note: tr`Håll dig borta från mina skruvmejslar.` },
  { id: 'heavy', name: tr`Tyngre mage`, per: 3, text: (n) => tr`+${n} % stampskada`, note: tr`Det är inte fett. Det är täthet.` },
  { id: 'nerve', art: 'jump_wall', name: tr`Kantnerv`, per: 4, text: (n) => tr`+${n} ms efter kanten`, note: tr`Benen är valfria.` },
  { id: 'glue', art: 'rope_swing', name: tr`Seg tråd`, per: 60, text: (n) => tr`+${n} ms combotid`, note: tr`Dra ut på lidandet.` },
  { id: 'cell', art: 'rel_plasmacore', name: tr`Bubbelcell`, per: 2, text: (n) => tr`+${n} % plasmaregen`, note: tr`Ladda ur ansvarsfullt.` },
  { id: 'tooth', art: 'shot_crit', name: tr`Mjölktand`, per: 0.5, text: (n) => tr`+${n} % kritisk chans`, note: tr`Hittade den i någon annan.` },
  { id: 'brake', art: 'core_airgyro', name: tr`Dödsryck`, per: 1, text: (n) => tr`+${n} % snabbare dashladdning`, note: tr`Reflexerna överlevde.` },
  { id: 'heat', art: 'core_berserk', name: tr`Feberdröm`, per: 1, text: (n) => tr`+${n} % mer Overdrive`, note: tr`Helt normalt. För ett lik.` },
  { id: 'ear', art: 'rel_cryocool', name: tr`Öronpropp`, per: .5, text: n => tr`−${n} värme vid perfekt landning · 1/s`, note: tr`Jag hör inte längre när knäna går av.` },
  { id: 'dry', art: 'rel_fluxcoil', name: tr`Torr bakom ögat`, per: 1, text: n => tr`+${n} plasma när du hoppar ur vatten · en gång per bassäng`, note: tr`Handduken bad om förflyttning.` },
  { id: 'drop', art: 'rel_bioheart', name: tr`Reservdroppe`, per: 2, text: n => tr`+${n} plasma efter sista möjliga salvan · en gång per dyk`, note: tr`Alltid en skvätt kvar i kinden.` },
  { id: 'word', art: 'rel_slimewhip', name: tr`Sista ordet`, per: 40, text: n => tr`+10 % stampskada om du stampar inom ${n} ms efter perfekt linsläpp`, note: tr`Säg det med hela kroppen.` },
  { id: 'silk', name: tr`Tarmsnöre`, per: 3, text: n => tr`+${n} px räckvidd för rep och krok`, note: tr`Dra i tråden. Ignorera skriket.` },
  { id: 'buckler', name: tr`Returplåt`, per: 2, text: n => tr`+${n} px pareringsradie`, note: tr`Reklamationer i överljudsfart.` },
  { id: 'sleight', name: tr`Flådig fångst`, per: 3, text: n => tr`+${n} % skada på första salvan inom 0,65 s efter vapenfångst i luften`, note: tr`Fem fingrar. Fyra efter repetitionen.` },
  { id: 'bubble', name: tr`Hjärnbubbla`, per: 12, text: n => tr`+${n} ms skydd efter perfekt huvudstuds`, note: tr`Nu levereras hjärnan separat.` },
  { id: 'boot', name: tr`Väggfjäder`, per: 1.5, text: n => tr`+${n} % sidofart vid första väggsparken per hopp`, note: tr`Vi hittade skon. Foten är kvar i väggen.` },
  { id: 'salvage', name: tr`Broskatt`, per: 24, text: n => tr`+${n} px magneträckvidd vid utposten`, note: tr`Allt som inte sitter fast är ditt. Även skruvarna.` },
  { id: 'jam', name: tr`Geléreserv`, per: 1, text: n => tr`+${n} HP vid perfekt långlandning · en gång per zon`, note: tr`Jordgubbssmak. Vi har inga jordgubbar.` },
  { id: 'dynamo', name: tr`Bakström`, per: 2, text: n => tr`+${n} % skada från parerade skott`, note: tr`Nu med extra ånger hos avsändaren.` },
  { id: 'frostline', name: tr`Iskrok`, per: 1, text: n => tr`−${n} värme vid perfekt linsläpp`, note: tr`Tungan satt fast till våren.` },
  { id: 'skates', name: tr`Skallskridskor`, per: 35, text: n => tr`−${n} ms dashladdning på andra huvudet i samma hopp`, note: tr`Hjul ingår. Hjälm säljs separat.` },
  { id: 'lunch', name: tr`Matlåda`, per: 1, text: n => tr`+${n} HP från träkistor`, note: tr`Ät runt spikarna.` },
  { id: 'pulse', art: 'stat_rate', name: tr`Snabbare puls`, per: .6, text: n => tr`+${n} % eldhastighet`, note: tr`Två slag mellan skotten. Nu bara ett.` },
  { id: 'foil', art: 'core_biosync', name: tr`Stötdämpning`, per: .5, text: n => tr`−${n} % mottagen skada`, note: tr`Jag lade lite bubbelplast mellan lagren.` },
  { id: 'veil', name: tr`Spökhinna`, per: 40, text: n => tr`+${n} ms skydd när du hämtar din gamla klump`, note: tr`Du passar i dig själv.` },
];

/** Steps there are of each. */
export const RANKS = 10;
/** Things to choose between. */
const HAND = 3;

export interface GrowthSave {
  ranks: Partial<Record<TraitId, number>>;
  /** What the tank has ready and nobody has chosen from yet. It does not change by looking away. */
  offer: TraitId[] | null;
  favorite?: TraitId;
  skipped?: number;
}

/** Hoisted, because the save and this file need each other. */
export function newGrowth(): GrowthSave {
  return { ranks: {}, offer: null };
}

const save = (): GrowthSave => saveStore.data.growth;

export const traitOf = (id: TraitId): Trait => TRAITS.find((t) => t.id === id)!;
export const rankOf = (id: TraitId): number => Math.min(RANKS, save().ranks[id] ?? 0);
/** How much there is of one, in the unit of its text. */
export const grown = (id: TraitId): number => rankOf(id) * traitOf(id).per;
/** The same as a share: 0.06 for 6 %. */
export const grownShare = (id: TraitId): number => grown(id) / 100;
export const timesGrown = (): number => TRAITS.reduce((n, t) => n + rankOf(t.id), 0);

/** Metres a dive has to go before there is enough of it to grow from. More for every time, but never far. */
export const growthNeed = (): number => Math.min(300, 60 + timesGrown() * 5);

export const tankFull = () => TRAITS.every(t=>rankOf(t.id)===RANKS);

/** Zero means the favourite is already in hand. Existing offers never change the countdown. */
export function favouriteDue() {
  const g=save();
  if(!g.favorite || !TRAITS.some(t=>t.id===g.favorite) || rankOf(g.favorite)>=RANKS)return;
  if(g.offer?.includes(g.favorite))return 0;
  return 3-Math.min(2,Math.max(0,Math.floor(g.skipped??0)));
}

export const growthOffer = (): readonly TraitId[] | null => save().offer;

/** A dive has ended. True when there is something to choose at home. */
export function earnGrowth(metres: number, dice: () => number = Math.random): boolean {
  const g = save();
  if (g.offer) return true;
  if (metres < growthNeed()) return false;
  const left = TRAITS.filter((t) => rankOf(t.id) < RANKS).map((t) => t.id);
  if (!left.length) return false;
  for (let i = left.length - 1; i > 0; i--) {
    const k = Math.floor(dice() * (i + 1));
    [left[i], left[k]] = [left[k], left[i]];
  }
  g.offer = left.slice(0, HAND);
  const favorite=g.favorite;
  if (favorite && left.includes(favorite)) {
    if (!g.offer.includes(favorite) && (g.skipped??0)>=2) g.offer[0]=favorite;
    g.skipped=g.offer.includes(favorite)?0:(g.skipped??0)+1;
  }
  saveStore.save();
  return true;
}

export function grow(id: TraitId): boolean {
  const g = save();
  if (!g.offer?.includes(id)) return false;
  g.ranks[id] = rankOf(id) + 1;
  if(g.favorite===id && rankOf(id)>=RANKS){g.favorite=undefined;g.skipped=0}
  g.offer = null;
  saveStore.save();
  return true;
}

export function pinTrait(id?:TraitId) {
  const g=save();
  if (id===g.favorite || (id && (!TRAITS.some(t=>t.id===id) || rankOf(id)>=RANKS))) return;
  g.favorite=id;
  g.skipped=0;
  saveStore.save();
}

/** Snapshot the tank once when the dive starts. Drills and competitive dives use base ranges. */
export function stuntGrowth(active: boolean) {
  return {
    coolRelease: active ? grown('frostline') : 0,
    secondHead: active ? grown('skates') / 1000 : 0,
    chestHP: active ? grown('lunch') : 0,
    reunionGuard: active ? grown('veil') / 1000 : 0,
    wallBoost: active ? grownShare('boot') : 0,
    dockRange: active ? grown('salvage') : 0,
    jamHP: active ? grown('jam') : 0,
    reflectedBoost: active ? grownShare('dynamo') : 0,
    extraReach: active ? grown('silk') : 0,
    parryBonus: active ? grown('buckler') : 0,
    catchBonus: active ? grownShare('sleight') : 0,
    flipGuard: active ? grown('bubble') / 1000 : 0,
  };
}
