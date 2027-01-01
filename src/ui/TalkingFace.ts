import { sfx } from '../audio/AudioEngine';
import { artUrl } from '../assets/artFiles';
import { SlimeActor } from '../rendering/SlimeActor';
import { PEOPLE, type Speaker } from '../rpg/catalog/Story';
import { FacePainter, type Frame, type Pose } from './face/FacePainter';
import { type Lips, Reader } from './face/Lips';
import { type Portrait, PORTRAITS, VEX, VEX_LOOKS } from './face/Mouths';
import { inkOf, puddle, recolour } from './face/VexInk';
import { type Beat, beatsOf, LOOKS, type Tone, VEX_MOOD, vexScripted } from './Mood';

const SIZE = 480;
/** The canvas reaches this much over the frame, so there is room for a head that does not fit. */
const OVER = 1.18;

/** How the head goes with each mood: lean, how lively, and how much it shakes. */
const BODY: Record<Tone, readonly [lean: number, life: number, shake: number]> = {
  plain: [0, 1, 0], glad: [0.02, 1.4, 0], laugh: [-0.03, 3.2, 0.3], angry: [0.045, 1.6, 0.35], sad: [0.05, 0.5, 0], scared: [-0.03, 1.8, 0.8], ask: [-0.055, 1, 0], think: [0.03, 0.5, 0], sly: [0.05, 0.9, 0], shout: [0.02, 2.4, 0.5], wow: [-0.035, 1.6, 0.15], weary: [0.045, 0.4, 0],
};
/** Whoever screams or laughs does not close the mouth between the words. */
const AJAR: Partial<Record<Tone, number>> = { laugh: 0.26, shout: 0.24, scared: 0.2, wow: 0.14, glad: 0.06 };
/** The light where they stand, a little warmer or colder on one side. */
const KEY: Partial<Record<Speaker, readonly [number, number, number]>> = { smith: [0.26, 0.12, -0.02], kaelen: [-0.05, 0.1, 0.16], ripper: [-0.04, 0.1, 0.14], radio: [0.16, 0.12, 0], engineer: [0.05, 0.14, -0.02], mother: [0.06, 0.16, 0.06], one: [0.05, 0.12, 0.05], nova: [0.14, 0.04, 0.18], overseer: [0.24, 0, 0] };

const pictures = new Map<string, HTMLImageElement>();
function picture(id: string): HTMLImageElement {
  let img = pictures.get(id);
  if (!img) {
    pictures.set(id, (img = new Image()));
    img.src = artUrl(id);
  }
  return img;
}

let painter: FacePainter | null | undefined;
const coming = new Set<string>();
/** Vex is painted green. In another colour he gets a sheet of his own. */
const sheetOf = (who: Speaker): string => (who === 'vex' ? `faces_vex${inkOf()}` : `faces_${who}`);
const portraitOf = (who: Speaker): Portrait | undefined => (who === 'vex' ? VEX : PORTRAITS[who]);

/** Fetches the faces of whoever is about to talk, and has them ready on the graphics card. */
export function warmFaces(people: Iterable<Speaker>): void {
  for (const who of new Set(people)) {
    if (!portraitOf(who)) continue;
    painter ??= painter === undefined ? FacePainter.make() : null;
    const id = sheetOf(who);
    if (!painter || painter.has(id) || coming.has(id)) continue;
    coming.add(id);
    void fetch(artUrl(`faces_${who}`))
      .then((r) => r.blob())
      .then((b) => createImageBitmap(b, { premultiplyAlpha: 'premultiply' }))
      .then((sheet) => (who === 'vex' ? recolour(sheet) : sheet))
      .then((sheet) => {
        painter?.load(id, sheet);
        if ('close' in sheet) sheet.close();
      })
      .catch(() => {})
      .finally(() => coming.delete(id));
  }
}

/** Whoever is talking, alive: Vex is the real one, and the painted ones are warped by their own voice. */
export class TalkingFace {
  /** The frame, and in it whichever canvas is needed. */
  readonly el = document.createElement('div');
  private readonly flat = document.createElement('canvas');
  private ctx = this.flat.getContext('2d')!;
  private who: Speaker = 'vex';
  private tone: Tone = 'plain';
  private beats: readonly Beat[] = [];
  private vex: SlimeActor | null = null;
  private t = 0;
  private open = 0;
  private wide = 1;
  private speaking = 0;
  private lid = 0;
  /** What the script says about this line, for Vex: the name of one of his paintings. */
  private look: string | null = null;
  private blink = 1.6;
  private lean = 0;
  private hop = 0;
  private nod = 0;
  private nodV = 0;
  private from: Pose = { cell: 0, mouth: null };
  private to: Pose = { cell: 0, mouth: null };
  private mix = 1;
  private readonly reader = new Reader();
  private still = matchMedia('(prefers-reduced-motion: reduce)');
  private w = 0;
  private h = 0;
  private frame: Frame = { from: this.from, to: this.to, mix: 0, open: 0, wide: 1, lid: 0, turnX: 0, turnY: 0, breath: 0, sway: 0, x: 0.5, y: 1, size: 1, lean: 0, lamp: 0, key: [0, 0, 0] };

  constructor() {
    this.el.className = 'talk__face';
    this.el.setAttribute('aria-hidden', 'true');
    this.el.append(this.flat);
  }

  /** Somebody new, or a new line. With `line` the mood follows the sentences in it. */
  set(who: Speaker, tone: Tone, line = '', marks: readonly number[] | null = null, look: string | null = null): void {
    const same = this.who === who;
    this.who = who;
    this.look = look && VEX_LOOKS[look] ? look : null;
    this.el.classList.toggle('is-vex', who === 'vex');
    if (who === 'vex') puddle(this.el);
    this.beats = line ? beatsOf(line, tone, marks) : [];
    this.tone = this.beats[0]?.tone ?? tone;
    this.hop = same ? 0.5 : 1;
    this.reader.begin(line);
    if (who === 'vex') {
      this.vex ??= new SlimeActor();
      this.vex.sync();
      this.vex.state.portrait = true;
      this.vex.feel(vexScripted(look ?? undefined) ?? VEX_MOOD[this.tone], 60);
      this.vex.poke(tone === 'shout' || tone === 'wow' ? 1 : 0.5);
      warmFaces([who]);
      this.pose(this.speaking > 0.2, !same);
    } else if (PORTRAITS[who]) {
      warmFaces([who]);
      this.pose(this.speaking > 0.2, !same);
    } else picture(PEOPLE[who].face);
    if (!same) this.open = this.speaking = 0;
  }

  /** `at` is how far into the line it is, 0 to 1. `voice` is whether anything is said at all. */
  update(dt: number, voice: boolean, at: number | null = null): void {
    this.t += dt;
    const { t } = this;
    const lips: Lips | null = voice ? sfx.lips() ?? this.reader.step(dt) : null;
    this.hear(dt, lips);
    if (at !== null && this.beats.length > 1) this.turnTo(at);
    this.blink -= dt;
    if (this.blink < 0) this.blink = Math.random() < 0.16 ? 0.3 : 1.7 + Math.random() * 3.6;
    // Down fast, up a little slower, like a real one.
    const shut = this.blink < 0.075 ? this.blink / 0.075 : this.blink < 0.17 ? 1 - Math.max(0, (this.blink - 0.11) / 0.06) : 0;
    this.lid = Math.max(0, Math.min(1, shut));
    this.hop = Math.max(0, this.hop - dt * 2.6);
    this.lean += (BODY[this.tone][0] - this.lean) * Math.min(1, dt * 5);
    // Every strong syllable gives the head a small push.
    this.nodV += ((this.open - 0.3) * this.speaking * 34 - this.nod * 120 - this.nodV * 13) * dt;
    this.nod += this.nodV * dt;
    this.fit();
    // Until the paintings have come, and where they cannot be shown, he is the one from the shaft.
    if (this.who === 'vex' && !painter?.has(sheetOf('vex'))) return this.slime(dt, lips);
    const portrait = portraitOf(this.who);
    if (portrait && painter?.has(sheetOf(this.who))) return this.alive(t);
    this.painted();
  }

  private hear(dt: number, lips: Lips | null): void {
    const open = lips?.open ?? 0;
    // A mouth opens faster than it closes.
    this.open += (open - this.open) * (1 - Math.exp(-dt * (open > this.open ? 34 : 19)));
    this.wide += ((lips?.wide ?? 1) - this.wide) * (1 - Math.exp(-dt * 15));
    const was = this.speaking;
    this.speaking += ((lips ? 1 : 0) - this.speaking) * (1 - Math.exp(-dt * (lips ? 16 : 5)));
    if (portraitOf(this.who) && was > 0.35 !== this.speaking > 0.35) this.pose(this.speaking > 0.35);
  }

  /** A new sentence can be said with another face. A blink hides the change, as in every cartoon ever made. */
  private turnTo(at: number): void {
    let tone = this.beats[0].tone;
    for (const b of this.beats) if (at >= b.at) tone = b.tone;
    if (tone === this.tone) return;
    this.tone = tone;
    this.hop = 0.7;
    this.blink = Math.min(this.blink, 0.17);
    if (this.who === 'vex') {
      this.vex?.feel(VEX_MOOD[tone], 60);
      this.vex?.poke(0.6);
    }
    this.pose(this.speaking > 0.35);
  }

  /** Which painting: one with the mouth open while talking, and one to rest in. */
  private pose(talks: boolean, cut = false): void {
    const portrait = portraitOf(this.who);
    if (!portrait) return;
    // The first sentence is said the way the script wants it. After that every sentence has its own face.
    const first = this.look && this.tone === this.beats[0]?.tone ? this.look : null;
    const [rest, speak] = this.who === 'vex' ? VEX_LOOKS[first ?? this.tone] : LOOKS[this.tone];
    const cell = talks ? portrait.speaks?.[this.tone] ?? speak : rest;
    const next: Pose = { cell, mouth: talks ? portrait.mouths[cell] ?? null : null };
    if (next.cell === this.to.cell && !next.mouth === !this.to.mouth) return;
    this.from = cut ? next : this.to;
    this.to = next;
    this.mix = cut ? 1 : 0;
  }

  /** As big as the frame, as sharp as the screen. */
  private fit(): void {
    const w = this.el.clientWidth;
    const h = this.el.clientHeight * OVER;
    if (!w) return;
    const dpr = Math.min(2.5, devicePixelRatio || 1);
    this.w = Math.round(w * dpr);
    this.h = Math.round(h * dpr);
  }

  private use(canvas: HTMLCanvasElement): void {
    if (canvas.parentNode === this.el) return;
    this.el.replaceChildren(canvas);
  }

  private clean(): CanvasRenderingContext2D {
    this.use(this.flat);
    const g = this.ctx;
    if (this.flat.width !== this.w || this.flat.height !== this.h) {
      this.flat.width = this.w || SIZE;
      this.flat.height = this.h || SIZE;
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.flat.width, this.flat.height);
    // Everything here is drawn in a square that covers the frame and stands on its lower edge.
    const s = Math.max(this.flat.width, this.flat.height / OVER) / SIZE;
    g.setTransform(s, 0, 0, s, (this.flat.width - SIZE * s) / 2, this.flat.height - SIZE * s);
    return g;
  }

  private slime(dt: number, lips: Lips | null): void {
    const g = this.clean();
    const v = this.vex!;
    v.state.speech = lips;
    // The whole body talks. It has nothing else to do it with.
    if (this.open > 0.55 && Math.random() < dt * 5) v.poke(0.16 + this.open * 0.16);
    v.update(dt);
    const [, life, shake] = BODY[this.tone];
    const calm = this.still.matches ? 0 : 1;
    // A puddle to sit in, and light from the side.
    const l = g.createRadialGradient(SIZE * 0.4, SIZE * 0.36, 10, SIZE * 0.5, SIZE * 0.5, SIZE * 0.62);
    l.addColorStop(0, 'rgba(150,255,210,0.34)');
    l.addColorStop(1, 'transparent');
    g.fillStyle = l;
    g.fillRect(0, 0, SIZE, SIZE);
    g.fillStyle = 'rgba(18,120,88,0.75)';
    g.beginPath();
    g.ellipse(SIZE / 2, SIZE * 0.835, SIZE * (0.32 + 0.01 * Math.sin(this.t * 1.6)), SIZE * 0.045, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.beginPath();
    g.ellipse(SIZE * 0.42, SIZE * 0.826, SIZE * 0.13, SIZE * 0.01, 0, 0, Math.PI * 2);
    g.fill();
    g.translate(SIZE / 2 + Math.sin(this.t * 61) * shake * 3 * calm, SIZE * 0.69 - Math.abs(Math.sin(this.t * 3.1 * life)) * 5 * life * calm - Math.sin(this.hop * Math.PI) * 34 * calm);
    g.rotate((this.lean + Math.sin(this.t * 1.3) * 0.02 * life) * calm);
    const s = 1 + this.open * 0.05;
    g.scale(2 - s, s);
    v.draw(g, 0, 0, 5.7);
  }

  /** One of the painted people, warped by what they say. */
  private alive(t: number): void {
    const p = painter!;
    const portrait = portraitOf(this.who)!;
    const f = this.frame;
    this.use(p.canvas);
    if (this.w) p.resize(this.w, this.h);
    const [, life, shake] = BODY[this.tone];
    const calm = this.still.matches ? 0 : 1;
    this.mix = Math.min(1, this.mix + 0.13);
    f.from = this.from;
    f.to = this.to;
    f.mix = this.mix * this.mix * (3 - 2 * this.mix);
    const ajar = (AJAR[this.tone] ?? 0) * this.speaking;
    f.open = ajar + Math.max(0, Math.min(1.16, this.open)) * (1 - ajar);
    f.wide = Math.max(0.72, Math.min(1.12, this.wide));
    f.lid = this.tone === 'laugh' ? 0 : this.lid;
    const bob = Math.sin(this.hop * Math.PI) * 0.022;
    // Eyes that never rest on one spot, and a head that comes after them.
    f.turnX = (Math.sin(t * 0.83) * 0.007 + Math.sin(t * 0.31 + 2) * 0.008) * life * calm;
    f.turnY = (this.nod * 0.03 + Math.sin(t * 1.1) * 0.003 * life) * calm;
    f.breath = (0.5 + 0.5 * Math.sin(t * 1.7)) * 0.02 * calm;
    f.sway = Math.sin(t * 1.23) * 0.012 * life * calm;
    const float = portrait.floats;
    const tall = p.canvas.height / p.canvas.width / OVER;
    f.size = (float ? 1.1 : Math.max(1.1, tall * 1.06)) * (1 + (bob + this.open * 0.008 + Math.sin(t * 1.7) * 0.004) * calm);
    f.x = 0.5 + Math.sin(t * 57) * shake * 0.004 * calm + this.lean * 0.12;
    f.y = 1 + (float ? 0.005 + Math.sin(t * 1.4) * 0.008 * calm - bob : (0.024 + 1 - (portrait.ends ?? 1)) * f.size - this.nod * 0.01 * calm);
    f.lean = (this.lean * 0.55 + Math.sin(t * 0.9) * 0.008 * life + this.nod * 0.012) * calm;
    f.lamp = 0.08 + 0.42 * this.open * this.speaking + 0.05 * Math.sin(t * 2.3);
    const k = KEY[this.who] ?? [0, 0, 0];
    // Lamps flicker where they live.
    const flick = 0.82 + 0.12 * Math.sin(t * 9.1) * Math.sin(t * 5.3) + 0.06 * Math.sin(t * 23);
    f.key = [k[0] * flick, k[1] * flick, k[2] * flick];
    if (this.who === 'vex') {
      // Jelly: he goes down when he comes up and wide when he goes down, and it takes a while before it is still.
      const jelly = Math.sin(this.hop * 14) * this.hop * 0.05 + this.nod * 0.05;
      f.size = 1.05 * (1 + (jelly + this.open * 0.02 + Math.sin(t * 2.1) * 0.006) * calm);
      f.y = 1.015 - (Math.abs(Math.sin(t * 2.7 * life)) * 0.012 * life + Math.sin(this.hop * Math.PI) * 0.05) * calm;
      f.sway = (Math.sin(t * 1.7) * 0.03 * life + this.nod * 0.1) * calm;
    }
    p.draw(sheetOf(this.who), portrait, f);
  }

  /** Those with only one picture, and everybody else until their faces have arrived. */
  private painted(): void {
    const g = this.clean();
    const img = picture(PEOPLE[this.who].face);
    if (!img.complete || !img.naturalWidth) return;
    const [, life, shake] = BODY[this.tone];
    const calm = this.still.matches ? 0 : 1;
    const { t, open } = this;
    g.translate(SIZE / 2 + Math.sin(t * 57) * shake * 2.4 * calm, SIZE);
    g.rotate((this.lean * 0.6 + Math.sin(t * 0.9) * 0.008 * life + this.nod * 0.01) * calm);
    const breath = 1.045 + (Math.sin(t * 1.7) * 0.006 * life + open * 0.012 + Math.sin(this.hop * Math.PI) * 0.03) * calm;
    g.scale(breath, breath);
    g.drawImage(img, -SIZE / 2, -SIZE + 6 * calm * open, SIZE, SIZE);
  }
}
