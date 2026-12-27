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

/** Colours to wear on top of any species. See rpg/catalog/Looks.ts. */
const SKIN_GEL: Record<string, GelPalette> = {
  skin_rose: { hi: '#ff9ccd', mid: '#d8468f', deep: '#6d1648', outline: '#2b0419', rim: '#ffd6ea' },
  skin_honey: { hi: '#ffc84a', mid: '#cf7f0a', deep: '#6a3503', outline: '#261002', rim: '#ffedb0' },
  skin_ink: { hi: '#3f74d8', mid: '#142a5c', deep: '#070d22', outline: '#01030a', rim: '#8fc0ff' },
  skin_milk: { hi: '#ffffff', mid: '#b9c4e6', deep: '#626c98', outline: '#1b2038', rim: '#ffeefa' },
  skin_ember: { hi: '#ff8a3c', mid: '#b3260f', deep: '#430a06', outline: '#190302', rim: '#ffd28a' },
  skin_frost: { hi: '#c8f4ff', mid: '#4aa6cc', deep: '#1c4a72', outline: '#061a2c', rim: '#ffffff' },
  skin_tiger: { hi: '#ffb03c', mid: '#dd6a08', deep: '#6b2703', outline: '#1c0a02', rim: '#ffe2a6' },
  skin_circuit: { hi: '#46f0da', mid: '#0c5f62', deep: '#04262c', outline: '#010f12', rim: '#b0fff2' },
  skin_galaxy: { hi: '#a37bff', mid: '#3c2391', deep: '#140b3c', outline: '#060316', rim: '#ff9df0' },
  skin_gold: { hi: '#ffe27a', mid: '#cb8d12', deep: '#64390a', outline: '#221103', rim: '#fff6cc' },
  skin_mother: { hi: '#3ff0a4', mid: '#0a7a52', deep: '#02301f', outline: '#010f0a', rim: '#ffe9a0' },
  skin_ghost: { hi: '#e6fff4', mid: '#7fc9ad', deep: '#2f6d5a', outline: '#0c2a22', rim: '#ffffff' },
  skin_feather: { hi: '#f2fffb', mid: '#7ed8cb', deep: '#2b8a83', outline: '#0a2f2d', rim: '#ffffff' },
  skin_disco: { hi: '#ff9df5', mid: '#a13be0', deep: '#3d0f73', outline: '#160428', rim: '#fff0a8' },
  skin_treasure: { hi: '#ffc26a', mid: '#b3541a', deep: '#4a1c08', outline: '#1a0802', rim: '#ffe9a0' },
  skin_steel: { hi: '#e3eefb', mid: '#7b93b3', deep: '#33435c', outline: '#0d1420', rim: '#ffd08a' },
  skin_lantern: { hi: '#ffb27a', mid: '#c0382a', deep: '#541010', outline: '#1e0404', rim: '#ffe39a' },
  skin_trench: { hi: '#6fa4ff', mid: '#1b3a9c', deep: '#070f38', outline: '#02040f', rim: '#8ff5ff' },
  skin_party: { hi: '#ffe67a', mid: '#f08a1d', deep: '#7a2a5a', outline: '#2a0a24', rim: '#ff9be0' },
  skin_supreme: { hi: '#ffd65c', mid: '#3a2a12', deep: '#0d0906', outline: '#050302', rim: '#fff0b0' },
  skin_abyss: { hi: '#ff4a5e', mid: '#2b0d18', deep: '#0c0408', outline: '#030102', rim: '#ff9aa6' },
};

/** The northern lights: a ring of palettes, made once, that Vex goes through again and again. */
const AURORA: GelPalette[] = [];
const AURORA_STEPS = 72;
function aurora(): GelPalette {
  if (!AURORA.length) {
    const hsl = (h: number, s: number, l: number): string => {
      const f = (n: number) => {
        const k = (n + h / 30) % 12;
        const v = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
        return Math.round(v * 255).toString(16).padStart(2, '0');
      };
      return `#${f(0)}${f(8)}${f(4)}`;
    };
    for (let i = 0; i < AURORA_STEPS; i++) {
      // Back and forth between green and violet, never through mud.
      const h = 215 + Math.sin((i / AURORA_STEPS) * Math.PI * 2) * 70;
      AURORA.push({ hi: hsl(h, 0.88, 0.7), mid: hsl(h + 18, 0.66, 0.4), deep: hsl(h + 40, 0.62, 0.17), outline: hsl(h + 40, 0.6, 0.06), rim: hsl((h + 300) % 360, 0.9, 0.86) });
    }
  }
  return AURORA[Math.floor(performance.now() / 110) % AURORA_STEPS];
}

/** The gel of a species, or of the colour that is worn on top of it. Sisters keep their own. */
export const gelOf = (species: string | undefined, skin?: string): GelPalette => {
  if (skin && species !== 'nova') return skin === 'skin_aurora' ? aurora() : SKIN_GEL[skin] ?? SPECIES_GEL.vex01;
  return SPECIES_GEL[species ?? 'vex01'] ?? SPECIES_GEL.vex01;
};
