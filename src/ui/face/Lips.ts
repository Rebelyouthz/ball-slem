/** What a mouth does at one moment. `wide` is 1 at rest, less for an o and more for an e. */
export interface Lips {
  open: number;
  wide: number;
}

/** What every letter does to a mouth. What is missing here is something the tongue does on its own. */
const SHAPES: Record<string, readonly [open: number, wide: number]> = {
  a: [1, 1], å: [0.72, 0.78], o: [0.62, 0.72], u: [0.4, 0.72], ö: [0.6, 0.78], y: [0.34, 0.76], e: [0.55, 1.08], ä: [0.85, 1.06], i: [0.36, 1.12],
  m: [0, 0.96], b: [0, 0.96], p: [0, 0.96], f: [0.12, 1], v: [0.12, 1], s: [0.16, 1.08], z: [0.16, 1.08], c: [0.2, 1.04], j: [0.26, 1.04], w: [0.24, 0.72], r: [0.34, 0.92], l: [0.36, 1], t: [0.24, 1.02], d: [0.26, 1], n: [0.24, 1],
};
/** Letters a second when somebody talks and nobody has recorded it. */
const PACE = 14;

/** Reads a line with the mouth, one letter after the other. */
export class Reader {
  private text = '';
  private at = 0;
  readonly lips: Lips = { open: 0, wide: 1 };

  begin(text: string): void {
    this.text = text.toLowerCase();
    this.at = 0;
  }

  step(dt: number): Lips {
    this.at += dt * PACE;
    const [open, wide] = SHAPES[this.text[Math.floor(this.at) % Math.max(1, this.text.length)]] ?? [0.04, 1];
    this.lips.open = open;
    this.lips.wide = wide;
    return this.lips;
  }
}

/**
 * Listens to a voice and says what the mouth looks like. A loud sound opens it, a dark one makes it
 * round, a bright one pulls it out to the sides, and a hiss closes the teeth.
 */
export class Ear {
  private readonly wave: Float32Array<ArrayBuffer>;
  private readonly tones: Uint8Array<ArrayBuffer>;
  private loudest = 0.06;
  private readonly lips: Lips = { open: 0, wide: 1 };

  constructor(readonly node: AnalyserNode) {
    node.fftSize = 1024;
    node.smoothingTimeConstant = 0.22;
    this.wave = new Float32Array(node.fftSize);
    this.tones = new Uint8Array(node.frequencyBinCount);
  }

  reset(): void {
    this.loudest = 0.06;
  }

  hear(): Lips {
    const { node, wave, tones, lips } = this;
    node.getFloatTimeDomainData(wave);
    let sum = 0;
    for (let i = 0; i < wave.length; i += 2) sum += wave[i] * wave[i];
    const rms = Math.sqrt((sum * 2) / wave.length);
    this.loudest = Math.max(rms, this.loudest * 0.9992, 0.02);
    const level = Math.min(1, rms / (this.loudest * 0.72));
    node.getByteFrequencyData(tones);
    const bin = node.context.sampleRate / node.fftSize;
    const dark = band(tones, bin, 180, 460);
    const middle = band(tones, bin, 520, 1150);
    const bright = band(tones, bin, 1700, 2900);
    const hiss = band(tones, bin, 4600, 9000);
    const all = dark + middle + bright + hiss + 1e-4;
    const talk = level < 0.07 ? 0 : Math.pow(level, 0.7);
    const teeth = Math.min(1, Math.max(0, (hiss / all - 0.3) * 4));
    lips.open = talk * (0.4 + 1.1 * (middle / (dark + middle + 1e-4))) * (1 - 0.72 * teeth);
    lips.wide = 0.76 + 0.62 * (bright / (middle + bright + 1e-4)) * (1 - teeth) + 0.32 * teeth;
    return lips;
  }
}

/** The mean strength between two pitches. Decibels are turned back into something that can be added up. */
export function band(tones: Uint8Array, bin: number, from: number, to: number): number {
  const a = Math.max(1, Math.round(from / bin));
  const b = Math.min(tones.length - 1, Math.round(to / bin));
  let sum = 0;
  for (let i = a; i <= b; i++) sum += (tones[i] / 255) ** 3;
  return sum / Math.max(1, b - a + 1);
}
