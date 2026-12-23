/** Everything about Vex is this much bigger than the painting tools were first drawn for. */
export const SIZE = 1.07;
/** Radius of a newborn Vex. Each stage of evolution adds a little. */
export const vexRadius = (evolution: number): number => (20 + evolution * 0.85) * SIZE;

export interface GelPalette {
  hi: string;
  mid: string;
  deep: string;
  outline: string;
  rim: string;
}

/** Every playable species has its own gel. Missing species fall back to the original green. */
const SPECIES_GEL: Record<string, GelPalette> = {
  vex01: { hi: '#34d399', mid: '#059669', deep: '#064e3b', outline: '#021c15', rim: '#6ee7b7' },
  obsidian: { hi: '#8d93f5', mid: '#454aa8', deep: '#1c1d4c', outline: '#0a0a20', rim: '#c3c8ff' },
  volt9: { hi: '#5ce6f7', mid: '#0b8fae', deep: '#0b3f55', outline: '#03161f', rim: '#b2f5ff' },
  myco: { hi: '#b6e34a', mid: '#5c8f10', deep: '#2b470a', outline: '#0f1a03', rim: '#dcf79a' },
  /** Not a species to play as, but a sister. */
  nova: { hi: '#c79bff', mid: '#7c4fd0', deep: '#38206e', outline: '#140a2c', rim: '#e8d8ff' },
  chronozero: { hi: '#ffd166', mid: '#c27a12', deep: '#5c3208', outline: '#1f0f02', rim: '#ffe9ad' },
};

export const gelOf = (species: string | undefined): GelPalette => SPECIES_GEL[species ?? 'vex01'] ?? SPECIES_GEL.vex01;
