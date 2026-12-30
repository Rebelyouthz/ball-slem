/** Kinds of small things in the air. */
export const enum Bit {
  Glow,
  Spark,
  Bubble,
  Steam,
  Drop,
}

/**
 * A source of small things. Places are shares of the picture, lengths and speeds shares of its height.
 * `way` is sideways spread, speed down, pull down, and sway (wind for sparks).
 */
export interface Spray {
  at: readonly [x: number, y: number, w: number, h: number];
  way: readonly [number, number, number, number];
  kind: Bit;
  n: number;
  life: number;
  size: number;
  tint: readonly [number, number, number, number];
  /** Only once this part of the room is there. */
  part?: number;
}

/** Middle, half width and height, the colour of the skin around it, and whose it is, so that a face blinks as one. */
export type Eye = readonly [x: number, y: number, rx: number, ry: number, r: number, g: number, b: number, who: number];

export interface Picture {
  /** Name of the painting. The map lies beside it as `<id>-life`, and additions as `<id>-more`. */
  id: string;
  /** The point that stays in view when the frame has another shape than the painting. */
  focus: readonly [number, number];
  fog: readonly [r: number, g: number, b: number, amount: number];
  glow: number;
  flicker: number;
  eyes?: readonly Eye[];
  /** Middle, radius as a share of the height, and speed. */
  saws?: readonly (readonly [number, number, number, number])[];
  sprays: readonly Spray[];
  /** Corners of what a bigger house adds, from number 1. */
  boxes?: readonly (readonly [number, number, number, number])[];
  /** How wet the floor shines (a room's map always says where it is), and how fast the liquids rise. */
  wet?: number;
  rise?: number;
}

export interface CoverPicture extends Picture {
  /** Where the logo stands, in shares of the screen, and how wide the logo is in shares of its shorter side. */
  logo: readonly [x: number, y: number, w: number];
  /** Where the invitation to press stands sideways, if it would cover a face in the middle. */
  go?: number;
}

const ORANGE = [1, 0.52, 0.16, 1] as const;
const YELLOW = [1, 0.78, 0.34, 1] as const;
export const GREEN = [0.2, 1, 0.56, 0.75] as const;
const RED = [1, 0.22, 0.12, 0.9] as const;

export const spark = (x: number, y: number, w: number, n: number, wind = 0, down = 0.18): Spray => ({
  at: [x, y, w, 0.02], way: [0.42, down, 1.15, wind], kind: Bit.Spark, n, life: 0.85, size: 0.0042, tint: ORANGE,
});
/** Light that rises out of the deep. */
export const deep = (n = 30, tint: Spray['tint'] = GREEN): Spray => ({ at: [0.5, 1.0, 1.05, 0.35], way: [0.02, -0.075, 0, 0.035], kind: Bit.Glow, n, life: 7, size: 0.0065, tint });
export const embers = (n = 22): Spray => ({ at: [0.5, 0.35, 1.05, 0.7], way: [0.03, 0.05, 0.01, 0.05], kind: Bit.Glow, n, life: 5, size: 0.0048, tint: [1, 0.5, 0.15, 0.8] });
export const drip = (x: number, y: number, size = 0.011): Spray => ({ at: [x, y, 0.004, 0], way: [0, 0.02, 0.85, 0], kind: Bit.Drop, n: 1, life: 1.5, size, tint: [0.12, 0.85, 0.5, 1] });
const muzzle = (x: number, y: number, wide: number, down: number, wind: number): Spray => ({ at: [x, y, 0.01, 0.01], way: [wide, down, 0.4, wind], kind: Bit.Spark, n: 12, life: 0.34, size: 0.0046, tint: YELLOW });

/** Dust and light that hang in the air over an area. */
export const motes = (at: Spray['at'], n: number, tint: Spray['tint'], up = 0.02): Spray => ({ at, way: [0.012, -up, 0, 0.025], kind: Bit.Glow, n, life: 6, size: 0.0044, tint });
export const bubbles = (at: Spray['at'], n: number, tint: Spray['tint'], size = 0.008): Spray => ({ at, way: [0.006, -0.055, -0.01, 0.006], kind: Bit.Bubble, n, life: 2.6, size, tint });
export const steam = (at: Spray['at'], n: number, tint: Spray['tint'], size = 0.05, up = 0.06): Spray => ({ at, way: [0.03, -up, 0, 0.03], kind: Bit.Steam, n, life: 3.4, size, tint });

export const ABYSS = [0.05, 0.62, 0.36, 0.42] as const;

/** The seven front pages, lying down and standing up. */
export const COVERS: readonly { name: string; wide: CoverPicture; tall: CoverPicture }[] = [
  {
    name: 'bosses',
    wide: { id: 'cover-bosses-wide', focus: [0.5, 0.36], fog: ABYSS, glow: 0.35, flicker: 0.55, logo: [0.5, 0.17, 0.5], sprays: [spark(0.12, 0.9, 0.1, 14, 0.2), spark(0.88, 0.9, 0.1, 14, -0.2), deep(), embers()] },
    tall: { id: 'cover-bosses-tall', focus: [0.5, 0.5], fog: ABYSS, glow: 0.35, flicker: 0.55, logo: [0.5, 0.12, 0.8], sprays: [spark(0.15, 0.9, 0.14, 14, 0.14), spark(0.85, 0.9, 0.14, 14, -0.14), deep(), embers()] },
  },
  {
    name: 'giant',
    wide: { id: 'cover-giant-wide', focus: [0.5, 0.4], fog: ABYSS, glow: 0.35, flicker: 0.55, logo: [0.16, 0.24, 0.6], sprays: [spark(0.12, 0.9, 0.1, 14, 0.2), spark(0.88, 0.9, 0.1, 14, -0.2), deep(), embers()] },
    tall: { id: 'cover-giant-tall', focus: [0.5, 0.5], fog: ABYSS, glow: 0.35, flicker: 0.55, logo: [0.5, 0.12, 0.8], sprays: [spark(0.15, 0.9, 0.14, 14, 0.14), spark(0.85, 0.9, 0.14, 14, -0.14), deep(), embers()] },
  },
  {
    name: 'fall',
    wide: {
      id: 'cover-fall-wide', focus: [0.56, 0.5], fog: ABYSS, glow: 0.35, flicker: 0.55, logo: [0.24, 0.6, 0.58],
      eyes: [[0.5863, 0.5575, 0.0267, 0.0466, 0.1, 0.8, 0.5, 0]],
      saws: [[0.247, -0.048, 0.165, 1], [0.507, -0.09, 0.194, -1], [0.782, -0.034, 0.179, 1]],
      sprays: [spark(0.25, 0.12, 0.08, 16, 0.2), spark(0.5, 0.11, 0.08, 16, -0.2), spark(0.76, 0.14, 0.08, 16, -0.25), muzzle(0.522, 0.83, 0.25, 0.7, 0), deep(), embers()],
    },
    tall: {
      id: 'cover-fall-tall', focus: [0.5, 0.5], fog: ABYSS, glow: 0.35, flicker: 0.55, logo: [0.5, 0.2, 0.8],
      eyes: [[0.4783, 0.4644, 0.0495, 0.0278, 0.07, 0.78, 0.5, 0]],
      saws: [[0.142, -0.003, 0.088, 1], [0.545, -0.006, 0.094, -1], [0.927, 0.005, 0.09, 1]],
      sprays: [spark(0.2, 0.085, 0.16, 16, 0.12), spark(0.52, 0.09, 0.16, 16, -0.12), spark(0.85, 0.09, 0.14, 16, -0.15), muzzle(0.39, 0.665, 0.2, 0.55, 0), deep(), embers()],
    },
  },
  {
    name: 'splat',
    wide: {
      id: 'cover-splat-wide', focus: [0.46, 0.55], fog: ABYSS, glow: 0.35, flicker: 0.55, logo: [0.46, 0.145, 0.5],
      eyes: [[0.4307, 0.5312, 0.082, 0.1233, 0.05, 0.62, 0.39, 0], [0.5835, 0.5755, 0.0483, 0.0616, 0.09, 0.66, 0.4, 0]],
      saws: [[0.232, 0.04, 0.117, 1], [0.677, 0.049, 0.121, -1]],
      sprays: [spark(0.22, 0.15, 0.06, 14, 0.2), spark(0.68, 0.16, 0.06, 14, -0.2), drip(0.222, 0.94, 0.014), drip(0.415, 0.89), drip(0.565, 0.93), drip(0.79, 0.83, 0.009), deep(), embers()],
    },
    tall: {
      id: 'cover-splat-tall', focus: [0.5, 0.52], fog: ABYSS, glow: 0.35, flicker: 0.55, logo: [0.5, 0.2, 0.78],
      eyes: [[0.4123, 0.5039, 0.1033, 0.0557, 0.04, 0.69, 0.43, 0], [0.6762, 0.5142, 0.0616, 0.0278, 0.08, 0.73, 0.44, 0]],
      saws: [[0.094, -0.066, 0.128, 1], [0.541, -0.047, 0.115, -1]],
      sprays: [spark(0.1, 0.07, 0.16, 14, 0.12), spark(0.52, 0.075, 0.16, 14, -0.12), drip(0.2, 0.745), drip(0.685, 0.86, 0.013), drip(0.86, 0.735, 0.008), deep(), embers()],
    },
  },
  {
    name: 'cart',
    wide: {
      id: 'cover-cart-wide', focus: [0.46, 0.46], fog: ABYSS, glow: 0.35, flicker: 0.6, logo: [0.5, 0.15, 0.46],
      eyes: [[0.48, 0.3707, 0.0171, 0.0303, 0.08, 0.85, 0.5, 0], [0.5229, 0.3958, 0.0151, 0.0312, 0.07, 0.8, 0.47, 0], [0.5693, 0.5217, 0.0127, 0.02, 0.62, 0.33, 0.92, 1], [0.6045, 0.5443, 0.0098, 0.0217, 0.62, 0.33, 0.92, 1]],
      saws: [[0.113, 0.274, 0.161, -1.3]],
      sprays: [
        { ...spark(0.33, 0.645, 0.01, 34, -0.75, -0.2), life: 0.7 }, { ...spark(0.39, 0.72, 0.01, 34, -0.75, -0.15), life: 0.7 }, spark(0.18, 0.42, 0.04, 22, 0.3, 0.05),
        muzzle(0.625, 0.31, 0.2, -0.3, 0.55), { at: [0.675, 0.84, 0.05, 0.02], way: [0.05, -0.05, 0, 0.02], kind: Bit.Steam, n: 9, life: 2.6, size: 0.05, tint: [0.4, 0.95, 0.85, 0.2] }, deep(), embers(),
      ],
    },
    tall: {
      id: 'cover-cart-tall', focus: [0.5, 0.48], fog: ABYSS, glow: 0.35, flicker: 0.6, logo: [0.5, 0.165, 0.78],
      eyes: [[0.4714, 0.396, 0.0408, 0.0239, 0.05, 0.72, 0.45, 0], [0.5651, 0.4126, 0.0391, 0.0249, 0.02, 0.69, 0.42, 0], [0.6814, 0.4893, 0.0252, 0.0137, 0.55, 0.33, 0.94, 1], [0.7578, 0.5015, 0.0234, 0.0142, 0.56, 0.33, 0.94, 1]],
      saws: [[0.832, 0.258, 0.083, 1.3]],
      sprays: [
        { ...spark(0.24, 0.68, 0.02, 34, -0.3, -0.25), life: 0.7 }, { ...spark(0.66, 0.755, 0.02, 34, 0.3, -0.25), life: 0.7 }, spark(0.75, 0.33, 0.05, 18, -0.2, 0.05),
        muzzle(0.27, 0.3, 0.2, -0.35, -0.2), deep(), embers(),
      ],
    },
  },
  {
    name: 'eye',
    wide: {
      id: 'cover-eye-wide', focus: [0.52, 0.48], fog: ABYSS, glow: 0.42, flicker: 0.7, logo: [0.25, 0.74, 0.54],
      eyes: [[0.3486, 0.4332, 0.0137, 0.0252, 0.06, 0.73, 0.44, 0], [0.3794, 0.4335, 0.0112, 0.0221, 0.06, 0.71, 0.43, 0]],
      saws: [[0.512, 0.102, 0.129, 1.2], [0.951, 0.459, 0.136, -1.2], [0.497, 0.707, 0.1, -1.2], [0.883, 1.021, 0.242, 1.2]],
      sprays: [
        { ...spark(0.612, 0.4, 0.01, 30, -0.35, -0.1), life: 0.75 }, spark(0.58, 0.2, 0.03, 16, -0.3, 0), spark(0.55, 0.82, 0.03, 16, -0.3, -0.1), spark(0.87, 0.62, 0.03, 16, 0.1, 0.1),
        muzzle(0.51, 0.425, 0.15, 0, 0.6), deep(), { ...embers(26), tint: RED },
      ],
    },
    tall: {
      id: 'cover-eye-tall', focus: [0.5, 0.45], fog: ABYSS, glow: 0.42, flicker: 0.7, logo: [0.5, 0.16, 0.78],
      eyes: [[0.3646, 0.5361, 0.0226, 0.0127, 0.04, 0.77, 0.46, 0], [0.4126, 0.5244, 0.0197, 0.0117, 0.04, 0.75, 0.46, 0]],
      saws: [[0.933, 0.573, 0.081, 1.2]],
      sprays: [{ ...spark(0.62, 0.36, 0.03, 26, 0.15, -0.1), life: 0.75 }, spark(0.78, 0.6, 0.05, 16, -0.2, 0), muzzle(0.505, 0.44, 0.15, -0.6, 0.1), deep(), { ...embers(26), tint: RED }],
    },
  },
  {
    name: 'family',
    wide: {
      id: 'cover-family-wide', focus: [0.46, 0.4], fog: ABYSS, glow: 0.32, flicker: 0.55, logo: [0.2, 0.13, 0.42], go: 0.8,
      eyes: [[0.4281, 0.6918, 0.0277, 0.0495, 0.11, 0.85, 0.49, 0], [0.5024, 0.7023, 0.0249, 0.0477, 0.09, 0.71, 0.42, 0], [0.4092, 0.4965, 0.0127, 0.0226, 0.58, 0.2, 0.83, 1], [0.4526, 0.4852, 0.0122, 0.0217, 0.6, 0.19, 0.81, 1]],
      saws: [[0.593, -0.153, 0.306, 1]],
      sprays: [spark(0.52, 0.12, 0.06, 18, -0.2), spark(0.67, 0.13, 0.06, 18, 0.2), deep(), embers()],
    },
    tall: {
      id: 'cover-family-tall', focus: [0.5, 0.52], fog: ABYSS, glow: 0.32, flicker: 0.55, logo: [0.5, 0.125, 0.66],
      eyes: [[0.4149, 0.6533, 0.0503, 0.0264, 0.07, 0.76, 0.46, 0], [0.5582, 0.6646, 0.0512, 0.0288, 0.07, 0.7, 0.44, 0], [0.4601, 0.5522, 0.0243, 0.0132, 0.65, 0.22, 0.94, 1], [0.5373, 0.5503, 0.0234, 0.0132, 0.68, 0.22, 0.94, 1]],
      saws: [[0.503, -0.077, 0.2, 1]],
      sprays: [spark(0.28, 0.09, 0.1, 18, -0.12), spark(0.72, 0.09, 0.1, 18, 0.12), deep(), embers()],
    },
  },
];
