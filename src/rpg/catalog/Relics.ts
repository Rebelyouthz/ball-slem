import { tr } from '../../i18n';

export type SynergyTag = 'Blixt' | 'Magma' | 'Syra' | 'Krono' | 'Kinetik' | 'Kristall';

export interface TagSetBonusInfo {
  tag: SynergyTag;
  color: string;
  tier2: string;
  tier4: string;
}

export const TAG_SET_BONUSES: readonly TagSetBonusInfo[] = [
  { tag: 'Blixt', color: '#38e8ff', tier2: tr`+18 % eldhastighet och fler kritiska träffar`, tier4: tr`Blixtar slår ner runt dig i luften` },
  { tag: 'Magma', color: '#f97316', tier2: tr`+25 % skada från vapen och dynamit`, tier4: tr`Lava biter inte och fiender exploderar när de dör` },
  { tag: 'Syra', color: '#84cc16', tier2: tr`Läker 3 HP när du fäller någon på nära håll`, tier4: tr`+35 % skada, pansar smälter` },
  { tag: 'Krono', color: '#fde047', tier2: tr`+30 % combotid och längre flippfönster`, tier4: tr`Tiden saktar in när du blir träffad` },
  { tag: 'Kinetik', color: '#22d3ee', tier2: tr`+14 % hopp, fart och dash`, tier4: tr`Fart blir skada, upp till +50 %` },
  { tag: 'Kristall', color: '#e879f9', tier2: tr`+30 % kristaller och magneträckvidd`, tier4: tr`Varje kristall ger 8 plasma och skjuter en laser` },
];

export interface RelicDef {
  id: string;
  name: string;
  tags: [SynergyTag, SynergyTag];
  color: string;
  statMod?: {
    dmg?: number;
    fireRate?: number;
    jump?: number;
    dash?: number;
    speed?: number;
    crit?: number;
    maxHp?: number;
    plasmaRegen?: number;
    gemMult?: number;
    recoil?: number;
  };
}

/** Every relic. Two and four of the same element give a set bonus. */
export const RELIC_CATALOG: readonly RelicDef[] = [
  { id: 'rel_static', name: tr`Statisk kondensator`, tags: ['Blixt', 'Kinetik'], color: '#38e8ff' },
  { id: 'rel_nitro', name: tr`Nitroglycerinkärna`, tags: ['Magma', 'Kinetik'], color: '#f97316' },
  { id: 'rel_vamp', name: tr`Vampyrmembran`, tags: ['Syra', 'Kristall'], color: '#fb7185' },
  { id: 'rel_prism', name: tr`Prismalins`, tags: ['Kristall', 'Blixt'], color: '#e879f9' },
  { id: 'rel_afterburn', name: tr`Efterbrännare`, tags: ['Magma', 'Blixt'], color: '#fbbf24', statMod: { dash: 0.15 } },
  { id: 'rel_chrono_re', name: tr`Tidsspole`, tags: ['Krono', 'Blixt'], color: '#fde047' },
  { id: 'rel_acid_nova', name: tr`Frätande sporsäck`, tags: ['Syra', 'Magma'], color: '#84cc16' },
  { id: 'rel_greed', name: tr`Krommagnet`, tags: ['Kristall', 'Kinetik'], color: '#2ef79f', statMod: { gemMult: 0.45 } },
  { id: 'rel_recoil', name: tr`Överladdat slutstycke`, tags: ['Kinetik', 'Magma'], color: '#fb923c', statMod: { dmg: 0.30, recoil: 0.35 } },
  { id: 'rel_quantum', name: tr`Kvantspegel`, tags: ['Krono', 'Kristall'], color: '#c074ff' },
  { id: 'rel_tesla', name: tr`Teslasynaps`, tags: ['Blixt', 'Blixt'], color: '#38e8ff', statMod: { fireRate: 0.20, crit: 0.10 } },
  { id: 'rel_vulcan', name: tr`Slaggkärna`, tags: ['Magma', 'Magma'], color: '#ef4444', statMod: { dmg: 0.28 } },
  { id: 'rel_bioheart', name: tr`Extrahjärta`, tags: ['Syra', 'Syra'], color: '#4ade80', statMod: { maxHp: 14 } },
  { id: 'rel_hourglass', name: tr`Kvanttimglas`, tags: ['Krono', 'Krono'], color: '#fde047', statMod: { plasmaRegen: 0.35 } },
  { id: 'rel_gyrojet', name: tr`Gyrofena`, tags: ['Kinetik', 'Kinetik'], color: '#22d3ee', statMod: { jump: 0.18, speed: 0.22 } },
  { id: 'rel_diamond', name: tr`Diamantprisma`, tags: ['Kristall', 'Kristall'], color: '#f0abfc', statMod: { gemMult: 0.35, crit: 0.12 } },
  { id: 'rel_railcap', name: tr`Gausskondensator`, tags: ['Blixt', 'Magma'], color: '#fbbf24', statMod: { dmg: 0.25, crit: 0.15 } },
  { id: 'rel_slimewhip', name: tr`Titansena`, tags: ['Kinetik', 'Syra'], color: '#34d399', statMod: { jump: 0.20, dash: 0.25 } },
  { id: 'rel_cryocool', name: tr`Kvävekylare`, tags: ['Krono', 'Kinetik'], color: '#67e8f9', statMod: { fireRate: 0.20 } },
  { id: 'rel_venomtip', name: tr`Nervgiftsspetsar`, tags: ['Syra', 'Blixt'], color: '#a3e635', statMod: { dmg: 0.22 } },
  { id: 'rel_goldtooth', name: tr`Svart kreditkort`, tags: ['Kristall', 'Krono'], color: '#facc15', statMod: { gemMult: 0.30 } },
  { id: 'rel_meteorite', name: tr`Volframmeteorit`, tags: ['Magma', 'Kristall'], color: '#fb923c', statMod: { dmg: 0.22, maxHp: 6 } },
  { id: 'rel_overwire', name: tr`Reflexkabel`, tags: ['Blixt', 'Krono'], color: '#38bdf8', statMod: { crit: 0.18, speed: 0.15 } },
  { id: 'rel_gelarmor', name: tr`Kevlargel`, tags: ['Syra', 'Kinetik'], color: '#2dd4bf', statMod: { maxHp: 10, recoil: 0.15 } },
  { id: 'rel_plasmacore', name: tr`Kallfusionscell`, tags: ['Blixt', 'Kristall'], color: '#818cf8', statMod: { plasmaRegen: 0.45 } },
  { id: 'rel_napalm', name: tr`Termitinjektor`, tags: ['Magma', 'Syra'], color: '#f87171', statMod: { dmg: 0.26 } },
  { id: 'rel_windwalk', name: tr`Jonmunstycke`, tags: ['Kinetik', 'Blixt'], color: '#7dd3fc', statMod: { dash: 0.22, jump: 0.16 } },
  { id: 'rel_chronogel', name: tr`Tidsgel`, tags: ['Krono', 'Syra'], color: '#bef264', statMod: { maxHp: 8, plasmaRegen: 0.30 } },
  { id: 'rel_shardlens', name: tr`Skärvdetektor`, tags: ['Kristall', 'Magma'], color: '#e879f9', statMod: { gemMult: 0.25, dmg: 0.15 } },
  { id: 'rel_hypertrigger', name: tr`Håravtryckare`, tags: ['Blixt', 'Kinetik'], color: '#38e8ff', statMod: { fireRate: 0.28 } },
  { id: 'rel_springcore', name: tr`Berylliumfjäder`, tags: ['Kinetik', 'Kristall'], color: '#34d399', statMod: { jump: 0.24, recoil: 0.20 } },
  { id: 'rel_bloodchrome', name: tr`Hemokrompump`, tags: ['Syra', 'Magma'], color: '#fb7185', statMod: { maxHp: 10, dmg: 0.15 } },
  { id: 'rel_fluxcoil', name: tr`Magnetspole`, tags: ['Blixt', 'Krono'], color: '#60a5fa', statMod: { fireRate: 0.20, plasmaRegen: 0.25 } },
  { id: 'rel_obsidian_t', name: tr`Obsidiantand`, tags: ['Magma', 'Kinetik'], color: '#a78bfa', statMod: { dmg: 0.24, dash: 0.15 } },
  { id: 'rel_voidpearl', name: tr`Avgrundspärla`, tags: ['Kristall', 'Syra'], color: '#c084fc', statMod: { gemMult: 0.25, maxHp: 8 } },
  { id: 'rel_tachyon', name: tr`Takyonaccelerator`, tags: ['Krono', 'Kinetik'], color: '#fde047', statMod: { speed: 0.20, crit: 0.15 } },
  { id: 'rel_arcwelder', name: tr`Kirurgisk bågsvets`, tags: ['Blixt', 'Magma'], color: '#fb923c', statMod: { crit: 0.22 } },
  { id: 'rel_sporewing', name: tr`Självlysande vinge`, tags: ['Syra', 'Krono'], color: '#4ade80', statMod: { jump: 0.18, plasmaRegen: 0.20 } },
  { id: 'rel_rubyprism', name: tr`Rubinprisma`, tags: ['Kristall', 'Blixt'], color: '#f43f5e', statMod: { dmg: 0.20, fireRate: 0.14 } },
  { id: 'rel_shockboot', name: tr`Rekyldämpare`, tags: ['Kinetik', 'Magma'], color: '#f59e0b', statMod: { recoil: 0.40 } },
  { id: 'rel_mutagen_x', name: tr`Globserum`, tags: ['Syra', 'Kristall'], color: '#2ef79f', statMod: { maxHp: 10, speed: 0.12, dmg: 0.12 } },
  { id: 'rel_sandechip', name: tr`Överklockat minneschip`, tags: ['Krono', 'Blixt'], color: '#facc15', statMod: { fireRate: 0.18, crit: 0.15 } },
  { id: 'rel_slagplate', name: tr`Magmaplåt`, tags: ['Magma', 'Kristall'], color: '#ea580c', statMod: { maxHp: 14, dmg: 0.10 } },
  { id: 'rel_zerodrag', name: tr`Glidhölje`, tags: ['Kinetik', 'Krono'], color: '#06b6d4', statMod: { speed: 0.25, dash: 0.20 } },
  { id: 'rel_omegarelic', name: tr`Omegakärna`, tags: ['Kristall', 'Krono'], color: '#d946ef', statMod: { dmg: 0.25, crit: 0.20, plasmaRegen: 0.30 } },

  // Things somebody has left behind. What they do is in game/dive/Oddities.ts.
  { id: 'rel_onetooth', name: tr`Ettans tand`, tags: ['Krono', 'Kinetik'], color: '#b6ff5a' },
  { id: 'rel_jamlid', name: tr`Syltlocket`, tags: ['Kinetik', 'Syra'], color: '#ff8ea0' },
  { id: 'rel_button', name: tr`Röd knapp`, tags: ['Magma', 'Magma'], color: '#ff5a3c' },
  { id: 'rel_thermos', name: tr`Halvfull termos`, tags: ['Magma', 'Krono'], color: '#ffcf8a' },
  { id: 'rel_handless', name: tr`Stoppur utan visare`, tags: ['Krono', 'Krono'], color: '#ffe9a8' },
  { id: 'rel_adder', name: tr`Kaelens räknedosa`, tags: ['Kristall', 'Krono'], color: '#ffd76a' },
  { id: 'rel_scissors', name: tr`Skarvs näst bästa sax`, tags: ['Syra', 'Kinetik'], color: '#ff9aa8', statMod: { crit: 0.16, dmg: 0.08 } },
  { id: 'rel_manual', name: tr`Säkerhetshandbok, uppäten`, tags: ['Kinetik', 'Magma'], color: '#ffd257' },
  { id: 'rel_bauble', name: tr`Någons julgranskula`, tags: ['Kristall', 'Kinetik'], color: '#ff5a6c' },
  { id: 'rel_upper', name: tr`Lösgom, övre`, tags: ['Syra', 'Syra'], color: '#ffb0c4' },
  { id: 'rel_lower', name: tr`Lösgom, nedre`, tags: ['Syra', 'Syra'], color: '#ffb0c4' },
  { id: 'rel_jamjar', name: tr`Tom syltburk`, tags: ['Syra', 'Kristall'], color: '#8dffb8' },
  { id: 'rel_handle', name: tr`Dörrhandtag`, tags: ['Kinetik', 'Blixt'], color: '#c9d4a8' },
  { id: 'rel_lamp23', name: tr`Gruvlampa 23`, tags: ['Blixt', 'Kristall'], color: '#ffe28a', statMod: { gemMult: 0.2, crit: 0.08 } },
  { id: 'rel_icecoil', name: tr`Islindning`, tags: ['Krono', 'Blixt'], color: '#81dbff', statMod: { plasmaRegen: .12, fireRate: .06 } },
  { id: 'rel_sparkjar', name: tr`Eldfluga på burk`, tags: ['Magma', 'Syra'], color: '#fcbe65', statMod: { crit: .04, maxHp: 5 } },
  { id: 'rel_tollgate', name: tr`Gruvtull`, tags: ['Kristall', 'Kinetik'], color: '#85fddf', statMod: { gemMult: .16, dash: .08 } },
  { id: 'rel_flower', name: tr`Blomman som växte på dig`, tags: ['Syra', 'Krono'], color: '#ffb8d0' },
];
