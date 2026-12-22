import type { SlimeSheet } from './SlimeSheet';

export type PlatformType =
  | 'normal'
  | 'moving'
  | 'tipping'
  | 'bounce'
  | 'ice'
  | 'poison'
  | 'lava'
  | 'crumble'
  | 'rail'
  | 'bridge';

export interface DecalSpot {
  /** From the left edge of the platform. */
  rx: number;
  w: number;
  drip: number;
  /** 0: no drop hangs from this spot. */
  maxDrip: number;
  /** How far beside the middle the drop hangs. */
  lean: number;
  color: string;
}

/** Where something was before the latest step, so it can be drawn between two steps. */
export interface Moves {
  x: number;
  y: number;
  fromX?: number;
  fromY?: number;
}

export interface Platform extends Moves {
  x: number;
  y: number;
  w: number;
  h: number;
  type: PlatformType;
  vx: number;
  railMin: number;
  railMax: number;
  angle: number;
  angVel: number;
  crumbleTimer: number;
  crumbling: boolean;
  broken: boolean;
  bounceSquish: number;
  spots: DecalSpot[];
  /** Slime that lies on top. Lent out the first time some lands here. */
  sheet?: SlimeSheet;
  icicles: { rx: number; h: number }[];
  hasLaserGate?: boolean;
  laserPhase?: number;
}

export type PropType =
  | 'crate'
  | 'tnt'
  | 'crystal'
  | 'relic'
  | 'vent'
  | 'autodoc'
  | 'altar'
  | 'chest_wood'
  | 'chest_gold'
  | 'chest_cyber'
  | 'chest_mythic';

export interface WorldProp {
  type: PropType;
  x: number;
  y: number;
  plat: Platform | null;
  broken: boolean;
  opened?: boolean;
  openAnim?: number;
  fuse: number;
  lit: boolean;
  used?: boolean;
  lockNoticeCd?: number;
}

export interface FallingIcicle {
  x: number;
  y: number;
  vy: number;
  state: 'hanging' | 'shaking' | 'falling';
  timer: number;
  broken: boolean;
}

export interface SecretWallRoom {
  side: 'L' | 'R';
  y: number;
  h: number;
  crackedOpen: boolean;
  rewardType: 'autodoc' | 'altar' | 'hoard';
  used: boolean;
}

export interface Lantern {
  ax: number;
  ay: number;
  len: number;
  angle: number;
  angVel: number;
  color: string;
}

export type PickupKind = 'gem' | 'heal' | 'plasma' | 'chrono' | 'shield' | 'shard' | 'gold' | 'key';

export interface Pickup extends Moves {
  x: number;
  y: number;
  kind: PickupKind;
  anim: number;
  vx?: number;
  vy?: number;
  /** Grows while the magnet has hold of it. */
  pull?: number;
}

export type EnemyType =
  | 'spider'
  | 'bat'
  | 'beetle'
  | 'crawler'
  | 'drone'
  | 'turret'
  | 'spore'
  | 'mech'
  | 'leech'
  | 'prism'
  | 'mimic';

export type EliteAffix = 'none' | 'overclocked' | 'vampiric' | 'shielded';

export const ENEMY_INFO: Record<EnemyType, { name: string; role: string; counter: string }> = {
  spider:  { name: 'Gruvspindel',      role: 'Gör snabba utfall',              counter: 'Flippa på den eller skjut med hagel' },
  bat:     { name: 'Fladdermus',       role: 'Dyker uppifrån',                 counter: 'Studsa på flera i rad för hög combo' },
  beetle:  { name: 'Kristallskalbagge', role: 'Taggar på ryggen',              counter: 'Vält den med chockvåg eller stomp-dash' },
  crawler: { name: 'Giftlarv',         role: 'Lämnar syra när den dör',        counter: 'Studsa vidare direkt' },
  drone:   { name: 'Sågdrönare',       role: 'Siktar och rusar',               counter: 'Flippa precis när den kommer' },
  turret:  { name: 'Kryotorn',         role: 'Skjuter isklot',                 counter: 'Isklotet går att studsa på' },
  spore:   { name: 'Sporballong',      role: 'Ofarlig studsmatta',             counter: 'Hoppa på den för ett superhopp' },
  mech:    { name: 'Sköldvakt',        role: 'Sköld framåt',                   counter: 'Dasha förbi och ta den bakifrån' },
  leech:   { name: 'Tomrumsigel',      role: 'Suger ut Overdrive',             counter: 'Dasha så släpper den' },
  prism:   { name: 'Prismaskytt',      role: 'Snabba laserklot',               counter: 'Parera skotten tillbaka' },
  mimic:   { name: 'Kristallmimik',    role: 'Ser ut som en skatt',            counter: 'Krossa den för dubbla kristaller' },
};

export interface Enemy extends Moves {
  type: EnemyType;
  elite: EliteAffix;
  isHoloDummy?: boolean;
  x: number;
  y: number;
  baseY: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  hurtTimer: number;
  attackTimer: number;
  stateTimer: number;
  telegraphTimer: number;
  flippedTimer: number;
  latched: boolean;
  hijacked: boolean;
  dead: boolean;
  deadTimer: number;
  plat: Platform | null;
}

export interface CryoWeb {
  y: number;
  x1: number;
  x2: number;
  hp: number;
}

export interface BossEntity extends Moves {
  tier: number; // 0..5 -> 6 Bespoke Biome Bosses
  name: string;
  x: number;
  y: number;
  targetY: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  phase: number;
  actionState: 'patrol' | 'telegraph' | 'charge' | 'stunned' | 'laser_sweep' | 'acid_surge' | 'prism_split';
  stateTimer: number;
  hurtTimer: number;
  /** Seconds until the wreck blows up. 0 while the boss is alive. */
  dying: number;
  /** Hands out what was won, once the wreck is out of the way. */
  whenGone?: () => void;
  laserAngle: number;     // Vulcan-Core 4-beam rotating laser cross
  acidLevel: number;      // Alchemist Colossus rising acid tide
  trueCloneIdx: number;   // Prism-Seraph real body vs mirror decoys
  clonePositions: { x: number; y: number; alive: boolean }[];
  cryoWebs: CryoWeb[];    // Cryo-Matriarch bouncy ice webs
}

export const BOSS_ROSTER: readonly { depth: number; name: string; hp: number }[] = [
  { depth: 350,  name: 'Borrväktaren',      hp: 350 },
  { depth: 800,  name: 'Kryomatriarken',        hp: 620 },
  { depth: 1350, name: 'Alkemistkolossen',       hp: 960 },
  { depth: 1950, name: 'Vulkansmeden',           hp: 1420 },
  { depth: 2550, name: 'Prismaserafen',       hp: 1950 },
  { depth: 3000, name: 'Overseer-9', hp: 2800 },
];
