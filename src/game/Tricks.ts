import { YoYo } from './YoYo';
import { tr } from '../i18n';

/**
 * Vex's tricks. The simulation asks for a move when something happens (a bounce, a kick off the
 * wall, letting go of the line) and this decides which one, from how well the dive is flowing.
 * Playing varied and on time unlocks bigger moves. Repeating yourself is worth less.
 *
 * Only rules live here. `VexMotion` turns a move into a pose.
 */
export type TrickTrigger = 'stomp' | 'perfect' | 'bounce' | 'double' | 'wall' | 'swing' | 'release' | 'dash' | 'roll' | 'loop' | 'whirl' | TrickLine;

/** The moves the player asks for in the air. The left stick picks the line, every press goes one step further along it. */
export type TrickLine = 'spin' | 'front' | 'back' | 'grab';

/** What the gel does to its outline during the move. */
export type TrickShape = 'none' | 'ball' | 'star' | 'drill' | 'disc' | 'comet' | 'kite';

/** snap: explodes out of the start. flow: gathers speed and lets go of it softly. hang: hesitates at the top. steady: even all the way. there: out and back again. */
export type TrickEase = 'snap' | 'flow' | 'hang' | 'steady' | 'there';

/** grab: both hands on it. toss: up in the air and caught again. twirl: around the finger. whirl: it leads the turn. */
export type GunMove = 'grab' | 'toss' | 'twirl' | 'whirl';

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
  /** What happens to the weapon meanwhile. */
  gun?: GunMove;
}

const def = (
  id: string,
  name: string,
  tier: 0 | 1 | 2 | 3,
  on: readonly TrickTrigger[],
  time: number,
  [roll, twist, tumble]: readonly [number, number, number],
  shape: TrickShape = 'none',
  ease: TrickEase = 'snap',
  gun?: GunMove
): TrickDef => ({
  id, name, tier, on, time, roll, twist, tumble, shape, gun,
  // More than a turn and a half has to be followed with the eye, so it turns evenly instead of in one jerk.
  ease: ease === 'snap' && Math.max(Math.abs(roll), Math.abs(twist), Math.abs(tumble)) >= 1.5 ? 'flow' : ease,
});

/**
 * How long a move takes when there is time for it, and how short it can be cut. It follows from how much
 * Vex turns: the eye has to keep up with a 720, and a hop has no room for one.
 */
export function paceOf(t: TrickDef): { calm: number; fast: number } {
  const turns = [Math.abs(t.roll), Math.abs(t.twist), Math.abs(t.tumble)].sort((a, b) => b - a);
  const calm = Math.max(t.time * 1.05, (0.3 + (turns[0] + (turns[1] + turns[2]) * 0.35) * 0.32) * (t.gun === 'grab' || t.gun === 'toss' ? 1.2 : 1));
  return { calm, fast: calm * 0.68 };
}
/** Moves on the ground and on the line keep their own time. */
const OWN_TIME: readonly TrickTrigger[] = ['roll', 'dash', 'swing', 'loop'];

/**
 * From head to head without landing: one simple flip first, then backwards, then sideways, and from
 * there all of it at once. Halves in all three directions together also end upright.
 */
export const LADDER: readonly TrickDef[] = [
  def('front', tr`Framåtvolt`, 0, ['stomp', 'perfect', 'bounce', 'double'], 0.46, [1, 0, 0], 'ball'),
  def('back', tr`Bakåtvolt`, 0, ['stomp', 'perfect', 'bounce', 'double'], 0.5, [-1, 0, 0], 'none', 'hang'),
  def('pirouette', tr`Piruett`, 0, ['stomp', 'perfect', 'bounce', 'double'], 0.46, [0, 1, 0]),
  def('half', tr`Volt 180`, 1, ['stomp', 'perfect', 'bounce'], 0.52, [0.5, 0.5, 0.5], 'ball'),
  def('screw', tr`Volt 360`, 1, ['stomp', 'perfect', 'bounce', 'double'], 0.58, [1, 1, 0]),
  def('double', tr`Dubbelvolt`, 1, ['stomp', 'perfect', 'bounce'], 0.62, [2, 0, 0], 'ball'),
  def('rodeo', 'Rodeo', 2, ['stomp', 'perfect', 'bounce'], 0.68, [-1.5, 1.5, 0.5], 'star', 'hang'),
  def('mctwist', 'McTwist', 2, ['stomp', 'perfect', 'bounce'], 0.68, [1.5, 1.5, 0.5], 'drill'),
  def('seven', tr`Volt 720`, 2, ['stomp', 'perfect'], 0.7, [1, 2, 0], 'disc'),
  def('triple', tr`Trippelskruv`, 3, ['stomp', 'perfect', 'bounce', 'double'], 0.78, [2, 3, 0], 'drill'),
  def('rodeo2', tr`Dubbel rodeo`, 3, ['stomp', 'perfect'], 0.82, [-2.5, 2.5, 0.5], 'star', 'hang'),
  def('mctwist2', tr`Dubbel McTwist`, 3, ['stomp', 'perfect'], 0.8, [2.5, 2.5, 0.5], 'comet'),
].map((t, i) => ({ ...t, link: i + 1 }));

export const TRICKS: readonly TrickDef[] = [
  ...LADDER,
  // Always available
  def('wallflip', tr`Väggvolt`, 0, ['wall'], 0.48, [-1, 0, 0], 'none', 'hang'),
  def('sling', tr`Slängvolt`, 0, ['release'], 0.54, [1, 0, 0], 'comet'),
  def('backsling', tr`Bakåtkast`, 0, ['release'], 0.54, [-1, 0, 0], 'none', 'hang'),
  def('roll', tr`Rullning`, 0, ['roll'], 0.42, [1, 0, 0], 'ball', 'steady'),
  def('giant', tr`Jättevarv`, 0, ['loop'], 0.5, [1, 0, 0], 'ball'),
  // Warmed up
  def('disc', 'Frisbee', 1, ['double', 'bounce'], 0.58, [0, 3, 0], 'disc', 'steady'),
  def('wallscrew', tr`Väggskruv`, 1, ['wall'], 0.56, [-1, 1, 0]),
  def('slingscrew', tr`Kastskruv`, 1, ['release'], 0.64, [1, 2, 0], 'comet'),
  def('linespin', tr`Linpiruett`, 1, ['swing'], 0.5, [0, 1, 0]),
  def('barrel', tr`Tunnrulle`, 1, ['dash'], 0.3, [0, 0, 1], 'comet', 'steady'),
  def('mill', tr`Kvarnhjul`, 1, ['loop'], 0.56, [1, 1, 0], 'star'),
  // In the zone
  def('cork', tr`Korkskruv`, 2, ['bounce'], 0.66, [1, 3, 0], 'drill'),
  def('star', tr`Stjärnvolt`, 2, ['bounce', 'double'], 0.72, [1, 0, 0], 'star', 'hang'),
  def('somersault', tr`Kullerbytta`, 2, ['double'], 0.6, [0, 0, 2], 'ball'),
  def('cat', tr`Kattsprång`, 2, ['wall'], 0.6, [-1, 0, 1], 'star', 'hang'),
  def('yoyo', tr`Jojo`, 2, ['swing'], 0.56, [1, 0, 0], 'ball', 'steady'),
  def('cannon', tr`Kanonkula`, 2, ['release'], 0.68, [3, 0, 0], 'ball'),
  def('spiral', tr`Spiraldyk`, 2, ['dash'], 0.34, [0, 2, 0], 'drill', 'steady'),
  // Showing off
  def('whirl', tr`Virvelstorm`, 3, ['bounce', 'double'], 0.76, [3, 1, 0], 'star'),
  def('moon', tr`Månvarv`, 3, ['release', 'bounce'], 0.98, [1, 0, 0], 'star', 'hang'),
  def('meteor', tr`Meteorkast`, 3, ['release'], 0.8, [2, 1, 0], 'comet'),
  def('wallstorm', tr`Väggstorm`, 3, ['wall'], 0.68, [-2, 1, 0], 'star'),

  // On the line
  def('bat', tr`Fladdermusen`, 0, ['swing'], 0.62, [0.5, 0, 0], 'none', 'there'),
  def('flag', tr`Flaggan`, 1, ['swing'], 0.6, [0.25, 0, 0], 'kite', 'there'),
  def('linescrew', tr`Linskruv`, 2, ['swing'], 0.58, [0, 2, 0], 'drill'),
  def('linerodeo', tr`Linrodeo`, 3, ['swing'], 0.72, [-1.5, 1.5, 0.5], 'star', 'hang'),
  def('storm', tr`Stormhjul`, 3, ['loop'], 0.64, [1, 2, 0], 'disc'),
  // Thrown off it
  def('gunsling', tr`Kast med vapnet`, 1, ['release'], 0.66, [1, 0, 0], 'none', 'hang', 'toss'),
  def('rocket', tr`Raketen`, 1, ['release'], 0.6, [0, 1, 0], 'kite', 'steady'),
  def('slingtwist', tr`McTwist från linan`, 2, ['release'], 0.72, [1.5, 1.5, 0.5], 'drill'),
  def('slingrodeo', tr`Rodeo från linan`, 3, ['release'], 0.86, [-2.5, 2.5, 0.5], 'star', 'hang'),
  // Off the wall
  def('wallgrab', tr`Vägg med vapengrepp`, 1, ['wall'], 0.56, [-1, 0, 0], 'ball', 'hang', 'grab'),
  def('wallrodeo', tr`Väggrodeo`, 2, ['wall'], 0.66, [-1.5, 1.5, 0.5], 'star', 'hang'),

  // Sideways, half a turn more every time. The odd halves are off axis, that is what makes them end upright.
  def('shifty', tr`Sidled 180`, 0, ['spin'], 0.34, [0, 0.5, 0], 'none', 'there'),
  def('flat3', tr`Sidled 360`, 0, ['spin'], 0.4, [0, 1, 0]),
  def('cork5', tr`Kork 540`, 1, ['spin'], 0.5, [0.5, 1.5, 0.5], 'drill'),
  def('flat7', tr`Sidled 720`, 1, ['spin'], 0.58, [0, 2, 0], 'disc'),
  def('cork9', tr`Kork 900`, 2, ['spin'], 0.68, [0.5, 2.5, 0.5], 'drill'),
  def('flat10', tr`Sidled 1080`, 3, ['spin'], 0.78, [0, 3, 0], 'disc'),
  def('backfull', tr`Bakåtskruv`, 1, ['back'], 0.54, [-1, 1, 0], 'none', 'hang'),
  // With the weapon
  def('grab3', tr`Vapengrepp 360`, 0, ['grab'], 0.44, [0, 1, 0], 'none', 'snap', 'grab'),
  def('toss', tr`Vapenkast`, 1, ['grab'], 0.58, [1, 0, 0], 'none', 'hang', 'toss'),
  def('grab7', tr`Vapengrepp 720`, 2, ['grab'], 0.62, [0, 2, 0], 'disc', 'snap', 'grab'),
  def('tossrodeo', tr`Rodeo med vapenkast`, 3, ['grab'], 0.8, [-1.5, 1.5, 0.5], 'star', 'hang', 'toss'),
  def('whirl3', tr`Kulsnurr 360`, 0, ['whirl'], 0.52, [1, 0, 0], 'none', 'steady', 'whirl'),
  def('whirl7', tr`Kulstorm 720`, 2, ['whirl'], 0.74, [2, 0, 0], 'star', 'steady', 'whirl'),
];

/** The steps of every line, from the first press in the air to the last. */
export const LINES: Record<TrickLine, readonly string[]> = {
  spin: ['shifty', 'flat3', 'cork5', 'flat7', 'cork9', 'flat10'],
  front: ['front', 'screw', 'mctwist', 'seven', 'mctwist2'],
  back: ['back', 'backfull', 'rodeo', 'rodeo2'],
  grab: ['grab3', 'toss', 'grab7', 'tossrodeo'],
};
const BY_ID = new Map(TRICKS.map((t) => [t.id, t]));

/** How much of a move has to be done when Vex touches down. */
export const CLEAN = 0.7;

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

/** What the player has done in the air and not landed yet. */
export interface Tally {
  count: number;
  points: number;
  /** The hardest one. */
  top: number;
  /** Whole turns, all of them together. */
  turns: number;
}

export class TrickDirector {
  /** 0..100. How well the dive is flowing. */
  flow = 0;
  readonly air: Tally = { count: 0, points: 0, top: 0, turns: 0 };
  /** The current move is one the player asked for. */
  chosen = false;
  current: TrickDef | null = null;
  /** 0..1 through the current move. */
  progress = 0;
  dir = 1;
  /** Goes up with every move, so a listener can tell that something new happened. */
  serial = 0;
  // The flip ladder can skip steps on a perfect bounce. Stunt records use actual bodies.
  crownAt = -Infinity;
  readonly flight = { lastPerfect: null as object | null, crowned: false, bankUntil: -1, dentures: false, kickRefunded: false, goldenRelease: false, catchTime: 0, volley: undefined as object | undefined, yoyo: new YoYo(), heads: new Set<object>(), escaped: false, wall: false, pulse: false, hooked: null as object | null, hookUntil: 0 };

  endFlight(): void {
    this.flight.lastPerfect = null;
    this.flight.crowned = false;
    this.flight.bankUntil = -1;
    this.flight.goldenRelease = false;
    this.flight.dentures = false;
    this.flight.kickRefunded = false;
    this.flight.heads.clear();
    this.flight.yoyo.clear();
    this.flight.catchTime = 0;
    this.flight.volley = undefined;
    this.flight.escaped = false;
    this.flight.hooked = null;
    this.flight.wall = this.flight.pulse = false;
  }

  /** Flip ladder progress, including timing bonuses. */
  climb = 0;
  readonly last: TrickResult = { trick: TRICKS[0], points: 0, variety: 1, perfect: false };

  /** Seconds the current move takes from start to end, as things look now. */
  span = 0;
  /** Seconds in the air there are for the next move. */
  room = Infinity;
  /** The tempo is set and stays, because shots are timed to it. */
  locked = false;

  private rushing = false;
  private grounded = 0;
  private recent: string[] = [];
  private seen = new Set<string>();

  constructor(private random: () => number = Math.random) {}

  get tier(): 0 | 1 | 2 | 3 {
    return this.flow >= FLOW_TIERS[3] ? 3 : this.flow >= FLOW_TIERS[2] ? 2 : this.flow >= FLOW_TIERS[1] ? 1 : 0;
  }

  reset(): void {
    this.crownAt = -Infinity;
    this.endFlight();
    this.flow = 0;
    this.climb = 0;
    this.current = null;
    this.progress = 0;
    this.rushing = false;
    this.grounded = 0;
    this.recent.length = 0;
    this.seen.clear();
    this.chosen = false;
    this.clearAir();
  }

  clearAir(): void {
    this.air.count = this.air.points = this.air.top = this.air.turns = 0;
  }

  /**
   * The player asks for a move in the air. The harder ones open with flow, one tier ahead of what comes
   * by itself, so there is always something to reach for. Null while the last one is still turning.
   */
  ask(line: TrickLine, dir: number): TrickResult | null {
    if (this.current && this.progress < (this.chosen ? 0.55 : 0.3)) return null;
    const ids = LINES[line];
    const open = this.air.count > 0 ? this.tier + 1 : this.tier;
    let step = Math.min(this.air.count, ids.length - 1);
    while (step > 0 && BY_ID.get(ids[step])!.tier > open) step--;
    while (step > 0 && !this.fits(BY_ID.get(ids[step])!)) step--;
    if (this.current?.id === ids[step] && step > 0) step--;
    const res = this.begin(BY_ID.get(ids[step])!, dir, false, 1);
    this.chosen = true;
    this.count(res);
    return res;
  }

  /** Counts a move that has to be landed before it pays. */
  count(res: TrickResult): void {
    this.air.count++;
    this.air.points += res.points;
    this.air.turns += Math.abs(res.trick.roll) + Math.abs(res.trick.twist) + Math.abs(res.trick.tumble);
    this.air.top = Math.max(this.air.top, res.trick.tier);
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
    return this.begin(pick, dir, perfect, head ? 1 + Math.min(15, this.climb - 1) * 0.1 : 1);
  }

  /** Is there air enough to see all of it? */
  private fits(t: TrickDef, ease = 1): boolean {
    return paceOf(t).fast * ease <= this.room;
  }

  /** The time a move gets when `left` seconds of air remain for the part of it that is not done. */
  private paceFor(t: TrickDef, left: number): number {
    if (left === Infinity || t.on.some((o) => OWN_TIME.includes(o))) return t.time;
    const { calm, fast } = paceOf(t);
    return Math.max(fast, Math.min(calm, (left - 0.07) / Math.max(0.05, 1 - this.progress)));
  }

  /** A performance in the village. No points, new unlocks, flow or combat effects. */
  encore(pick:TrickDef,dir:number):void {
    this.current=pick;
    this.progress=0;
    this.rushing=false;
    this.locked=false;
    this.chosen=false;
    this.span=Math.min(.59,pick.time);
    this.dir=dir<0?-1:1;
    this.serial++;
  }

  private begin(pick: TrickDef, dir: number, perfect: boolean, streak: number): TrickResult {
    const repeated = this.recent.includes(pick.id);
    const variety = repeated ? 0.5 : this.seen.has(pick.id) ? 1 : 1.5;
    const res = this.last;
    res.trick = pick;
    res.variety = variety;
    res.perfect = perfect;
    res.points = Math.round((POINTS[pick.tier] * variety * streak * (perfect ? 1.5 : 1)) / 5) * 5;

    this.flow = Math.min(100, this.flow + GAIN[pick.tier] * variety * (perfect ? 1.6 : 1));
    this.recent.push(pick.id);
    if (this.recent.length > REMEMBER) this.recent.shift();
    this.seen.add(pick.id);

    this.current = pick;
    this.progress = 0;
    this.rushing = this.locked = false;
    this.span = this.paceFor(pick, this.room);
    this.chosen = false;
    this.dir = dir < 0 ? -1 : 1;
    this.serial++;
    return res;
  }

  /** Step by step up the ladder. At the top the biggest flips take turns. */
  private nextFlip(): TrickDef {
    const top = Math.min(this.climb, LADDER.length) - 1;
    // Off a low bounce the big ones do not fit. Then the best one that does, and not the same again.
    const last = this.recent[this.recent.length - 1];
    if (this.climb <= LADDER.length && this.fits(LADDER[top], 0.8)) return LADDER[top];
    for (let i = top; i >= 0; i--) if (!this.recent.includes(LADDER[i].id) && this.fits(LADDER[i], 0.8)) return LADDER[i];
    for (let i = top; i >= 0; i--) if (LADDER[i].id !== last && this.fits(LADDER[i], 0.8)) return LADDER[i];
    if (this.room < Infinity) return LADDER[last === LADDER[0].id ? 1 : 0];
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
      const score = t.tier - stale + this.random() * 0.9 - (this.fits(t) || t.on.some((o) => OWN_TIME.includes(o)) ? 0 : 6);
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

  /** Touching down ends a move quickly instead of cutting it off. False: the player's own move was far from done. */
  land(): boolean {
    if (this.current && !this.current.on.includes('roll')) this.rushing = true;
    return !(this.chosen && this.current && this.progress < CLEAN);
  }

  /** The ground came too soon: what was in the air is lost, and half of the flow. */
  spoil(): void {
    this.flow *= 0.5;
    this.clearAir();
  }

  hurt(): void {
    this.endFlight();
    this.flow *= 0.35;
    this.clearAir();
    this.climb = 0;
    this.current = null;
    this.progress = 0;
  }

  /** `air` is how many seconds are left in the air, so a move is as slow as the jump allows and still gets done. */
  update(dt: number, onGround: boolean, air = Infinity): void {
    this.flight.catchTime = Math.max(0, this.flight.catchTime - dt);
    this.grounded = onGround ? this.grounded + dt : 0;
    // A touch in passing is forgiven.
    if (this.grounded > 0.12) this.climb = 0;
    const fade = onGround ? (this.grounded > 0.8 ? 15 : 0) : 3.5;
    this.flow = Math.max(0, this.flow - fade * dt);
    if (!this.current) return;
    if (!this.locked && !this.rushing && !onGround && air < Infinity) this.span += (this.paceFor(this.current, air) - this.span) * Math.min(1, dt * 9);
    this.progress += this.rushing ? (dt / this.current.time) * 4 : dt / this.span;
    if (this.progress >= 1) {
      if (!onGround && !this.rushing && this.current.gun === 'toss') this.flight.catchTime = .65;
      this.current = null;
      this.progress = 0;
      this.rushing = false;
    }
  }
}

/** Did Vex let go of the line on the way up and out, at speed? */
export function releaseIsPerfect(dx: number, dy: number, vx: number, vy: number, ease = 0): boolean {
  const angle = Math.atan2(dx, dy); // 0 hangs straight below the anchor
  const speed = Math.hypot(vx, vy);
  return speed > 300 * (1 - ease * 0.5) && Math.sign(angle) === Math.sign(vx) && Math.abs(angle) > 0.3 * (1 - ease) && Math.abs(angle) < 1.35 + ease * 0.5 && vy < 60 + ease * 150;
}
