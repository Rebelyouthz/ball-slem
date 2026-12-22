export const W = 1200;
export const H = 800;
export const WALL_W = 72;
export const SHAFT_L = WALL_W;
export const SHAFT_R = W - WALL_W;
export const SHAFT_W = SHAFT_R - SHAFT_L;
export const CEIL_SPIKE_H = 52;
/** The depth counter reads at this height, about where Vex is held while falling. */
export const DEPTH_LINE = H * 0.57;

export interface ZoneDef {
  id: string;
  min: number;
  name: string;
  sector: string;
  bgTop: string;
  bgBot: string;
  accent: string;
  fogColor: string;
  shaderMode: number; // 0: mine, 1: frost, 2: acid, 3: magma-heat, 4: crystal-prism, 5: void-core
}

export const ZONES: readonly ZoneDef[] = [
  { id: 'shaft9',  min: 0,    name: 'Gruvmynningen', sector: 'Schakt 9',           bgTop: '#070d18', bgBot: '#131f33', accent: '#38e8ff', fogColor: 'rgba(56,232,255,0.06)',  shaderMode: 0 },
  { id: 'frost',   min: 350,  name: 'Frostvalven', sector: 'Sektor B',      bgTop: '#041322', bgBot: '#0b2d48', accent: '#67e8f9', fogColor: 'rgba(103,232,249,0.08)', shaderMode: 1 },
  { id: 'acid',    min: 800,  name: 'Syrasumpen', sector: 'Sektor C',         bgTop: '#07170d', bgBot: '#122f17', accent: '#84cc16', fogColor: 'rgba(132,204,22,0.08)',  shaderMode: 2 },
  { id: 'magma',   min: 1350, name: 'Magmasmedjan', sector: 'Sektor D',       bgTop: '#210906', bgBot: '#3b1008', accent: '#f97316', fogColor: 'rgba(249,115,22,0.10)',  shaderMode: 3 },
  { id: 'crystal', min: 1950, name: 'Kristallkatedralen', sector: 'Sektor E',  bgTop: '#0d102b', bgBot: '#1f1650', accent: '#e879f9', fogColor: 'rgba(232,121,249,0.09)', shaderMode: 4 },
  { id: 'core',    min: 2550, name: 'Abyssala kärnan', sector: 'Sektor Ω',      bgTop: '#150524', bgBot: '#05010c', accent: '#c074ff', fogColor: 'rgba(192,116,255,0.12)', shaderMode: 5 },
];

export const ZONE_LORE: readonly [string, string, string, 'kaelen' | 'overseer' | 'vex'][] = [
  ['Dr Kaelen', 'DK', 'Jag hör dig, Vex. Studsa på det du kan, skjut nedåt för att lyfta och stanna inte för länge.', 'kaelen'],
  ['Overseer-9', 'AI', 'Objekt Vex-01 i Frostvalven. Istapparna släpper när du går under dem.', 'overseer'],
  ['Dr Kaelen', 'DK', 'Syrasumpen. Svinga i lyktorna och håll utkik efter sprickor i väggen.', 'kaelen'],
  ['Overseer-9', 'AI', 'Magmasmedjan är öppen. Golven håller inte länge. Det är meningen.', 'overseer'],
  ['Dr Kaelen', 'DK', 'Kristallerna bryter ljuset här nere. Lita inte på allt som glittrar.', 'kaelen'],
  ['Vex', 'VX', 'Det sjunger här nere. Jag var aldrig ett experiment. Jag var på väg hem.', 'vex'],
];
