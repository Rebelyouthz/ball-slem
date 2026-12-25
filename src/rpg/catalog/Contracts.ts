import { tr } from '../../i18n';

/** Contracts, in the order they come up. */
export interface ContractDef {
  id: string;
  title: string;
  desc: string;
  rewardGold: number;
  rewardShards: number;
  grantsBlueprint?: boolean;
  dive?: { depth: number; stat: 'depth' | 'kills' | 'combo' | 'chests' | 'landings'; target: number };
}

export const CONTRACT_CHAIN: readonly ContractDef[] = [
  { id: 'c_depth80',    title: tr`Första djupdyket`,     desc: tr`Nå 80 meters djup`,                         rewardGold: 6,  rewardShards: 1 },
  { id: 'c_kills5',     title: tr`Slemjägaren`,         desc: tr`Besegra 5 fiender i samma dyk`,            rewardGold: 6,  rewardShards: 1 },
  { id: 'c_chest1',     title: tr`Skattletaren`,         desc: tr`Öppna en kista`,               rewardGold: 7,  rewardShards: 1 },
  { id: 'c_depth200',   title: tr`Mot frostgränsen`,     desc: tr`Nå 200 meters djup`,                         rewardGold: 13,  rewardShards: 2 },
  { id: 'c_locked1',    title: tr`Låssmeden`,            desc: tr`Hitta en nyckel och öppna en låst kista`,      rewardGold: 14,  rewardShards: 3, grantsBlueprint: true },
  { id: 'c_combo5',     title: tr`Orkanakrobaten`,        desc: tr`Nå combo x5`,                            rewardGold: 13,  rewardShards: 2 },
  { id: 'c_boss1',      title: tr`Borrkrossaren`,       desc: tr`Besegra Borrväktaren på 350 m`,       rewardGold: 30,  rewardShards: 6, grantsBlueprint: true },
  { id: 'c_secret1',    title: tr`Väggsprängaren`,       desc: tr`Spräng upp ett lönnrum`,        rewardGold: 20,  rewardShards: 4 },
  { id: 'c_depth600',   title: tr`Djupfryst`,    desc: tr`Nå 600 meters djup`,                     rewardGold: 30,  rewardShards: 6 },
  { id: 'c_boss2',      title: tr`Spindeldödaren`,       desc: tr`Besegra Kryomatriarken på 800 m`,                     rewardGold: 50, rewardShards: 9, grantsBlueprint: true },
  { id: 'c_combo10',    title: tr`Obruten`,      desc: tr`Nå combo x10`,             rewardGold: 35,  rewardShards: 7 },
  { id: 'c_depth1350',  title: tr`Syrafast`,  desc: tr`Nå 1 350 meters djup`,                 rewardGold: 70, rewardShards: 12, grantsBlueprint: true },
  { id: 'deep_1500', title: tr`Underjorden`, desc: tr`Nå 1500 m`, rewardGold: 36, rewardShards: 7, dive: { depth: 1500, stat: 'depth', target: 0 } },
  { id: 'deep_1600', title: tr`Tre liv kvar`, desc: tr`Nå 1600 m · landa 3 långa fall`, rewardGold: 40, rewardShards: 8, dive: { depth: 1600, stat: 'landings', target: 3 } },
  { id: 'deep_1850', title: tr`Arvskifte`, desc: tr`Nå 1850 m · öppna 4 kistor`, rewardGold: 44, rewardShards: 9, dive: { depth: 1850, stat: 'chests', target: 4 } },
  { id: 'deep_2050', title: tr`Gravskiftet`, desc: tr`Nå 2050 m · besegra 12 fiender`, rewardGold: 48, rewardShards: 10, dive: { depth: 2050, stat: 'kills', target: 12 } },
  { id: 'deep_2550', title: tr`Ingen täckning`, desc: tr`Nå 2550 m`, rewardGold: 52, rewardShards: 11, dive: { depth: 2550, stat: 'depth', target: 0 } },
  { id: 'deep_2650', title: tr`Åttaklämmaren`, desc: tr`Nå 2650 m · nå combo ×8`, rewardGold: 56, rewardShards: 12, dive: { depth: 2650, stat: 'combo', target: 8 } },
  { id: 'deep_2800', title: tr`Kistbärare`, desc: tr`Nå 2800 m · öppna 6 kistor`, rewardGold: 60, rewardShards: 13, dive: { depth: 2800, stat: 'chests', target: 6 } },
  { id: 'deep_3000', title: tr`Fem platta`, desc: tr`Nå 3000 m · landa 5 långa fall`, rewardGold: 64, rewardShards: 14, dive: { depth: 3000, stat: 'landings', target: 5 } },
  { id: 'deep_3350', title: tr`Har vi bottnat?`, desc: tr`Nå 3350 m`, rewardGold: 68, rewardShards: 15, dive: { depth: 3350, stat: 'depth', target: 0 } },
  { id: 'deep_3550', title: tr`Fullt på bårhuset`, desc: tr`Nå 3550 m · besegra 20 fiender`, rewardGold: 72, rewardShards: 16, dive: { depth: 3550, stat: 'kills', target: 20 } },
  { id: 'deep_3850', title: tr`Tio små olyckor`, desc: tr`Nå 3850 m · nå combo ×10`, rewardGold: 76, rewardShards: 17, dive: { depth: 3850, stat: 'combo', target: 10 } },
  { id: 'deep_4350', title: tr`Hem till mor`, desc: tr`Nå 4350 m`, rewardGold: 80, rewardShards: 18, dive: { depth: 4350, stat: 'depth', target: 0 } },
];
