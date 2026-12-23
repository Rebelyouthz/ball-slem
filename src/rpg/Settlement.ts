import type { IconName } from '../ui/Icons';

/**
 * The houses of Randen. Each opens when its owner has come home (see `Story.ts`). The first level lights
 * the house and opens the room inside, and every level adds a small permanent bonus.
 */
export type BuildingId = 'clinic' | 'forge' | 'genelab' | 'pods' | 'mast' | 'refinery' | 'vault';

/** The lab tab a building leads to, when it has one. */
export type BuildingRoom = 'meta' | 'armory' | 'ripper' | 'classes';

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
    name: 'Skarvs klinik',
    icon: 'chip',
    color: '#5fd9f5',
    room: 'ripper',
    roomLabel: 'Gå till ripperdoc',
    desc: 'Här opererar Skarv in krom i Vex. En bättre klinik låter kroppen bära tyngre implantat.',
    perLevel: 5,
    bonus: (t) => `+${t} MW bio-tolerans`,
    stages: ['Operationssalen får ström', 'Sterilrum och kylaggregat', 'Neonskylt och nattskift'],
    costs: [60, 380, 1600],
  },
  {
    id: 'forge',
    name: 'Vapensmedjan',
    icon: 'hammer',
    color: '#ff9a4a',
    room: 'armory',
    roomLabel: 'Gå till vapen',
    desc: 'Rost smider och trimmar allt som skjuter. Varje nivå ger mer skada med alla vapen.',
    perLevel: 4,
    bonus: (t) => `+${t} % vapenskada`,
    stages: ['Ässjan tänds', 'Tung press och svetsbås', 'Dubbla ässjor dygnet runt'],
    costs: [95, 460, 1700],
  },
  {
    id: 'genelab',
    name: 'Genlabbet',
    icon: 'dna',
    color: '#3df2a0',
    room: 'meta',
    roomLabel: 'Gå till genetik',
    desc: 'Tanken där Kaelen odlar fram dig igen. Ett bättre labb ger mer hälsa från start.',
    perLevel: 4,
    bonus: (t) => `+${t} max HP`,
    stages: ['Odlingstanken värms upp', 'Näringspumpar kopplas in', 'Tanken lyser av levande slem'],
    costs: [40, 320, 1400],
  },
  {
    id: 'pods',
    name: 'Klonkapslarna',
    icon: 'capsule',
    color: '#b98cff',
    room: 'classes',
    roomLabel: 'Gå till arter',
    desc: 'Här sover Nova, och minnet av andra arter du kan bli. Varje nivå gör dig snabbare.',
    perLevel: 2,
    bonus: (t) => `+${t} % rullfart`,
    stages: ['Kapslarna får nödström', 'Väckningssekvensen lagas', 'Alla kapslar är vakna'],
    costs: [150, 600, 1900],
  },
  {
    id: 'mast',
    name: 'Radiomasten',
    icon: 'radio',
    color: '#ffcb52',
    desc: 'Spraks länk till hela schaktet. Bättre signal ger mer erfarenhet av varje strid.',
    perLevel: 5,
    bonus: (t) => `+${t} % XP`,
    stages: ['Länken kommer igång', 'Förstärkare i toppen', 'Hela schaktet hör dig'],
    costs: [120, 500, 1600],
  },
  {
    id: 'refinery',
    name: 'Guldraffinaderiet',
    icon: 'refinery',
    color: '#ffcb52',
    desc: 'Lut får ut mer guld ur allt du hittar i schaktet.',
    perLevel: 5,
    bonus: (t) => `+${t} % guld`,
    stages: ['Krossen rullar igen', 'Smältugn och renare malm', 'Full produktion'],
    costs: [160, 620, 2000],
  },
  {
    id: 'vault',
    name: 'Valvet',
    icon: 'vault',
    color: '#ffcb52',
    desc: 'Öppnas bara av sigillet. Valvet skickar med kristaller till varje dyk.',
    perLevel: 4,
    bonus: (t) => `+${t} kristaller vid start`,
    stages: ['Låset lagas', 'Kylda kristallfack', 'Dubbla valvdörrar'],
    costs: [200, 700, 2000],
  },
];

export function buildingDef(id: BuildingId): BuildingDef {
  return BUILDINGS.find((b) => b.id === id)!;
}
