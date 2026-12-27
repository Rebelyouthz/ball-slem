import { tr } from '../i18n';

/*
 * The stage: how much of the shaft is on screen, in world units. A lying screen shows 1200 x 800. An
 * upright one shows a narrower shaft and far more of the way down. These are live bindings, so whoever
 * imports them always reads the size of the moment; nothing may copy them into a constant of its own.
 */
export let W = 1200;
export let H = 800;
export let SHAFT_L = 72;
export let SHAFT_R = W - SHAFT_L;
export let SHAFT_W = SHAFT_R - SHAFT_L;
/** The lower edge of what the thumbs leave free. The same as H when nothing covers the picture. */
export let CLEAR_H = H;
/** The depth counter reads at this height, about where Vex is held while falling. */
export let DEPTH_LINE = H * 0.57;
/** Where the bridge of an outpost stops. */
export let BRIDGE_LINE = H * 0.67;
export let UPRIGHT = false;

export const CEIL_SPIKE_H = 52;

export interface StageShape {
  w: number;
  h: number;
  /** Width of each wall. */
  wall: number;
  /** Share of the height that lies above the thumbs. */
  clear: number;
  upright: boolean;
}

/** How far outside the picture the walls are while Vex is in a tunnel that runs sideways. */
const OPEN = 70;
let wall = SHAFT_L;
let shape: StageShape;
/** The one that is used right now. */
export const stageShape = (): StageShape => shape ?? LYING;

/** In a tunnel there are no walls left and right. Everything that asks where they are gets an answer outside the picture. */
export function openWalls(open: boolean): void {
  SHAFT_L = open ? -OPEN : wall;
  SHAFT_R = W - SHAFT_L;
  SHAFT_W = SHAFT_R - SHAFT_L;
}

export const LYING: StageShape = { w: 1200, h: 800, wall: 72, clear: 1, upright: false };

/** Only `reshapeStage()` may call this: things in the shaft have to move along. */
export function setStage(s: StageShape): void {
  shape = s;
  W = s.w;
  H = s.h;
  wall = s.wall;
  SHAFT_L = s.wall;
  SHAFT_R = s.w - s.wall;
  SHAFT_W = SHAFT_R - SHAFT_L;
  CLEAR_H = Math.round(s.h * s.clear);
  UPRIGHT = s.upright;
  // Upright there is so much below that Vex can hang as close to the saws as on a lying screen.
  DEPTH_LINE = s.upright ? Math.max(360, Math.min(440, s.h * 0.37)) : s.h * 0.57;
  BRIDGE_LINE = s.upright ? Math.min(CLEAR_H - 90, s.h * 0.52) : s.h * 0.67;
}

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

/** From the top down. Everything that is made for an area is found by its place in here or by its id. */
export const ZONES: readonly ZoneDef[] = [
  { id: 'shaft9',  min: 0,    name: tr`Gruvmynningen`, sector: tr`Schakt 9`, bgTop: '#070d18', bgBot: '#131f33', accent: '#38e8ff', fogColor: 'rgba(56,232,255,0.06)', shaderMode: 0 },
  { id: 'glow',    min: 180,  name: tr`Lyseskogen`, sector: tr`Sektor A`, bgTop: '#04161a', bgBot: '#0c2f33', accent: '#5eead4', fogColor: 'rgba(94,234,212,0.08)', shaderMode: 0 },
  { id: 'frost',   min: 350,  name: tr`Frostvalven`, sector: tr`Sektor B`, bgTop: '#041322', bgBot: '#0b2d48', accent: '#67e8f9', fogColor: 'rgba(103,232,249,0.08)', shaderMode: 1 },
  { id: 'acid',    min: 800,  name: tr`Syrasumpen`, sector: tr`Sektor C`, bgTop: '#07170d', bgBot: '#122f17', accent: '#84cc16', fogColor: 'rgba(132,204,22,0.08)', shaderMode: 2 },
  { id: 'city',    min: 1080, name: tr`Sjunkna staden`, sector: tr`Gamla Randen`, bgTop: '#040f24', bgBot: '#0b2347', accent: '#5b9dff', fogColor: 'rgba(91,157,255,0.09)', shaderMode: 0 },
  { id: 'magma',   min: 1350, name: tr`Magmasmedjan`, sector: tr`Sektor D`, bgTop: '#210906', bgBot: '#3b1008', accent: '#f97316', fogColor: 'rgba(249,115,22,0.10)', shaderMode: 3 },
  { id: 'crystal', min: 1950, name: tr`Kristallkatedralen`, sector: tr`Sektor E`, bgTop: '#0d102b', bgBot: '#1f1650', accent: '#e879f9', fogColor: 'rgba(232,121,249,0.09)', shaderMode: 4 },
  { id: 'core',    min: 2550, name: tr`Abyssala kärnan`, sector: tr`Sektor Ω`, bgTop: '#150524', bgBot: '#05010c', accent: '#c074ff', fogColor: 'rgba(192,116,255,0.12)', shaderMode: 5 },
  { id: 'root',    min: 3000, name: tr`Rötterna`, sector: tr`Under kartan`, bgTop: '#140e06', bgBot: '#2c2010', accent: '#fbbf24', fogColor: 'rgba(251,191,36,0.08)', shaderMode: 0 },
  { id: 'heart',   min: 3900, name: tr`Hjärtat`, sector: tr`Längst ner`, bgTop: '#03150d', bgBot: '#07331f', accent: '#34f5a0', fogColor: 'rgba(52,245,160,0.10)', shaderMode: 0 },
];

/** Place of an area in the list. */
export const zoneAt = (depth: number): number => {
  let i = ZONES.length - 1;
  while (i > 0 && depth < ZONES[i].min) i--;
  return i;
};

export const ZONE_LORE: readonly [string, string, string, 'kaelen' | 'overseer' | 'vex'][] = [
  ['Dr Kaelen', 'DK', tr`Jag hör dig, Vex. Studsa på det du kan, skjut nedåt för att lyfta och stanna inte för länge.`, 'kaelen'],
  ['Dr Kaelen', 'DK', tr`Lyseskogen. Mossan är mjuk, där kan du landa hur högt ifrån som helst.`, 'kaelen'],
  ['Overseer-9', 'AI', tr`Objekt Vex-01 i Frostvalven. Istapparna släpper när du går under dem.`, 'overseer'],
  ['Dr Kaelen', 'DK', tr`Syrasumpen. Svinga i lyktorna och håll utkik efter sprickor i väggen.`, 'kaelen'],
  ['Dr Kaelen', 'DK', tr`Här bodde vi förut. Åk med vattenfallen, de bär dig ner utan att det gör ont.`, 'kaelen'],
  ['Overseer-9', 'AI', tr`Magmasmedjan är öppen. Golven håller inte länge. Det är meningen.`, 'overseer'],
  ['Dr Kaelen', 'DK', tr`Kristallerna bryter ljuset här nere. Lita inte på allt som glittrar.`, 'kaelen'],
  ['Vex', 'VX', tr`Det sjunger här nere. Jag var aldrig ett experiment. Jag var på väg hem.`, 'vex'],
  ['Dr Kaelen', 'DK', tr`Vex? Kartan är slut. Jag ser bara … rötter. Svinga dig fram, golven är få.`, 'kaelen'],
  ['Vex', 'VX', tr`Det slår. Hela berget slår. Hoppar jag på slaget bär det mig högre.`, 'vex'],
];
