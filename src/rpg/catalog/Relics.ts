export type SynergyTag = 'Blixt' | 'Magma' | 'Syra' | 'Krono' | 'Kinetik' | 'Kristall';

export interface TagSetBonusInfo {
  tag: SynergyTag;
  color: string;
  tier2: string;
  tier4: string;
}

export const TAG_SET_BONUSES: readonly TagSetBonusInfo[] = [
  { tag: 'Blixt',    color: '#38e8ff', tier2: '+18 % eldhastighet och fler kritiska träffar', tier4: 'Blixtar slår ner runt dig i luften' },
  { tag: 'Magma',    color: '#f97316', tier2: '+25 % skada från vapen och dynamit',           tier4: 'Lava biter inte och fiender exploderar när de dör' },
  { tag: 'Syra',     color: '#84cc16', tier2: 'Läker 4 HP när du fäller någon på nära håll',  tier4: '+35 % skada, pansar smälter' },
  { tag: 'Krono',    color: '#fde047', tier2: '+30 % combotid och längre flippfönster',       tier4: 'Tiden saktar in när du blir träffad' },
  { tag: 'Kinetik',  color: '#22d3ee', tier2: '+14 % hopp, fart och dash',                    tier4: 'Fart blir skada, upp till +50 %' },
  { tag: 'Kristall', color: '#e879f9', tier2: '+30 % kristaller och magneträckvidd',          tier4: 'Varje kristall ger 8 plasma och skjuter en laser' },
];

export interface RelicDef {
  id: string;
  name: string;
  tags: [SynergyTag, SynergyTag];
  color: string;
  desc: string;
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

/** Every relic. Three with the same element give a set bonus. */
export const RELIC_CATALOG: readonly RelicDef[] = [
  { id: 'rel_static',    name: 'Statisk kondensator', tags: ['Blixt', 'Kinetik'],   color: '#38e8ff', desc: 'Varje hopp från marken avfyrar en kedjeblixt mot närmaste fiende!' },
  { id: 'rel_nitro',     name: 'Nitroglycerinkärna',     tags: ['Magma', 'Kinetik'],   color: '#f97316', desc: 'Meteor Slam [B] genom en plattform utlöser en full TNT-explosion!' },
  { id: 'rel_vamp',      name: 'Vampyrmembran',          tags: ['Syra', 'Kristall'],   color: '#fb7185', desc: 'Hurricane Flip-kills läker +8 HP (+14 HP under Overdrive)!' },
  { id: 'rel_prism',     name: 'Prismalins',        tags: ['Kristall', 'Blixt'],  color: '#e879f9', desc: 'Var 3:e upplockad kristall avfyrar en målsökande laserstråle!' },
  { id: 'rel_afterburn', name: 'Efterbrännare',   tags: ['Magma', 'Blixt'],     color: '#fbbf24', desc: 'Din Vector-Dash lämnar ett brinnande plasmaspår +15% Dash-längd!', statMod: { dash: 0.15 } },
  { id: 'rel_chrono_re', name: 'Tidsspole',          tags: ['Krono', 'Blixt'],     color: '#fde047', desc: 'Chrono-Parry [RB] reflekterar projektiler med 350% skada och ger +25 Plasma!' },
  { id: 'rel_acid_nova', name: 'Frätande sporsäck',       tags: ['Syra', 'Magma'],      color: '#84cc16', desc: 'Fiender exploderar i en giftnova vid död som skadar monster bredvid!' },
  { id: 'rel_greed',     name: 'Krommagnet',          tags: ['Kristall', 'Kinetik'],color: '#2ef79f', desc: '+45% Kristaller & Kärnskärvor, samt +75% magneträckvidd!', statMod: { gemMult: 0.45 } },
  { id: 'rel_recoil',    name: 'Överladdat slutstycke',   tags: ['Kinetik', 'Magma'],   color: '#fb923c', desc: '+30% Cyber-Vapenskada och +35% starkare Gunboots-rekyllyft i luften!', statMod: { dmg: 0.30, recoil: 0.35 } },
  { id: 'rel_quantum',   name: 'Kvantspegel',             tags: ['Krono', 'Kristall'],  color: '#c074ff', desc: '+25% längre Overdrive Fever och alla Smart-skott får +1 projektil!' },
  { id: 'rel_tesla',     name: 'Teslasynaps',            tags: ['Blixt', 'Blixt'],     color: '#38e8ff', desc: 'Dubbel [Blixt]-tagg! +20% Eldhastighet och +10% Crit!', statMod: { fireRate: 0.20, crit: 0.10 } },
  { id: 'rel_vulcan',    name: 'Slaggkärna',    tags: ['Magma', 'Magma'],     color: '#ef4444', desc: 'Dubbel [Magma]-tagg! +28% Vapen- & Stompskada!', statMod: { dmg: 0.28 } },
  { id: 'rel_bioheart',  name: 'Extrahjärta',     tags: ['Syra', 'Syra'],       color: '#4ade80', desc: 'Dubbel [Syra]-tagg! +40 Max HP och läker direkt +40 HP!', statMod: { maxHp: 40 } },
  { id: 'rel_hourglass', name: 'Kvanttimglas',           tags: ['Krono', 'Krono'],     color: '#fde047', desc: 'Dubbel [Krono]-tagg! +35% Bio-Plasmaregen och kortare Dash-cooldown!', statMod: { plasmaRegen: 0.35 } },
  { id: 'rel_gyrojet',   name: 'Gyrofena',   tags: ['Kinetik', 'Kinetik'], color: '#22d3ee', desc: 'Dubbel [Kinetik]-tagg! +18% Hopphöjd och +22% Rullfart!', statMod: { jump: 0.18, speed: 0.22 } },
  { id: 'rel_diamond',   name: 'Diamantprisma',         tags: ['Kristall', 'Kristall'],color: '#f0abfc', desc: 'Dubbel [Kristall]-tagg! +35% Kristallvärde och +12% Crit!', statMod: { gemMult: 0.35, crit: 0.12 } },
  { id: 'rel_railcap',   name: 'Gausskondensator',       tags: ['Blixt', 'Magma'],     color: '#fbbf24', desc: '+25% Cyber-Vapenskada och +15% Kritisk chans!', statMod: { dmg: 0.25, crit: 0.15 } },
  { id: 'rel_slimewhip', name: 'Titansena',     tags: ['Kinetik', 'Syra'],    color: '#34d399', desc: '+20% Hopphöjd och +25% längre Dash-räckvidd!', statMod: { jump: 0.20, dash: 0.25 } },
  { id: 'rel_cryocool',  name: 'Kvävekylare',    tags: ['Krono', 'Kinetik'],   color: '#67e8f9', desc: '+25 MW extra säker Bio-Tolerans hos Ripperdoc & +20% Eldhastighet!', statMod: { fireRate: 0.20 } },
  { id: 'rel_venomtip',  name: 'Nervgiftsspetsar',      tags: ['Syra', 'Blixt'],      color: '#a3e635', desc: 'Dina projektiler gör +22% skada och bromsar träffade fiender!', statMod: { dmg: 0.22 } },
  { id: 'rel_goldtooth', name: 'Svart kreditkort',   tags: ['Kristall', 'Krono'],  color: '#facc15', desc: '+30% fler Kristaller och ger +20 💎 direkt vid upplockning!', statMod: { gemMult: 0.30 } },
  { id: 'rel_meteorite', name: 'Volframmeteorit',     tags: ['Magma', 'Kristall'],  color: '#fb923c', desc: '+35% Stomp- & Meteor Slam-skada +20 Max HP!', statMod: { dmg: 0.22, maxHp: 20 } },
  { id: 'rel_overwire',  name: 'Reflexkabel',   tags: ['Blixt', 'Krono'],     color: '#38bdf8', desc: '+18% Crit-chans och +15% rörelsehastighet!', statMod: { crit: 0.18, speed: 0.15 } },
  { id: 'rel_gelarmor',  name: 'Kevlargel',          tags: ['Syra', 'Kinetik'],    color: '#2dd4bf', desc: '+30 Max HP och +15% Rekyl-lyft på alla vapen!', statMod: { maxHp: 30, recoil: 0.15 } },
  { id: 'rel_plasmacore',name: 'Kallfusionscell',        tags: ['Blixt', 'Kristall'],  color: '#818cf8', desc: '+45% Bio-Plasmaregen så du kan spamma Cyber-Vapen i luften!', statMod: { plasmaRegen: 0.45 } },
  { id: 'rel_napalm',    name: 'Termitinjektor',        tags: ['Magma', 'Syra'],      color: '#f87171', desc: '+26% skada mot bossar och pansrade fiender!', statMod: { dmg: 0.26 } },
  { id: 'rel_windwalk',  name: 'Jonmunstycke',       tags: ['Kinetik', 'Blixt'],   color: '#7dd3fc', desc: '+22% Dash-längd och +16% Hopphöjd!', statMod: { dash: 0.22, jump: 0.16 } },
  { id: 'rel_chronogel', name: 'Tidsgel',      tags: ['Krono', 'Syra'],      color: '#bef264', desc: '+25 Max HP och +30% Bio-Plasmaregen!', statMod: { maxHp: 25, plasmaRegen: 0.30 } },
  { id: 'rel_shardlens', name: 'Skärvdetektor',  tags: ['Kristall', 'Magma'],  color: '#e879f9', desc: '+25% Kristaller och +15% Vapenskada!', statMod: { gemMult: 0.25, dmg: 0.15 } },
  { id: 'rel_hypertrigger',name: 'Håravtryckare',    tags: ['Blixt', 'Kinetik'],   color: '#38e8ff', desc: '+28% Eldhastighet på ditt inbäddade Cyber-Vapen!', statMod: { fireRate: 0.28 } },
  { id: 'rel_springcore',name: 'Berylliumfjäder',        tags: ['Kinetik', 'Kristall'],color: '#34d399', desc: '+24% Hopphöjd och +20% Rekyl-hoppkraft!', statMod: { jump: 0.24, recoil: 0.20 } },
  { id: 'rel_bloodchrome',name: 'Hemokrompump',       tags: ['Syra', 'Magma'],      color: '#fb7185', desc: '+35 Max HP och +15% Vapenskada!', statMod: { maxHp: 35, dmg: 0.15 } },
  { id: 'rel_fluxcoil',  name: 'Magnetspole',    tags: ['Blixt', 'Krono'],     color: '#60a5fa', desc: '+20% Eldhastighet och +25% Bio-Plasmaregen!', statMod: { fireRate: 0.20, plasmaRegen: 0.25 } },
  { id: 'rel_obsidian_t',name: 'Obsidiantand',            tags: ['Magma', 'Kinetik'],   color: '#a78bfa', desc: '+24% Skada och +15% Dash-längd!', statMod: { dmg: 0.24, dash: 0.15 } },
  { id: 'rel_voidpearl', name: 'Avgrundspärla',           tags: ['Kristall', 'Syra'],   color: '#c084fc', desc: '+25% Kristaller och +25 Max HP!', statMod: { gemMult: 0.25, maxHp: 25 } },
  { id: 'rel_tachyon',   name: 'Takyonaccelerator',     tags: ['Krono', 'Kinetik'],   color: '#fde047', desc: '+20% Toppfart och +15% Crit-chans!', statMod: { speed: 0.20, crit: 0.15 } },
  { id: 'rel_arcwelder', name: 'Kirurgisk bågsvets',      tags: ['Blixt', 'Magma'],     color: '#fb923c', desc: '+22% Crit-chans på både vapen och Hurricane Flips!', statMod: { crit: 0.22 } },
  { id: 'rel_sporewing', name: 'Självlysande vinge',    tags: ['Syra', 'Krono'],      color: '#4ade80', desc: '+18% Hopphöjd och +20% Bio-Plasmaregen!', statMod: { jump: 0.18, plasmaRegen: 0.20 } },
  { id: 'rel_rubyprism', name: 'Rubinprisma',       tags: ['Kristall', 'Blixt'],  color: '#f43f5e', desc: '+20% Vapenskada och +14% Eldhastighet!', statMod: { dmg: 0.20, fireRate: 0.14 } },
  { id: 'rel_shockboot', name: 'Rekyldämpare',tags: ['Kinetik', 'Magma'],   color: '#f59e0b', desc: '+40% Gunboots-rekyllyft för oändlig lufttid!', statMod: { recoil: 0.40 } },
  { id: 'rel_mutagen_x', name: 'Globserum',  tags: ['Syra', 'Kristall'],   color: '#2ef79f', desc: '+30 Max HP, +12% Fart och +12% Skada!', statMod: { maxHp: 30, speed: 0.12, dmg: 0.12 } },
  { id: 'rel_sandechip', name: 'Överklockat minneschip',tags: ['Krono', 'Blixt'],     color: '#facc15', desc: '+18% Eldhastighet och +15% Crit-chans!', statMod: { fireRate: 0.18, crit: 0.15 } },
  { id: 'rel_slagplate', name: 'Magmaplåt',       tags: ['Magma', 'Kristall'],  color: '#ea580c', desc: '+40 Max HP och +10% Skada!', statMod: { maxHp: 40, dmg: 0.10 } },
  { id: 'rel_zerodrag',  name: 'Glidhölje',  tags: ['Kinetik', 'Krono'],   color: '#06b6d4', desc: '+25% Rullhastighet och +20% Dash-längd!', statMod: { speed: 0.25, dash: 0.20 } },
  { id: 'rel_omegarelic',name: 'Omegakärna',    tags: ['Kristall', 'Krono'],  color: '#d946ef', desc: 'Legendarisk: +25% Skada, +20% Crit & +30% Bio-Plasma!', statMod: { dmg: 0.25, crit: 0.20, plasmaRegen: 0.30 } },
];
