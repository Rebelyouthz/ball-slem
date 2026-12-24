import { tr } from '../../i18n';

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
];
