import { bus } from '../core/EventBus';
import { slimeware, ComputedSlimewareStats } from '../slimeware/SlimewareSystem';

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
    desc: 'Startar med Twin-Vector Microjets! Varje kill i luften återställer 50 % Dash-cooldown direkt.',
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

export interface RelicDef {
  id: string;
  name: string;
  tags: [SynergyTag, SynergyTag];
  color: string;
  desc: string;
}

export const RELIC_CATALOG: readonly RelicDef[] = [
  { id: 'rel_static',   name: 'Statisk Gelékondensator', tags: ['Blixt', 'Kinetik'],   color: '#38e8ff', desc: 'Varje hopp efter rullning skjuter en kedjeblixt mot närmaste fiende!' },
  { id: 'rel_nitro',    name: 'Nitroglycerin-Kärna',     tags: ['Magma', 'Kinetik'],   color: '#f97316', desc: 'Meteor Slam [B] genom en plattform utlöser en full TNT-explosion!' },
  { id: 'rel_vamp',     name: 'Vampyr-Membran',          tags: ['Syra', 'Kristall'],   color: '#fb7185', desc: 'Hurricane Flip-kills läker +8 HP (+14 HP under Overdrive)!' },
  { id: 'rel_prism',    name: 'Prisma-Fokuslins',        tags: ['Kristall', 'Blixt'],  color: '#e879f9', desc: 'Var 3:e upplockad kristall avfyrar en målsökande laserstråle!' },
  { id: 'rel_afterburn',name: 'Termisk Efterbrännare',   tags: ['Magma', 'Blixt'],     color: '#fbbf24', desc: 'Din Vector-Dash lämnar ett brinnande plasmaspår som grillar monster!' },
  { id: 'rel_chrono_re',name: 'Tidsloop-Spole',          tags: ['Krono', 'Blixt'],     color: '#fde047', desc: 'Chrono-Parry [RB] reflekterar projektiler med 300 % skada och ger +25 Plasma!' },
  { id: 'rel_acid_nova',name: 'Frätande Sporsäck',       tags: ['Syra', 'Magma'],      color: '#84cc16', desc: 'Fiender exploderar i en giftnova vid död som skadar monster bredvid!' },
  { id: 'rel_greed',    name: 'Krom-Magnetron',          tags: ['Kristall', 'Kinetik'],color: '#2ef79f', desc: '+45 % Kristaller & Kärnskärvor, samt 2X magneträckvidd!' },
  { id: 'rel_recoil',   name: 'Överladdat Slutstycke',   tags: ['Kinetik', 'Magma'],   color: '#fb923c', desc: '+35 % Cyber-Vapenskada och +30 % starkare Gunboots-rekyllyft i luften!' },
  { id: 'rel_quantum',  name: 'Kvantspegel',             tags: ['Krono', 'Kristall'],  color: '#c074ff', desc: '+25 % längre Overdrive Fever och alla skott har 20 % chans att dubbleras!' },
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

  { id: 'b1', branch: 'Cyber-Vapen & Plasma', name: 'Plasma- Injektor', cost: 1, req: [], x: 95, y: 266, color: '#2ef79f', desc: '+25 % eldhastighet på ditt inbäddade Cyber-Vapen & +30 Max Bio-Plasma.' },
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
  { id: 'heal',   title: 'Bio-Gel Full Läkning',        desc: 'Återställer Vex till 100 % Max HP & kyler all Overheat.', cost: 16 },
  { id: 'life',   title: 'Extra Reserv-Liv (+1 ❤)',     desc: 'Lägger till en extra klon-kärna i reserv för djupa biomer.', cost: 45 },
  { id: 'sp',     title: 'Syntetisk DNA-Kod (+1 SP)',   desc: 'Ger +1 Skill Point direkt till ditt 20-noders DNA-träd.', cost: 48 },
  { id: 'relic',  title: 'Slumpmässig Synergi-Relik',   desc: 'Syntetiserar en ny Synergi-Relik du inte redan bär!', cost: 36 },
  { id: 'cap',    title: 'Bio-Tolerans Booster (+15 MW)', desc: 'Ökar din säkra Chrome-gräns med +15 MW resten av runnen!', cost: 32 },
  { id: 'plasma', title: 'Overdrive-Injektion (100 %)', desc: 'Fyller både Bio-Plasma och Overdrive Fever till MAX direkt!', cost: 20 },
];

export interface PersistentSaveData {
  version: number;
  bestDepth: number;
  bestScore: number;
  maxCombo: number;
  coreShards: number;
  victories: number;
  selectedClass: SlimeClassId;
  unlockedClasses: SlimeClassId[];
  bestiary: Record<string, number>;
  settings: {
    shakeScale: number;
    flashEnabled: boolean;
    hapticsEnabled: boolean;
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
    coreShards: 30, // Starter shards so player can test unlocks!
    victories: 0,
    selectedClass: 'vex01',
    unlockedClasses: ['vex01'],
    bestiary: {},
    settings: {
      shakeScale: 1.0,
      flashEnabled: true,
      hapticsEnabled: true,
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
        // Migrate legacy v4 prototype highscores if present!
        const old = JSON.parse(localStorage.getItem('abyssal_slime_v4') || '{}');
        if (old.bestDepth) this.data.bestDepth = old.bestDepth;
        if (old.bestScore) this.data.bestScore = old.bestScore;
        if (old.maxCombo) this.data.maxCombo = old.maxCombo;
      }
    } catch {
      // Fallback safely to defaults
    }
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
  hasDoubleJump: boolean;
  hasShockwave: boolean;
  hasSupernova: boolean;
  hasPhantomDash: boolean;
  hasBloodthirst: boolean;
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
    this.bonusSafeLoad = 0;
    this.lastRegenDepth = 0;
    this.nextExtraLifeScore = 3200;

    slimeware.maxSafeLoad = 100;
    slimeware.resetForNewRun(true);

    // Apply class signature starting cyberware!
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
      if (r && (r.tags[0] === tag || r.tags[1] === tag)) c++;
    }
    return c;
  }

  grantRandomRelic(): RelicDef | null {
    const pool = RELIC_CATALOG.filter((r) => !this.relics.includes(r.id));
    if (pool.length === 0) return null;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    this.relics.push(pick.id);
    bus.emit('hud:dirty', undefined);
    return pick;
  }

  addPlasma(amt: number): void {
    this.plasma = Math.min(this.maxPlasma, this.plasma + amt);
  }

  usePlasma(cost: number): boolean {
    if (this.feverTimer > 0) return true; // Free abilities during Overdrive Fever!
    if (this.plasma < cost) return false;
    this.plasma -= cost;
    return true;
  }

  getStats(): FullPlayerStats {
    slimeware.maxSafeLoad = 100 + this.bonusSafeLoad + (this.hasSkill('b4') ? 20 : 0);
    const sw = slimeware.computeStats();
    const fever = this.feverTimer > 0;
    const lightningCount = this.countTag('Blixt');
    const kineticCount = this.countTag('Kinetik');

    let moveSpeed = 365 * sw.moveSpeedMult * (1 + kineticCount * 0.05);
    let accel = 2750 * sw.airControlMult;
    let airControl = Math.min(1.5, 0.76 * sw.airControlMult);
    // Jump height scales quadratically with velocity, so sqrt(jumpHeightMult) or proportional feel:
    let jumpVel = 625 * Math.pow(sw.jumpHeightMult, 0.62);
    let dashSpeed = 890 * Math.pow(sw.dashLengthMult, 0.55);
    let dashDuration = 0.175 * Math.pow(sw.dashLengthMult, 0.45);
    let dashCd = 1.15;
    let stompDmg = 42 * sw.weaponDpsMult;
    let weaponDmg = 24 * sw.weaponDpsMult * (this.hasRelic('rel_recoil') ? 1.35 : 1);
    let fireInterval = 0.24 / (1 + lightningCount * 0.08);
    let magnetRange = fever ? 320 : 95;
    let comboDur = 3.9;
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

    // Weapon-specific cadence & damage scaling
    if (sw.weaponKind === 'shotgun') { fireInterval *= 1.55; weaponDmg *= 0.62; }
    else if (sw.weaponKind === 'smart') { fireInterval *= 0.75; weaponDmg *= 0.78; }
    else if (sw.weaponKind === 'railgun') { fireInterval *= 2.25; weaponDmg *= 2.85; }
    else if (sw.weaponKind === 'monowire') { fireInterval *= 1.15; weaponDmg *= 1.65; }
    else if (sw.weaponKind === 'graviton') { fireInterval *= 2.4; weaponDmg *= 1.9; }
    else if (sw.weaponKind === 'saw') { fireInterval *= 1.25; weaponDmg *= 1.15; }

    if (fever) {
      moveSpeed *= 1.18;
      stompDmg *= 1.45;
      weaponDmg *= 1.4;
      fireInterval *= 0.72;
    }

    const timedWindow = (this.hasSkill('e3') ? 0.28 : 0.19) * (sw.hasAirComboFreeze ? 1.4 : 1);
    const gemMult =
      (this.hasSkill('v4') ? 1.5 : 1.0) *
      (this.hasRelic('rel_greed') ? 1.45 : 1.0) *
      (fever ? 2.0 : 1.0);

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
      hasDoubleJump: this.hasSkill('e2'),
      hasShockwave: this.hasSkill('e4') || saveStore.data.selectedClass === 'obsidian',
      hasSupernova: this.hasSkill('e5'),
      hasPhantomDash: this.hasSkill('k5'),
      hasBloodthirst: this.hasSkill('v3'),
      sw,
    };
  }
}

export const rpg = new RPGState();
