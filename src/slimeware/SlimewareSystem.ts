import { bus } from '../core/EventBus';

/**
 * ★ SLIMEWARE // CYBERPUNK BIO-RIPPERDOC & EMBEDDED CYBER-WEAPONS SYSTEM ★
 * 6 Anatomical Surgery Slots visibly suspended inside Vex's translucent slime body!
 * Directly tunes movement physics (Jump Height, Dash Distance, 360° Curved Air-Dash, Blink-Teleport,
 * Wave-Dash Momentum, Air-Braking, Recoil Lift), Weapons, Wetware Mutations (Mitosis, Parasite Hijack, Scrap Katamari),
 * and Edgerunner Chrome Overclock (>100% MW Bio-Tolerance!).
 */

export type SlimewareSlot = 'core' | 'thrusters' | 'weapon' | 'membrane' | 'optics' | 'wetware';
export type ImplantRarity = 'standard' | 'milspec' | 'prototype' | 'iconic';
export type CyberWeaponKind = 'pistol' | 'shotgun' | 'smart' | 'railgun' | 'monowire' | 'graviton' | 'saw';
export type ThrusterMode = 'naked' | 'standard' | 'curve' | 'blink' | 'wavedash' | 'hover';
export type WetwareKind = 'none' | 'mitosis' | 'parasite' | 'katamari';

export interface ImplantDef {
  id: string;
  slot: SlimewareSlot;
  name: string;
  rarity: ImplantRarity;
  chromeLoad: number; // MW load against 100 MW bio-tolerance
  costGems: number;
  color: string;
  tagline: string;
  desc: string;
  // Physics & Combat Stat Modifiers (scale further with MK.I -> MK.V upgrade level!)
  jumpHeightBonus?: number;      // e.g. +0.36 = +36% jump height
  dashLengthBonus?: number;      // e.g. +0.45 = +45% dash reach
  dashCurveRate?: number;        // rad/s steering mid-dash!
  airControlBonus?: number;      // e.g. +0.35 = razor-sharp 120Hz air cornering
  moveSpeedBonus?: number;
  plasmaRegenBonus?: number;
  weaponDpsBonus?: number;
  recoilLiftBonus?: number;      // Extra upward Gunboots propulsion from weapon recoil
  critBonus?: number;
  armorBonus?: number;
  thrusterMode?: ThrusterMode;
  weaponKind?: CyberWeaponKind;
  wetwareKind?: WetwareKind;
}

export const SLOT_LABELS: Record<SlimewareSlot, { title: string; zone: string; icon: string }> = {
  core:      { title: '1. KÄRN-REAKTOR',       zone: 'NUCLEUS CORE',       icon: '⚛' },
  thrusters: { title: '2. VEKTOR-THRUSTERS',   zone: 'KINETIC DRIVETRAIN', icon: '🚀' },
  weapon:    { title: '3. CYBER-VAPENBAY',     zone: 'INTERNAL WEAPON',    icon: '🔫' },
  membrane:  { title: '4. SUBDERMALT MEMBRAN', zone: 'OUTER GEL PLATING',  icon: '🛡' },
  optics:    { title: '5. KIROSHI CO-PROC',    zone: 'NEURAL OPTICS',      icon: '👁' },
  wetware:   { title: '6. WETWARE-SPLICE',     zone: 'BLACK-MARKET BIO',   icon: '🧬' },
};

export const RARITY_COLORS: Record<ImplantRarity, string> = {
  standard: '#38e8ff',
  milspec: '#2ef79f',
  prototype: '#c074ff',
  iconic: '#ffbe3b',
};

export const IMPLANT_CATALOG: readonly ImplantDef[] = [
  // ================= 1. NUCLEUS CORES =================
  {
    id: 'core_naked',
    slot: 'core',
    name: 'Ren Slem-Kärna (Naken)',
    rarity: 'standard',
    chromeLoad: 0,
    costGems: 0,
    color: '#6ee7b7',
    tagline: '0 MW — Helt naken ursprungskärna',
    desc: 'Naturlig biologisk gelékärna utan cybernetik. Samla Guld & Kärnskärvor för att operera in riktiga reaktorer!',
  },
  {
    id: 'core_biosync',
    slot: 'core',
    name: 'Bio-Synk Kärnreaktor',
    rarity: 'standard',
    chromeLoad: 12,
    costGems: 12,
    color: '#2ef79f',
    tagline: '+20 % Bio-Plasmaregen & +10 % Skada',
    desc: 'Första cyber-reaktorn! Ger +20 % snabbare Bio-Plasmaregen och +10 % vapenskada.',
    plasmaRegenBonus: 0.20,
    weaponDpsBonus: 0.10,
  },
  {
    id: 'core_sandevistan',
    slot: 'core',
    name: 'Sandevistan Krono-Kärna',
    rarity: 'iconic',
    chromeLoad: 32,
    costGems: 38,
    color: '#ffbe3b',
    tagline: 'REGNBÅGS-WITCH-TIME VID FLIP & PARRY!',
    desc: 'Perfekta Hurricane Flips & Chrono-Parries saktar ner fiender till 25 % och lämnar Sandevistan-regnbågsspår (+30 % Crit)!',
    plasmaRegenBonus: 0.35,
    critBonus: 0.30,
    moveSpeedBonus: 0.14,
  },
  {
    id: 'core_berserk',
    slot: 'core',
    name: 'Militech Berserk-Reaktor',
    rarity: 'prototype',
    chromeLoad: 28,
    costGems: 30,
    color: '#ff3358',
    tagline: 'ÖVERHETTAD CHOCK-MASSA',
    desc: '+45 % Vapen- & Stomp-DPS och +20 % rustning. Vid Overdrive bränner ditt kokande slem allt i närheten!',
    weaponDpsBonus: 0.45,
    armorBonus: 0.20,
  },
  {
    id: 'core_airgyro',
    slot: 'core',
    name: 'Micro-Fusion Luft-Gyro',
    rarity: 'milspec',
    chromeLoad: 18,
    costGems: 22,
    color: '#38e8ff',
    tagline: 'OÄNDLIG LUFTENERGI',
    desc: '+85 % snabbare Bio-Plasmaregen så länge fötterna inte nuddar marken +15 % Hopphöjd!',
    plasmaRegenBonus: 0.85,
    jumpHeightBonus: 0.15,
  },

  // ================= 2. KINETIC DRIVETRAIN & VECTOR THRUSTERS =================
  {
    id: 'thr_naked',
    slot: 'thrusters',
    name: 'Naturlig Gelékropp (Ingen Thruster)',
    rarity: 'standard',
    chromeLoad: 0,
    costGems: 0,
    color: '#94a3b8',
    tagline: '0 MW — Grundläggande kort sid-ryck',
    desc: 'Inga inopererade jetmunstycken än. Kort sid-ryck och låg grundstuds tills du uppgraderar ben & thrusters!',
    thrusterMode: 'naked',
  },
  {
    id: 'thr_tendons',
    slot: 'thrusters',
    name: 'Syntetiska Bio-Senor',
    rarity: 'standard',
    chromeLoad: 10,
    costGems: 14,
    color: '#38e8ff',
    tagline: '8-Riktnings Vector-Dash & +14 % Hopp!',
    desc: 'Första thruster-uppgraderingen! Rikta din dash fritt i 360° med spaken, +14 % Hopphöjd och +18 % Dash-längd.',
    jumpHeightBonus: 0.14,
    dashLengthBonus: 0.18,
    airControlBonus: 0.15,
    thrusterMode: 'standard',
  },
  {
    id: 'thr_microjets',
    slot: 'thrusters',
    name: 'Twin-Vector Microjets',
    rarity: 'iconic',
    chromeLoad: 28,
    costGems: 34,
    color: '#22d3ee',
    tagline: 'KURVBAR 360° LUFT-DASH & +36 % HÖJD!',
    desc: 'Styr och böj dash-banan MITT I LUFTEN runt lasrar! Ger +36 % Hopphöjd, +48 % Dash-Längd och knivskarp kurvtagning!',
    jumpHeightBonus: 0.36,
    dashLengthBonus: 0.48,
    dashCurveRate: 7.5,
    airControlBonus: 0.35,
    thrusterMode: 'curve',
  },
  {
    id: 'thr_blinkwarp',
    slot: 'thrusters',
    name: 'Blink-Warp Kondensator',
    rarity: 'prototype',
    chromeLoad: 30,
    costGems: 36,
    color: '#c074ff',
    tagline: 'INSTANT TELEPORT-DASH (+62 % LÄNGD)!',
    desc: 'Byter ut dashen mot en blixtsnabb fas-teleportering rakt genom lasergaller, plattformar & fiender med en elektrisk EMP-smäll!',
    jumpHeightBonus: 0.18,
    dashLengthBonus: 0.62,
    airControlBonus: 0.25,
    thrusterMode: 'blink',
  },
  {
    id: 'thr_piston',
    slot: 'thrusters',
    name: 'Hydraulisk Kolv-Katapult',
    rarity: 'milspec',
    chromeLoad: 22,
    costGems: 26,
    color: '#ffbe3b',
    tagline: '+55 % SUPER-HOPP & CELESTE WAVE-DASH!',
    desc: 'Massiv +55 % Hopphöjd! Dasha snett ner i en plattform och tryck Hopp för en 190 % Wave-Dash katapult över hela schaktet!',
    jumpHeightBonus: 0.55,
    dashLengthBonus: 0.28,
    moveSpeedBonus: 0.20,
    thrusterMode: 'wavedash',
  },
  {
    id: 'thr_hovergyro',
    slot: 'thrusters',
    name: 'Zero-G Hover-Gyros',
    rarity: 'milspec',
    chromeLoad: 20,
    costGems: 24,
    color: '#a7f3d0',
    tagline: 'SVÄV-DRIFT & 150 % LUFTBROMS!',
    desc: 'Tvärvänd 90° på en millisekund i luften! Håll inne Hopp under fall för att tända anti-gravitationssvävning.',
    jumpHeightBonus: 0.24,
    dashLengthBonus: 0.25,
    airControlBonus: 0.55,
    thrusterMode: 'hover',
  },

  // ================= 3. EMBEDDED 360° CYBER-WEAPONS (START WITH SIMPLE PISTOL -> EXPAND!) =================
  {
    id: 'wpn_pistol',
    slot: 'weapon',
    name: 'Enkel Gruvpistol Mk.I',
    rarity: 'standard',
    chromeLoad: 0,
    costGems: 0,
    color: '#94a3b8',
    tagline: 'ENKEL STARTPISTOL (TRIMMAS MK.1 → MK.5!)',
    desc: 'Enkel rostig 9mm gruvpistol med ett skott i taget och lätt rekyl. Trimma till MK.3 för Dubbel-Salva och MK.5 Magnum, eller lås upp tyngre Cyber-Vapen!',
    recoilLiftBonus: 0.34,
    weaponKind: 'pistol',
  },
  {
    id: 'wpn_shotgun',
    slot: 'weapon',
    name: 'Puls-Hagelgevär "Recoil-Jumper"',
    rarity: 'milspec',
    chromeLoad: 16,
    costGems: 18,
    color: '#fb923c',
    tagline: '5 GLÖDANDE HAGEL + REKYL-DUBBELHOPP!',
    desc: 'Dubbelpipig plasmabössa! Avfyrar 5 glödande hagel i bred kon — skjut nedåt i luften för kraftigt Gunboots-rekyllyft!',
    recoilLiftBonus: 1.0,
    weaponDpsBonus: 0.15,
    weaponKind: 'shotgun',
  },
  {
    id: 'wpn_smartswarm',
    slot: 'weapon',
    name: 'Kiroshi Smart-Needle Swarm',
    rarity: 'milspec',
    chromeLoad: 24,
    costGems: 28,
    color: '#38e8ff',
    tagline: 'MÅLSÖKANDE CYBERPUNK SMART-GUN!',
    desc: 'Låser automatiskt på fiender och kurvar 3–5 lysande mikronålar runt plattformshörn. Perfekt när du fokuserar på galen parkour!',
    recoilLiftBonus: 0.45,
    critBonus: 0.15,
    weaponKind: 'smart',
  },
  {
    id: 'wpn_railgun',
    slot: 'weapon',
    name: 'Abyssal Railgun-Spole',
    rarity: 'iconic',
    chromeLoad: 34,
    costGems: 42,
    color: '#fde047',
    tagline: 'GENOMTRÄNGANDE HYPERSTRÅLE + BRUTAL REKYL!',
    desc: 'Skjuter en bländande elektromagnetisk stråle rakt genom 6 fiender, pansarskalbaggar, TNT och hemliga väggsprickor!',
    recoilLiftBonus: 1.35,
    weaponDpsBonus: 0.35,
    weaponKind: 'railgun',
  },
  {
    id: 'wpn_monowire',
    slot: 'weapon',
    name: 'Termisk Monowire-Piska',
    rarity: 'prototype',
    chromeLoad: 25,
    costGems: 30,
    color: '#ff3358',
    tagline: 'KLYVER PROJEKTILER & GRUPPER I EN BÅGE!',
    desc: 'Piskar ut en 2 400°C nanotråd ur slemmet som skär genom alla fiender framför dig och raderar fiendeskott i luften!',
    recoilLiftBonus: 0.35,
    moveSpeedBonus: 0.12,
    weaponKind: 'monowire',
  },
  {
    id: 'wpn_graviton',
    slot: 'weapon',
    name: 'Bio-Graviton Mörsare',
    rarity: 'prototype',
    chromeLoad: 29,
    costGems: 34,
    color: '#c074ff',
    tagline: 'SVART HÅL SOM KLUMPAR IHOP FIENDER!',
    desc: 'Skjuter en imploderande singularitet som suger ihop alla monster och TNT-tunnor till en enda punkt — perfekt för Mega-Stomp!',
    recoilLiftBonus: 0.8,
    weaponKind: 'graviton',
  },
  {
    id: 'wpn_orbitalsaw',
    slot: 'weapon',
    name: 'Orbital Såg-Drönarrigg',
    rarity: 'milspec',
    chromeLoad: 23,
    costGems: 26,
    color: '#2ef79f',
    tagline: '3 KRETSANDE KLINGOR + SÅG-SKOTT!',
    desc: ' tre autonoma cyber-klingor snurrar konstant runt Vex membran och strimlar närstridsfiender medan du skjuter studsande sågblad!',
    recoilLiftBonus: 0.4,
    armorBonus: 0.12,
    weaponKind: 'saw',
  },

  // ================= 4. OUTER MEMBRANE & SUBDERMAL PLATING =================
  {
    id: 'mem_naked',
    slot: 'membrane',
    name: 'Naket Slem-Membran (Inget Pansar)',
    rarity: 'standard',
    chromeLoad: 0,
    costGems: 0,
    color: '#6ee7b7',
    tagline: '0 MW — Oskyddad rå geléhud',
    desc: 'Helt naken hud utan subdermalt skydd. Var försiktig mot fiender och takkrossens sågklingor!',
  },
  {
    id: 'mem_gel',
    slot: 'membrane',
    name: 'Elastiskt Pansar-Membran',
    rarity: 'standard',
    chromeLoad: 8,
    costGems: 12,
    color: '#2ef79f',
    tagline: '+12 % Skadereducering & +8 % Hopp',
    desc: 'Härdat bio-membran som dämpar smällar med 12 % och ger spänstigare frånskjut.',
    armorBonus: 0.12,
    jumpHeightBonus: 0.08,
  },
  {
    id: 'mem_smartgrip',
    slot: 'membrane',
    name: 'Smart-Grip Nanohud',
    rarity: 'milspec',
    chromeLoad: 16,
    costGems: 18,
    color: '#34d399',
    tagline: '100 % IS-FÄSTE & VÄGGKLISTER!',
    desc: 'Mikroskopiska cyber-krokar ger noll halka på is, permanent väggklättring och -50 % skada från lava/syra!',
    airControlBonus: 0.25,
    armorBonus: 0.15,
  },
  {
    id: 'mem_razor',
    slot: 'membrane',
    name: 'Monowire Rakblads-Gel',
    rarity: 'prototype',
    chromeLoad: 22,
    costGems: 26,
    color: '#fb7185',
    tagline: 'SKÄR SÖNDER FIENDER UNDER HÖG FART!',
    desc: 'När du dashar, svingar eller faller snabbt klyver ditt rakbladsvassa membran fiender på kontakt utan att du tar skada!',
    moveSpeedBonus: 0.18,
    weaponDpsBonus: 0.20,
  },
  {
    id: 'mem_mirror',
    slot: 'membrane',
    name: 'Reaktivt Spegel-Krom',
    rarity: 'iconic',
    chromeLoad: 26,
    costGems: 32,
    color: '#e879f9',
    tagline: 'REFLEKTERAR SKOTT & CHOCK-PANSAR!',
    desc: '+30 % Skadereducering och en uppladdningsbar krom-sköld som automatiskt reflekterar en träff var 12:e sekund!',
    armorBonus: 0.30,
  },

  // ================= 5. KIROSHI OPTICS & NEURAL CO-PROCESSOR =================
  {
    id: 'opt_naked',
    slot: 'optics',
    name: 'Naturliga Slem-Ögon (Ingen Optik)',
    rarity: 'standard',
    chromeLoad: 0,
    costGems: 0,
    color: '#94a3b8',
    tagline: '0 MW — Enkel manuell/när-siktning',
    desc: 'Inga cybernetiska siktlinser installerade än.',
  },
  {
    id: 'opt_basic',
    slot: 'optics',
    name: 'Synaptisk Grundlänk MK.I',
    rarity: 'standard',
    chromeLoad: 6,
    costGems: 12,
    color: '#38e8ff',
    tagline: '+12 % Crit-chans & Snabbare Låsning',
    desc: 'Förbättrar träffsäkerheten med Kiroshi Smart-Aim på längre avstånd och ger +12 % kritisk träffchans.',
    critBonus: 0.12,
  },
  {
    id: 'opt_kiroshi',
    slot: 'optics',
    name: 'Kiroshi Ballistik-Optik MK.IV',
    rarity: 'milspec',
    chromeLoad: 18,
    costGems: 22,
    color: '#38e8ff',
    tagline: 'LIVE LASER-SIKTLINJE & +40 % CRIT!',
    desc: 'Projicerar en holografisk lasersiktlinje för både vapen och 360°-Dash samt markerar fiendekärnor för +40 % kritisk skada!',
    critBonus: 0.40,
    weaponDpsBonus: 0.20,
  },
  {
    id: 'opt_aircombo',
    slot: 'optics',
    name: 'Combo-Overclocker Chip',
    rarity: 'iconic',
    chromeLoad: 24,
    costGems: 30,
    color: '#fde047',
    tagline: 'KOMBO-TIMERN FRYSER I LUFTEN!',
    desc: 'Din Combo-mätare slutar ticka ner helt så länge du är luftburen eller svingar i Sticky-piskan, +50 % Hurricane Flip-fönster!',
    jumpHeightBonus: 0.12,
    recoilLiftBonus: 0.25,
  },

  // ================= 6. BLACK-MARKET WETWARE (UNIQUE SLIME-CYBER MUTATIONS!) =================
  {
    id: 'wet_none',
    slot: 'wetware',
    name: 'Ren Biologi (Ingen Splice)',
    rarity: 'standard',
    chromeLoad: 0,
    costGems: 0,
    color: '#64748b',
    tagline: '0 MW Belastning',
    desc: 'Håller din Chrome Load låg tills du besöker Ripperdoc Kaelen eller en Svartabörs-Autodoc.',
    wetwareKind: 'none',
  },
  {
    id: 'wet_mitosis',
    slot: 'wetware',
    name: 'Mitosis-Splitter (Klon-Delning!)',
    rarity: 'iconic',
    chromeLoad: 32,
    costGems: 40,
    color: '#2ef79f',
    tagline: 'DELAR VEX I TVÅ SKJUTANDE CYBER-KLONER!',
    desc: 'Vid Hurricane Flip eller Dash spricker Vex i TVÅ cyber-slembollar som båda studsar och skjuter ditt Cyber-Vapen i 5 sekunder!',
    weaponDpsBonus: 0.35,
    wetwareKind: 'mitosis',
  },
  {
    id: 'wet_parasite',
    slot: 'wetware',
    name: 'Parasite Hijack-Jack',
    rarity: 'iconic',
    chromeLoad: 30,
    costGems: 38,
    color: '#ff3358',
    tagline: 'KAPA FIENDERS KROPPAR INIFRÅN!',
    desc: 'Dasha eller piska [LB] in i ett monster/drönare för att kapa dess kropp inifrån: du blir osårbar, avfyrar turbosalvor och spränger dig ut i slow-mo!',
    armorBonus: 0.20,
    wetwareKind: 'parasite',
  },
  {
    id: 'wet_katamari',
    slot: 'wetware',
    name: 'Magnetisk Skrot-Katamari',
    rarity: 'prototype',
    chromeLoad: 26,
    costGems: 32,
    color: '#fbbf24',
    tagline: 'BYGG ETT SNURRANDE SKROTPANSAR & SPRÄNG DET!',
    desc: 'Suger upp sprängda robotdelar, lådbitar och kristaller till en snurrande skrotsköld runt Vex — tryck [RB] för att avfyra allt som en 360° splitterbomb!',
    armorBonus: 0.25,
    wetwareKind: 'katamari',
  },
];

export interface ComputedSlimewareStats {
  chromeLoad: number;
  maxSafeLoad: number;
  overclockPct: number; // 0 if <= 100%, up to 0.50 at 150%
  jumpHeightMult: number;
  dashLengthMult: number;
  dashCurveRate: number;
  airControlMult: number;
  moveSpeedMult: number;
  plasmaRegenMult: number;
  weaponDpsMult: number;
  recoilLiftMult: number;
  critChance: number;
  damageTakenMult: number;
  shardRewardMult: number;
  thrusterMode: ThrusterMode;
  weaponKind: CyberWeaponKind;
  wetwareKind: WetwareKind;
  hasIceGrip: boolean;
  hasRazorGel: boolean;
  hasMirrorShield: boolean;
  hasLaserSight: boolean;
  hasAirComboFreeze: boolean;
  hasSandevistan: boolean;
  hasBerserkBurn: boolean;
}

export const NAKED_STARTER_EQUIP: Record<SlimewareSlot, string> = {
  core: 'core_naked',
  thrusters: 'thr_naked',
  weapon: 'wpn_pistol',
  membrane: 'mem_naked',
  optics: 'opt_naked',
  wetware: 'wet_none',
};

export const NAKED_STARTER_UNLOCKED = [
  'core_naked',
  'thr_naked',
  'wpn_pistol',
  'mem_naked',
  'opt_naked',
  'wet_none',
];

export const STARTER_KNOWN_BLUEPRINTS = [
  ...NAKED_STARTER_UNLOCKED,
  'core_biosync',
  'thr_tendons',
  'wpn_shotgun',
  'mem_gel',
  'opt_basic',
];

export class SlimewareManager {
  public equipped: Record<SlimewareSlot, string> = { ...NAKED_STARTER_EQUIP };

  public unlocked = new Set<string>(NAKED_STARTER_UNLOCKED);

  // Upgrade levels MK.I (1) -> MK.V (5)
  public levels: Record<string, number> = {};
  public maxSafeLoad = 100;
  public maxHardCapLoad = 150; // Up to 150% Edgerunner Overclock!

  // Runtime Overheat meter when overclocked > 100 MW (0 .. 100)
  public overheat = 0;
  // Blueprints discovered from Cyber-Chests & Bosses (persistent across runs!)
  public blueprints = new Set<string>(STARTER_KNOWN_BLUEPRINTS);

  loadPersistentState(data: {
    foundBlueprints?: string[];
    unlockedImplants?: string[];
    equippedImplants?: Record<string, string>;
    implantLevels?: Record<string, number>;
  }): void {
    this.blueprints = new Set([...STARTER_KNOWN_BLUEPRINTS, ...(data.foundBlueprints || [])]);
    this.unlocked = new Set([...NAKED_STARTER_UNLOCKED, ...(data.unlockedImplants || [])]);
    for (const id of this.unlocked) this.blueprints.add(id);
    this.equipped = { ...NAKED_STARTER_EQUIP };
    if (data.equippedImplants) {
      for (const slot of Object.keys(this.equipped) as SlimewareSlot[]) {
        const cand = data.equippedImplants[slot];
        if (cand && this.unlocked.has(cand)) {
          this.equipped[slot] = cand;
        }
      }
    }
    this.levels = { ...(data.implantLevels || {}) };
  }

  exportPersistentState(): {
    foundBlueprints: string[];
    unlockedImplants: string[];
    equippedImplants: Record<SlimewareSlot, string>;
    implantLevels: Record<string, number>;
  } {
    return {
      foundBlueprints: Array.from(this.blueprints),
      unlockedImplants: Array.from(this.unlocked),
      equippedImplants: { ...this.equipped },
      implantLevels: { ...this.levels },
    };
  }

  hasBlueprint(id: string): boolean {
    return this.blueprints.has(id);
  }

  discoverRandomBlueprint(): ImplantDef | null {
    const pool = IMPLANT_CATALOG.filter((imp) => !this.blueprints.has(imp.id));
    if (pool.length === 0) return null;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    this.blueprints.add(pick.id);
    bus.emit('slimeware:updated', undefined);
    return pick;
  }

  resetForNewRun(keepMetaBlueprints = true): void {
    this.overheat = 0;
    if (!keepMetaBlueprints) {
      this.equipped = { ...NAKED_STARTER_EQUIP };
      this.levels = {};
    }
  }

  getImplant(id: string): ImplantDef {
    return IMPLANT_CATALOG.find((x) => x.id === id) || IMPLANT_CATALOG[0];
  }

  getEquipped(slot: SlimewareSlot): ImplantDef {
    return this.getImplant(this.equipped[slot]);
  }

  getLevel(id: string): number {
    return this.levels[id] || 1;
  }

  getUpgradeCost(id: string): number {
    const lvl = this.getLevel(id);
    return Math.round(14 + lvl * 12);
  }

  canEquip(def: ImplantDef): boolean {
    const currentInSlot = this.getEquipped(def.slot);
    const projectedLoad = this.getTotalChromeLoad() - currentInSlot.chromeLoad + def.chromeLoad;
    return projectedLoad <= this.maxHardCapLoad;
  }

  getTotalChromeLoad(): number {
    let sum = 0;
    for (const s of Object.keys(this.equipped) as SlimewareSlot[]) {
      sum += this.getEquipped(s).chromeLoad;
    }
    return sum;
  }

  equipOrBuy(def: ImplantDef, gemsAvailable: number): { ok: boolean; spent: number; reason?: string } {
    if (!this.canEquip(def)) {
      return { ok: false, spent: 0, reason: 'Överskrider 150 MW Max Bio-Gräns!' };
    }
    let spent = 0;
    if (!this.unlocked.has(def.id)) {
      if (gemsAvailable < def.costGems) {
        return { ok: false, spent: 0, reason: `Kräver ${def.costGems} 💎` };
      }
      spent = def.costGems;
      this.unlocked.add(def.id);
      this.levels[def.id] = 1;
    }
    this.equipped[def.slot] = def.id;
    bus.emit('slimeware:updated', undefined);
    bus.emit('hud:dirty', undefined);
    return { ok: true, spent };
  }

  upgradeImplant(def: ImplantDef, gemsAvailable: number): { ok: boolean; spent: number } {
    const lvl = this.getLevel(def.id);
    if (!this.unlocked.has(def.id) || lvl >= 5) return { ok: false, spent: 0 };
    const cost = this.getUpgradeCost(def.id);
    if (gemsAvailable < cost) return { ok: false, spent: 0 };
    this.levels[def.id] = lvl + 1;
    bus.emit('slimeware:updated', undefined);
    bus.emit('hud:dirty', undefined);
    return { ok: true, spent: cost };
  }

  coolOverheat(amount: number): void {
    if (this.overheat > 0) {
      this.overheat = Math.max(0, this.overheat - amount);
    }
  }

  computeStats(): ComputedSlimewareStats {
    const load = this.getTotalChromeLoad();
    const overclockPct = load > this.maxSafeLoad ? Math.min(0.5, (load - this.maxSafeLoad) / 100) : 0;
    // Edgerunner Overclock boosts power up to +65% damage and +30% dash reach!
    const ocDamageBoost = overclockPct * 1.3;
    const ocDashBoost = overclockPct * 0.6;

    let jumpH = 1.0;
    let dashL = 1.0 + ocDashBoost;
    let dashCurve = 1.4;
    let airCtrl = 1.0;
    let moveSpd = 1.0;
    let plasmaReg = 1.0;
    let wpnDps = 1.0 + ocDamageBoost;
    let recoil = 1.0;
    let crit = 0.08 + overclockPct * 0.25;
    let armor = 0;

    for (const slot of Object.keys(this.equipped) as SlimewareSlot[]) {
      const imp = this.getEquipped(slot);
      const lvlScale = 1 + (this.getLevel(imp.id) - 1) * 0.14; // +14% stronger per MK upgrade!
      if (imp.jumpHeightBonus) jumpH += imp.jumpHeightBonus * lvlScale;
      if (imp.dashLengthBonus) dashL += imp.dashLengthBonus * lvlScale;
      if (imp.dashCurveRate) dashCurve = Math.max(dashCurve, imp.dashCurveRate * lvlScale);
      if (imp.airControlBonus) airCtrl += imp.airControlBonus * lvlScale;
      if (imp.moveSpeedBonus) moveSpd += imp.moveSpeedBonus * lvlScale;
      if (imp.plasmaRegenBonus) plasmaReg += imp.plasmaRegenBonus * lvlScale;
      if (imp.weaponDpsBonus) wpnDps += imp.weaponDpsBonus * lvlScale;
      if (imp.recoilLiftBonus) recoil = imp.recoilLiftBonus * (1 + (this.getLevel(imp.id) - 1) * 0.1);
      if (imp.critBonus) crit += imp.critBonus * lvlScale;
      if (imp.armorBonus) armor += imp.armorBonus * lvlScale;
    }

    const thr = this.getEquipped('thrusters');
    const wpn = this.getEquipped('weapon');
    const mem = this.getEquipped('membrane');
    const opt = this.getEquipped('optics');
    const wet = this.getEquipped('wetware');
    const cor = this.getEquipped('core');

    return {
      chromeLoad: load,
      maxSafeLoad: this.maxSafeLoad,
      overclockPct,
      jumpHeightMult: jumpH,
      dashLengthMult: dashL,
      dashCurveRate: dashCurve,
      airControlMult: airCtrl,
      moveSpeedMult: moveSpd,
      plasmaRegenMult: plasmaReg,
      weaponDpsMult: wpnDps,
      recoilLiftMult: recoil,
      critChance: Math.min(0.85, crit),
      damageTakenMult: Math.max(0.35, 1 - armor),
      shardRewardMult: 1 + overclockPct * 2.0,
      thrusterMode: thr.thrusterMode || 'naked',
      weaponKind: wpn.weaponKind || 'pistol',
      wetwareKind: wet.wetwareKind || 'none',
      hasIceGrip: mem.id === 'mem_smartgrip',
      hasRazorGel: mem.id === 'mem_razor',
      hasMirrorShield: mem.id === 'mem_mirror',
      hasLaserSight: opt.id === 'opt_kiroshi',
      hasAirComboFreeze: opt.id === 'opt_aircombo',
      hasSandevistan: cor.id === 'core_sandevistan',
      hasBerserkBurn: cor.id === 'core_berserk',
    };
  }
}

export const slimeware = new SlimewareManager();
