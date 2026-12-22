import { GOLD } from '../Economy';
import { HP } from '../Vitality';

/** What gold buys for good in the lab. */
export interface MetaUpgradeDef {
  id: string;
  category: 'vitality' | 'mobility' | 'economy';
  name: string;
  maxLevel: number;
  baseCostGold: number;
  /** Times more for each level. */
  costGrowth: number;
  color: string;
  iconType: 'hp' | 'life' | 'gold' | 'key' | 'magnet' | 'air' | 'jump' | 'stomp' | 'weapon' | 'chrome';
  shortEffect: (nextLvl: number) => string;
  desc: string;
}

export const META_UPGRADES: readonly MetaUpgradeDef[] = [
  {
    id: 'meta_stompdash',
    category: 'mobility',
    name: 'Stomp-dash',
    maxLevel: 3,
    baseCostGold: 85,
    costGrowth: 2.9,
    color: '#818cf8',
    iconType: 'stomp',
    shortEffect: (lvl) =>
      lvl === 1
        ? 'Låser upp stomp-dash: krossa spruckna golv och is'
        : lvl === 2
        ? 'Krossar även tippgolv, +35 % stompskada och chockvåg'
        : '+65 % chockvåg, ingen plasmakostnad och bonuskristaller',
    desc: 'Störta rakt ner och krossa golv på vägen.',
  },
  {
    id: 'meta_jump',
    category: 'mobility',
    name: 'Fjädersenor',
    maxLevel: 6,
    baseCostGold: 55,
    costGrowth: 1.75,
    color: '#2ef79f',
    iconType: 'jump',
    shortEffect: (lvl) => `+${lvl * 7} % hopphöjd och högre studs`,
    desc: 'Från litet skutt till riktiga plattformshopp.',
  },
  {
    id: 'meta_air',
    category: 'mobility',
    name: 'Aerogel-reflexer',
    maxLevel: 6,
    baseCostGold: 60,
    costGrowth: 1.75,
    color: '#38e8ff',
    iconType: 'air',
    shortEffect: (lvl) => `+${lvl * 12} % luftstyrning, +${lvl * 6} % fart, längre dash`,
    desc: 'Skarpare styrning i luften, högre fart och längre dash.',
  },
  {
    id: 'meta_weapon',
    category: 'mobility',
    name: 'Vapentrim',
    maxLevel: 6,
    baseCostGold: 65,
    costGrowth: 1.75,
    color: '#fb923c',
    iconType: 'weapon',
    shortEffect: (lvl) => `+${lvl * 15} % skada, +${lvl * 8} % eldhastighet, +${lvl * 10} % plasma`,
    desc: 'Alla vapen slår hårdare och skjuter snabbare.',
  },
  {
    id: 'meta_hp',
    category: 'vitality',
    name: 'Cellvitalitet',
    maxLevel: 8,
    baseCostGold: 55,
    costGrowth: 1.6,
    color: '#4ade80',
    iconType: 'hp',
    shortEffect: (lvl) => `+${lvl * HP.gene} max HP`,
    desc: 'Tjockare membran som tål fler smällar.',
  },
  {
    id: 'meta_lives',
    category: 'vitality',
    name: 'Reservkärna',
    maxLevel: 2,
    baseCostGold: 320,
    costGrowth: 3.6,
    color: '#ff3358',
    iconType: 'life',
    shortEffect: (lvl) => (lvl === 1 ? 'Starta varje dyk med en reservkärna som väcker dig med halv hälsa' : 'Reservkärnan väcker dig med full hälsa'),
    desc: 'Väcker dig på plats när HP tar slut. Du kan bara bära en.',
  },
  {
    id: 'meta_chrome',
    category: 'vitality',
    name: 'Nervisolering',
    maxLevel: 5,
    baseCostGold: 110,
    costGrowth: 1.85,
    color: '#e879f9',
    iconType: 'chrome',
    shortEffect: (lvl) => `+${lvl * 10} MW bio-tolerans hos ripperdoc`,
    desc: 'Rum för tyngre implantat utan överhettning.',
  },
  {
    id: 'meta_gold',
    category: 'economy',
    name: 'Guldnäsa',
    maxLevel: 6,
    baseCostGold: 75,
    costGrowth: 1.75,
    color: '#facc15',
    iconType: 'gold',
    shortEffect: (lvl) => `+${Math.round(lvl * GOLD.gene * 100)} % guld från allt i schaktet`,
    desc: 'Mer guld ur allt du öppnar och besegrar.',
  },
  {
    id: 'meta_startkey',
    category: 'economy',
    name: 'Mästardyrk',
    maxLevel: 2,
    baseCostGold: 170,
    costGrowth: 2.8,
    color: '#fde047',
    iconType: 'key',
    shortEffect: (lvl) => `Starta varje dyk med ${lvl} ${lvl === 1 ? 'gruvnyckel' : 'gruvnycklar'}`,
    desc: 'Börja dyket redo för första låsta kistan.',
  },
  {
    id: 'meta_magnet',
    category: 'economy',
    name: 'Magnetmembran',
    maxLevel: 5,
    baseCostGold: 50,
    costGrowth: 1.75,
    color: '#c074ff',
    iconType: 'magnet',
    shortEffect: (lvl) => `+${lvl * 28} % magnetradie för allt byte`,
    desc: 'Loot dras till dig från längre håll.',
  },
];
