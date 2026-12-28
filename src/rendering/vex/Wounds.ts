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

const MOST = 14;
const SMART = 2.6;
const { min, max, sin, cos, random } = Math;

export class Wounds {
  private readonly marks: Mark[] = Array.from({ length: MOST }, () => ({ kind: 'stain', x: 0, y: 0, size: 0, ink: 1, turn: 0, age: 1, life: 0 }));
  private cursor = 0;
  /** 0 is healthy, 1 is a sliver of life or something that has just hurt. Follows slowly, so the eyes redden and clear up. */
  sore = 0;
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
    this.sore = this.smart = 0;
  }

  update(dt: number, left: number): void {
    if (this.smart > 0) this.smart -= dt;
    const want = left <= 0 ? 0 : max(this.smart > 0 ? 0.75 : 0, min(1, (0.45 - left) / 0.35));
    this.sore += (want - this.sore) * min(1, dt * (want > this.sore ? 9 : 2.4));
    for (const m of this.marks) {
      if (m.age >= m.life) continue;
      m.age += dt;
      if (m.kind === 'stain') m.y = min(0.82, m.y + dt * (0.05 + m.size * 0.22));
    }
  }

  /** Inside the clipped body, with its middle at the origin and `r` as its radius. */
  draw(c: CanvasRenderingContext2D, r: number, dark: string, light: string): void {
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
