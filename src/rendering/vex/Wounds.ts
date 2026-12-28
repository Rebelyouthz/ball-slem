import { INKS } from '../../world/Inks';
import { TAU } from './shared';

/**
 * What a dive does to Vex: holes that go all the way through and close like dough, gashes, and other people's insides
 * that slide down him until he has absorbed them. Places are in shares of his radius. Only for show.
 */
interface Mark {
  kind: 'hole' | 'gash' | 'stain';
  x: number;
  y: number;
  size: number;
  ink: number;
  turn: number;
  age: number;
  life: number;
}

/** Where the patches sit, from how much wear, and how they lie. The second is the eye on the right. */
const SPOTS: readonly (readonly [x: number, y: number, from: number, turn: number])[] = [[-0.5, 0.38, 0.24, 0.5], [0.47, -0.2, 0.4, 0], [0.52, 0.42, 0.52, -0.7], [-0.36, -0.62, 0.64, -0.35], [0.1, 0.66, 0.74, 0.15], [0.4, -0.66, 0.84, 0.6]];
const PATCHES = ['plaster', 'stitch', 'shard', 'stitch', 'plaster'] as const;
const MOST = 14;
const SMART = 2.6;
const { min, max, sin, cos, random } = Math;

export class Wounds {
  private readonly marks: Mark[] = Array.from({ length: MOST }, () => ({ kind: 'stain', x: 0, y: 0, size: 0, ink: 1, turn: 0, age: 1, life: 0 }));
  private cursor = 0;
  /** 0 is healthy, 1 is a sliver of life or something that has just hurt. Follows slowly, so the eyes redden and clear up. */
  sore = 0;
  /** What the dive has cost so far, 0..1. It is patched up as well as can be, and heals with him. */
  private wear = 0;
  /** Which patch goes where is new in every dive. */
  private shift = 0;
  /** Seconds that the last hit still smarts. The eyes stay red for as long. */
  smart = 0;

  private add(kind: Mark['kind'], x: number, y: number, size: number, life: number, ink = 0): void {
    Object.assign(this.marks[this.cursor], { kind, x, y, size, life, ink, age: 0, turn: random() * TAU });
    this.cursor = (this.cursor + 1) % MOST;
  }

  /** It hurts, whatever it was: red eyes, a sorry face and some blood for a while. */
  ache(): void {
    this.smart = SMART;
  }

  /** How much he bleeds, 0..1: most right after a hit, and a little all the time when there is hardly anything left of him. */
  bleeding(left: number): number {
    return left <= 0 ? 0 : max(this.smart > 0 ? this.smart / SMART : 0, left < 0.28 ? 0.22 : 0);
  }

  /** `share` is how much of all his life it cost. */
  hit(share: number, cut: boolean): void {
    this.ache();
    const a = random() * TAU;
    const d = 0.3 + random() * 0.35;
    const size = 0.13 + min(0.22, share * 0.5);
    this.add(cut ? 'gash' : 'hole', cos(a) * d, sin(a) * d * 0.8, size, 1.1 + share * 1.6);
    if (share > 0.22) this.add('hole', cos(a + 2.2) * 0.5, sin(a + 2.2) * 0.45, size * 0.6, 0.9 + share);
  }

  stain(x: number, y: number, size: number, ink: number): void {
    this.add('stain', max(-0.72, min(0.72, x)), max(-0.75, min(0.6, y)), size, 3.6 + random() * 2.6, ink);
  }

  clear(): void {
    for (const m of this.marks) m.life = 0;
    this.sore = this.smart = this.wear = 0;
    this.shift = (random() * PATCHES.length) | 0;
  }

  update(dt: number, left: number): void {
    if (this.smart > 0) this.smart -= dt;
    const want = left <= 0 ? 0 : max(this.smart > 0 ? 0.75 : 0, min(1, (0.45 - left) / 0.35));
    this.wear += ((left <= 0 ? 0 : 1 - left) - this.wear) * min(1, dt * 5);
    this.sore += (want - this.sore) * min(1, dt * (want > this.sore ? 9 : 2.4));
    for (const m of this.marks) {
      if (m.age >= m.life) continue;
      m.age += dt;
      if (m.kind === 'stain') m.y = min(0.82, m.y + dt * (0.05 + m.size * 0.22));
    }
  }

  /** Stitches, plasters, a black eye and something that is still stuck in him: the less life, the more of it. */
  private patches(c: CanvasRenderingContext2D, r: number, dark: string): void {
    for (let i = 0; i < SPOTS.length; i++) {
      const on = min(1, (this.wear - SPOTS[i][2]) * 9);
      if (on <= 0) continue;
      const kind = i === 1 ? 'eye' : PATCHES[(i + this.shift) % PATCHES.length], s = r * 0.2 * (0.6 + on * 0.4);
      c.save();
      c.globalAlpha = on;
      c.translate(SPOTS[i][0] * r, SPOTS[i][1] * r);
      c.rotate(SPOTS[i][3]);
      c.lineCap = 'round';
      if (kind === 'eye') {
        c.fillStyle = 'rgba(74,26,120,.62)';
        c.beginPath();
        c.ellipse(0, 0, r * 0.41, r * 0.38, 0, 0, TAU);
        c.fill();
        c.fillStyle = 'rgba(190,40,110,.4)';
        c.beginPath();
        c.ellipse(0, r * 0.12, r * 0.27, r * 0.17, 0, 0, TAU);
        c.fill();
      } else if (kind === 'stitch') {
        c.strokeStyle = dark;
        c.lineWidth = r * 0.055;
        c.beginPath();
        c.moveTo(-s * 1.3, 0);
        c.quadraticCurveTo(0, -s * 0.35, s * 1.3, 0);
        for (let k = -2; k <= 2; k++) {
          c.moveTo(k * s * 0.5, -s * 0.5);
          c.lineTo(k * s * 0.5 + s * 0.12, s * 0.36);
        }
        c.stroke();
      } else if (kind === 'plaster') {
        c.fillStyle = '#e9b98a';
        c.strokeStyle = '#7a4a2a';
        c.lineWidth = r * 0.03;
        c.beginPath();
        c.roundRect(-s * 1.35, -s * 0.42, s * 2.7, s * 0.84, s * 0.4);
        c.fill();
        c.stroke();
        c.fillStyle = '#f7dcc0';
        c.fillRect(-s * 0.45, -s * 0.36, s * 0.9, s * 0.72);
        c.fillStyle = 'rgba(190,20,40,.75)';
        c.beginPath();
        c.arc(0, 0, s * 0.2, 0, TAU);
        c.fill();
      } else {
        // A splinter of saw blade, and what comes out around it.
        c.fillStyle = '#9a0f22';
        c.beginPath();
        c.ellipse(0, 0, s * 0.75, s * 0.42, 0, 0, TAU);
        c.rect(-s * 0.16, 0, s * 0.32, s * (1 + 0.5 * sin(this.smart * 5)));
        c.fill();
        c.fillStyle = '#cfd8de';
        c.strokeStyle = '#2a3238';
        c.lineWidth = r * 0.035;
        c.beginPath();
        c.moveTo(-s * 0.4, 0);
        c.lineTo(-s * 0.1, -s * 1.3);
        c.lineTo(s * 0.42, 0);
        c.closePath();
        c.fill();
        c.stroke();
      }
      c.restore();
    }
  }

  /** Inside the clipped body, with its middle at the origin and `r` as its radius. */
  draw(c: CanvasRenderingContext2D, r: number, dark: string, light: string): void {
    if (this.wear > SPOTS[0][2]) this.patches(c, r, dark);
    for (const m of this.marks) {
      if (m.age >= m.life) continue;
      const t = m.age / m.life;
      const x = m.x * r;
      const y = m.y * r;
      if (m.kind === 'stain') {
        const s = m.size * r;
        c.globalAlpha = min(1, (1 - t) * 2.4) * 0.86;
        c.fillStyle = INKS[m.ink];
        c.beginPath();
        c.ellipse(x, y, s * (1 - t * 0.3), s * 0.8, m.turn, 0, TAU);
        c.moveTo(x + s, y + s * 0.3);
        c.ellipse(x + s * 0.7, y - s * 0.5, s * 0.36, s * 0.3, 0, 0, TAU);
        // The run it leaves behind on its way down.
        c.rect(x - s * 0.24, y - s * (0.4 + t * 1.6), s * 0.48, s * (0.4 + t * 1.6));
        c.fill();
        c.fillStyle = 'rgba(255,255,255,0.45)';
        c.beginPath();
        c.arc(x - s * 0.3, y - s * 0.28, s * 0.18, 0, TAU);
        c.fill();
        continue;
      }
      // Open at once, stays a moment, then the edges find each other.
      const open = min(1, m.age * 26) * (t < 0.45 ? 1 : 1 - ((t - 0.45) / 0.55) ** 2);
      const s = m.size * r * open * (1 + 0.08 * sin(m.age * 31) * (1 - t));
      if (s < 0.4) continue;
      c.globalAlpha = 1;
      const flat = m.kind === 'gash' ? 0.32 : 0.92;
      const wide = m.kind === 'gash' ? 2.3 : 1;
      const turn = m.kind === 'gash' ? m.turn : 0;
      c.fillStyle = light;
      c.beginPath();
      c.ellipse(x, y, s * wide + 1.5, s * flat + 1.5, turn, 0, TAU);
      c.fill();
      c.fillStyle = dark;
      c.beginPath();
      c.ellipse(x, y, s * wide, s * flat, turn, 0, TAU);
      c.fill();
      // Threads that still hold across it.
      c.strokeStyle = light;
      c.lineWidth = max(0.5, 1.4 * t);
      c.beginPath();
      for (let i = 0; i < 2; i++) {
        const a = m.turn + i * 1.4;
        c.moveTo(x + cos(a) * s * wide * 0.96, y + sin(a) * s * flat);
        c.quadraticCurveTo(x + s * 0.2, y + s * 0.5 * (1 - t), x - cos(a) * s * wide * 0.96, y - sin(a) * s * flat);
      }
      c.stroke();
    }
    c.globalAlpha = 1;
  }
}
