import { bus } from '../core/EventBus';
import type { IconName } from '../ui/Icons';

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

export const SLOT_LABELS: Record<SlimewareSlot, { title: string; role: string; icon: IconName }> = {
  core: { title: 'Kärna', role: 'Energi och skada', icon: 'orb' },
  thrusters: { title: 'Thrusters', role: 'Dash och hopp', icon: 'rocket' },
  weapon: { title: 'Vapen', role: 'Det du skjuter med', icon: 'gun' },
  membrane: { title: 'Membran', role: 'Skydd och fäste', icon: 'shield' },
  optics: { title: 'Optik', role: 'Sikte och combo', icon: 'eye' },
  wetware: { title: 'Wetware', role: 'Mutationer från svarta börsen', icon: 'dna' },
};

export const RARITY_LABELS: Record<ImplantRarity, string> = {
  standard: 'Standard',
  milspec: 'Milspec',
  prototype: 'Prototyp',
  iconic: 'Ikonisk',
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
    name: 'Ren slemkärna',
    rarity: 'standard',
    chromeLoad: 0,
    costGems: 0,
    color: '#6ee7b7',
    tagline: 'Helt naturlig ursprungskärna',
    desc: 'Ditt eget hjärta. Lätt, tyst och helt utan krafter.',
  },
  {
    id: 'core_biosync',
    slot: 'core',
    name: 'Bio-synk kärnreaktor',
    rarity: 'standard',
    chromeLoad: 12,
    costGems: 12,
    color: '#2ef79f',
    tagline: '+20 % plasmaregen, +10 % skada',
    desc: 'Kaelens första reaktor. Håller takten med din egen puls.',
    plasmaRegenBonus: 0.20,
    weaponDpsBonus: 0.10,
  },
  {
    id: 'core_sandevistan',
    slot: 'core',
    name: 'Kronokärna',
    rarity: 'iconic',
    chromeLoad: 32,
    costGems: 38,
    color: '#ffbe3b',
    tagline: 'Tiden saktar in vid flip och parry',
    desc: 'Vrider på tidens volymknapp när du träffar rätt.',
    plasmaRegenBonus: 0.35,
    critBonus: 0.30,
    moveSpeedBonus: 0.14,
  },
  {
    id: 'core_berserk',
    slot: 'core',
    name: 'Berserkreaktor',
    rarity: 'prototype',
    chromeLoad: 28,
    costGems: 30,
    color: '#ff3358',
    tagline: 'Överhettad chockmassa',
    desc: 'Byggd för gruvkrig. Kokar slemmet när du är som argast.',
    weaponDpsBonus: 0.45,
    armorBonus: 0.20,
  },
  {
    id: 'core_airgyro',
    slot: 'core',
    name: 'Luftgyro',
    rarity: 'milspec',
    chromeLoad: 18,
    costGems: 22,
    color: '#38e8ff',
    tagline: 'Outtömlig energi i luften',
    desc: 'Laddar bara när inget rör marken.',
    plasmaRegenBonus: 0.85,
    jumpHeightBonus: 0.15,
  },

  // ================= 2. KINETIC DRIVETRAIN & VECTOR THRUSTERS =================
  {
    id: 'thr_naked',
    slot: 'thrusters',
    name: 'Naturlig gelékropp',
    rarity: 'standard',
    chromeLoad: 0,
    costGems: 0,
    color: '#94a3b8',
    tagline: 'Kort sidryck, inget mer',
    desc: 'Muskler av gelé. De räcker till ett kort ryck.',
    thrusterMode: 'naked',
  },
  {
    id: 'thr_tendons',
    slot: 'thrusters',
    name: 'Syntetiska biosenor',
    rarity: 'standard',
    chromeLoad: 10,
    costGems: 14,
    color: '#38e8ff',
    tagline: 'Dash i åtta riktningar, +14 % hopp',
    desc: 'Flätade senor som skjuter dig åt vilket håll du vill.',
    jumpHeightBonus: 0.14,
    dashLengthBonus: 0.18,
    airControlBonus: 0.15,
    thrusterMode: 'standard',
  },
  {
    id: 'thr_microjets',
    slot: 'thrusters',
    name: 'Dubbla mikrojets',
    rarity: 'iconic',
    chromeLoad: 28,
    costGems: 34,
    color: '#22d3ee',
    tagline: 'Styr dashen mitt i luften',
    desc: 'Två små jetmotorer som svänger medan du flyger.',
    jumpHeightBonus: 0.36,
    dashLengthBonus: 0.48,
    dashCurveRate: 7.5,
    airControlBonus: 0.35,
    thrusterMode: 'curve',
  },
  {
    id: 'thr_blinkwarp',
    slot: 'thrusters',
    name: 'Blinkkondensator',
    rarity: 'prototype',
    chromeLoad: 30,
    costGems: 36,
    color: '#c074ff',
    tagline: 'Teleportera genom hinder',
    desc: 'Du är här. Sedan är du där.',
    jumpHeightBonus: 0.18,
    dashLengthBonus: 0.62,
    airControlBonus: 0.25,
    thrusterMode: 'blink',
  },
  {
    id: 'thr_piston',
    slot: 'thrusters',
    name: 'Hydraulisk katapult',
    rarity: 'milspec',
    chromeLoad: 22,
    costGems: 26,
    color: '#ffbe3b',
    tagline: '+55 % hopp och wave-dash',
    desc: 'En gruvkolv i var fot. Landa hårt, lämna snabbt.',
    jumpHeightBonus: 0.55,
    dashLengthBonus: 0.28,
    moveSpeedBonus: 0.20,
    thrusterMode: 'wavedash',
  },
  {
    id: 'thr_hovergyro',
    slot: 'thrusters',
    name: 'Svävgyro',
    rarity: 'milspec',
    chromeLoad: 20,
    costGems: 24,
    color: '#a7f3d0',
    tagline: 'Sväva och tvärbromsa i luften',
    desc: 'Glömmer gravitationen så länge du håller andan.',
    jumpHeightBonus: 0.24,
    dashLengthBonus: 0.25,
    airControlBonus: 0.55,
    thrusterMode: 'hover',
  },

  // ================= 3. EMBEDDED 360° CYBER-WEAPONS (START WITH SIMPLE PISTOL -> EXPAND!) =================
  {
    id: 'wpn_pistol',
    slot: 'weapon',
    name: 'Gruvpistol',
    rarity: 'standard',
    chromeLoad: 0,
    costGems: 0,
    color: '#94a3b8',
    tagline: 'Enkel startpistol som går att trimma',
    desc: 'Rostig, ärlig och alltid din. Växer med varje trimning.',
    recoilLiftBonus: 0.34,
    weaponKind: 'pistol',
  },
  {
    id: 'wpn_shotgun',
    slot: 'weapon',
    name: 'Pulshagelgevär',
    rarity: 'milspec',
    chromeLoad: 16,
    costGems: 18,
    color: '#fb923c',
    tagline: 'Fem hagel och rekyl som lyfter dig',
    desc: 'Två pipor plasma. Rekylen är halva poängen.',
    recoilLiftBonus: 1.0,
    weaponDpsBonus: 0.15,
    weaponKind: 'shotgun',
  },
  {
    id: 'wpn_smartswarm',
    slot: 'weapon',
    name: 'Smartnålar',
    rarity: 'milspec',
    chromeLoad: 24,
    costGems: 28,
    color: '#38e8ff',
    tagline: 'Nålar som hittar målet själva',
    desc: 'Du pekar ungefär. Nålarna sköter resten.',
    recoilLiftBonus: 0.45,
    critBonus: 0.15,
    weaponKind: 'smart',
  },
  {
    id: 'wpn_railgun',
    slot: 'weapon',
    name: 'Avgrundens railgun',
    rarity: 'iconic',
    chromeLoad: 34,
    costGems: 42,
    color: '#fde047',
    tagline: 'Stråle rakt igenom allt',
    desc: 'En rak linje genom allt som står i vägen.',
    recoilLiftBonus: 1.35,
    weaponDpsBonus: 0.35,
    weaponKind: 'railgun',
  },
  {
    id: 'wpn_monowire',
    slot: 'weapon',
    name: 'Monotråd',
    rarity: 'prototype',
    chromeLoad: 25,
    costGems: 30,
    color: '#ff3358',
    tagline: 'Klyver fiender och skott i en båge',
    desc: 'En glödande tråd, tunnare än ett hårstrå.',
    recoilLiftBonus: 0.35,
    moveSpeedBonus: 0.12,
    weaponKind: 'monowire',
  },
  {
    id: 'wpn_graviton',
    slot: 'weapon',
    name: 'Graviton-mörsare',
    rarity: 'prototype',
    chromeLoad: 29,
    costGems: 34,
    color: '#c074ff',
    tagline: 'Svart hål som samlar ihop fiender',
    desc: 'Skjuter ett litet hål i rummet. Allt lutar åt det hållet.',
    recoilLiftBonus: 0.8,
    weaponKind: 'graviton',
  },
  {
    id: 'wpn_orbitalsaw',
    slot: 'weapon',
    name: 'Orbitala sågar',
    rarity: 'milspec',
    chromeLoad: 23,
    costGems: 26,
    color: '#2ef79f',
    tagline: 'Tre klingor runt kroppen',
    desc: 'Tre klingor som aldrig tappar bort dig.',
    recoilLiftBonus: 0.4,
    armorBonus: 0.12,
    weaponKind: 'saw',
  },

  // ================= 4. OUTER MEMBRANE & SUBDERMAL PLATING =================
  {
    id: 'mem_naked',
    slot: 'membrane',
    name: 'Naket membran',
    rarity: 'standard',
    chromeLoad: 0,
    costGems: 0,
    color: '#6ee7b7',
    tagline: 'Oskyddad geléhud',
    desc: 'Bara slem. Vackert, men tunt.',
  },
  {
    id: 'mem_gel',
    slot: 'membrane',
    name: 'Pansargel',
    rarity: 'standard',
    chromeLoad: 8,
    costGems: 12,
    color: '#2ef79f',
    tagline: '+12 % skydd, +8 % hopp',
    desc: 'Mjuk vid beröring, hård vid smäll.',
    armorBonus: 0.12,
    jumpHeightBonus: 0.08,
  },
  {
    id: 'mem_smartgrip',
    slot: 'membrane',
    name: 'Smartgrepp',
    rarity: 'milspec',
    chromeLoad: 16,
    costGems: 18,
    color: '#34d399',
    tagline: 'Fäster på is och väggar',
    desc: 'Miljoner små krokar som håller fast i allt.',
    airControlBonus: 0.25,
    armorBonus: 0.15,
  },
  {
    id: 'mem_razor',
    slot: 'membrane',
    name: 'Rakbladsgel',
    rarity: 'prototype',
    chromeLoad: 22,
    costGems: 26,
    color: '#fb7185',
    tagline: 'Skär fiender i hög fart',
    desc: 'Vassare ju fortare du rör dig.',
    moveSpeedBonus: 0.18,
    weaponDpsBonus: 0.20,
  },
  {
    id: 'mem_mirror',
    slot: 'membrane',
    name: 'Reaktivt spegelkrom',
    rarity: 'iconic',
    chromeLoad: 26,
    costGems: 32,
    color: '#e879f9',
    tagline: 'Kastar tillbaka skott',
    desc: 'Polerat tills skotten ser sig själva och vänder.',
    armorBonus: 0.30,
  },

  // ================= 5. KIROSHI OPTICS & NEURAL CO-PROCESSOR =================
  {
    id: 'opt_naked',
    slot: 'optics',
    name: 'Naturliga slemögon',
    rarity: 'standard',
    chromeLoad: 0,
    costGems: 0,
    color: '#94a3b8',
    tagline: 'Inga linser installerade',
    desc: 'Två ögon och ett gott hjärta.',
  },
  {
    id: 'opt_basic',
    slot: 'optics',
    name: 'Synlänk',
    rarity: 'standard',
    chromeLoad: 6,
    costGems: 12,
    color: '#38e8ff',
    tagline: '+12 % kritisk chans, snabbare låsning',
    desc: 'Ögon och avtryckare på samma nerv.',
    critBonus: 0.12,
  },
  {
    id: 'opt_kiroshi',
    slot: 'optics',
    name: 'Ballistikoptik',
    rarity: 'milspec',
    chromeLoad: 18,
    costGems: 22,
    color: '#38e8ff',
    tagline: 'Lasersikte och +40 % kritisk chans',
    desc: 'Ritar banan innan du skjuter.',
    critBonus: 0.40,
    weaponDpsBonus: 0.20,
  },
  {
    id: 'opt_aircombo',
    slot: 'optics',
    name: 'Comboklocka',
    rarity: 'iconic',
    chromeLoad: 24,
    costGems: 30,
    color: '#fde047',
    tagline: 'Combon pausar i luften',
    desc: 'Stannar tiden på räknaren så länge du är i luften.',
    jumpHeightBonus: 0.12,
    recoilLiftBonus: 0.25,
  },

  // ================= 6. BLACK-MARKET WETWARE (UNIQUE SLIME-CYBER MUTATIONS!) =================
  {
    id: 'wet_none',
    slot: 'wetware',
    name: 'Ren biologi',
    rarity: 'standard',
    chromeLoad: 0,
    costGems: 0,
    color: '#64748b',
    tagline: 'Ingen belastning',
    desc: 'Inget extra i huvudet. Det är skönt ibland.',
    wetwareKind: 'none',
  },
  {
    id: 'wet_mitosis',
    slot: 'wetware',
    name: 'Mitos',
    rarity: 'iconic',
    chromeLoad: 32,
    costGems: 40,
    color: '#2ef79f',
    tagline: 'Delar Vex i två skjutande kloner',
    desc: 'En Vex är bra. Tre är bättre.',
    weaponDpsBonus: 0.35,
    wetwareKind: 'mitosis',
  },
  {
    id: 'wet_parasite',
    slot: 'wetware',
    name: 'Parasitkapare',
    rarity: 'iconic',
    chromeLoad: 30,
    costGems: 38,
    color: '#ff3358',
    tagline: 'Kapa fiender inifrån',
    desc: 'Låna en kropp. Lämna tillbaka den i bitar.',
    armorBonus: 0.20,
    wetwareKind: 'parasite',
  },
  {
    id: 'wet_katamari',
    slot: 'wetware',
    name: 'Skrotmagnet',
    rarity: 'prototype',
    chromeLoad: 26,
    costGems: 32,
    color: '#fbbf24',
    tagline: 'Skrotpansar som går att spränga',
    desc: 'Allt du krossar följer med dig.',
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
