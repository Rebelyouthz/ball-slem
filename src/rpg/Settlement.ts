import type { IconName } from '../ui/Icons';

/**
 * The base at the mouth of the shaft. Every building works from the start, so nothing the player
 * already had is locked away. Building it out adds a small permanent bonus and lights it up in
 * the surface scene.
 */
export type BuildingId = 'clinic' | 'forge' | 'genelab' | 'pods' | 'mast' | 'refinery' | 'vault';

/** The lab tab a building leads to, when it has one. */
export type BuildingRoom = 'meta' | 'armory' | 'ripper' | 'story' | 'rewards' | 'classes';

export interface BuildingDef {
  id: BuildingId;
  name: string;
  icon: IconName;
  color: string;
  room?: BuildingRoom;
  roomLabel?: string;
  desc: string;
  /** Bonus per level and how to write it out. */
  perLevel: number;
  bonus: (total: number) => string;
  /** What the crew adds at level 1, 2 and 3. */
  stages: readonly [string, string, string];
  costs: readonly [number, number, number];
}

export const BUILDING_MAX_LEVEL = 3;

export const BUILDINGS: readonly BuildingDef[] = [
  {
    id: 'clinic',
    name: 'Kaelens klinik',
    icon: 'chip',
    color: '#5fd9f5',
    room: 'ripper',
    roomLabel: 'Gå till ripperdoc',
    desc: 'Här opererar Kaelen in krom i Vex. En bättre klinik låter kroppen bära tyngre implantat.',
    perLevel: 5,
    bonus: (t) => `+${t} MW bio-tolerans`,
    stages: ['Operationssalen får ström', 'Sterilrum och kylaggregat', 'Neonskylt och nattskift'],
    costs: [190, 620, 1800],
  },
  {
    id: 'forge',
    name: 'Vapensmedjan',
    icon: 'hammer',
    color: '#ff9a4a',
    room: 'armory',
    roomLabel: 'Gå till vapen',
    desc: 'Smedjan trimmar allt som skjuter. Varje nivå ger mer skada med alla vapen.',
    perLevel: 4,
    bonus: (t) => `+${t} % vapenskada`,
    stages: ['Ässjan tänds', 'Tung press och svetsbås', 'Dubbla ässjor dygnet runt'],
    costs: [190, 620, 1800],
  },
  {
    id: 'genelab',
    name: 'Genlabbet',
    icon: 'dna',
    color: '#3df2a0',
    room: 'meta',
    roomLabel: 'Gå till genetik',
    desc: 'Tanken där Vex celler odlas. Ett bättre labb ger mer hälsa från start.',
    perLevel: 4,
    bonus: (t) => `+${t} max HP`,
    stages: ['Odlingstanken värms upp', 'Näringspumpar kopplas in', 'Tanken lyser av levande slem'],
    costs: [210, 680, 1900],
  },
  {
    id: 'pods',
    name: 'Klonkapslarna',
    icon: 'capsule',
    color: '#b98cff',
    room: 'classes',
    roomLabel: 'Gå till arter',
    desc: 'Arkivet med sovande syskonkloner. Deras muskelminne gör Vex snabbare.',
    perLevel: 2,
    bonus: (t) => `+${t} % rullfart`,
    stages: ['Kapslarna får nödström', 'Väckningssekvensen lagas', 'Alla kapslar är vakna'],
    costs: [190, 580, 1700],
  },
  {
    id: 'mast',
    name: 'Radiomasten',
    icon: 'radio',
    color: '#ffcb52',
    room: 'story',
    roomLabel: 'Gå till uppdrag',
    desc: 'Lyftkranen bär också radiolänken till schaktet. Bättre signal ger mer erfarenhet av varje strid.',
    perLevel: 5,
    bonus: (t) => `+${t} % XP`,
    stages: ['Länken kommer igång', 'Förstärkare i toppen', 'Hela schaktet hör dig'],
    costs: [160, 520, 1500],
  },
  {
    id: 'refinery',
    name: 'Guldraffinaderiet',
    icon: 'refinery',
    color: '#ffcb52',
    desc: 'Rör, kross och smältugn. Raffinaderiet får ut mer guld ur allt du hittar i schaktet.',
    perLevel: 5,
    bonus: (t) => `+${t} % guld`,
    stages: ['Krossen rullar igen', 'Smältugn och renare malm', 'Full produktion'],
    costs: [240, 740, 2100],
  },
  {
    id: 'vault',
    name: 'Valvet',
    icon: 'vault',
    color: '#ffcb52',
    room: 'rewards',
    roomLabel: 'Gå till belöningar',
    desc: 'Kistor och kristaller i säkert förvar. Valvet skickar med kristaller till varje dyk.',
    perLevel: 4,
    bonus: (t) => `+${t} kristaller vid start`,
    stages: ['Låset lagas', 'Kylda kristallfack', 'Dubbla valvdörrar'],
    costs: [160, 520, 1500],
  },
];

export function buildingDef(id: BuildingId): BuildingDef {
  return BUILDINGS.find((b) => b.id === id)!;
}
