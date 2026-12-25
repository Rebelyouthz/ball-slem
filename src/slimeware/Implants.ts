import { tr } from '../i18n';


export type SlimewareSlot = 'core' | 'thrusters' | 'weapon' | 'membrane' | 'optics' | 'wetware';

export type ImplantRarity = 'standard' | 'milspec' | 'prototype' | 'iconic';

export type CyberWeaponKind = 'pistol' | 'shotgun' | 'smart' | 'railgun' | 'monowire' | 'graviton' | 'saw';

export type ThrusterMode = 'naked' | 'standard' | 'curve' | 'blink' | 'wavedash' | 'hover';

export type WetwareKind = 'none' | 'mitosis' | 'parasite' | 'katamari' | 'chatter';

export const bitePercent = (mk:number) => 70 + 10*(mk-1);
export const catchPlasma = (mk:number) => 6 + mk-1;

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
  dashCurveRate?: number;        // rad/s steering mid-dash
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

export const SLOT_LABELS: Record<SlimewareSlot, { title: string; role: string }> = {
  core: { title: tr`Kärna`, role: tr`Energi och skada` },
  thrusters: { title: 'Thrusters', role: tr`Dash och hopp` },
  weapon: { title: tr`Vapen`, role: tr`Det du skjuter med` },
  membrane: { title: tr`Membran`, role: tr`Skydd och fäste` },
  optics: { title: tr`Optik`, role: tr`Sikte och combo` },
  wetware: { title: 'Wetware', role: tr`Mutationer från svarta börsen` },
};

export const RARITY_LABELS: Record<ImplantRarity, string> = {
  standard: 'Standard',
  milspec: 'Milspec',
  prototype: tr`Prototyp`,
  iconic: tr`Ikonisk`,
};

export const RARITY_COLORS: Record<ImplantRarity, string> = {
  standard: '#38e8ff',
  milspec: '#2ef79f',
  prototype: '#c074ff',
  iconic: '#ffbe3b',
};

export const IMPLANT_CATALOG: readonly ImplantDef[] = [
  // Cores
  {
    id: 'core_naked',
    slot: 'core',
    name: tr`Ren slemkärna`,
    rarity: 'standard',
    chromeLoad: 0,
    costGems: 0,
    color: '#6ee7b7',
    tagline: tr`Helt naturlig ursprungskärna`,
    desc: tr`Ditt eget hjärta. Lätt, tyst och helt utan krafter.`,
  },
  {
    id: 'core_biosync',
    slot: 'core',
    name: tr`Bio-synk kärnreaktor`,
    rarity: 'standard',
    chromeLoad: 12,
    costGems: 12,
    color: '#2ef79f',
    tagline: tr`+20 % plasmaregen, +10 % skada`,
    desc: tr`Kaelens första reaktor. Håller takten med din egen puls.`,
    plasmaRegenBonus: 0.20,
    weaponDpsBonus: 0.10,
  },
  {
    id: 'core_sandevistan',
    slot: 'core',
    name: tr`Kronokärna`,
    rarity: 'iconic',
    chromeLoad: 32,
    costGems: 38,
    color: '#ffbe3b',
    tagline: tr`Tiden saktar in vid flip och parry`,
    desc: tr`Vrider på tidens volymknapp när du träffar rätt.`,
    plasmaRegenBonus: 0.35,
    critBonus: 0.30,
    moveSpeedBonus: 0.14,
  },
  {
    id: 'core_berserk',
    slot: 'core',
    name: tr`Berserkreaktor`,
    rarity: 'prototype',
    chromeLoad: 28,
    costGems: 30,
    color: '#ff3358',
    tagline: tr`Överhettad chockmassa`,
    desc: tr`Byggd för gruvkrig. Kokar slemmet när du är som argast.`,
    weaponDpsBonus: 0.45,
    armorBonus: 0.20,
  },
  {
    id: 'core_airgyro',
    slot: 'core',
    name: tr`Luftgyro`,
    rarity: 'milspec',
    chromeLoad: 18,
    costGems: 22,
    color: '#38e8ff',
    tagline: tr`Outtömlig energi i luften`,
    desc: tr`Laddar bara när inget rör marken.`,
    plasmaRegenBonus: 0.85,
    jumpHeightBonus: 0.15,
  },

  // Thrusters
  {
    id: 'thr_naked',
    slot: 'thrusters',
    name: tr`Naturlig gelékropp`,
    rarity: 'standard',
    chromeLoad: 0,
    costGems: 0,
    color: '#94a3b8',
    tagline: tr`Kort sidryck, inget mer`,
    desc: tr`Muskler av gelé. De räcker till ett kort ryck.`,
    thrusterMode: 'naked',
  },
  {
    id: 'thr_tendons',
    slot: 'thrusters',
    name: tr`Syntetiska biosenor`,
    rarity: 'standard',
    chromeLoad: 10,
    costGems: 14,
    color: '#38e8ff',
    tagline: tr`Dash i åtta riktningar, +14 % hopp`,
    desc: tr`Flätade senor som skjuter dig åt vilket håll du vill.`,
    jumpHeightBonus: 0.14,
    dashLengthBonus: 0.18,
    airControlBonus: 0.15,
    thrusterMode: 'standard',
  },
  {
    id: 'thr_microjets',
    slot: 'thrusters',
    name: tr`Dubbla mikrojets`,
    rarity: 'iconic',
    chromeLoad: 28,
    costGems: 34,
    color: '#22d3ee',
    tagline: tr`Styr dashen mitt i luften`,
    desc: tr`Två små jetmotorer som svänger medan du flyger.`,
    jumpHeightBonus: 0.36,
    dashLengthBonus: 0.48,
    dashCurveRate: 7.5,
    airControlBonus: 0.35,
    thrusterMode: 'curve',
  },
  {
    id: 'thr_blinkwarp',
    slot: 'thrusters',
    name: tr`Blinkkondensator`,
    rarity: 'prototype',
    chromeLoad: 30,
    costGems: 36,
    color: '#c074ff',
    tagline: tr`Teleportera genom hinder`,
    desc: tr`Du är här. Sedan är du där.`,
    jumpHeightBonus: 0.18,
    dashLengthBonus: 0.62,
    airControlBonus: 0.25,
    thrusterMode: 'blink',
  },
  {
    id: 'thr_piston',
    slot: 'thrusters',
    name: tr`Hydraulisk katapult`,
    rarity: 'milspec',
    chromeLoad: 22,
    costGems: 26,
    color: '#ffbe3b',
    tagline: tr`+55 % hopp och wave-dash`,
    desc: tr`En gruvkolv i var fot. Landa hårt, lämna snabbt.`,
    jumpHeightBonus: 0.55,
    dashLengthBonus: 0.28,
    moveSpeedBonus: 0.20,
    thrusterMode: 'wavedash',
  },
  {
    id: 'thr_hovergyro',
    slot: 'thrusters',
    name: tr`Svävgyro`,
    rarity: 'milspec',
    chromeLoad: 20,
    costGems: 24,
    color: '#a7f3d0',
    tagline: tr`Sväva och tvärbromsa i luften`,
    desc: tr`Glömmer gravitationen så länge du håller andan.`,
    jumpHeightBonus: 0.24,
    dashLengthBonus: 0.25,
    airControlBonus: 0.55,
    thrusterMode: 'hover',
  },

  // Weapons
  {
    id: 'wpn_pistol',
    slot: 'weapon',
    name: tr`Gruvpistol`,
    rarity: 'standard',
    chromeLoad: 0,
    costGems: 0,
    color: '#94a3b8',
    tagline: tr`Enkel startpistol som går att trimma`,
    desc: tr`Rostig, ärlig och alltid din. Växer med varje trimning.`,
    recoilLiftBonus: 0.34,
    weaponKind: 'pistol',
  },
  {
    id: 'wpn_shotgun',
    slot: 'weapon',
    name: tr`Pulshagelgevär`,
    rarity: 'milspec',
    chromeLoad: 16,
    costGems: 18,
    color: '#fb923c',
    tagline: tr`Fem hagel och rekyl som lyfter dig`,
    desc: tr`Två pipor plasma. Rekylen är halva poängen.`,
    recoilLiftBonus: 1.0,
    weaponDpsBonus: 0.15,
    weaponKind: 'shotgun',
  },
  {
    id: 'wpn_smartswarm',
    slot: 'weapon',
    name: tr`Smartnålar`,
    rarity: 'milspec',
    chromeLoad: 24,
    costGems: 28,
    color: '#38e8ff',
    tagline: tr`Nålar som hittar målet själva`,
    desc: tr`Du pekar ungefär. Nålarna sköter resten.`,
    recoilLiftBonus: 0.45,
    critBonus: 0.15,
    weaponKind: 'smart',
  },
  {
    id: 'wpn_railgun',
    slot: 'weapon',
    name: tr`Avgrundens railgun`,
    rarity: 'iconic',
    chromeLoad: 34,
    costGems: 42,
    color: '#fde047',
    tagline: tr`Stråle rakt igenom allt`,
    desc: tr`En rak linje genom allt som står i vägen.`,
    recoilLiftBonus: 1.35,
    weaponDpsBonus: 0.35,
    weaponKind: 'railgun',
  },
  {
    id: 'wpn_monowire',
    slot: 'weapon',
    name: tr`Monotråd`,
    rarity: 'prototype',
    chromeLoad: 25,
    costGems: 30,
    color: '#ff3358',
    tagline: tr`Klyver fiender och skott i en båge`,
    desc: tr`En glödande tråd, tunnare än ett hårstrå.`,
    recoilLiftBonus: 0.35,
    moveSpeedBonus: 0.12,
    weaponKind: 'monowire',
  },
  {
    id: 'wpn_graviton',
    slot: 'weapon',
    name: tr`Graviton-mörsare`,
    rarity: 'prototype',
    chromeLoad: 29,
    costGems: 34,
    color: '#c074ff',
    tagline: tr`Svart hål som samlar ihop fiender`,
    desc: tr`Skjuter ett litet hål i rummet. Allt lutar åt det hållet.`,
    recoilLiftBonus: 0.8,
    weaponKind: 'graviton',
  },
  {
    id: 'wpn_orbitalsaw',
    slot: 'weapon',
    name: tr`Orbitala sågar`,
    rarity: 'milspec',
    chromeLoad: 23,
    costGems: 26,
    color: '#2ef79f',
    tagline: tr`Tre klingor runt kroppen`,
    desc: tr`Tre klingor som aldrig tappar bort dig.`,
    recoilLiftBonus: 0.4,
    armorBonus: 0.12,
    weaponKind: 'saw',
  },

  // Membranes
  {
    id: 'mem_naked',
    slot: 'membrane',
    name: tr`Naket membran`,
    rarity: 'standard',
    chromeLoad: 0,
    costGems: 0,
    color: '#6ee7b7',
    tagline: tr`Oskyddad geléhud`,
    desc: tr`Bara slem. Vackert, men tunt.`,
  },
  {
    id: 'mem_gel',
    slot: 'membrane',
    name: tr`Pansargel`,
    rarity: 'standard',
    chromeLoad: 8,
    costGems: 12,
    color: '#2ef79f',
    tagline: tr`+12 % skydd, +8 % hopp`,
    desc: tr`Mjuk vid beröring, hård vid smäll.`,
    armorBonus: 0.12,
    jumpHeightBonus: 0.08,
  },
  {
    id: 'mem_smartgrip',
    slot: 'membrane',
    name: tr`Smartgrepp`,
    rarity: 'milspec',
    chromeLoad: 16,
    costGems: 18,
    color: '#34d399',
    tagline: tr`Fäster på is och väggar`,
    desc: tr`Miljoner små krokar som håller fast i allt.`,
    airControlBonus: 0.25,
    armorBonus: 0.15,
  },
  {
    id: 'mem_razor',
    slot: 'membrane',
    name: tr`Rakbladsgel`,
    rarity: 'prototype',
    chromeLoad: 22,
    costGems: 26,
    color: '#fb7185',
    tagline: tr`Skär fiender i hög fart`,
    desc: tr`Vassare ju fortare du rör dig.`,
    moveSpeedBonus: 0.18,
    weaponDpsBonus: 0.20,
  },
  {
    id: 'mem_mirror',
    slot: 'membrane',
    name: tr`Reaktivt spegelkrom`,
    rarity: 'iconic',
    chromeLoad: 26,
    costGems: 32,
    color: '#e879f9',
    tagline: tr`Kastar tillbaka skott`,
    desc: tr`Polerat tills skotten ser sig själva och vänder.`,
    armorBonus: 0.30,
  },

  // Optics
  {
    id: 'opt_naked',
    slot: 'optics',
    name: tr`Naturliga slemögon`,
    rarity: 'standard',
    chromeLoad: 0,
    costGems: 0,
    color: '#94a3b8',
    tagline: tr`Inga linser installerade`,
    desc: tr`Två ögon och ett gott hjärta.`,
  },
  {
    id: 'opt_basic',
    slot: 'optics',
    name: tr`Synlänk`,
    rarity: 'standard',
    chromeLoad: 6,
    costGems: 12,
    color: '#38e8ff',
    tagline: tr`+12 % kritisk chans, snabbare låsning`,
    desc: tr`Ögon och avtryckare på samma nerv.`,
    critBonus: 0.12,
  },
  {
    id: 'opt_kiroshi',
    slot: 'optics',
    name: tr`Ballistikoptik`,
    rarity: 'milspec',
    chromeLoad: 18,
    costGems: 22,
    color: '#38e8ff',
    tagline: tr`Lasersikte och +40 % kritisk chans`,
    desc: tr`Ritar banan innan du skjuter.`,
    critBonus: 0.40,
    weaponDpsBonus: 0.20,
  },
  {
    id: 'opt_aircombo',
    slot: 'optics',
    name: tr`Comboklocka`,
    rarity: 'iconic',
    chromeLoad: 24,
    costGems: 30,
    color: '#fde047',
    tagline: tr`Combon pausar i luften`,
    desc: tr`Stannar tiden på räknaren så länge du är i luften.`,
    jumpHeightBonus: 0.12,
    recoilLiftBonus: 0.25,
  },

  // Wetware
  {
    id: 'wet_none',
    slot: 'wetware',
    name: tr`Ren biologi`,
    rarity: 'standard',
    chromeLoad: 0,
    costGems: 0,
    color: '#64748b',
    tagline: tr`Ingen belastning`,
    desc: tr`Inget extra i huvudet. Det är skönt ibland.`,
    wetwareKind: 'none',
  },
  {
    id: 'wet_mitosis',
    slot: 'wetware',
    name: tr`Mitos`,
    rarity: 'iconic',
    chromeLoad: 32,
    costGems: 40,
    color: '#2ef79f',
    tagline: tr`Delar Vex i två skjutande kloner`,
    desc: tr`En Vex är bra. Tre är bättre.`,
    weaponDpsBonus: 0.35,
    wetwareKind: 'mitosis',
  },
  {
    id: 'wet_parasite',
    slot: 'wetware',
    name: tr`Parasitkapare`,
    rarity: 'iconic',
    chromeLoad: 30,
    costGems: 38,
    color: '#ff3358',
    tagline: tr`Kapa fiender inifrån`,
    desc: tr`Låna en kropp. Lämna tillbaka den i bitar.`,
    armorBonus: 0.20,
    wetwareKind: 'parasite',
  },
  {
    id: 'wet_katamari',
    slot: 'wetware',
    name: tr`Skrotmagnet`,
    rarity: 'prototype',
    chromeLoad: 26,
    costGems: 32,
    color: '#fbbf24',
    tagline: tr`Skrotpansar som går att spränga`,
    desc: tr`Allt du krossar följer med dig.`,
    armorBonus: 0.25,
    wetwareKind: 'katamari',
  },
  {
    id:'core_stitch', slot:'core', name:tr`Suturpuls`, rarity:'milspec', chromeLoad:18, costGems:20,
    color:'#64bafd', tagline:tr`Perfekt långfall kyler 12 värme var fjärde sekund.`,
    desc:tr`Var tredje söm är från en tidigare kund.`, plasmaRegenBonus:.08,
  },
  {
    id:'opt_stalk', slot:'optics', name:tr`Ögon på skaft`, rarity:'milspec', chromeLoad:14, costGems:21,
    color:'#73ceff', tagline:tr`Markerar ett huvud i 0,7 s vid linsläpp. Undviker sågar.`,
    desc:tr`Titta innan du hoppar. Helst med båda.`, airControlBonus:.1,
  },
  {
    id:'thr_winch', slot:'thrusters', name:tr`Tarmvinda`, rarity:'prototype', chromeLoad:24, costGems:28,
    color:'#cd8dff', tagline:tr`Håll linan. Dra in 20 % på 0,35 s för 9 plasma per fäste.`,
    desc:tr`Går att dra åt. Försök inte knyta rosett.`, jumpHeightBonus:.1, thrusterMode:'standard',
  },
  {
    id:'mem_panic', slot:'membrane', name:tr`Panikpudding`, rarity:'prototype', chromeLoad:19, costGems:25,
    color:'#df92fb', tagline:tr`Skada vid väggglid ger 35 % mindre fallskada i 4 s. En träff.`,
    desc:tr`Skakar före olyckan. Darrar efteråt.`, armorBonus:.11,
  },
  {
    id:'wpn_coffin', slot:'weapon', name:tr`Bårhuset`, rarity:'iconic', chromeLoad:30, costGems:39,
    color:'#ffb34e', tagline:tr`Var fjärde salva saknar lyft och skjuter ett litet lik genom upp till två fiender.`,
    desc:tr`Fri utkörning av nyligen avlidna.`, weaponDpsBonus:.26, weaponKind:'pistol',
  },
  {
    id:'wet_chatter', slot:'wetware', name:tr`Käftsmäll`, rarity:'prototype', chromeLoad:24, costGems:27,
    color:'#ff809d', wetwareKind:'chatter',
    desc:tr`Perfekt linsläpp skickar löständerna mot närmaste fiende inom 320. Fånga dem på vägen tillbaka för plasma.`,
    tagline:tr`Skarv svär att de är dina. Du känner igen en av tänderna.`,
  },
  {
    id:'wet_eulogy', slot:'wetware', name:tr`Gravtal`, rarity:'iconic', chromeLoad:36, costGems:45,
    color:'#ff5764', tagline:tr`Rent långfall, tre olika huvuden och perfekt linsläpp i samma dyk ger ritningen. Med Frätande sporsäck och Dödsrossel kan du hålla ner och spara 18 syraskada till nästa stamp i 6 s. Bossar tar 9.`,
    desc:tr`Ta med en sista hälsning till nästa våning.`, armorBonus:.08, wetwareKind:'none',
  },
];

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
