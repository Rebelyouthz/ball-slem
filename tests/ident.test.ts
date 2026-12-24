import { describe, expect, it } from 'vitest';
import { CUE, Show } from '../src/ui/ident/Show';
import { LOGO_FS } from '../src/ui/ident/shaders';
import { DRIPS, SPECK, SPECKS } from '../src/ui/ident/Stage';

/** The intro without a screen: only what happens when. */
function film(until: number, each: (show: Show) => void = () => {}): { show: Show; more: boolean } {
  const show = new Show();
  show.resize(844, 390, { x: 215, y: 20, w: 413, h: 275 });
  let more = true;
  while (show.t < until && more) {
    more = show.step(1 / 60, show.t > CUE.slime ? (show.t - CUE.slime) / (CUE.end - CUE.slime) : -1);
    each(show);
  }
  return { show, more };
}

describe('the studio logo', () => {
  it('hits once, cools and fills with enamel in time for the accent', () => {
    expect(film(CUE.blow - 0.1).show.look.lit).toBeLessThan(0.1);
    const { look } = film(CUE.accent).show;
    expect(look.scale).toBeCloseTo(1, 1);
    expect(look.lit).toBeCloseTo(1, 1);
    expect(look.fill).toBeLessThan(0.05);
    expect(look.flash).toBeLessThan(0.01);
  });

  it('never has more in the air than there is room for, and nothing without a place', () => {
    film(CUE.end + 1, (show) => {
      expect(show.count).toBeLessThanOrEqual(SPECKS);
      for (let i = 0; i < show.count * SPECK; i++) if (!Number.isFinite(show.specks[i])) throw new Error(`at ${show.t}`);
    });
  });

  it('covers everything with slime before the game is let in, and then ends', () => {
    let covered = 0;
    const { more } = film(CUE.end + 1, ({ look, t }) => {
      if (!look.slime?.covered || covered) return;
      covered = t;
      expect(look.slime.front).toBeGreaterThan(390);
      expect(look.slime.back).toBeLessThan(0);
    });
    expect(covered).toBeGreaterThan(CUE.slime);
    expect(more).toBe(false);
  });

  it('has a place in the shader for every painted drip', () => {
    expect(LOGO_FS).toContain(`uDrips[${DRIPS.length}]`);
    for (const [x, half, top, tip] of DRIPS) {
      expect(tip).toBeGreaterThan(top);
      expect(x - half).toBeGreaterThan(0);
      expect(x + half).toBeLessThan(1);
    }
  });
});
