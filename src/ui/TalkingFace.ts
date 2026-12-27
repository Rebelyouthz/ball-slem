import { artUrl } from '../assets/artFiles';
import type { Mood } from '../rendering/vex/Face';
import { SlimeActor } from '../rendering/SlimeActor';
import { PEOPLE, type Speaker } from '../rpg/catalog/Story';
import { SHEETS, type Tone, VEX_MOOD } from './Mood';

/** Where the moving parts of a painted portrait are, as shares of the picture. */
interface Parts {
  /** Middle of the lips and half their width, and where the chin ends. */
  mouth: readonly [x: number, y: number, half: number, chin: number];
  /** How far it opens. A machine opens like a hatch. */
  gape: number;
  /** Eyes that can blink: middle, half width, half height, and the colour of the lid. */
  eyes?: readonly (readonly [number, number, number, number, string])[];
  /** Something that glows harder with the voice. */
  lamp?: readonly [x: number, y: number, r: number, color: string];
}

const PARTS: Partial<Record<Speaker, Parts>> = {
  engineer: { mouth: [0.5, 0.548, 0.075, 0.8], gape: 0.034, eyes: [[0.405, 0.362, 0.04, 0.021, '#b9764f'], [0.575, 0.357, 0.04, 0.021, '#b9764f']] },
  kaelen: { mouth: [0.488, 0.53, 0.095, 0.645], gape: 0.03, lamp: [0.535, 0.328, 0.05, '#4df5e2'] },
  mother: { mouth: [0.5, 0.505, 0.082, 0.62], gape: 0.024, eyes: [[0.395, 0.348, 0.052, 0.024, '#2c7a41'], [0.602, 0.348, 0.052, 0.024, '#2c7a41']] },
  nova: { mouth: [0.51, 0.548, 0.07, 0.64], gape: 0.036, eyes: [[0.386, 0.445, 0.068, 0.076, '#7a44cf'], [0.636, 0.445, 0.068, 0.076, '#7a44cf']], lamp: [0.51, 0.7, 0.09, '#ff5ff0'] },
  overseer: { mouth: [0.5, 0.735, 0.1, 0.82], gape: 0.036, lamp: [0.5, 0.45, 0.11, '#ff2a2a'] },
  radio: { mouth: [0.512, 0.598, 0.08, 0.69], gape: 0.032, eyes: [[0.4, 0.415, 0.05, 0.034, '#eec4a3'], [0.602, 0.396, 0.05, 0.036, '#eec4a3']] },
  ripper: { mouth: [0.51, 0.566, 0.1, 0.67], gape: 0.028, lamp: [0.605, 0.386, 0.026, '#9fd8ff'] },
  smith: { mouth: [0.518, 0.556, 0.09, 0.67], gape: 0.03, eyes: [[0.407, 0.375, 0.043, 0.023, '#754022'], [0.59, 0.37, 0.043, 0.023, '#754022']] },
};
const SIZE = 480;

/** How the head goes with each mood: lean, how lively, and how much it shakes. */
const BODY: Record<Tone, readonly [lean: number, life: number, shake: number]> = {
  plain: [0, 1, 0], glad: [0.02, 1.4, 0], laugh: [-0.03, 3.2, 0.3], angry: [0.045, 1.6, 0.35], sad: [0.05, 0.5, 0], scared: [-0.03, 1.8, 0.8], ask: [-0.055, 1, 0], think: [0.03, 0.5, 0], sly: [0.05, 0.9, 0], shout: [0.02, 2.4, 0.5], wow: [-0.035, 1.6, 0.15],
};

const pictures = new Map<string, HTMLImageElement>();
function picture(id: string): HTMLImageElement {
  let img = pictures.get(id);
  if (!img) {
    pictures.set(id, (img = new Image()));
    img.src = artUrl(id);
  }
  return img;
}

/** Whoever is talking, alive: Vex is the real one, and the painted ones get a jaw, eyelids and a neck. */
export class TalkingFace {
  readonly canvas = document.createElement('canvas');
  private ctx = this.canvas.getContext('2d')!;
  private who: Speaker = 'vex';
  private tone: Tone = 'plain';
  private vex: SlimeActor | null = null;
  private t = 0;
  private open = 0;
  private lid = 0;
  private blink = 1.6;
  private lean = 0;
  private jaw = document.createElement('canvas');
  private jawOf = '';
  private hop = 0;
  private still = matchMedia('(prefers-reduced-motion: reduce)');

  constructor() {
    this.canvas.className = 'talk__face';
    this.canvas.width = this.canvas.height = SIZE;
    this.canvas.setAttribute('aria-hidden', 'true');
  }

  set(who: Speaker, tone: Tone, pose?: Mood): void {
    const same = this.who === who;
    this.who = who;
    this.tone = tone;
    this.hop = same ? 0.5 : 1;
    if (who === 'vex' || who === 'nova') {
      this.vex ??= new SlimeActor();
      this.vex.sync();
      this.vex.state.portrait = true;
      if (who === 'nova') {
        this.vex.state.species = 'nova';
        this.vex.state.evolutionTier = 0;
      }
      this.vex.feel(pose ?? VEX_MOOD[tone], 60);
      this.vex.poke(tone === 'shout' || tone === 'wow' ? 1 : 0.5);
    } else picture(SHEETS[who]?.art ?? PEOPLE[who].face);
  }

  react(pose: Mood): void {
    if (this.who === 'vex' && this.vex && this.vex.state.mood !== pose) this.vex.feel(pose, 60);
  }

  /** `voice` is 0 when nobody speaks, and 1 in the middle of a word. */
  update(dt: number, voice: boolean): void {
    this.t += dt;
    const { t } = this;
    // Words are not a siren: two rhythms and a pause for breath.
    const beat = voice ? Math.max(0, 0.42 + 0.5 * Math.sin(t * 17) + 0.34 * Math.sin(t * 11.3 + 1) - (Math.sin(t * 2.1) > 0.93 ? 1 : 0)) : 0;
    this.open += (Math.min(1, beat) - this.open) * Math.min(1, dt * 22);
    this.blink -= dt;
    if (this.blink < 0) this.blink = 1.4 + Math.random() * 3.4;
    const shut = this.blink < 0.13 ? 1 : 0;
    this.lid += (shut - this.lid) * Math.min(1, dt * 34);
    this.hop = Math.max(0, this.hop - dt * 2.6);
    this.lean += (BODY[this.tone][0] - this.lean) * Math.min(1, dt * 5);
    const g = this.ctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, SIZE, SIZE);
    if (this.vex && (this.who === 'vex' || this.who === 'nova')) return this.slime(g, dt);
    this.painted(g);
  }

  private slime(g: CanvasRenderingContext2D, dt: number): void {
    const v = this.vex!;
    // The whole body talks. It has nothing else to do it with.
    if (this.open > 0.55 && Math.random() < dt * 5) v.poke(0.16 + this.open * 0.16);
    v.update(dt);
    const [, life, shake] = BODY[this.tone];
    const calm = this.still.matches ? 0 : 1;
    // A puddle to sit in, and light from the side.
    const nova = this.who === 'nova';
    const l = g.createRadialGradient(SIZE * 0.4, SIZE * 0.36, 10, SIZE * 0.5, SIZE * 0.5, SIZE * 0.62);
    l.addColorStop(0, nova ? 'rgba(232,190,255,0.4)' : 'rgba(150,255,210,0.34)');
    l.addColorStop(1, 'transparent');
    g.fillStyle = l;
    g.fillRect(0, 0, SIZE, SIZE);
    g.fillStyle = nova ? 'rgba(96,58,170,0.75)' : 'rgba(18,120,88,0.75)';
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

  private painted(g: CanvasRenderingContext2D): void {
    const sheet = SHEETS[this.who];
    const id = sheet?.art ?? PEOPLE[this.who].face;
    const img = picture(id);
    if (!img.complete || !img.naturalWidth) return;
    const [, life, shake] = BODY[this.tone];
    const calm = this.still.matches ? 0 : 1;
    const { t, open } = this;
    g.save();
    g.translate(SIZE / 2 + Math.sin(t * 57) * shake * 2.4 * calm, SIZE);
    g.rotate((this.lean * 0.6 + Math.sin(t * 0.9) * 0.008 * life + Math.sin(t * 5.3) * 0.008 * open) * calm);
    const breath = 1.045 + (Math.sin(t * 1.7) * 0.006 * life + open * 0.006 + Math.sin(this.hop * Math.PI) * 0.03) * calm;
    g.scale(breath, breath);
    g.translate(-SIZE / 2, -SIZE + 6 * calm * open);
    if (sheet) {
      const set = sheet.faces[this.tone];
      // Two drawings of the same mood, and the mouth is different in them.
      const n = set[open > 0.45 && set.length > 1 ? 1 : 0];
      const w = img.naturalWidth / 4;
      g.drawImage(img, (n % 4) * w, Math.floor(n / 4) * w, w, w, SIZE * 0.04, SIZE * 0.06, SIZE * 0.92, SIZE * 0.92);
      g.restore();
      return;
    }
    g.drawImage(img, 0, 0, SIZE, SIZE);
    const p = PARTS[this.who];
    if (p) {
      this.lips(g, img, id, p, open);
      for (const [x, y, rx, ry, color] of p.eyes ?? []) if (this.lid > 0.05) this.shut(g, x, y, rx, ry, color);
      if (p.lamp) {
        const [x, y, r, color] = p.lamp;
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = 0.16 + 0.5 * open + 0.08 * Math.sin(t * 2.3);
        const l = g.createRadialGradient(x * SIZE, y * SIZE, 0, x * SIZE, y * SIZE, r * SIZE * 1.8);
        l.addColorStop(0, color);
        l.addColorStop(1, 'transparent');
        g.fillStyle = l;
        g.fillRect((x - r * 2) * SIZE, (y - r * 2) * SIZE, r * 4 * SIZE, r * 4 * SIZE);
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
      }
    }
    g.restore();
  }

  /** The lower half of the face, cut out along the lips, comes down, and behind it there is a mouth. */
  private lips(g: CanvasRenderingContext2D, img: HTMLImageElement, id: string, p: Parts, open: number): void {
    const [x, y, half, chin] = p.mouth;
    if (this.jawOf !== id) {
      this.jawOf = id;
      this.jaw.width = this.jaw.height = SIZE;
      const j = this.jaw.getContext('2d')!;
      j.clearRect(0, 0, SIZE, SIZE);
      j.drawImage(img, 0, 0, SIZE, SIZE);
      j.globalCompositeOperation = 'destination-in';
      // Sharp along the lips, soft everywhere else.
      const r = (chin - y) * SIZE * 1.25;
      j.save();
      j.translate(x * SIZE, y * SIZE);
      j.scale((half * 2.5 * SIZE) / r, 1);
      const m = j.createRadialGradient(0, 0, 0, 0, 0, r);
      m.addColorStop(0, '#000');
      m.addColorStop(0.62, '#000');
      m.addColorStop(1, 'transparent');
      j.fillStyle = m;
      j.beginPath();
      j.rect(-r, 0, r * 2, r);
      j.fill();
      j.restore();
    }
    const d = open * p.gape * SIZE;
    if (d < 0.6) return;
    const mx = x * SIZE;
    const my = y * SIZE;
    const hw = half * SIZE;
    g.drawImage(this.jaw, 0, d);
    // What is in there: dark, a tongue, and a row of teeth that stays with the skull.
    g.save();
    g.beginPath();
    g.moveTo(mx - hw * 0.86, my);
    g.quadraticCurveTo(mx, my - 1.5, mx + hw * 0.86, my);
    g.quadraticCurveTo(mx + hw * 0.62, my + d * 1.12, mx, my + d * 1.16);
    g.quadraticCurveTo(mx - hw * 0.62, my + d * 1.12, mx - hw * 0.86, my);
    g.clip();
    const machine = this.who === 'overseer';
    g.fillStyle = machine ? '#190303' : this.who === 'mother' ? '#062212' : '#2a0b10';
    g.fillRect(mx - hw, my - 3, hw * 2, d * 1.4 + 6);
    if (machine) {
      g.fillStyle = 'rgba(255,60,40,0.7)';
      g.fillRect(mx - hw, my + d * 0.5, hw * 2, d);
    } else {
      g.fillStyle = this.who === 'mother' ? '#1d6b3b' : '#a8434a';
      g.beginPath();
      g.ellipse(mx, my + d * 1.15, hw * 0.5, d * 0.5, 0, 0, Math.PI * 2);
      g.fill();
      if (this.who !== 'mother') {
        g.fillStyle = '#f1ead9';
        g.fillRect(mx - hw * 0.62, my - 2, hw * 1.24, Math.min(5, d * 0.36) + 1);
      }
    }
    g.restore();
  }

  private shut(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string): void {
    const X = x * SIZE;
    const Y = y * SIZE;
    const RX = rx * SIZE;
    const RY = ry * SIZE;
    g.save();
    g.beginPath();
    g.ellipse(X, Y, RX, RY, 0, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = color;
    g.fillRect(X - RX, Y - RY, RX * 2, RY * 2 * this.lid);
    g.fillStyle = 'rgba(20,8,6,0.75)';
    g.fillRect(X - RX, Y - RY + RY * 2 * this.lid - 2.6, RX * 2, 3);
    g.restore();
  }
}
