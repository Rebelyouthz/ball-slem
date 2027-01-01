import { tr } from '../i18n';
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
  /** Soft: takes any fall. */
  | 'moss'
  | 'rail'
  | 'bridge'
  | 'arena';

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
  /** A roof with handholds, over nothing at all. */
  rail?: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  type: PlatformType;
  vx: number;
  railMin: number;
  railMax: number;
  /** Actual surface motion during the last physics step, including rail stops and time dilation. */
  surfaceVx?: number;
  surfaceSpin?: number;
  angle: number;
  angVel: number;
  crumbleTimer: number;
  crumbling: boolean;
  /** Somebody has landed on it without a sound: it has not noticed, and holds. */
  hushed?: boolean;
  broken: boolean;
  bounceSquish: number;
  /** Seconds a pad that has just thrown Vex stays slack. It lets him fall through on the way down. */
  slack?: number;
  spots: DecalSpot[];
  /** Slime that lies on top. Lent out the first time some lands here. */
  sheet?: SlimeSheet;
  icicles: { rx: number; h: number }[];
  hasLaserGate?: boolean;
  laserPhase?: number;
  /** Times the throw of an ordinary bounce pad. */
  spring?: number;
  /** Whose arena this floor belongs to. */
  skin?: number;
  /** Lies on a part of it, or on all of it. */
  patch?: Patch;
  /** Solid rock in a tunnel: the ground, or the roof that hands and lines hold on to. */
  rock?: 'floor' | 'roof';
  /** Gives way at the end where somebody stands, like a seesaw. */
  tilts?: boolean;
}

export type PatchKind = 'spikes' | 'lava' | 'poison' | 'water';

/** Something on a ledge that one had better not step in. */
export interface Patch {
  kind: PatchKind;
  /** From the left end of the ledge. */
  rx: number;
  w: number;
  /** Seconds spikes stay in the ground between two rounds. 0: they are always out. */
  rest: number;
  /** Seconds they stay out. */
  out: number;
  /** Seconds it has been going. */
  t: number;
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
  | 'chest_mythic'
  | 'remains';

export interface WorldProp {
  type: PropType;
  face?: import('../rpg/LastLooks').LookId;
  x: number;
  y: number;
  plat: Platform | null;
  broken: boolean;
  opened?: boolean;
  openAnim?: number;
  /** Which container it is, when it is one. Only its looks. */
  kind?: import('../rpg/catalog/ChestKinds').ChestKind;
  fuse: number;
  lit: boolean;
  used?: boolean;
  lockNoticeCd?: number;
  /** Paid for some other way: it opens without a key. */
  free?: boolean;
}

/**
 * A toothed wheel that never stops. `rail` runs back and forth across the hole in a row, `wall` sits
 * half inside the rock, and `swing` hangs in a chain under a ledge.
 */
export interface Gear extends Moves {
  kind: 'rail' | 'wall' | 'swing';
  r: number;
  /** Which way and how fast it turns, radians per second. */
  spin: number;
  angle: number;
  /** Where its run has its middle, and how far it goes to each side: px on a rail, radians in a chain. */
  midX: number;
  midY: number;
  reach: number;
  /** Radians through the run, and how many of them per second. */
  phase: number;
  pace: number;
  /** Length of the chain. */
  chain: number;
  /** Lights up when it has just bitten. */
  heat: number;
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
  spent?:boolean;
  /** How many times it has been shot. */
  shot?: number;
  /** An iron hook without a light. */
  hook?: boolean;
}

export type PickupKind = 'gem' | 'heal' | 'plasma' | 'chrono' | 'shield' | 'shard' | 'gold' | 'key' | 'lamp';

export interface Pickup extends Moves {
  x: number;
  y: number;
  kind: PickupKind;
  anim: number;
  /** Whose lamp it is. */
  lamp?: number;
  vx?: number;
  vy?: number;
  /** Grows while the magnet has hold of it. */
  pull?: number;
  dashCoin?: boolean;
  /** Flight is local to the coin. It follows the coin across scrolling and resize. */
  fairy?: {dx:number;dy:number;elapsed:number;duration:number};
  /** Share the cast with its other pickups, even if they arrive after release. */
  reeled?: { landed: number };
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
  | 'mimic'
  | 'puff'
  | 'jelly'
  | 'thorn'
  | 'stamp'
  | 'scissor'
  | 'floor'
  | 'frog'
  | 'clerk'
  | 'worm'
  | 'fake'
  | 'hush'
  | 'gripen';

export type EliteAffix = 'none' | 'overclocked' | 'vampiric' | 'shielded';

export const ENEMY_INFO: Record<EnemyType, { name: string; role: string; counter: string }> = {
  spider:  { name: tr`Gruvspindel`,      role: tr`Gör snabba utfall`,              counter: tr`Flippa på den eller skjut med hagel` },
  bat:     { name: tr`Fladdermus`,       role: tr`Dyker uppifrån`,                 counter: tr`Studsa på flera i rad för hög combo` },
  beetle:  { name: tr`Kristallskalbagge`, role: tr`Taggar på ryggen`,              counter: tr`Vält den med chockvåg eller markslag` },
  crawler: { name: tr`Giftlarv`,         role: tr`Lämnar syra när den dör`,        counter: tr`Studsa vidare direkt` },
  drone:   { name: tr`Sågdrönare`,       role: tr`Siktar och rusar`,               counter: tr`Flippa precis när den kommer` },
  turret:  { name: tr`Kryotorn`,         role: tr`Skjuter isklot`,                 counter: tr`Isklotet går att studsa på` },
  spore:   { name: tr`Sporballong`,      role: tr`Ofarlig studsmatta`,             counter: tr`Hoppa på den för ett superhopp` },
  mech:    { name: tr`Sköldvakt`,        role: tr`Sköld framåt`,                   counter: tr`Dasha förbi och ta den bakifrån` },
  leech:   { name: tr`Tomrumsigel`,      role: tr`Suger ut Overdrive`,             counter: tr`Dasha så släpper den` },
  prism:   { name: tr`Prismaskytt`,      role: tr`Snabba laserklot`,               counter: tr`Parera skotten tillbaka` },
  mimic:   { name: tr`Kristallmimik`,    role: tr`Ser ut som en skatt`,            counter: tr`Krossa den för dubbla kristaller` },
  puff:    { name: tr`Sursvamp`,         role: tr`Trampar runt och surar`,         counter: tr`Hatten är mjuk och kastar dig högt` },
  jelly:   { name: tr`Glödmanet`,        role: tr`Slår på strömmen med jämna mellanrum`, counter: tr`Landa på den när den är mörk` },
  thorn:   { name: tr`Rotkrypare`,       role: tr`Kryper ihop och kastar sig fram`, counter: tr`Hoppa när ögat blinkar till` },
  stamp:   { name: tr`Stämpeln`,         role: tr`Hoppar och stämplar dig som utgången`, counter: tr`Dasha undan när den kryper ihop` },
  scissor: { name: tr`Klipparen`,        role: tr`Vill ha ditt rep`,               counter: tr`Släpp repet i tid och studsa på den` },
  floor:   { name: tr`Golvet`,           role: tr`Ser ut som golv. Är hungrigt`,    counter: tr`Smyg över det, eller stampa först` },
  frog:    { name: tr`Glasgrodan`,       role: tr`Sväljer dina skott och spottar tillbaka`, counter: tr`Hoppa på den eller skjut den i ryggen` },
  clerk:   { name: tr`Bokhållaren`,      role: tr`Tar ditt guld och springer`,     counter: tr`Fånga den så får du tillbaka med ränta` },
  worm:    { name: tr`Masken`,           role: tr`Kommer ut ur väggen`,            counter: tr`Hoppa när dammet yr, och studsa på den` },
  fake:    { name: tr`Vikarien`,         role: tr`Skjuter som du. Fast sämre`,      counter: tr`Parera skotten, eller visa hur det ska se ut` },
  hush:    { name: tr`Tystnaden`,        role: tr`Syns bara när du låter`,         counter: tr`Skjut för att se den, dasha för att slippa` },
  gripen:  { name: tr`Gripen`,           role: tr`Flyr med något som är ditt`,     counter: tr`Tre träffar, sedan släpper den ett minne` },
};

export interface Enemy extends Moves {
  type: EnemyType;
  elite: EliteAffix;
  isHoloDummy?: boolean;
  /** Looks like this instead of like its kind. */
  prop?: 'rb_box';
  x: number;
  y: number;
  baseY: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  hurtTimer: number;
  /** Sound: how sore it was a step ago, and seconds until it says something. */
  sore?: number;
  mutter?: number;
  /** On fire, how badly, and softened by acid. See game/dive/Ammo.ts. */
  burn?: number;
  burnDps?: number;
  soft?: number;
  attackTimer: number;
  stateTimer: number;
  telegraphTimer: number;
  flippedTimer: number;
  /** Shots a frog has in its throat, and gold a bookkeeper has in its sack. */
  /** Stamped: gone at this time. */
  stamped?: number;
  /** Something in it that will bite once more. */
  bite?: { at: number; dmg: number };
  /** Shots that have gone into it. */
  shots?: number;
  /** Hits with frost in them, and until when it stands frozen. */
  cold?: number;
  iced?: number;
  meal?: number;
  loot?: number;
  /** Seconds left with slime over its eyes. */
  blind?: number;
  /** Time and direction of the cosmetic half-turn after an impact from below. */
  knock?: { at: number; dir: number };
  latched: boolean;
  hijacked: boolean;
  dead: boolean;
  /** Came apart, so there is no body to draw any more. */
  shattered?: boolean;
  deadTimer: number;
  /** Cosmetic only. Collision, drops and the corpse lifetime stay the same. */
  finish?: {kind:'saw'|'press'|'bite'|'letter'|'eviction';dir:number;speed:number;banked?:boolean};
  plat: Platform | null;
}

export interface CryoWeb {
  y: number;
  x1: number;
  x2: number;
  hp: number;
  /** Seconds until it melts. */
  life: number;
}

export type BossAct = 'enter' | 'idle' | 'telegraph' | 'attack' | 'stunned';

/** Everything the six bosses know. Which one knows what is in `game/boss/Minds.ts`. */
export type BossMove =
  | 'rush' | 'dig' | 'quake'
  | 'orbs' | 'spikes' | 'web' | 'blizzard'
  | 'slam' | 'spit' | 'flood' | 'stir'
  | 'hammer' | 'columns' | 'cross' | 'bombs'
  | 'lance' | 'feathers' | 'mirage' | 'swoop' | 'names'
  | 'claw' | 'sweep' | 'drones' | 'exam';

export interface BossEntity extends Moves {
  cold?: number;
  iced?: number;
  burn?: number;
  burnDps?: number;
  soft?: number;
  tier: number;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  phase: number;
  actionState: BossAct;
  move: BossMove | null;
  lastMove: BossMove | null;
  /** Seconds left in this state, and seconds since it began. */
  stateTimer: number;
  age: number;
  /** Counts the parts of a move, or the hops of a toad. */
  step: number;
  /** Where the move is aimed. */
  aimX: number;
  aimY: number;
  face: 1 | -1;
  /** How the body is held, for whoever draws it. */
  tilt: number;
  squash: number;
  /** 0 hangs down, 1 is raised over the head. */
  arm: number;
  ladle?: import('../game/boss/Ladle').Ladle;
  /** 0..1 how far down in the floor. */
  sunk: number;
  /** Seconds it stands still after a hit on the head. */
  stagger: number;
  /** Hits on the head since it last did something. */
  row: number;
  hurtTimer: number;
  /** Seconds until the wreck blows up. 0 while the boss is alive. */
  dying: number;
  /** It asks for something instead of blowing up. */
  plea?: import('../game/boss/Plea').Plea;
  /** Hands out what was won, once the wreck is out of the way. */
  whenGone?: () => void;
  /** Turning beams: how many, and where the first one points. */
  beams: number;
  laserAngle: number;
  /** How high acid stands over the floor. */
  acidLevel: number;
  trueCloneIdx: number;
  clonePositions: { x: number; y: number; alive: boolean }[];
  cryoWebs: CryoWeb[];
}

export const BOSS_ROSTER: readonly { depth: number; name: string; hp: number }[] = [
  { depth: 350,  name: tr`Borrväktaren`,      hp: 1450 },
  { depth: 800,  name: tr`Kryomatriarken`,        hp: 1900 },
  { depth: 1350, name: tr`Alkemistkolossen`,       hp: 3000 },
  { depth: 1950, name: tr`Vulkansmeden`,           hp: 4000 },
  { depth: 2550, name: tr`Prismaserafen`,       hp: 3900 },
  { depth: 3000, name: 'Overseer-9', hp: 7200 },
];
