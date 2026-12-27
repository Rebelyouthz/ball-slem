import type { Mood } from './Face';

/** What Vex does when nothing happens. */
export type IdleAct = 'look' | 'yawn' | 'stretch' | 'hum' | 'twirl' | 'smile' | 'bubble' | 'sneeze' | 'lick' | 'toss' | 'spit' | 'burp' | 'scratch' | 'hiccup' | 'poke' | 'doze';

const TIME: Record<IdleAct, number> = {
  look: 2.8,
  yawn: 2.3,
  stretch: 1.9,
  hum: 3.4,
  twirl: 1.25,
  smile: 1.7,
  bubble: 2.7,
  sneeze: 2.4,
  lick: 2,
  toss: 1.5,
  spit: 2,
  burp: 1.9,
  scratch: 1.8,
  hiccup: 2.7,
  poke: 1.7,
  doze: 9,
};
const PICKS: readonly IdleAct[] = ['look', 'yawn', 'stretch', 'hum', 'twirl', 'smile', 'bubble', 'sneeze', 'lick', 'toss', 'spit', 'burp', 'scratch', 'hiccup', 'poke'];
/** When the hiccups come, and how high they throw. */
const HICS = [[0.1, 0.12], [0.36, 0.17], [0.68, 0.32]] as const;
const FIRST = 2;
const SLEEPY = 22;

const smooth = (t: number) => t * t * (3 - 2 * t);
/** Rises over the first part, holds, falls over the last. */
const hold = (t: number, a: number, b: number) =>
  smooth(Math.max(0, Math.min(1, t < a ? t / a : t > b ? (1 - t) / (1 - b) : 1)));

export class IdleLife {
  /** Off for people who prefer reduced motion. Blinking and breathing go on. */
  enabled = true;
  act: IdleAct | null = null;
  /** 0..1 through the act. */
  t = 0;

  // What the act wants from the rest of the body.
  mood: Mood | null = null;
  looks = false;
  gazeX = 0;
  gazeY = 0;
  /** Added height. */
  stretch = 0;
  /** Leans the top of the body sideways, -1..1. */
  sway = 0;
  /** Turns the weapon in the hand, in turns. */
  twirl = 0;
  /** Radius of the gel bubble, 0..1. Above 1 it has burst. */
  bubble = 0;
  /** 0..1 through throwing the weapon up and catching it again. */
  toss = 0;
  /** Way the spit flies, 0..1. */
  spit = 0;

  /** Seconds this Vex has lived, for everything that shakes. */
  clock = 0;

  private wait = FIRST;
  private awake = 0;
  private startled = 0;
  private last: IdleAct | null = null;

  constructor(private random: () => number = Math.random) {}

  update(dt: number, resting: boolean): void {
    this.clock += dt;
    this.startled = Math.max(0, this.startled - dt);
    if (!resting || !this.enabled) {
      if (this.act === 'doze' && this.t > 0.08) this.startled = 0.4;
      this.stop();
      this.wait = FIRST;
      this.awake = 0;
      this.mood = this.startled > 0 ? 'wow' : null;
      return;
    }
    this.awake += dt;
    if (!this.act) {
      this.wait -= dt;
      if (this.wait > 0) return;
      this.start(this.awake > SLEEPY ? 'doze' : this.pick());
    }
    this.t += dt / TIME[this.act!];
    if (this.t >= 1) {
      const slept = this.act === 'doze';
      this.stop();
      if (slept) this.awake = 0;
      this.wait = 1.4 + this.random() * 2.4;
      return;
    }
    this.play(this.act!, this.t);
  }

  start(act: IdleAct): void {
    this.stop();
    this.act = act;
    this.last = act;
  }

  private pick(): IdleAct {
    const options = PICKS.length - (this.last && this.last !== 'doze' ? 1 : 0);
    let n = Math.floor(this.random() * options) % options;
    for (const a of PICKS) if (a !== this.last && n-- === 0) return a;
    return 'look';
  }

  private stop(): void {
    this.act = null;
    this.t = 0;
    this.mood = null;
    this.looks = false;
    this.gazeX = this.gazeY = this.stretch = this.sway = this.twirl = this.bubble = this.toss = this.spit = 0;
  }

  private look(x: number, y: number): void {
    this.looks = true;
    this.gazeX = x;
    this.gazeY = y;
  }

  private play(act: IdleAct, t: number): void {
    switch (act) {
      case 'look':
        this.mood = 'curious';
        if (t < 0.3) this.look(-1, 0.1);
        else if (t < 0.62) this.look(1, -0.1);
        else if (t < 0.88) this.look(0.3, -1);
        else this.look(0, 0);
        this.sway = this.gazeX * 0.45;
        break;
      case 'yawn':
        this.mood = t < 0.12 ? 'sleepy' : t < 0.68 ? 'yawn' : 'sleepy';
        this.stretch = hold(Math.min(1, t / 0.72), 0.45, 0.8) * 0.13 - (t > 0.72 ? hold((t - 0.72) / 0.28, 0.4, 0.6) * 0.06 : 0);
        this.look(0, -0.3);
        break;
      case 'stretch':
        this.mood = t < 0.66 ? 'strain' : 'content';
        this.stretch = hold(Math.min(1, t / 0.7), 0.4, 0.75) * 0.24 + (t < 0.6 ? Math.sin(t * 90) * 0.008 : 0);
        this.sway = Math.sin(t * Math.PI * 2) * 0.35;
        break;
      case 'hum':
        this.mood = 'whistle';
        this.sway = Math.sin(t * Math.PI * 8) * 0.8 * hold(t, 0.12, 0.88);
        this.stretch = Math.abs(Math.sin(t * Math.PI * 8)) * -0.05;
        break;
      case 'twirl':
        this.mood = t < 0.8 ? 'cool' : 'content';
        this.twirl = smooth(Math.min(1, t / 0.8)) * 3;
        this.stretch = Math.sin(Math.min(1, t / 0.8) * Math.PI) * 0.05;
        break;
      case 'smile':
        this.mood = 'happy';
        this.look(0, 0);
        this.stretch = Math.sin(t * Math.PI * 6) * 0.045 * hold(t, 0.1, 0.8);
        break;
      case 'bubble': {
        const burst = 0.78;
        this.mood = t < burst ? 'whistle' : 'wow';
        this.bubble = t < burst ? smooth(t / burst) * (1 + Math.sin(t * 40) * 0.03) * 0.98 : 1 + (t - burst) / (1 - burst);
        this.stretch = t < burst ? this.bubble * -0.05 : Math.sin(((t - burst) / (1 - burst)) * Math.PI) * 0.07;
        this.look(0.4, t < burst ? 0.5 : -0.6);
        break;
      }
      case 'sneeze': {
        // Twice nearly, and then it comes.
        const burst = 0.66;
        const draw = t < burst ? Math.max(0, Math.sin((t / burst) * Math.PI * 3)) * (0.4 + t) : 0;
        this.mood = t < burst ? (draw > 0.35 ? 'yawn' : 'crosseyed') : t < 0.8 ? 'hurt' : 'content';
        this.stretch = t < burst ? draw * 0.13 : t < 0.8 ? Math.sin(((t - burst) / 0.14) * Math.PI) * -0.3 : 0;
        this.sway = t > burst && t < 0.82 ? 1.3 * Math.sin(((t - burst) / 0.16) * Math.PI) : 0;
        this.look(0.2, t < burst ? -0.7 * draw : 0.6);
        break;
      }
      case 'lick':
        this.mood = t < 0.78 ? 'yum' : 'content';
        this.look(Math.sin(t * Math.PI * 4) * 0.8, 0.5);
        this.sway = Math.sin(t * Math.PI * 4) * 0.25;
        break;
      case 'toss':
        this.toss = Math.min(1, t / 0.86);
        this.mood = t < 0.8 ? 'wow' : 'proud';
        this.look(0.35, t < 0.12 ? 0 : t < 0.78 ? -1 : 0.2);
        this.stretch = t < 0.14 ? -0.08 : t > 0.8 ? -0.09 * Math.sin(((t - 0.8) / 0.2) * Math.PI) : 0.05;
        break;
      case 'spit': {
        // Gathers it, leans back, lets go, and watches where it lands.
        const go = 0.55;
        this.mood = t < go - 0.12 ? 'puffed' : t < go ? 'aim' : t < 0.66 ? 'cheeky' : t < 0.8 ? 'curious' : 'proud';
        this.stretch = t < go ? hold(Math.min(1, t / go), 0.7, 0.99) * 0.12 : t < 0.66 ? -0.16 * Math.sin(((t - go) / 0.11) * Math.PI) : 0;
        this.sway = t < go ? -0.55 * hold(Math.min(1, t / go), 0.6, 0.99) : t < 0.66 ? 1.1 * Math.sin(((t - go) / 0.11) * Math.PI) : 0;
        this.spit = t < go ? 0 : Math.min(1, (t - go) / 0.17);
        this.look(1, t < go ? -0.2 : t < 0.8 ? 0.8 : 0);
        break;
      }
      case 'burp': {
        const out = 0.42;
        this.mood = t < 0.3 ? 'sick' : t < out ? 'puffed' : t < 0.68 ? 'yawn' : t < 0.8 ? 'wow' : 'proud';
        const shake = t > out && t < 0.68 ? Math.sin(t * 160) * 0.02 : 0;
        this.stretch = t < out ? -0.1 * smooth(t / out) : 0.14 * hold((t - out) / (1 - out), 0.12, 0.45) + shake;
        this.sway = t > out && t < 0.68 ? 0.3 : 0;
        this.look(0.2, t < out ? 0.4 : -0.4);
        break;
      }
      case 'scratch':
        this.mood = t < 0.12 ? 'grit' : t < 0.74 ? 'bliss' : 'content';
        this.sway = t < 0.74 ? 0.5 + Math.sin(t * 95) * 0.28 * hold(Math.min(1, t / 0.74), 0.1, 0.9) : 0;
        this.stretch = t < 0.74 ? -0.05 : 0.05 * Math.sin(((t - 0.74) / 0.26) * Math.PI);
        this.look(-0.6, 0.2);
        break;
      case 'hiccup': {
        // The third one takes all of Vex along.
        let jolt = 0;
        for (const [at, force] of HICS) if (t >= at && t < at + 0.12) jolt = force * Math.sin(((t - at) / 0.12) * Math.PI);
        this.mood = jolt > 0.02 ? 'shock' : t < 0.78 ? 'curious' : 'crosseyed';
        this.stretch = jolt;
        this.sway = jolt * 1.4;
        this.look(0, jolt > 0.02 ? -0.8 : 0.2);
        break;
      }
      case 'poke': {
        // Pokes his own belly to see it wobble. It never gets old.
        const wave = (at: number) => (t < at ? 0 : Math.exp(-(t - at) * 9) * Math.sin((t - at) * 62));
        this.mood = t < 0.16 ? 'curious' : t < 0.62 ? 'goofy' : 'cheeky';
        this.stretch = 0.15 * (wave(0.16) + wave(0.42));
        this.sway = 0.5 * (wave(0.16) - wave(0.42));
        this.look(0.2, 1);
        break;
      }
      case 'doze':
        this.mood = t < 0.08 ? 'sleepy' : 'doze';
        this.stretch = -0.07 * hold(t, 0.1, 0.95) + Math.sin(t * Math.PI * 9) * 0.035;
        this.sway = 0.3 * hold(t, 0.12, 0.95);
        break;
    }
  }
}
