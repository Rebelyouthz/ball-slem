import { saveStore } from '../rpg/SaveStore';

/** What a frame may cost, from the cheapest to the finest. */
export interface Step {
  /** Pixels per world unit, at most. */
  res: number;
  /** Lamps throw shadows. */
  shadows: boolean;
  bloom: number;
  /** Share of all the small pieces that fly around. */
  bits: number;
}

export const STEPS: readonly Step[] = [
  { res: 1, shadows: false, bloom: 0, bits: 0.45 },
  { res: 1, shadows: false, bloom: 0.85, bits: 0.65 },
  { res: 1.25, shadows: false, bloom: 0.85, bits: 0.85 },
  { res: 1.25, shadows: true, bloom: 0.85, bits: 1 },
  { res: 1.5, shadows: true, bloom: 0.85, bits: 1 },
  { res: 1.75, shadows: true, bloom: 0.85, bits: 1 },
  { res: 2, shadows: true, bloom: 0.85, bits: 1 },
];
const TOP = STEPS.length - 1;

export type Quality = 'auto' | 'low' | 'mid' | 'high' | 'max';
export const FIXED: Readonly<Record<Exclude<Quality, 'auto'>, number>> = { low: 1, mid: 3, high: 4, max: TOP };
/** The name of a step, for whoever wonders what "automatic" picked. */
export const nameOf = (step: number): Exclude<Quality, 'auto'> => (step >= TOP ? 'max' : step >= 4 ? 'high' : step >= 2 ? 'mid' : 'low');

/** What a graphics card with this name usually manages. The frames decide in the end. */
export function guess(gpu: string, touch: boolean): number {
  const has = (r: RegExp): boolean => r.test(gpu);
  if (has(/swiftshader|llvmpipe|software|basic render/i)) return 0;
  const adreno = /adreno[^\d]*(\d)(\d\d)/i.exec(gpu);
  if (adreno) return Number(adreno[1]) >= 7 ? 5 : Number(adreno[1]) === 6 ? (Number(adreno[2]) >= 40 ? 4 : 2) : 1;
  const mali = /mali-([gt])(\d+)/i.exec(gpu);
  if (mali) return mali[1].toLowerCase() === 't' ? 0 : Number(mali[2]) >= 100 ? (Number(mali[2]) >= 600 ? 4 : 2) : Number(mali[2]) >= 76 ? 4 : Number(mali[2]) >= 70 ? 3 : 1;
  if (has(/powervr/i)) return 1;
  if (has(/apple/i)) return touch ? 5 : TOP;
  if (has(/intel/i)) return has(/arc|iris/i) ? 5 : 3;
  // The handhelds with sticks have a small Radeon that is stronger than it sounds.
  if (has(/nvidia|geforce|radeon|amd/i)) return TOP;
  return touch ? 4 : 5;
}

/** Frames looked at before anything is decided. */
const WINDOW = 110;
const SLOW = 1 / 50;
const KEY = 'abyssal_quality';

interface Memory {
  step: number;
  /** How often a step has been too much for this machine. */
  fails: Record<number, number>;
}

/**
 * Finds the finest picture this machine can keep up with, and remembers it. Down as soon as frames are
 * late, up again only between dives, and never back to a step that has failed twice.
 */
export class Keeper {
  step = 4;
  private fails: Record<number, number> = {};
  private frames = 0;
  private late = 0;
  private sum = 0;
  private uneasy = 0;
  private calm = 0;
  private busy = 0;
  private before = 0;
  private useless = 0;
  /** The browser itself holds the pace down, to save the battery. Nothing in here changes that. */
  private held = false;

  /** Whoever wants another picture than the machine does gets it. */
  private get chosen(): number | null {
    const q = saveStore.data.settings.quality ?? 'auto';
    return q === 'auto' ? null : FIXED[q] ?? null;
  }

  get now(): Step {
    return STEPS[this.chosen ?? this.step];
  }

  get index(): number {
    return this.chosen ?? this.step;
  }

  begin(gpu: string, touch: boolean): void {
    this.step = guess(gpu, touch);
    try {
      const m = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Memory | null;
      if (m && STEPS[m.step]) {
        this.step = m.step;
        this.fails = m.fails ?? {};
      }
    } catch {
      // Nothing remembered, or nothing that can be read.
    }
  }

  /** One frame of a dive: how long since the last one, and how much of it was work, in seconds. True when the step changed. */
  frame(raw: number, busy: number): boolean {
    if (this.chosen !== null || this.held) return false;
    this.frames++;
    this.sum += Math.min(raw, 0.1);
    this.busy += (busy - this.busy) * 0.02;
    if (raw > SLOW) this.late++;
    if (this.frames < WINDOW) return false;
    const share = this.late / this.frames;
    const mean = this.sum / this.frames;
    this.frames = this.late = this.sum = 0;
    if (this.before) {
      // The last step down did not help at all, and there is hardly any work in a frame. Twice of that, and it is not about us.
      this.useless = mean > this.before * 0.93 && this.busy < 0.009 ? this.useless + 1 : 0;
      this.before = 0;
      if (this.useless >= 2) {
        this.held = true;
        this.step = Math.min(TOP, this.step + 2);
        return true;
      }
    }
    if (share < 0.06) {
      this.calm += WINDOW * mean;
      this.uneasy = 0;
      return false;
    }
    this.calm = 0;
    this.uneasy += share > 0.3 ? 2 : share > 0.14 ? 1 : 0;
    if (this.uneasy < 2 || this.step === 0) return false;
    this.uneasy = 0;
    this.before = mean;
    this.fails[this.step] = (this.fails[this.step] ?? 0) + 1;
    this.step--;
    this.save();
    return true;
  }

  /** Between dives, where nobody notices a change. True when there is room for something finer. */
  rest(): boolean {
    if (this.chosen !== null || this.held || this.step === TOP) return false;
    if (this.calm < 75 || this.busy > 0.0075 || (this.fails[this.step + 1] ?? 0) >= 2) return false;
    this.calm = 0;
    this.step++;
    this.save();
    return true;
  }

  private save(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify({ step: this.step, fails: this.fails } satisfies Memory));
    } catch {
      // Then it finds out again next time.
    }
  }
}

export const quality = new Keeper();

/** What the graphics card calls itself. */
export function gpuName(): string {
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    if (!gl) return '';
    const more = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(more ? more.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch {
    return '';
  }
}
