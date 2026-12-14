export const W = 1200;
export const H = 800;
export const WALL_W = 72;
export const SHAFT_L = WALL_W;
export const SHAFT_R = W - WALL_W;
export const SHAFT_W = SHAFT_R - SHAFT_L;
export const CEIL_SPIKE_H = 52;

export interface ZoneDef {
  id: string;
  min: number;
  name: string;
  nameEn: string;
  bgTop: string;
  bgBot: string;
  accent: string;
  fogColor: string;
  shaderMode: number; // 0: mine, 1: frost, 2: acid, 3: magma-heat, 4: crystal-prism, 5: void-core
}

export const ZONES: readonly ZoneDef[] = [
  { id: 'shaft9',  min: 0,    name: 'SCHAKT 9 // GRUVMYNNINGEN',    nameEn: 'SHAFT 9 // MINEHEAD',          bgTop: '#070d18', bgBot: '#131f33', accent: '#38e8ff', fogColor: 'rgba(56,232,255,0.06)',  shaderMode: 0 },
  { id: 'frost',   min: 350,  name: 'SEKTOR B // FROSTVALVEN',       nameEn: 'SECTOR B // FROST VAULTS',     bgTop: '#041322', bgBot: '#0b2d48', accent: '#67e8f9', fogColor: 'rgba(103,232,249,0.08)', shaderMode: 1 },
  { id: 'acid',    min: 800,  name: 'SEKTOR C // SYRASUMPEN',        nameEn: 'SECTOR C // ACID MIRE',        bgTop: '#07170d', bgBot: '#122f17', accent: '#84cc16', fogColor: 'rgba(132,204,22,0.08)',  shaderMode: 2 },
  { id: 'magma',   min: 1350, name: 'SEKTOR D // MAGMASMEDJAN',      nameEn: 'SECTOR D // MAGMA FORGE',      bgTop: '#210906', bgBot: '#3b1008', accent: '#f97316', fogColor: 'rgba(249,115,22,0.10)',  shaderMode: 3 },
  { id: 'crystal', min: 1950, name: 'SEKTOR E // KRISTALLKATEDRALEN', nameEn: 'SECTOR E // PRISM CATHEDRAL', bgTop: '#0d102b', bgBot: '#1f1650', accent: '#e879f9', fogColor: 'rgba(232,121,249,0.09)', shaderMode: 4 },
  { id: 'core',    min: 2550, name: 'SEKTOR Ω // ABYSSALA KÄRNAN',   nameEn: 'SECTOR Ω // ABYSSAL CORE',     bgTop: '#150524', bgBot: '#05010c', accent: '#c074ff', fogColor: 'rgba(192,116,255,0.12)', shaderMode: 5 },
];

export const ZONE_LORE: readonly [string, string, string, 'kaelen' | 'overseer' | 'vex'][] = [
  ['RIPPER-DOC KAELEN // LABB 9', 'DK', 'Vex! Dina cyber-thrusters är online! Kedja Hurricane Flips, skjut med rekylen i luften och stanna vid mina Autodocs för tyngre krom!', 'kaelen'],
  ['OVERSEER-9 // SÄKERHETS-AI', 'AI', 'VARNING: Bio-cybernetiskt objekt i Frostvalven. Fallande istappar, kryo-torn och Borr-mekanik aktiverad!', 'overseer'],
  ['RIPPER-DOC KAELEN // LABB 9', 'DK', 'Syrasumpen! Svinga dig i lyktorna med Sticky-piskan [LB] och spräng väggsprickor för hemliga Svartabörs-implantat!', 'kaelen'],
  ['OVERSEER-9 // SÄKERHETS-AI', 'AI', 'KRITISK NIVÅ: Magmasmedjan öppen. Smälta golv och Magma Saw-Drönare utplacerade. Aktiverar termisk utrotning.', 'overseer'],
  ['RIPPER-DOC KAELEN // LABB 9', 'DK', 'Kristallkatedralen! Prisma-strålarna bryter ljuset här nere — akta dig för Kristall-Mimics och ladda Overdrive!', 'kaelen'],
  ['VEX // CYBER-MEDVETANDE', 'VX', '…Krom och biomassa sjunger i takt här nere. Overseer-9 trodde jag var ett experiment — nu tar jag hela kärnan.', 'vex'],
];
