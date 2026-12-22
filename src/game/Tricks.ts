/**
 * Vex's tricks. The simulation asks for a move when something happens (a bounce, a kick off the
 * wall, letting go of the line) and this decides which one, from how well the dive is flowing.
 * Playing varied and on time unlocks bigger moves. Repeating yourself is worth less.
 *
 * Only rules live here. `VexMotion` turns a move into a pose.
 */
export type TrickTrigger = 'stomp' | 'perfect' | 'bounce' | 'double' | 'wall' | 'swing' | 'release' | 'dash' | 'roll' | 'loop';

/** What the gel does to its outline during the move. */
export type TrickShape = 'none' | 'ball' | 'star' | 'drill' | 'disc' | 'comet';

/** snap: explodes out of the start. hang: hesitates at the top. steady: even all the way. */
export type TrickEase = 'snap' | 'hang' | 'steady';

export interface TrickDef {
  id: string;
  name: string;
  tier: 0 | 1 | 2 | 3;
  on: readonly TrickTrigger[];
  /** Seconds. */
  time: number;
  /** Full turns in the picture plane. Negative is backwards. */
  roll: number;
  /** Full turns around the body's own upright axis, like a pirouette. */
  twist: number;
  /** Full turns head over heels, towards the viewer. */
  tumble: number;
  shape: TrickShape;
  ease: TrickEase;
  /** Which head in a row it takes. Bouncing on heads climbs this ladder one flip at a time. */
  link?: number;
}

const def = (
  id: string,
  name: string,
  tier: 0 | 1 | 2 | 3,
  on: readonly TrickTrigger[],
  time: number,
  [roll, twist, tumble]: readonly [number, number, number],
  shape: TrickShape = 'none',
  ease: TrickEase = 'snap'
): TrickDef => ({ id, name, tier, on, time, roll, twist, tumble, shape, ease });

/**
 * From head to head without landing: one simple flip first, then backwards, then sideways, and from
 * there all of it at once. Halves in all three directions together also end upright.
 */
export const LADDER: readonly TrickDef[] = [
  def('front', 'Framåtvolt', 0, ['stomp', 'perfect', 'bounce', 'double'], 0.46, [1, 0, 0], 'ball'),
  def('back', 'Bakåtvolt', 0, ['stomp', 'perfect', 'bounce', 'double'], 0.5, [-1, 0, 0], 'none', 'hang'),
  def('pirouette', 'Piruett', 0, ['stomp', 'perfect', 'bounce', 'double'], 0.46, [0, 1, 0]),
  def('half', 'Volt 180', 1, ['stomp', 'perfect', 'bounce'], 0.52, [0.5, 0.5, 0.5], 'ball'),
  def('screw', 'Volt 360', 1, ['stomp', 'perfect', 'bounce', 'double'], 0.58, [1, 1, 0]),
  def('double', 'Dubbelvolt', 1, ['stomp', 'perfect', 'bounce'], 0.62, [2, 0, 0], 'ball'),
  def('rodeo', 'Rodeo', 2, ['stomp', 'perfect', 'bounce'], 0.68, [-1.5, 1.5, 0.5], 'star', 'hang'),
  def('mctwist', 'McTwist', 2, ['stomp', 'perfect', 'bounce'], 0.68, [1.5, 1.5, 0.5], 'drill'),
  def('seven', 'Volt 720', 2, ['stomp', 'perfect'], 0.7, [1, 2, 0], 'disc'),
  def('triple', 'Trippelskruv', 3, ['stomp', 'perfect', 'bounce', 'double'], 0.78, [2, 3, 0], 'drill'),
  def('rodeo2', 'Dubbel rodeo', 3, ['stomp', 'perfect'], 0.82, [-2.5, 2.5, 0.5], 'star', 'hang'),
  def('mctwist2', 'Dubbel McTwist', 3, ['stomp', 'perfect'], 0.8, [2.5, 2.5, 0.5], 'comet'),
].map((t, i) => ({ ...t, link: i + 1 }));

export const TRICKS: readonly TrickDef[] = [
  ...LADDER,
  // Always available
  def('wallflip', 'Väggvolt', 0, ['wall'], 0.48, [-1, 0, 0], 'none', 'hang'),
  def('sling', 'Slängvolt', 0, ['release'], 0.54, [1, 0, 0], 'comet'),
  def('backsling', 'Bakåtkast', 0, ['release'], 0.54, [-1, 0, 0], 'none', 'hang'),
  def('roll', 'Rullning', 0, ['roll'], 0.42, [1, 0, 0], 'ball', 'steady'),
  def('giant', 'Jättevarv', 0, ['loop'], 0.5, [1, 0, 0], 'ball'),
  // Warmed up
  def('disc', 'Frisbee', 1, ['double', 'bounce'], 0.58, [0, 3, 0], 'disc', 'steady'),
  def('wallscrew', 'Väggskruv', 1, ['wall'], 0.56, [-1, 1, 0]),
  def('slingscrew', 'Kastskruv', 1, ['release'], 0.64, [1, 2, 0], 'comet'),
  def('linespin', 'Linpiruett', 1, ['swing'], 0.5, [0, 1, 0]),
  def('barrel', 'Tunnrulle', 1, ['dash'], 0.3, [0, 0, 1], 'comet', 'steady'),
  def('mill', 'Kvarnhjul', 1, ['loop'], 0.56, [1, 1, 0], 'star'),
  // In the zone
  def('cork', 'Korkskruv', 2, ['bounce'], 0.66, [1, 3, 0], 'drill'),
  def('star', 'Stjärnvolt', 2, ['bounce', 'double'], 0.72, [1, 0, 0], 'star', 'hang'),
  def('somersault', 'Kullerbytta', 2, ['double'], 0.6, [0, 0, 2], 'ball'),
  def('cat', 'Kattsprång', 2, ['wall'], 0.6, [-1, 0, 1], 'star', 'hang'),
  def('yoyo', 'Jojo', 2, ['swing'], 0.56, [1, 0, 0], 'ball', 'steady'),
  def('cannon', 'Kanonkula', 2, ['release'], 0.68, [3, 0, 0], 'ball'),
  def('spiral', 'Spiraldyk', 2, ['dash'], 0.34, [0, 2, 0], 'drill', 'steady'),
  // Showing off
  def('whirl', 'Virvelstorm', 3, ['bounce', 'double'], 0.76, [3, 1, 0], 'star'),
  def('moon', 'Månvarv', 3, ['release', 'bounce'], 0.98, [1, 0, 0], 'star', 'hang'),
  def('meteor', 'Meteorkast', 3, ['release'], 0.8, [2, 1, 0], 'comet'),
  def('wallstorm', 'Väggstorm', 3, ['wall'], 0.68, [-2, 1, 0], 'star'),
];

/** Flow needed for each tier of moves. */
export const FLOW_TIERS = [0, 26, 56, 84] as const;
const POINTS = [40, 90, 170, 280] as const;
const GAIN = [8, 9, 10, 11] as const;
const REMEMBER = 4;

export interface TrickResult {
  trick: TrickDef;
  points: number;
  /** 1.5 the first time this dive, 1 when varied, 0.5 when repeated straight away. */
  variety: number;
  perfect: boolean;
}

export class TrickDirector {
  /** 0..100. How well the dive is flowing. */
  flow = 0;
  current: TrickDef | null = null;
  /** 0..1 through the current move. */
  progress = 0;
  dir = 1;
  /** Goes up with every move, so a listener can tell that something new happened. */
  serial = 0;
  /** Heads in a row without touching ground. */
  climb = 0;
  readonly last: TrickResult = { trick: TRICKS[0], points: 0, variety: 1, perfect: false };

  private rushing = false;
  private grounded = 0;
  private recent: string[] = [];
  private seen = new Set<string>();

  constructor(private random: () => number = Math.random) {}

  get tier(): 0 | 1 | 2 | 3 {
    return this.flow >= FLOW_TIERS[3] ? 3 : this.flow >= FLOW_TIERS[2] ? 2 : this.flow >= FLOW_TIERS[1] ? 1 : 0;
  }

  reset(): void {
    this.flow = 0;
    this.climb = 0;
    this.current = null;
    this.progress = 0;
    this.rushing = false;
    this.grounded = 0;
    this.recent.length = 0;
    this.seen.clear();
  }

  /**
   * Starts the best move for what just happened. `dir` is the way Vex is heading, `steps` how far a
   * bounce on a head climbs the ladder.
   */
  start(trigger: TrickTrigger, dir: number, perfect = false, steps = 1): TrickResult | null {
    const head = trigger === 'stomp' || trigger === 'perfect';
    if (head) this.climb += this.climb > 0 ? steps : 1;
    const pick = head ? this.nextFlip() : this.choose(trigger);
    if (!pick) return null;
    const repeated = this.recent.includes(pick.id);
    const variety = repeated ? 0.5 : this.seen.has(pick.id) ? 1 : 1.5;
    const res = this.last;
    res.trick = pick;
    res.variety = variety;
    res.perfect = perfect;
    const streak = head ? 1 + Math.min(15, this.climb - 1) * 0.1 : 1;
    res.points = Math.round((POINTS[pick.tier] * variety * streak * (perfect ? 1.5 : 1)) / 5) * 5;

    this.flow = Math.min(100, this.flow + GAIN[pick.tier] * variety * (perfect ? 1.6 : 1));
    this.recent.push(pick.id);
    if (this.recent.length > REMEMBER) this.recent.shift();
    this.seen.add(pick.id);

    this.current = pick;
    this.progress = 0;
    this.rushing = false;
    this.dir = dir < 0 ? -1 : 1;
    this.serial++;
    return res;
  }

  /** Step by step up the ladder. At the top the biggest flips take turns. */
  private nextFlip(): TrickDef {
    if (this.climb <= LADDER.length) return LADDER[this.climb - 1];
    for (let i = LADDER.length - 1; i >= 0; i--) if (!this.recent.includes(LADDER[i].id)) return LADDER[i];
    return LADDER[LADDER.length - 1];
  }

  /** The highest tier that is open, but rather something fresh from one tier down than a repeat. */
  private choose(trigger: TrickTrigger): TrickDef | null {
    const open = this.tier;
    let best: TrickDef | null = null;
    let bestScore = -Infinity;
    for (const t of TRICKS) {
      if (t.tier > open || !t.on.includes(trigger)) continue;
      const age = this.recent.lastIndexOf(t.id);
      const stale = age < 0 ? 0 : age === this.recent.length - 1 ? 9 : 2 + (age + 1) / REMEMBER;
      const score = t.tier - stale + this.random() * 0.9;
      if (score > bestScore) {
        best = t;
        bestScore = score;
      }
    }
    return best;
  }

  /** A combo keeps the flow up: x5 opens the second tier of moves, x10 the third, x14 the last. */
  warm(combo: number): void {
    this.flow = Math.max(this.flow, Math.min(90, combo * 6));
  }

  /** Touching down ends a move quickly instead of cutting it off. */
  land(): void {
    if (this.current && !this.current.on.includes('roll')) this.rushing = true;
  }

  hurt(): void {
    this.flow *= 0.35;
    this.climb = 0;
    this.current = null;
    this.progress = 0;
  }

  update(dt: number, onGround: boolean): void {
    this.grounded = onGround ? this.grounded + dt : 0;
    // A touch in passing is forgiven.
    if (this.grounded > 0.12) this.climb = 0;
    const fade = onGround ? (this.grounded > 0.8 ? 15 : 0) : 3.5;
    this.flow = Math.max(0, this.flow - fade * dt);
    if (!this.current) return;
    this.progress += (dt / this.current.time) * (this.rushing ? 4 : 1);
    if (this.progress >= 1) {
      this.current = null;
      this.progress = 0;
      this.rushing = false;
    }
  }
}

/** Did Vex let go of the line on the way up and out, at speed? */
export function releaseIsPerfect(dx: number, dy: number, vx: number, vy: number): boolean {
  const angle = Math.atan2(dx, dy); // 0 hangs straight below the anchor
  const speed = Math.hypot(vx, vy);
  return speed > 300 && Math.sign(angle) === Math.sign(vx) && Math.abs(angle) > 0.3 && Math.abs(angle) < 1.35 && vy < 60;
}
