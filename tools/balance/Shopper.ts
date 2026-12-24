import { ACHIEVEMENTS } from '../../src/platform/Achievements';
import { ownsLook } from '../../src/rpg/Looks';
import { ownsMod } from '../../src/rpg/Mods';
import { saveStore } from '../../src/rpg/SaveStore';
import { BUILDINGS } from '../../src/rpg/Settlement';
import { storyHouse } from '../../src/rpg/Story';
import { storyRewards } from '../../src/rpg/StoryAndRewards';
import { DAILY_LOGIN_REWARDS, MILESTONE_CHEST_NODES } from '../../src/rpg/catalog/Chests';
import { PAINTS, SKINS } from '../../src/rpg/catalog/Looks';
import { META_UPGRADES } from '../../src/rpg/catalog/MetaUpgrades';
import { SIDEQUEST_CATALOG } from '../../src/rpg/catalog/Quests';
import { SLIME_CLASSES } from '../../src/rpg/catalog/Species';
import { WEAPON_MODS } from '../../src/rpg/catalog/WeaponMods';
import { IMPLANT_CATALOG } from '../../src/slimeware/Implants';
import { slimeware } from '../../src/slimeware/SlimewareSystem';
import {
  Offer, Outcome, build, buildingOffer, buyMeta, implantOffer, layGold, metaOffer, modOffer, paintOffer, roomOpen, scanBlueprint, scanOffer, skinOffer, speciesOffer, useImplant, useMod, usePaint, useSkin, useSpecies,
} from '../../src/ui/LabEconomy';

/** What a player does at home between two dives: takes every reward, then spends. */

export interface Income {
  gold: number;
  shards: number;
}

const purse = (): Income => ({ gold: saveStore.data.gold, shards: saveStore.data.coreShards });

/** Takes everything that is ready. Returns what it was worth, per source. */
export function claimAll(): Record<string, Income> {
  const got: Record<string, Income> = {};
  const take = (source: string, claim: () => unknown) => {
    const before = purse();
    while (claim());
    const after = purse();
    got[source] = { gold: after.gold - before.gold, shards: after.shards - before.shards };
  };
  take('quests', () => {
    const main = storyRewards.getActiveMainQuest();
    if (main && storyRewards.claimQuest(main.id)) return true;
    return SIDEQUEST_CATALOG.some((q) => storyRewards.getActiveSideQuests().includes(q) && storyRewards.claimQuest(q.id));
  });
  take('depth', () => MILESTONE_CHEST_NODES.some((m) => storyRewards.claimMilestone(m.id)));
  take('week', () => DAILY_LOGIN_REWARDS.some((d) => storyRewards.claimLoginDay(d.day)));
  take('trophies', () => ACHIEVEMENTS.some((a) => storyRewards.claimAchievementReward(a.id)));
  return got;
}

interface Ware {
  label: string;
  /** How much a player tends to want it. */
  want: number;
  offer: Offer;
  buy: () => Outcome;
}

const GENE_WANT: Record<string, number> = {
  meta_hp: 3, meta_weapon: 3, meta_lives: 5, meta_jump: 1.8, meta_air: 1.8, meta_stompdash: 1.2, meta_gold: 2, meta_magnet: 0.8, meta_chrome: 0.8, meta_startkey: 1.4,
  fall_soft: 2.6, fall_far: 2, fall_time: 1.6, fall_bag: 2.4, fm_feather: 2, fm_anchor: 1.6, fm_ball: 1.6,
  jump_spring: 1.2, jump_wall: 1.4, jm_double: 2.4, jm_long: 1.2, jm_bounce: 1.2, rope_long: 1, rope_swing: 0.8, rope_fly: 0.9, rope_reel: 1, shot_pierce: 1.8, rm_sling: 0.9, rm_hook: 1.2, rm_twin: 0.9,
  body_hard: 1.6, bm_tough: 2, bm_heal: 2, bm_reflex: 1.4, shot_crit: 1.4, sm_heavy: 1.6, sm_fast: 1.6, sm_bounce: 1.6, pocket_luck: 1, pm_gems: 0.9, pm_chest: 1, pm_safe: 1,
};
const HOUSE_WANT: Record<string, number> = { clinic: 1.4, forge: 2.6, genelab: 2.6, pods: 1.8, mast: 1.8, refinery: 2.2, vault: 1 };

const PART_WANT = { barrel: 1.4, ammo: 2, grip: 1.2 } as const;

/** What is on the shelves: only the rooms whose house stands sell anything. */
function wares(): Ware[] {
  const out: Ware[] = [];
  if (roomOpen('meta')) for (const m of META_UPGRADES) out.push({ label: m.id, want: GENE_WANT[m.id] ?? 1, offer: metaOffer(m), buy: () => buyMeta(m.id) });
  for (const b of BUILDINGS) out.push({ label: b.id, want: HOUSE_WANT[b.id] * (storyHouse() === b.id ? 9 : saveStore.getBuildingLevel(b.id) ? 1 : 2.5), offer: buildingOffer(b.id), buy: () => build(b.id) });
  for (const i of IMPLANT_CATALOG) {
    if (!roomOpen(i.slot === 'weapon' ? 'armory' : 'ripper')) continue;
    // Too much load short-circuits Vex, so a careful player stays under the limit.
    const load = slimeware.getTotalChromeLoad() - slimeware.getEquipped(i.slot).chromeLoad + i.chromeLoad;
    if (load > saveStore.baseSafeLoad()) continue;
    const offer = implantOffer(i);
    if (offer.action === 'equip') continue;
    const better = i.costGems > slimeware.getEquipped(i.slot).costGems;
    if (offer.action === 'unlock' && !better) continue;
    out.push({ label: i.id, want: offer.action === 'unlock' ? 2.4 : 1.5, offer, buy: () => useImplant(i.id) });
  }
  if (roomOpen('armory')) out.push({ label: 'scan_weapon', want: 1.2, offer: scanOffer('weapon'), buy: () => scanBlueprint('weapon') });
  if (roomOpen('ripper')) out.push({ label: 'scan_body', want: 1.4, offer: scanOffer('body'), buy: () => scanBlueprint('body') });
  if (roomOpen('armory')) {
    for (const m of WEAPON_MODS) if (!ownsMod(m.id)) out.push({ label: m.id, want: PART_WANT[m.slot], offer: modOffer(m), buy: () => useMod(m.id) });
    for (const p of PAINTS) if (!ownsLook(p.id)) out.push({ label: p.id, want: 0.5, offer: paintOffer(p), buy: () => usePaint(p.id) });
  }
  // Colours change nothing, and still most players want one.
  if (roomOpen('classes')) for (const s of SKINS) if (!ownsLook(s.id)) out.push({ label: s.id, want: 0.7, offer: skinOffer(s), buy: () => useSkin(s.id) });
  if (roomOpen('classes')) for (const c of SLIME_CLASSES) {
    const offer = speciesOffer(c);
    if (offer.action === 'unlock') out.push({ label: c.id, want: 2, offer, buy: () => useSpecies(c.id) });
  }
  return out;
}

export interface Purchase {
  label: string;
  gold: number;
  shards: number;
}

/** Spends until nothing on the shelves is affordable. */
export function spend(dice: () => number): Purchase[] {
  const bought: Purchase[] = [];
  // The story waits for this house, and so does nearly everybody who plays: gold is saved for it.
  const wait = storyHouse();
  if (wait && !buildingOffer(wait).affordable && dice() < 0.65) {
    layGold(wait);
    return bought;
  }
  for (let guard = 0; guard < 300; guard++) {
    let best: Ware | null = null;
    let top = 0;
    for (const w of wares()) {
      if (!w.offer.price || !w.offer.affordable) continue;
      const cost = (w.offer.price.gold ?? 0) + (w.offer.price.shards ?? 0) * 4;
      const pull = (w.want / Math.sqrt(cost)) * (0.6 + dice() * 0.8);
      if (pull > top) {
        top = pull;
        best = w;
      }
    }
    if (!best || !best.buy().ok) break;
    bought.push({ label: best.label, gold: best.offer.price!.gold ?? 0, shards: best.offer.price!.shards ?? 0 });
  }
  // What is left goes into the next house, like it does for somebody who wants to see it grow.
  if (!bought.length) {
    const open = BUILDINGS.filter((b) => buildingOffer(b.id).price && !buildingOffer(b.id).affordable && !saveStore.getBuildingLevel(b.id));
    if (open[0]) layGold(open[0].id);
  }
  return bought;
}

/** How much of everything that costs something has been bought, 0..1, in levels. */
export function owned(): { genes: number; houses: number; implants: number; species: number } {
  const d = saveStore.data;
  const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + (b || 0), 0);
  return {
    genes: sum(d.metaLevels) / META_UPGRADES.reduce((n, m) => n + m.maxLevel, 0),
    houses: sum(d.settlement as Record<string, number>) / (BUILDINGS.length * 3),
    implants: IMPLANT_CATALOG.filter((i) => i.costGems > 0 && slimeware.unlocked.has(i.id)).length / IMPLANT_CATALOG.filter((i) => i.costGems > 0).length,
    species: (d.unlockedClasses.length - 1) / (SLIME_CLASSES.length - 1),
  };
}
