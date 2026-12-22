/** Contracts, in the order they come up. */
export interface ContractDef {
  id: string;
  title: string;
  desc: string;
  rewardGold: number;
  rewardShards: number;
  grantsBlueprint?: boolean;
}

export const CONTRACT_CHAIN: readonly ContractDef[] = [
  { id: 'c_depth80',    title: 'Första djupdyket',     desc: 'Nå 80 meters djup',                         rewardGold: 18,  rewardShards: 4 },
  { id: 'c_kills5',     title: 'Slemjägaren',         desc: 'Besegra 5 fiender i samma dyk',            rewardGold: 20,  rewardShards: 4 },
  { id: 'c_chest1',     title: 'Skattletaren',         desc: 'Öppna en kista',               rewardGold: 22,  rewardShards: 5 },
  { id: 'c_depth200',   title: 'Mot frostgränsen',     desc: 'Nå 200 meters djup',                         rewardGold: 35,  rewardShards: 7 },
  { id: 'c_locked1',    title: 'Låssmeden',            desc: 'Hitta en nyckel och öppna en låst kista',      rewardGold: 45,  rewardShards: 9, grantsBlueprint: true },
  { id: 'c_combo5',     title: 'Orkanakrobaten',        desc: 'Nå combo x5',                            rewardGold: 40,  rewardShards: 8 },
  { id: 'c_boss1',      title: 'Borrkrossaren',       desc: 'Besegra Borrväktaren på 350 m',       rewardGold: 75,  rewardShards: 16, grantsBlueprint: true },
  { id: 'c_secret1',    title: 'Väggsprängaren',       desc: 'Spräng upp ett lönnrum',        rewardGold: 55,  rewardShards: 12 },
  { id: 'c_depth600',   title: 'Djupfryst',    desc: 'Nå 600 meters djup',                     rewardGold: 85,  rewardShards: 18 },
  { id: 'c_boss2',      title: 'Spindeldödaren',       desc: 'Besegra Kryomatriarken på 800 m',                     rewardGold: 120, rewardShards: 26, grantsBlueprint: true },
  { id: 'c_combo10',    title: 'Obruten',      desc: 'Nå combo x10',             rewardGold: 95,  rewardShards: 20 },
  { id: 'c_depth1350',  title: 'Syrafast',  desc: 'Nå 1 350 meters djup',                 rewardGold: 155, rewardShards: 32, grantsBlueprint: true },
];
