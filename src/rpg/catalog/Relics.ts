export type SynergyTag = 'Blixt' | 'Magma' | 'Syra' | 'Krono' | 'Kinetik' | 'Kristall';

export interface TagSetBonusInfo {
  tag: SynergyTag;
  color: string;
  tier2: string;
  tier4: string;
}

export const TAG_SET_BONUSES: readonly TagSetBonusInfo[] = [
  { tag: 'Blixt', color: '#38e8ff', tier2: '+18 % eldhastighet och fler kritiska träffar', tier4: 'Blixtar slår ner runt dig i luften' },
  { tag: 'Magma', color: '#f97316', tier2: '+25 % skada från vapen och dynamit', tier4: 'Lava biter inte och fiender exploderar när de dör' },
  { tag: 'Syra', color: '#84cc16', tier2: 'Läker 4 HP när du fäller någon på nära håll', tier4: '+35 % skada, pansar smälter' },
  { tag: 'Krono', color: '#fde047', tier2: '+30 % combotid och längre flippfönster', tier4: 'Tiden saktar in när du blir träffad' },
  { tag: 'Kinetik', color: '#22d3ee', tier2: '+14 % hopp, fart och dash', tier4: 'Fart blir skada, upp till +50 %' },
  { tag: 'Kristall', color: '#e879f9', tier2: '+30 % kristaller och magneträckvidd', tier4: 'Varje kristall ger 8 plasma och skjuter en laser' },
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
  { id: 'rel_static', name: 'Statisk kondensator', tags: ['Blixt', 'Kinetik'], color: '#38e8ff' },
  { id: 'rel_nitro', name: 'Nitroglycerinkärna', tags: ['Magma', 'Kinetik'], color: '#f97316' },
  { id: 'rel_vamp', name: 'Vampyrmembran', tags: ['Syra', 'Kristall'], color: '#fb7185' },
  { id: 'rel_prism', name: 'Prismalins', tags: ['Kristall', 'Blixt'], color: '#e879f9' },
  { id: 'rel_afterburn', name: 'Efterbrännare', tags: ['Magma', 'Blixt'], color: '#fbbf24', statMod: { dash: 0.15 } },
  { id: 'rel_chrono_re', name: 'Tidsspole', tags: ['Krono', 'Blixt'], color: '#fde047' },
  { id: 'rel_acid_nova', name: 'Frätande sporsäck', tags: ['Syra', 'Magma'], color: '#84cc16' },
  { id: 'rel_greed', name: 'Krommagnet', tags: ['Kristall', 'Kinetik'], color: '#2ef79f', statMod: { gemMult: 0.45 } },
  { id: 'rel_recoil', name: 'Överladdat slutstycke', tags: ['Kinetik', 'Magma'], color: '#fb923c', statMod: { dmg: 0.30, recoil: 0.35 } },
  { id: 'rel_quantum', name: 'Kvantspegel', tags: ['Krono', 'Kristall'], color: '#c074ff' },
  { id: 'rel_tesla', name: 'Teslasynaps', tags: ['Blixt', 'Blixt'], color: '#38e8ff', statMod: { fireRate: 0.20, crit: 0.10 } },
  { id: 'rel_vulcan', name: 'Slaggkärna', tags: ['Magma', 'Magma'], color: '#ef4444', statMod: { dmg: 0.28 } },
  { id: 'rel_bioheart', name: 'Extrahjärta', tags: ['Syra', 'Syra'], color: '#4ade80', statMod: { maxHp: 40 } },
  { id: 'rel_hourglass', name: 'Kvanttimglas', tags: ['Krono', 'Krono'], color: '#fde047', statMod: { plasmaRegen: 0.35 } },
  { id: 'rel_gyrojet', name: 'Gyrofena', tags: ['Kinetik', 'Kinetik'], color: '#22d3ee', statMod: { jump: 0.18, speed: 0.22 } },
  { id: 'rel_diamond', name: 'Diamantprisma', tags: ['Kristall', 'Kristall'], color: '#f0abfc', statMod: { gemMult: 0.35, crit: 0.12 } },
  { id: 'rel_railcap', name: 'Gausskondensator', tags: ['Blixt', 'Magma'], color: '#fbbf24', statMod: { dmg: 0.25, crit: 0.15 } },
  { id: 'rel_slimewhip', name: 'Titansena', tags: ['Kinetik', 'Syra'], color: '#34d399', statMod: { jump: 0.20, dash: 0.25 } },
  { id: 'rel_cryocool', name: 'Kvävekylare', tags: ['Krono', 'Kinetik'], color: '#67e8f9', statMod: { fireRate: 0.20 } },
  { id: 'rel_venomtip', name: 'Nervgiftsspetsar', tags: ['Syra', 'Blixt'], color: '#a3e635', statMod: { dmg: 0.22 } },
  { id: 'rel_goldtooth', name: 'Svart kreditkort', tags: ['Kristall', 'Krono'], color: '#facc15', statMod: { gemMult: 0.30 } },
  { id: 'rel_meteorite', name: 'Volframmeteorit', tags: ['Magma', 'Kristall'], color: '#fb923c', statMod: { dmg: 0.22, maxHp: 20 } },
  { id: 'rel_overwire', name: 'Reflexkabel', tags: ['Blixt', 'Krono'], color: '#38bdf8', statMod: { crit: 0.18, speed: 0.15 } },
  { id: 'rel_gelarmor', name: 'Kevlargel', tags: ['Syra', 'Kinetik'], color: '#2dd4bf', statMod: { maxHp: 30, recoil: 0.15 } },
  { id: 'rel_plasmacore', name: 'Kallfusionscell', tags: ['Blixt', 'Kristall'], color: '#818cf8', statMod: { plasmaRegen: 0.45 } },
  { id: 'rel_napalm', name: 'Termitinjektor', tags: ['Magma', 'Syra'], color: '#f87171', statMod: { dmg: 0.26 } },
  { id: 'rel_windwalk', name: 'Jonmunstycke', tags: ['Kinetik', 'Blixt'], color: '#7dd3fc', statMod: { dash: 0.22, jump: 0.16 } },
  { id: 'rel_chronogel', name: 'Tidsgel', tags: ['Krono', 'Syra'], color: '#bef264', statMod: { maxHp: 25, plasmaRegen: 0.30 } },
  { id: 'rel_shardlens', name: 'Skärvdetektor', tags: ['Kristall', 'Magma'], color: '#e879f9', statMod: { gemMult: 0.25, dmg: 0.15 } },
  { id: 'rel_hypertrigger', name: 'Håravtryckare', tags: ['Blixt', 'Kinetik'], color: '#38e8ff', statMod: { fireRate: 0.28 } },
  { id: 'rel_springcore', name: 'Berylliumfjäder', tags: ['Kinetik', 'Kristall'], color: '#34d399', statMod: { jump: 0.24, recoil: 0.20 } },
  { id: 'rel_bloodchrome', name: 'Hemokrompump', tags: ['Syra', 'Magma'], color: '#fb7185', statMod: { maxHp: 35, dmg: 0.15 } },
  { id: 'rel_fluxcoil', name: 'Magnetspole', tags: ['Blixt', 'Krono'], color: '#60a5fa', statMod: { fireRate: 0.20, plasmaRegen: 0.25 } },
  { id: 'rel_obsidian_t', name: 'Obsidiantand', tags: ['Magma', 'Kinetik'], color: '#a78bfa', statMod: { dmg: 0.24, dash: 0.15 } },
  { id: 'rel_voidpearl', name: 'Avgrundspärla', tags: ['Kristall', 'Syra'], color: '#c084fc', statMod: { gemMult: 0.25, maxHp: 25 } },
  { id: 'rel_tachyon', name: 'Takyonaccelerator', tags: ['Krono', 'Kinetik'], color: '#fde047', statMod: { speed: 0.20, crit: 0.15 } },
  { id: 'rel_arcwelder', name: 'Kirurgisk bågsvets', tags: ['Blixt', 'Magma'], color: '#fb923c', statMod: { crit: 0.22 } },
  { id: 'rel_sporewing', name: 'Självlysande vinge', tags: ['Syra', 'Krono'], color: '#4ade80', statMod: { jump: 0.18, plasmaRegen: 0.20 } },
  { id: 'rel_rubyprism', name: 'Rubinprisma', tags: ['Kristall', 'Blixt'], color: '#f43f5e', statMod: { dmg: 0.20, fireRate: 0.14 } },
  { id: 'rel_shockboot', name: 'Rekyldämpare', tags: ['Kinetik', 'Magma'], color: '#f59e0b', statMod: { recoil: 0.40 } },
  { id: 'rel_mutagen_x', name: 'Globserum', tags: ['Syra', 'Kristall'], color: '#2ef79f', statMod: { maxHp: 30, speed: 0.12, dmg: 0.12 } },
  { id: 'rel_sandechip', name: 'Överklockat minneschip', tags: ['Krono', 'Blixt'], color: '#facc15', statMod: { fireRate: 0.18, crit: 0.15 } },
  { id: 'rel_slagplate', name: 'Magmaplåt', tags: ['Magma', 'Kristall'], color: '#ea580c', statMod: { maxHp: 40, dmg: 0.10 } },
  { id: 'rel_zerodrag', name: 'Glidhölje', tags: ['Kinetik', 'Krono'], color: '#06b6d4', statMod: { speed: 0.25, dash: 0.20 } },
  { id: 'rel_omegarelic', name: 'Omegakärna', tags: ['Kristall', 'Krono'], color: '#d946ef', statMod: { dmg: 0.25, crit: 0.20, plasmaRegen: 0.30 } },
];
