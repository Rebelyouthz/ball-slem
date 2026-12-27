import { tr } from '../../i18n';

/** Colours for Vex and paint for the weapons. They change nothing but how things look. */
export type SkinPattern = 'veins' | 'frost' | 'dots' | 'stripes' | 'circuit' | 'stars' | 'flakes' | 'cracks' | 'comb' | 'swirl' | '';

export interface SkinDef {
  id: string;
  name: string;
  color: string;
  desc: string;
  pattern: SkinPattern;
  /** What is in it, in a word or two. */
  short: string;
  /** Gold. Without a price it is a prize, and `from` says where it is won. */
  gold?: number;
  from?: string;
}

export const SKINS: readonly SkinDef[] = [
  { id: 'skin_rose', name: tr`Tuggummi`, short: tr`Prickar`, color: '#ff8fc7', desc: tr`Rosa rakt igenom, med prickar av socker.`, pattern: 'dots', gold: 130 },
  { id: 'skin_honey', name: tr`Honung`, short: tr`Vaxkaka`, color: '#ffb52e', desc: tr`Trög, gyllene och full av vaxkakor.`, pattern: 'comb', gold: 130 },
  { id: 'skin_ink', name: tr`Bläck`, short: tr`Nattsvart`, color: '#6fa8ff', desc: tr`Nästan svart. Bara kanten avslöjar dig.`, pattern: 'swirl', gold: 190 },
  { id: 'skin_milk', name: tr`Pärlemor`, short: tr`Skimmer`, color: '#f1f4ff', desc: tr`Vit som mjölk och skiftar i ljuset.`, pattern: 'swirl', gold: 190 },
  { id: 'skin_ember', name: tr`Glöd`, short: 'Lava', color: '#ff6a3c', desc: tr`Lava i ådrorna. Den är varm att klappa.`, pattern: 'veins', gold: 300 },
  { id: 'skin_frost', name: 'Frost', short: tr`Iskristaller`, color: '#bdf1ff', desc: tr`Iskristaller som växer under huden.`, pattern: 'frost', gold: 300 },
  { id: 'skin_tiger', name: 'Tiger', short: tr`Ränder`, color: '#ff9f2e', desc: tr`Randig, för den som jagar uppifrån.`, pattern: 'stripes', gold: 420 },
  { id: 'skin_circuit', name: tr`Kretskort`, short: tr`Ledningar`, color: '#39e6d0', desc: tr`Skarvs skämt. Ledningarna är på riktigt.`, pattern: 'circuit', gold: 420 },
  { id: 'skin_galaxy', name: tr`Galax`, short: tr`Stjärnor`, color: '#a78bff', desc: tr`En hel natthimmel, inlagd i gelé.`, pattern: 'stars', from: tr`Sjunde dagen` },
  { id: 'skin_gold', name: tr`Guldgelé`, short: tr`Guldflagor`, color: '#ffd257', desc: tr`Flagor av rent guld som aldrig sjunker.`, pattern: 'flakes', from: tr`Djupkistan vid 800 m` },
  { id: 'skin_abyss', name: tr`Avgrund`, short: tr`Sprickor`, color: '#ff4a5e', desc: tr`Sprickorna lyser. Något tittar ut.`, pattern: 'cracks', from: tr`Djupkistan vid 1 950 m` },
  { id: 'skin_aurora', name: tr`Norrsken`, short: tr`Skiftar färg`, color: '#6effc4', desc: tr`Byter färg hela tiden, som himlen gjorde förr.`, pattern: 'swirl', from: tr`Andra veckans sjunde dag` },
  { id: 'skin_mother', name: tr`Modersgelé`, short: tr`Guldstjärnor`, color: '#1fd68a', desc: tr`Djupgrön, med samma ljus i sig som hon har.`, pattern: 'stars', from: tr`Längst ner, i Hjärtat` },
  { id: 'skin_ghost', name: tr`Vålnad`, short: tr`Lite genomskinlig`, color: '#b8ffe0', desc: tr`Du har dött så ofta att det syns.`, pattern: 'swirl', from: tr`Hela setet: Döden` },
  { id: 'skin_feather', name: tr`Fjäder`, short: tr`Dun`, color: '#bff7ee', desc: tr`Så lätt att golvet knappt märker dig.`, pattern: 'flakes', from: tr`Hela setet: Landningen` },
  { id: 'skin_disco', name: tr`Disko`, short: tr`Glitter`, color: '#e08bff', desc: tr`Någon svalde en spegelkula. Det var du.`, pattern: 'dots', from: tr`Hela setet: Stilen` },
  { id: 'skin_treasure', name: tr`Skattkista`, short: tr`Guldmynt`, color: '#ff9a4d', desc: tr`Allt du öppnat sitter kvar i dig.`, pattern: 'comb', from: tr`Hela setet: Kistorna` },
  { id: 'skin_steel', name: tr`Borstat stål`, short: tr`Nitar`, color: '#a9c7ea', desc: tr`Rost polerade dig. Du blev kär.`, pattern: 'stripes', from: tr`Hela setet: Verkstaden` },
  { id: 'skin_lantern', name: tr`Lykta`, short: tr`Varmt sken`, color: '#ff7d5c', desc: tr`Det lyser i fönstren, och i dig.`, pattern: 'veins', from: tr`Hela setet: Byn` },
  { id: 'skin_trench', name: tr`Djuphav`, short: tr`Ådror av ljus`, color: '#5b8dff', desc: tr`Ingen har sett den här färgen. Det är för mörkt där nere.`, pattern: 'circuit', from: tr`Hela setet: Djupet` },
  { id: 'skin_party', name: tr`Kalas`, short: tr`Konfetti`, color: '#ffd34d', desc: tr`Du är festen.`, pattern: 'dots', from: tr`Hela setet: Dumheterna` },
  { id: 'skin_supreme', name: tr`Supreme`, short: tr`Svart guld`, color: '#ffcf4d', desc: tr`Alla 72 emblem. Du kan sluta nu. Det kommer du inte att göra.`, pattern: 'veins', from: tr`Alla åtta seten` },
];

export const skinById = (id: string | undefined): SkinDef | undefined => SKINS.find((s) => s.id === id);

type Metal = readonly [line: string, dark: string, mid: string, light: string];

export interface PaintDef {
  id: string;
  name: string;
  /** The body of the weapon, and everything bolted to it. */
  body: Metal;
  parts: Metal;
  gold?: number;
  from?: string;
}

export const PAINTS: readonly PaintDef[] = [
  { id: 'paint_moss', name: tr`Mossa`, body: ['#08130c', '#1f4028', '#4b8a4f', '#c1ecb0'], parts: ['#0a100c', '#1d2a21', '#3b5142', '#8fae97'], gold: 70 },
  { id: 'paint_rust', name: tr`Rost`, body: ['#1a0a04', '#5a2712', '#b05a2a', '#ffc090'], parts: ['#140b08', '#38211a', '#6b4636', '#c39a86'], gold: 70 },
  { id: 'paint_hazard', name: tr`Varning`, body: ['#171102', '#8a6a06', '#f2c21c', '#fff2a8'], parts: ['#050505', '#141414', '#2c2c2e', '#7d7d82'], gold: 140 },
  { id: 'paint_ice', name: tr`Is`, body: ['#06202b', '#3d8ba3', '#a4e6f7', '#ffffff'], parts: ['#081820', '#22485a', '#4f8aa0', '#bfeaf7'], gold: 140 },
  { id: 'paint_berry', name: tr`Bär`, body: ['#1f0418', '#7a1657', '#dc3d9c', '#ffc2e6'], parts: ['#140612', '#3a1836', '#6d3a66', '#c79bc0'], gold: 140 },
  { id: 'paint_night', name: tr`Svart krom`, body: ['#020305', '#0b0e14', '#262c38', '#aebad0'], parts: ['#020305', '#080a0e', '#181c25', '#6e788c'], from: tr`Tredje dagen` },
  { id: 'paint_blood', name: tr`Karmin`, body: ['#1c0305', '#6d0f18', '#d22a35', '#ffb3b0'], parts: ['#0d0506', '#2a1416', '#4d2b2e', '#a98386'], from: tr`Djupkistan vid 550 m` },
  { id: 'paint_gold', name: tr`Guld`, body: ['#1f1002', '#8a5410', '#dc9a28', '#ffeaa6'], parts: ['#180d03', '#4f320f', '#94641f', '#e5bf73'], from: tr`Djupkistan vid 1 350 m` },
];

export const paintById = (id: string | undefined): PaintDef | undefined => PAINTS.find((p) => p.id === id);
