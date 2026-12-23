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
  { id: 'skin_rose', name: 'Tuggummi', short: 'Prickar', color: '#ff8fc7', desc: 'Rosa rakt igenom, med prickar av socker.', pattern: 'dots', gold: 80 },
  { id: 'skin_honey', name: 'Honung', short: 'Vaxkaka', color: '#ffb52e', desc: 'Trög, gyllene och full av vaxkakor.', pattern: 'comb', gold: 80 },
  { id: 'skin_ink', name: 'Bläck', short: 'Nattsvart', color: '#6fa8ff', desc: 'Nästan svart. Bara kanten avslöjar dig.', pattern: 'swirl', gold: 120 },
  { id: 'skin_milk', name: 'Pärlemor', short: 'Skimmer', color: '#f1f4ff', desc: 'Vit som mjölk och skiftar i ljuset.', pattern: 'swirl', gold: 120 },
  { id: 'skin_ember', name: 'Glöd', short: 'Lava', color: '#ff6a3c', desc: 'Lava i ådrorna. Den är varm att klappa.', pattern: 'veins', gold: 190 },
  { id: 'skin_frost', name: 'Frost', short: 'Iskristaller', color: '#bdf1ff', desc: 'Iskristaller som växer under huden.', pattern: 'frost', gold: 190 },
  { id: 'skin_tiger', name: 'Tiger', short: 'Ränder', color: '#ff9f2e', desc: 'Randig, för den som jagar uppifrån.', pattern: 'stripes', gold: 260 },
  { id: 'skin_circuit', name: 'Kretskort', short: 'Ledningar', color: '#39e6d0', desc: 'Skarvs skämt. Ledningarna är på riktigt.', pattern: 'circuit', gold: 260 },
  { id: 'skin_galaxy', name: 'Galax', short: 'Stjärnor', color: '#a78bff', desc: 'En hel natthimmel, inlagd i gelé.', pattern: 'stars', from: 'Sjunde dagen' },
  { id: 'skin_gold', name: 'Guldgelé', short: 'Guldflagor', color: '#ffd257', desc: 'Flagor av rent guld som aldrig sjunker.', pattern: 'flakes', from: 'Djupkistan vid 800 m' },
  { id: 'skin_abyss', name: 'Avgrund', short: 'Sprickor', color: '#ff4a5e', desc: 'Sprickorna lyser. Något tittar ut.', pattern: 'cracks', from: 'Djupkistan vid 1 950 m' },
  { id: 'skin_aurora', name: 'Norrsken', short: 'Skiftar färg', color: '#6effc4', desc: 'Byter färg hela tiden, som himlen gjorde förr.', pattern: 'swirl', from: 'Andra veckans sjunde dag' },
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
  { id: 'paint_moss', name: 'Mossa', body: ['#08130c', '#1f4028', '#4b8a4f', '#c1ecb0'], parts: ['#0a100c', '#1d2a21', '#3b5142', '#8fae97'], gold: 45 },
  { id: 'paint_rust', name: 'Rost', body: ['#1a0a04', '#5a2712', '#b05a2a', '#ffc090'], parts: ['#140b08', '#38211a', '#6b4636', '#c39a86'], gold: 45 },
  { id: 'paint_hazard', name: 'Varning', body: ['#171102', '#8a6a06', '#f2c21c', '#fff2a8'], parts: ['#050505', '#141414', '#2c2c2e', '#7d7d82'], gold: 90 },
  { id: 'paint_ice', name: 'Is', body: ['#06202b', '#3d8ba3', '#a4e6f7', '#ffffff'], parts: ['#081820', '#22485a', '#4f8aa0', '#bfeaf7'], gold: 90 },
  { id: 'paint_berry', name: 'Bär', body: ['#1f0418', '#7a1657', '#dc3d9c', '#ffc2e6'], parts: ['#140612', '#3a1836', '#6d3a66', '#c79bc0'], gold: 90 },
  { id: 'paint_night', name: 'Svart krom', body: ['#020305', '#0b0e14', '#262c38', '#aebad0'], parts: ['#020305', '#080a0e', '#181c25', '#6e788c'], from: 'Tredje dagen' },
  { id: 'paint_blood', name: 'Karmin', body: ['#1c0305', '#6d0f18', '#d22a35', '#ffb3b0'], parts: ['#0d0506', '#2a1416', '#4d2b2e', '#a98386'], from: 'Djupkistan vid 550 m' },
  { id: 'paint_gold', name: 'Guld', body: ['#1f1002', '#8a5410', '#dc9a28', '#ffeaa6'], parts: ['#180d03', '#4f320f', '#94641f', '#e5bf73'], from: 'Djupkistan vid 1 350 m' },
];

export const paintById = (id: string | undefined): PaintDef | undefined => PAINTS.find((p) => p.id === id);
