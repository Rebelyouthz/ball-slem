import { bus } from '../core/EventBus';
import { slimeware, ComputedSlimewareStats } from '../slimeware/SlimewareSystem';
import { ControllerProfileOverride } from '../input/InputManager';

export type SlimeClassId = 'vex01' | 'obsidian' | 'volt9' | 'myco' | 'chronozero';

export interface SlimeClassDef {
  id: SlimeClassId;
  name: string;
  title: string;
  color: string;
  unlockShards: number;
  desc: string;
  startImplant?: string;
}

export const SLIME_CLASSES: readonly SlimeClassDef[] = [
  {
    id: 'vex01',
    name: 'VEX-01',
    title: 'Bio-Cyber Prototyp',
    color: '#2ef79f',
    unlockShards: 0,
    desc: 'Balanserad Hurricane Flip-specialist med +15 % Bio-Plasmaregen och smidig luftstyrning.',
  },
  {
    id: 'obsidian',
    name: 'OBSIDIAN-X',
    title: 'Tung Kross-Juggernaut',
    color: '#818cf8',
    unlockShards: 25,
    desc: '+35 Max HP! Varje hård landning skapar en automatisk chockvåg som välter pansarskalbaggar.',
    startImplant: 'core_berserk',
  },
  {
    id: 'volt9',
    name: 'VOLT-9',
    title: 'Plasma Speedrunner',
    color: '#22d3ee',
    unlockShards: 40,
    desc: 'Startar med Twin-Vector Microjets! Varje kill i luften återställer 55 % Dash-cooldown direkt.',
    startImplant: 'thr_microjets',
  },
  {
    id: 'myco',
    name: 'MYCO-Ω',
    title: 'Syra-Alkemist',
    color: '#84cc16',
    unlockShards: 55,
    desc: 'Immun mot giftplattformar (läker dig istället!) och lämnar frätande sporer vid vägghopp.',
    startImplant: 'mem_smartgrip',
  },
  {
    id: 'chronozero',
    name: 'CHRONO-ZERO',
    title: 'Sandevistan-Fantom',
    color: '#ffbe3b',
    unlockShards: 75,
    desc: 'Startar med Sandevistan-kärna! Perfekta Hurricane Flips utlöser lokal Witch-Time.',
    startImplant: 'core_sandevistan',
  },
];

export type SynergyTag = 'Blixt' | 'Magma' | 'Syra' | 'Krono' | 'Kinetik' | 'Kristall';

export interface TagSetBonusInfo {
  tag: SynergyTag;
  color: string;
  tier2: string;
  tier4: string;
}

export const TAG_SET_BONUSES: readonly TagSetBonusInfo[] = [
  { tag: 'Blixt',    color: '#38e8ff', tier2: '2x: +18% Eldhastighet & Blixt-Crit',    tier4: '4x STORM-AVATAR: Automatiska blixtnedslag i luften!' },
  { tag: 'Magma',    color: '#f97316', tier2: '2x: +25% Vapen- & TNT-skada',           tier4: '4x SUPERNOVA: Immun mot Lavagolv + termisk kill-explosion!' },
  { tag: 'Syra',     color: '#84cc16', tier2: '2x: +4 HP läkning vid nära kills',      tier4: '4x PEST-KEJSARE: Alla attacker smälter fiendepansar (+35% DPS)!' },
  { tag: 'Krono',    color: '#fde047', tier2: '2x: +30% Combo-tid & Flip-fönster',     tier4: '4x TIDS-HERRE: Skada utlöser 1.4s gratis Witch-Time!' },
  { tag: 'Kinetik',  color: '#22d3ee', tier2: '2x: +14% Hopphöjd, Fart & Dash',        tier4: '4x MACH-3: Din rörelsefart ökar all vapen- & stompskada upp till +50%!' },
  { tag: 'Kristall', color: '#e879f9', tier2: '2x: +30% Kristaller & Magneträckvidd',  tier4: '4x PRISMA-OVERLORD: Varje kristall ger +8 Plasma & skjuter laser!' },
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

/** ★ FULL 45-RELIC CYBER-BIO SYNERGY CATALOG ★ */
export const RELIC_CATALOG: readonly RelicDef[] = [
  { id: 'rel_static',    name: 'Statisk Gelékondensator', tags: ['Blixt', 'Kinetik'],   color: '#38e8ff', desc: 'Varje hopp från marken avfyrar en kedjeblixt mot närmaste fiende!' },
  { id: 'rel_nitro',     name: 'Nitroglycerin-Kärna',     tags: ['Magma', 'Kinetik'],   color: '#f97316', desc: 'Meteor Slam [B] genom en plattform utlöser en full TNT-explosion!' },
  { id: 'rel_vamp',      name: 'Vampyr-Membran',          tags: ['Syra', 'Kristall'],   color: '#fb7185', desc: 'Hurricane Flip-kills läker +8 HP (+14 HP under Overdrive)!' },
  { id: 'rel_prism',     name: 'Prisma-Fokuslins',        tags: ['Kristall', 'Blixt'],  color: '#e879f9', desc: 'Var 3:e upplockad kristall avfyrar en målsökande laserstråle!' },
  { id: 'rel_afterburn', name: 'Termisk Efterbrännare',   tags: ['Magma', 'Blixt'],     color: '#fbbf24', desc: 'Din Vector-Dash lämnar ett brinnande plasmaspår +15% Dash-längd!', statMod: { dash: 0.15 } },
  { id: 'rel_chrono_re', name: 'Tidsloop-Spole',          tags: ['Krono', 'Blixt'],     color: '#fde047', desc: 'Chrono-Parry [RB] reflekterar projektiler med 350% skada och ger +25 Plasma!' },
  { id: 'rel_acid_nova', name: 'Frätande Sporsäck',       tags: ['Syra', 'Magma'],      color: '#84cc16', desc: 'Fiender exploderar i en giftnova vid död som skadar monster bredvid!' },
  { id: 'rel_greed',     name: 'Krom-Magnetron',          tags: ['Kristall', 'Kinetik'],color: '#2ef79f', desc: '+45% Kristaller & Kärnskärvor, samt +75% magneträckvidd!', statMod: { gemMult: 0.45 } },
  { id: 'rel_recoil',    name: 'Överladdat Slutstycke',   tags: ['Kinetik', 'Magma'],   color: '#fb923c', desc: '+30% Cyber-Vapenskada och +35% starkare Gunboots-rekyllyft i luften!', statMod: { dmg: 0.30, recoil: 0.35 } },
  { id: 'rel_quantum',   name: 'Kvantspegel',             tags: ['Krono', 'Kristall'],  color: '#c074ff', desc: '+25% längre Overdrive Fever och alla Smart-skott får +1 projektil!' },
  { id: 'rel_tesla',     name: 'Tesla-Synaps',            tags: ['Blixt', 'Blixt'],     color: '#38e8ff', desc: 'Dubbel [Blixt]-tagg! +20% Eldhastighet och +10% Crit!', statMod: { fireRate: 0.20, crit: 0.10 } },
  { id: 'rel_vulcan',    name: 'Vulkanisk Slaggkärna',    tags: ['Magma', 'Magma'],     color: '#ef4444', desc: 'Dubbel [Magma]-tagg! +28% Vapen- & Stompskada!', statMod: { dmg: 0.28 } },
  { id: 'rel_bioheart',  name: 'Muterat Extrahjärta',     tags: ['Syra', 'Syra'],       color: '#4ade80', desc: 'Dubbel [Syra]-tagg! +40 Max HP och läker direkt +40 HP!', statMod: { maxHp: 40 } },
  { id: 'rel_hourglass', name: 'Kvant-Timglas',           tags: ['Krono', 'Krono'],     color: '#fde047', desc: 'Dubbel [Krono]-tagg! +35% Bio-Plasmaregen och kortare Dash-cooldown!', statMod: { plasmaRegen: 0.35 } },
  { id: 'rel_gyrojet',   name: 'Supersonisk Gyro-Fena',   tags: ['Kinetik', 'Kinetik'], color: '#22d3ee', desc: 'Dubbel [Kinetik]-tagg! +18% Hopphöjd och +22% Rullfart!', statMod: { jump: 0.18, speed: 0.22 } },
  { id: 'rel_diamond',   name: 'Diamant- prisma',         tags: ['Kristall', 'Kristall'],color: '#f0abfc', desc: 'Dubbel [Kristall]-tagg! +35% Kristallvärde och +12% Crit!', statMod: { gemMult: 0.35, crit: 0.12 } },
  { id: 'rel_railcap',   name: 'Gauss-Kondensator',       tags: ['Blixt', 'Magma'],     color: '#fbbf24', desc: '+25% Cyber-Vapenskada och +15% Kritisk chans!', statMod: { dmg: 0.25, crit: 0.15 } },
  { id: 'rel_slimewhip', name: 'Elastisk Titan-Sena',     tags: ['Kinetik', 'Syra'],    color: '#34d399', desc: '+20% Hopphöjd och +25% längre Dash-räckvidd!', statMod: { jump: 0.20, dash: 0.25 } },
  { id: 'rel_cryocool',  name: 'Flytande Kvävekylare',    tags: ['Krono', 'Kinetik'],   color: '#67e8f9', desc: '+25 MW extra säker Bio-Tolerans hos Ripperdoc & +20% Eldhastighet!', statMod: { fireRate: 0.20 } },
  { id: 'rel_venomtip',  name: 'Neurotoxin-Spetsar',      tags: ['Syra', 'Blixt'],      color: '#a3e635', desc: 'Dina projektiler gör +22% skada och bromsar träffade fiender!', statMod: { dmg: 0.22 } },
  { id: 'rel_goldtooth', name: 'Svartabörs-Kreditkort',   tags: ['Kristall', 'Krono'],  color: '#facc15', desc: '+30% fler Kristaller och ger +20 💎 direkt vid upplockning!', statMod: { gemMult: 0.30 } },
  { id: 'rel_meteorite', name: 'Tungstens- Meteorit',     tags: ['Magma', 'Kristall'],  color: '#fb923c', desc: '+35% Stomp- & Meteor Slam-skada +20 Max HP!', statMod: { dmg: 0.22, maxHp: 20 } },
  { id: 'rel_overwire',  name: ' Arasaka Reflex-Kabel',   tags: ['Blixt', 'Krono'],     color: '#38bdf8', desc: '+18% Crit-chans och +15% rörelsehastighet!', statMod: { crit: 0.18, speed: 0.15 } },
  { id: 'rel_gelarmor',  name: 'Kevlar-Geléväv',          tags: ['Syra', 'Kinetik'],    color: '#2dd4bf', desc: '+30 Max HP och +15% Rekyl-lyft på alla vapen!', statMod: { maxHp: 30, recoil: 0.15 } },
  { id: 'rel_plasmacore',name: 'Kallfusions-Cell',        tags: ['Blixt', 'Kristall'],  color: '#818cf8', desc: '+45% Bio-Plasmaregen så du kan spamma Cyber-Vapen i luften!', statMod: { plasmaRegen: 0.45 } },
  { id: 'rel_napalm',    name: 'Termit- Injektor',        tags: ['Magma', 'Syra'],      color: '#f87171', desc: '+26% skada mot bossar och pansrade fiender!', statMod: { dmg: 0.26 } },
  { id: 'rel_windwalk',  name: 'Ion-Drivmunstycke',       tags: ['Kinetik', 'Blixt'],   color: '#7dd3fc', desc: '+22% Dash-längd och +16% Hopphöjd!', statMod: { dash: 0.22, jump: 0.16 } },
  { id: 'rel_chronogel', name: 'Tidsförskjuten Gel',      tags: ['Krono', 'Syra'],      color: '#bef264', desc: '+25 Max HP och +30% Bio-Plasmaregen!', statMod: { maxHp: 25, plasmaRegen: 0.30 } },
  { id: 'rel_shardlens', name: 'Abyssal Skärv-Detektor',  tags: ['Kristall', 'Magma'],  color: '#e879f9', desc: '+25% Kristaller och +15% Vapenskada!', statMod: { gemMult: 0.25, dmg: 0.15 } },
  { id: 'rel_hypertrigger',name: 'Håravtryckare MK.V',    tags: ['Blixt', 'Kinetik'],   color: '#38e8ff', desc: '+28% Eldhastighet på ditt inbäddade Cyber-Vapen!', statMod: { fireRate: 0.28 } },
  { id: 'rel_springcore',name: 'Beryllium-Fjäder',        tags: ['Kinetik', 'Kristall'],color: '#34d399', desc: '+24% Hopphöjd och +20% Rekyl-hoppkraft!', statMod: { jump: 0.24, recoil: 0.20 } },
  { id: 'rel_bloodchrome',name: 'Hemo-Krom Pumpar',       tags: ['Syra', 'Magma'],      color: '#fb7185', desc: '+35 Max HP och +15% Vapenskada!', statMod: { maxHp: 35, dmg: 0.15 } },
  { id: 'rel_fluxcoil',  name: 'Magnetisk Flux-Spole',    tags: ['Blixt', 'Krono'],     color: '#60a5fa', desc: '+20% Eldhastighet och +25% Bio-Plasmaregen!', statMod: { fireRate: 0.20, plasmaRegen: 0.25 } },
  { id: 'rel_obsidian_t',name: 'Krossar-Tand',            tags: ['Magma', 'Kinetik'],   color: '#a78bfa', desc: '+24% Skada och +15% Dash-längd!', statMod: { dmg: 0.24, dash: 0.15 } },
  { id: 'rel_voidpearl', name: 'Avgrundspärla',           tags: ['Kristall', 'Syra'],   color: '#c084fc', desc: '+25% Kristaller och +25 Max HP!', statMod: { gemMult: 0.25, maxHp: 25 } },
  { id: 'rel_tachyon',   name: 'Takyon- Accelerator',     tags: ['Krono', 'Kinetik'],   color: '#fde047', desc: '+20% Toppfart och +15% Crit-chans!', statMod: { speed: 0.20, crit: 0.15 } },
  { id: 'rel_arcwelder', name: 'Kirurgisk Bågsvets',      tags: ['Blixt', 'Magma'],     color: '#fb923c', desc: '+22% Crit-chans på både vapen och Hurricane Flips!', statMod: { crit: 0.22 } },
  { id: 'rel_sporewing', name: 'Bioluminescent Vinge',    tags: ['Syra', 'Krono'],      color: '#4ade80', desc: '+18% Hopphöjd och +20% Bio-Plasmaregen!', statMod: { jump: 0.18, plasmaRegen: 0.20 } },
  { id: 'rel_rubyprism', name: 'Rubin-Laserprisma',       tags: ['Kristall', 'Blixt'],  color: '#f43f5e', desc: '+20% Vapenskada och +14% Eldhastighet!', statMod: { dmg: 0.20, fireRate: 0.14 } },
  { id: 'rel_shockboot', name: 'Hydraulisk Rekyl-Dämpare',tags: ['Kinetik', 'Magma'],   color: '#f59e0b', desc: '+40% Gunboots-rekyllyft för oändlig lufttid!', statMod: { recoil: 0.40 } },
  { id: 'rel_mutagen_x', name: 'Projekt G.L.O.B. Serum',  tags: ['Syra', 'Kristall'],   color: '#2ef79f', desc: '+30 Max HP, +12% Fart och +12% Skada!', statMod: { maxHp: 30, speed: 0.12, dmg: 0.12 } },
  { id: 'rel_sandechip', name: 'Overclocked Militech-ROM',tags: ['Krono', 'Blixt'],     color: '#facc15', desc: '+18% Eldhastighet och +15% Crit-chans!', statMod: { fireRate: 0.18, crit: 0.15 } },
  { id: 'rel_slagplate', name: 'Härdad Magma-Plåt',       tags: ['Magma', 'Kristall'],  color: '#ea580c', desc: '+40 Max HP och +10% Skada!', statMod: { maxHp: 40, dmg: 0.10 } },
  { id: 'rel_zerodrag',  name: 'Superledande Glidhölje',  tags: ['Kinetik', 'Krono'],   color: '#06b6d4', desc: '+25% Rullhastighet och +20% Dash-längd!', statMod: { speed: 0.25, dash: 0.20 } },
  { id: 'rel_omegarelic',name: 'Omega-Singulär Kärna',    tags: ['Kristall', 'Krono'],  color: '#d946ef', desc: 'Legendarisk: +25% Skada, +20% Crit & +30% Bio-Plasma!', statMod: { dmg: 0.25, crit: 0.20, plasmaRegen: 0.30 } },
];

export interface SkillNodeDef {
  id: string;
  branch: string;
  name: string;
  cost: number;
  req: string[];
  x: number;
  y: number;
  color: string;
  desc: string;
}

export const SKILL_NODES: readonly SkillNodeDef[] = [
  { id: 'k1', branch: 'Kinetik & Reflex', name: 'Kinetiskt Slem', cost: 1, req: [], x: 95, y: 72, color: '#38e8ff', desc: '+22 % Rullhastighet, snabbare acceleration och knivskarpa stopp.' },
  { id: 'k2', branch: 'Kinetik & Reflex', name: 'Luftakrobat', cost: 1, req: ['k1'], x: 225, y: 72, color: '#38e8ff', desc: '+35 % Luftkontroll, längre Apex Hang-Time & utökad Coyote-time.' },
  { id: 'k3', branch: 'Kinetik & Reflex', name: 'Overdrive Thrusters', cost: 2, req: ['k2'], x: 355, y: 72, color: '#0ea5e9', desc: '-35 % Dash-cooldown, +20 % Dash-längd & krossar lådor/tänder TNT direkt!' },
  { id: 'k4', branch: 'Kinetik & Reflex', name: 'Vätskedynamik', cost: 2, req: ['k3'], x: 485, y: 72, color: '#0284c7', desc: '+22 % Toppfart, noll tröghet vid vändning & +25 % Bio-Plasmaregen.' },
  { id: 'k5', branch: 'Kinetik & Reflex', name: 'Fantom-Slem', cost: 3, req: ['k4'], x: 595, y: 72, color: '#7dd3fc', desc: 'Dash krossar fiender direkt i vägen och ger omedelbart +1 Combo & Fever!' },

  { id: 'e1', branch: 'Elasticitet & Combo', name: 'Gummikärna', cost: 1, req: [], x: 95, y: 168, color: '#ffbe3b', desc: '+16 % Hopphöjd & högre studs på fiender och studssvampar.' },
  { id: 'e2', branch: 'Elasticitet & Combo', name: 'Dubbelhopp', cost: 2, req: ['e1'], x: 225, y: 168, color: '#f59e0b', desc: 'Utför ett extra akrobatiskt luft-hopp i fallet (utöver vapenrekyl!).' },
  { id: 'e3', branch: 'Elasticitet & Combo', name: 'Combo-Virtuos', cost: 2, req: ['e2'], x: 355, y: 168, color: '#fb923c', desc: '+65 % längre Combo-tid & dubbelt så stort fönster för HURRICANE FLIP!' },
  { id: 'e4', branch: 'Elasticitet & Combo', name: 'Stomp-Chockvåg', cost: 2, req: ['e3'], x: 485, y: 168, color: '#f97316', desc: 'Stomp på fiender skapar en chockvåg som välter pansarskalbaggar & krossar lådor!' },
  { id: 'e5', branch: 'Elasticitet & Combo', name: 'Supernova-Volt', cost: 3, req: ['e4'], x: 595, y: 168, color: '#fde047', desc: 'Timed Hurricane Flip gör +80 % kritisk skada & fyller Overdrive dubbelt så fort!' },

  { id: 'b1', branch: 'Cyber-Vapen & Plasma', name: 'Plasma-Injektor', cost: 1, req: [], x: 95, y: 266, color: '#2ef79f', desc: '+25 % eldhastighet på ditt inbäddade Cyber-Vapen & +30 Max Bio-Plasma.' },
  { id: 'b2', branch: 'Cyber-Vapen & Plasma', name: 'Syra- & Magmahud', cost: 1, req: ['b1'], x: 225, y: 266, color: '#10b981', desc: '-65 % skada från Lava-, Laser- och Giftfällor.' },
  { id: 'b3', branch: 'Cyber-Vapen & Plasma', name: 'Meteor-Brytare', cost: 2, req: ['b2'], x: 355, y: 266, color: '#059669', desc: 'Heavy Meteor Slam [B] gör dubbel skada & spränger ut bonuskristaller ur plattformar.' },
  { id: 'b4', branch: 'Cyber-Vapen & Plasma', name: 'Kylfläns-Krom', cost: 2, req: ['b3'], x: 485, y: 266, color: '#34d399', desc: '+20 MW extra säker Bio-Tolerans hos Ripperdoc & snabbare Overheat-kylning!' },
  { id: 'b5', branch: 'Cyber-Vapen & Plasma', name: 'Apex-Kalibrering', cost: 3, req: ['b4'], x: 595, y: 266, color: '#a7f3d0', desc: '+40 % Cyber-Vapen Crit-skada & gratis full läkning vid varje Utpost-bro!' },

  { id: 'v1', branch: 'Vitalitet & Girighet', name: 'Förstärkt Membran', cost: 1, req: [], x: 95, y: 364, color: '#ff3358', desc: '+45 Max HP & regenererar automatiskt +18 HP var 100:e meter.' },
  { id: 'v2', branch: 'Vitalitet & Girighet', name: 'Kristallmagnet', cost: 1, req: ['v1'], x: 225, y: 364, color: '#e879f9', desc: 'Drar automatiskt till sig kristaller, kärnskärvor & livsklot på långt håll.' },
  { id: 'v3', branch: 'Vitalitet & Girighet', name: 'Blodtörst', cost: 2, req: ['v2'], x: 355, y: 364, color: '#c074ff', desc: 'Varje kill läker +5 HP — Timed Hurricane Flip-kills läker +11 HP!' },
  { id: 'v4', branch: 'Vitalitet & Girighet', name: 'Gruvmästare', cost: 2, req: ['v3'], x: 485, y: 364, color: '#a855f7', desc: '+50 % fler Kristaller och XP från allt i hela gruvschaktet.' },
  { id: 'v5', branch: 'Vitalitet & Girighet', name: 'Odödlig Kärna', cost: 3, req: ['v4'], x: 595, y: 364, color: '#fda4af', desc: '+1 Extra Liv direkt & +55 % skada mot alla Flerfas-Bossar!' },
];

export interface ShopItemDef {
  id: string;
  title: string;
  desc: string;
  cost: number;
}

export const SHOP_ITEMS: readonly ShopItemDef[] = [
  { id: 'heal',   title: 'Bio-Gel Full Läkning',          desc: 'Återställer Vex till 100 % Max HP & kyler all Overheat.', cost: 16 },
  { id: 'draft',  title: '🔮 Relik-Smedja (Välj 1 av 3!)', desc: 'Öppnar ett val mellan 3 Synergi-Reliker för ditt bygge!', cost: 34 },
  { id: 'life',   title: 'Extra Reserv-Liv (+1 ❤)',       desc: 'Lägger till en extra klon-kärna i reserv för djupa biomer.', cost: 45 },
  { id: 'sp',     title: 'Syntetisk DNA-Kod (+1 SP)',     desc: 'Ger +1 Skill Point direkt till ditt 20-noders DNA-träd.', cost: 48 },
  { id: 'cap',    title: 'Bio-Tolerans Booster (+15 MW)', desc: 'Ökar din säkra Chrome-gräns med +15 MW resten av runnen!', cost: 32 },
  { id: 'plasma', title: 'Overdrive-Injektion (100 %)',   desc: 'Fyller både Bio-Plasma och Overdrive Fever till MAX direkt!', cost: 20 },
];

export interface PersistentSaveData {
  version: number;
  bestDepth: number;
  bestScore: number;
  maxCombo: number;
  coreShards: number;
  victories: number;
  maxHeatCleared: number;
  activeHeatLevel: number; // Overdrive Protocol 0..10!
  selectedClass: SlimeClassId;
  unlockedClasses: SlimeClassId[];
  bestiary: Record<string, number>;
  tutorialsSeen: string[];
  settings: {
    shakeScale: number;
    flashEnabled: boolean;
    hapticsEnabled: boolean;
    tutorialEnabled: boolean;
    controllerProfile: ControllerProfileOverride;
    lang: 'sv' | 'en';
  };
}

const SAVE_KEY = 'abyssal_slime_aaa_v2';
const SAVE_BAK_KEY = 'abyssal_slime_aaa_v2_bak';

export class SaveManager {
  public data: PersistentSaveData = {
    version: 2,
    bestDepth: 0,
    bestScore: 0,
    maxCombo: 0,
    coreShards: 35,
    victories: 0,
    maxHeatCleared: 0,
    activeHeatLevel: 0,
    selectedClass: 'vex01',
    unlockedClasses: ['vex01'],
    bestiary: {},
    tutorialsSeen: [],
    settings: {
      shakeScale: 1.0,
      flashEnabled: true,
      hapticsEnabled: true,
      tutorialEnabled: true,
      controllerProfile: 'auto',
      lang: 'sv',
    },
  };

  load(): void {
    try {
      const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem(SAVE_BAK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.data = {
          ...this.data,
          ...parsed,
          settings: { ...this.data.settings, ...(parsed.settings || {}) },
        };
      } else {
        const old = JSON.parse(localStorage.getItem('abyssal_slime_v4') || '{}');
        if (old.bestDepth) this.data.bestDepth = old.bestDepth;
        if (old.bestScore) this.data.bestScore = old.bestScore;
        if (old.maxCombo) this.data.maxCombo = old.maxCombo;
      }
    } catch {}
  }

  save(): void {
    try {
      const prev = localStorage.getItem(SAVE_KEY);
      if (prev) localStorage.setItem(SAVE_BAK_KEY, prev);
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {}
  }

  recordRunStats(depth: number, score: number, combo: number): void {
    let changed = false;
    if (Math.floor(depth) > this.data.bestDepth) {
      this.data.bestDepth = Math.floor(depth);
      changed = true;
    }
    if (score > this.data.bestScore) {
      this.data.bestScore = score;
      changed = true;
    }
    if (combo > this.data.maxCombo) {
      this.data.maxCombo = combo;
      changed = true;
    }
    if (changed) this.save();
  }

  recordKill(enemyType: string): void {
    this.data.bestiary[enemyType] = (this.data.bestiary[enemyType] || 0) + 1;
  }

  addCoreShards(amt: number): void {
    this.data.coreShards += Math.max(0, Math.round(amt));
    this.save();
  }
}

export const saveStore = new SaveManager();

export interface FullPlayerStats {
  moveSpeed: number;
  accel: number;
  airControl: number;
  jumpVel: number;
  dashSpeed: number;
  dashDuration: number;
  dashCd: number;
  stompDmg: number;
  weaponDmg: number;
  fireInterval: number;
  magnetRange: number;
  comboDur: number;
  hazardRes: number;
  timedWindow: number;
  gemMult: number;
  recoilBoost: number;
  hasDoubleJump: boolean;
  hasShockwave: boolean;
  hasSupernova: boolean;
  hasPhantomDash: boolean;
  hasBloodthirst: boolean;
  // 4x Synergy Set Flags!
  setStormAvatar: boolean;
  setSupernovaLava: boolean;
  setPlagueArmorMelt: boolean;
  setTimeLord: boolean;
  setMach3Kinetic: boolean;
  setPrismOverlord: boolean;
  sw: ComputedSlimewareStats;
}

export class RPGState {
  public level = 1;
  public xp = 0;
  public xpNext = 65;
  public sp = 1;
  public gems = 35;
  public lives = 3;
  public hp = 100;
  public maxHp = 100;
  public plasma = 100;
  public maxPlasma = 100;
  public fever = 0;
  public feverTimer = 0;

  public unlockedSkills = new Set<string>();
  public relics: string[] = [];
  public pendingRelicChoices: RelicDef[] = [];
  public bonusSafeLoad = 0;
  public lastRegenDepth = 0;
  public nextExtraLifeScore = 3200;

  reset(): void {
    const cls = saveStore.data.selectedClass;
    this.level = 1;
    this.xp = 0;
    this.xpNext = 65;
    this.sp = 1;
    this.gems = 35;
    this.lives = 3;
    this.maxHp = cls === 'obsidian' ? 135 : 100;
    this.hp = this.maxHp;
    this.maxPlasma = 100;
    this.plasma = 100;
    this.fever = 0;
    this.feverTimer = 0;
    this.unlockedSkills.clear();
    this.relics = [];
    this.pendingRelicChoices = [];
    this.bonusSafeLoad = 0;
    this.lastRegenDepth = 0;
    this.nextExtraLifeScore = 3200;

    slimeware.maxSafeLoad = 100;
    slimeware.resetForNewRun(true);

    const classDef = SLIME_CLASSES.find((c) => c.id === cls);
    if (classDef?.startImplant) {
      const imp = slimeware.getImplant(classDef.startImplant);
      slimeware.unlocked.add(imp.id);
      slimeware.equipped[imp.slot] = imp.id;
    }
    bus.emit('hud:dirty', undefined);
  }

  hasSkill(id: string): boolean {
    return this.unlockedSkills.has(id);
  }

  hasRelic(id: string): boolean {
    return this.relics.includes(id);
  }

  countTag(tag: SynergyTag): number {
    let c = 0;
    for (const rid of this.relics) {
      const r = RELIC_CATALOG.find((x) => x.id === rid);
      if (!r) continue;
      if (r.tags[0] === tag) c++;
      if (r.tags[1] === tag) c++;
    }
    return c;
  }

  rollRelicDraftChoices(count = 3): RelicDef[] {
    const pool = RELIC_CATALOG.filter((r) => !this.relics.includes(r.id));
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    this.pendingRelicChoices = shuffled.slice(0, count);
    return this.pendingRelicChoices;
  }

  pickRelicFromDraft(id: string): RelicDef | null {
    const def = RELIC_CATALOG.find((r) => r.id === id);
    if (!def || this.relics.includes(id)) return null;
    this.relics.push(id);
    this.pendingRelicChoices = [];
    if (def.statMod?.maxHp) {
      this.maxHp += def.statMod.maxHp;
      this.hp += def.statMod.maxHp;
    }
    if (def.id === 'rel_cryocool') this.bonusSafeLoad += 25;
    if (def.id === 'rel_goldtooth') this.gems += 20;
    bus.emit('hud:dirty', undefined);
    return def;
  }

  grantRandomRelic(): RelicDef | null {
    const pool = RELIC_CATALOG.filter((r) => !this.relics.includes(r.id));
    if (pool.length === 0) return null;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return this.pickRelicFromDraft(pick.id);
  }

  addPlasma(amt: number): void {
    this.plasma = Math.min(this.maxPlasma, this.plasma + amt);
  }

  usePlasma(cost: number): boolean {
    if (this.feverTimer > 0) return true;
    if (this.plasma < cost) return false;
    this.plasma -= cost;
    return true;
  }

  getStats(): FullPlayerStats {
    slimeware.maxSafeLoad = 100 + this.bonusSafeLoad + (this.hasSkill('b4') ? 20 : 0);
    const sw = slimeware.computeStats();
    const fever = this.feverTimer > 0;

    const cBlixt = this.countTag('Blixt');
    const cMagma = this.countTag('Magma');
    const cSyra = this.countTag('Syra');
    const cKrono = this.countTag('Krono');
    const cKinetik = this.countTag('Kinetik');
    const cKristall = this.countTag('Kristall');

    // Sum all individual relic statMods!
    let rDmg = 0, rFire = 0, rJump = 0, rDash = 0, rSpd = 0, rCrit = 0, rPlasma = 0, rGem = 0, rRecoil = 0;
    for (const rid of this.relics) {
      const m = RELIC_CATALOG.find((x) => x.id === rid)?.statMod;
      if (!m) continue;
      if (m.dmg) rDmg += m.dmg;
      if (m.fireRate) rFire += m.fireRate;
      if (m.jump) rJump += m.jump;
      if (m.dash) rDash += m.dash;
      if (m.speed) rSpd += m.speed;
      if (m.crit) rCrit += m.crit;
      if (m.plasmaRegen) rPlasma += m.plasmaRegen;
      if (m.gemMult) rGem += m.gemMult;
      if (m.recoil) rRecoil += m.recoil;
    }

    // Apply 2x Tag Set Milestones!
    if (cBlixt >= 2) { rFire += 0.18; rCrit += 0.08; }
    if (cMagma >= 2) { rDmg += 0.25; }
    if (cSyra >= 4)  { rDmg += 0.35; }
    if (cKinetik >= 2) { rJump += 0.14; rSpd += 0.14; rDash += 0.14; }
    if (cKristall >= 2) { rGem += 0.30; }

    sw.critChance = Math.min(0.92, sw.critChance + rCrit);
    sw.plasmaRegenMult *= 1 + rPlasma;

    let moveSpeed = 365 * sw.moveSpeedMult * (1 + rSpd);
    let accel = 2750 * sw.airControlMult;
    let airControl = Math.min(1.6, 0.76 * sw.airControlMult);
    let jumpVel = 625 * Math.pow(sw.jumpHeightMult * (1 + rJump), 0.62);
    let dashSpeed = 890 * Math.pow(sw.dashLengthMult * (1 + rDash), 0.55);
    let dashDuration = 0.175 * Math.pow(sw.dashLengthMult * (1 + rDash), 0.45);
    let dashCd = 1.15;
    let stompDmg = 42 * sw.weaponDpsMult * (1 + rDmg);
    let weaponDmg = 24 * sw.weaponDpsMult * (1 + rDmg);
    let fireInterval = 0.24 / (1 + rFire);
    let magnetRange = (fever ? 320 : 95) * (cKristall >= 2 ? 1.4 : 1);
    let comboDur = 3.9 * (cKrono >= 2 ? 1.3 : 1);
    let hazardRes = sw.hasIceGrip ? 0.5 : 0;

    if (this.hasSkill('k1')) { moveSpeed *= 1.2; accel *= 1.32; }
    if (this.hasSkill('k2')) { airControl = Math.max(airControl, 1.05); }
    if (this.hasSkill('k3')) { dashCd *= 0.68; dashDuration *= 1.15; }
    if (this.hasSkill('k4')) { moveSpeed *= 1.2; dashCd *= 0.82; }
    if (this.hasSkill('e1')) { jumpVel *= 1.15; }
    if (this.hasSkill('e3')) { comboDur *= 1.65; }
    if (this.hasSkill('b1')) { fireInterval *= 0.78; this.maxPlasma = 130; }
    if (this.hasSkill('b2')) { hazardRes = Math.max(hazardRes, 0.68); }
    if (this.hasSkill('v2')) { magnetRange = Math.max(magnetRange, 260); }
    if (this.hasRelic('rel_greed')) { magnetRange *= 1.75; }
    if (this.hasSkill('v5')) { stompDmg *= 1.45; }

    if (sw.weaponKind === 'shotgun') { fireInterval *= 1.55; weaponDmg *= 0.62; }
    else if (sw.weaponKind === 'smart') { fireInterval *= 0.75; weaponDmg *= 0.78; }
    else if (sw.weaponKind === 'railgun') { fireInterval *= 2.2; weaponDmg *= 2.85; }
    else if (sw.weaponKind === 'monowire') { fireInterval *= 1.15; weaponDmg *= 1.65; }
    else if (sw.weaponKind === 'graviton') { fireInterval *= 2.35; weaponDmg *= 1.9; }
    else if (sw.weaponKind === 'saw') { fireInterval *= 1.25; weaponDmg *= 1.15; }

    if (fever) {
      moveSpeed *= 1.18;
      stompDmg *= 1.45;
      weaponDmg *= 1.4;
      fireInterval *= 0.72;
    }

    const timedWindow = (this.hasSkill('e3') ? 0.28 : 0.19) * (sw.hasAirComboFreeze ? 1.4 : 1) * (cKrono >= 2 ? 1.25 : 1);
    const gemMult = (this.hasSkill('v4') ? 1.5 : 1.0) * (1 + rGem) * (fever ? 2.0 : 1.0);

    return {
      moveSpeed,
      accel,
      airControl,
      jumpVel,
      dashSpeed,
      dashDuration,
      dashCd,
      stompDmg,
      weaponDmg,
      fireInterval,
      magnetRange,
      comboDur,
      hazardRes,
      timedWindow,
      gemMult,
      recoilBoost: 1 + rRecoil,
      hasDoubleJump: this.hasSkill('e2'),
      hasShockwave: this.hasSkill('e4') || saveStore.data.selectedClass === 'obsidian',
      hasSupernova: this.hasSkill('e5'),
      hasPhantomDash: this.hasSkill('k5'),
      hasBloodthirst: this.hasSkill('v3') || cSyra >= 2,
      setStormAvatar: cBlixt >= 4,
      setSupernovaLava: cMagma >= 4,
      setPlagueArmorMelt: cSyra >= 4,
      setTimeLord: cKrono >= 4,
      setMach3Kinetic: cKinetik >= 4,
      setPrismOverlord: cKristall >= 4,
      sw,
    };
  }
}

export const rpg = new RPGState();
