export type SlimeClassId = 'vex01' | 'obsidian' | 'volt9' | 'myco' | 'chronozero';

export interface SlimeClassDef {
  id: SlimeClassId;
  name: string;
  title: string;
  color: string;
  unlockShards: number;
  minRuns: number;
  minDepth: number;
  desc: string;
  startImplant?: string;
}

export const SLIME_CLASSES: readonly SlimeClassDef[] = [
  {
    id: 'vex01',
    name: 'Vex-01',
    title: 'Originalet',
    color: '#2ef79f',
    unlockShards: 0,
    minRuns: 0,
    minDepth: 0,
    desc: 'Snabb i vändningarna och förlåtande. Ett tryggt val i hela schaktet.',
  },
  {
    id: 'obsidian',
    name: 'Obsidian-X',
    title: 'Tung krossare',
    color: '#818cf8',
    unlockShards: 40,
    minRuns: 1,
    minDepth: 220,
    desc: 'Tung som berget. Varje hård landning skakar marken.',
    startImplant: 'core_berserk',
  },
  {
    id: 'volt9',
    name: 'Volt-9',
    title: 'Snabb i luften',
    color: '#22d3ee',
    unlockShards: 90,
    minRuns: 2,
    minDepth: 450,
    desc: 'Rör knappt marken. Fäller en fiende i luften och dashar igen direkt.',
    startImplant: 'thr_microjets',
  },
  {
    id: 'myco',
    name: 'Myco-Ω',
    title: 'Syraalkemist',
    color: '#84cc16',
    unlockShards: 150,
    minRuns: 3,
    minDepth: 850,
    desc: 'Gift är mat. Går på is och väggar som om det vore golv.',
    startImplant: 'mem_smartgrip',
  },
  {
    id: 'chronozero',
    name: 'Chrono-Zero',
    title: 'Tidsböjare',
    color: '#ffbe3b',
    unlockShards: 240,
    minRuns: 4,
    minDepth: 1350,
    desc: 'Slår en perfekt flip och går vidare medan resten av världen står still.',
    startImplant: 'core_sandevistan',
  },
];
