import { tr } from '../i18n';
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
    name: tr`Skarvs klinik`,
    icon: 'chip',
    color: '#5fd9f5',
    room: 'ripper',
    roomLabel: tr`Gå till ripperdoc`,
    desc: tr`Här opererar Skarv in krom i Vex. En bättre klinik låter kroppen bära tyngre implantat.`,
    perLevel: 5,
    bonus: (t) => tr`+${t} MW bio-tolerans`,
    stages: [tr`Operationssalen får ström`, tr`Sterilrum och kylaggregat`, tr`Neonskylt och nattskift`],
    costs: [60, 380, 1600],
  },
  {
    id: 'forge',
    name: tr`Vapensmedjan`,
    icon: 'hammer',
    color: '#ff9a4a',
    room: 'armory',
    roomLabel: tr`Gå till vapen`,
    desc: tr`Rost smider och trimmar allt som skjuter. Varje nivå ger mer skada med alla vapen.`,
    perLevel: 4,
    bonus: (t) => tr`+${t} % vapenskada`,
    stages: [tr`Ässjan tänds`, tr`Tung press och svetsbås`, tr`Dubbla ässjor dygnet runt`],
    costs: [95, 460, 1700],
  },
  {
    id: 'genelab',
    name: tr`Genlabbet`,
    icon: 'dna',
    color: '#3df2a0',
    room: 'meta',
    roomLabel: tr`Gå till genetik`,
    desc: tr`Tanken där Kaelen odlar fram dig igen. Ett bättre labb ger mer hälsa från start.`,
    perLevel: 4,
    bonus: (t) => `+${t} max HP`,
    stages: [tr`Odlingstanken värms upp`, tr`Näringspumpar kopplas in`, tr`Tanken lyser av levande slem`],
    costs: [40, 320, 1400],
  },
  {
    id: 'pods',
    name: tr`Klonkapslarna`,
    icon: 'capsule',
    color: '#b98cff',
    room: 'classes',
    roomLabel: tr`Gå till arter`,
    desc: tr`Här sover Nova, och minnet av andra arter du kan bli. Varje nivå gör dig snabbare.`,
    perLevel: 2,
    bonus: (t) => tr`+${t} % rullfart`,
    stages: [tr`Kapslarna får nödström`, tr`Väckningssekvensen lagas`, tr`Alla kapslar är vakna`],
    costs: [150, 600, 1900],
  },
  {
    id: 'mast',
    name: tr`Radiomasten`,
    icon: 'radio',
    color: '#ffcb52',
    desc: tr`Spraks länk till hela schaktet. Bättre signal ger mer erfarenhet av varje strid.`,
    perLevel: 5,
    bonus: (t) => tr`+${t} % XP`,
    stages: [tr`Länken kommer igång`, tr`Förstärkare i toppen`, tr`Hela schaktet hör dig`],
    costs: [120, 500, 1600],
  },
  {
    id: 'refinery',
    name: tr`Guldraffinaderiet`,
    icon: 'refinery',
    color: '#ffcb52',
    desc: tr`Lut får ut mer guld ur allt du hittar i schaktet.`,
    perLevel: 5,
    bonus: (t) => tr`+${t} % guld`,
    stages: [tr`Krossen rullar igen`, tr`Smältugn och renare malm`, tr`Full produktion`],
    costs: [160, 620, 2000],
  },
  {
    id: 'vault',
    name: tr`Valvet`,
    icon: 'vault',
    color: '#ffcb52',
    desc: tr`Öppnas bara av sigillet. Valvet skickar med kristaller till varje dyk.`,
    perLevel: 4,
    bonus: (t) => tr`+${t} kristaller vid start`,
    stages: [tr`Låset lagas`, tr`Kylda kristallfack`, tr`Dubbla valvdörrar`],
    costs: [200, 700, 2000],
  },
];

export function buildingDef(id: BuildingId): BuildingDef {
  return BUILDINGS.find((b) => b.id === id)!;
}
