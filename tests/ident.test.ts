import { describe, expect, it } from 'vitest';
import { CUE, pose, standing } from '../src/ui/ident/Act';
import { BLOBS, Show, VEX } from '../src/ui/ident/Show';
import { LOGO_FS, SLIME_FS } from '../src/ui/ident/shaders';
import { DRIPS, SPECK, SPECKS } from '../src/ui/ident/Stage';

/** The intro without a screen: only what happens when. */
function film(until: number, each: (show: Show) => void = () => {}): { show: Show; more: boolean } {
  const show = new Show();
  show.resize(844, 390, { x: 215, y: 20, w: 413, h: 275 });
  let more = true;
  while (show.t < until && more) {
    more = show.step(1 / 60);
    each(show);
  }
  return { show, more };
}

describe('the studio logo', () => {
  it('hits once, cools and fills with enamel before Vex jumps', () => {
    expect(film(CUE.blow - 0.1).show.look.lit).toBeLessThan(0.1);
    const { look } = film(CUE.full + 0.1).show;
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
      expect(look.slime.front).toBeLessThan(-390 * 0.24);
      expect(look.slime.back).toBeGreaterThan(390);
    });
    expect(covered).toBeGreaterThan(CUE.slime);
    expect(more).toBe(false);
  });

  it('comes together in time for the blow, cracks when Vex hits it, and is whole again before it falls', () => {
    expect(film(0.3).show.look.join).toBeLessThan(0.3);
    expect(film(CUE.blow + 0.05).show.look.join).toBe(1);
    expect(film(CUE.hit + 0.1).show.look.join).toBeLessThan(0.8);
    expect(film(CUE.thud).show.look.join).toBe(1);
  });

  it('swells until it bursts, and leaves nothing behind', () => {
    expect(film(CUE.cover + 0.1).show.look.slime?.swell).toBe(0);
    expect(film(CUE.lift - 0.02).show.look.slime?.swell).toBeGreaterThan(0.85);
    const { slime, blobs } = film(CUE.end + 1).show.look;
    expect(slime?.tear).toBe(1);
    for (let i = 0; i < BLOBS; i++) expect(blobs[i * 4 + 2]).toBeLessThan(1);
  });

  it('has a place in the shader for every painted drip', () => {
    expect(LOGO_FS).toContain(`uDrips[${DRIPS.length}]`);
    for (const [x, half, top, tip] of DRIPS) {
      expect(tip).toBeGreaterThan(top);
      expect(x - half).toBeGreaterThan(0);
      expect(x + half).toBeLessThan(1);
    }
  });

  it('lets Vex bounce in, jump, stick, and end up under it', () => {
    const at = (t: number) => pose(t, -0.2, 0.36, standing());
    expect(at(CUE.enter - 0.01).seen).toBe(false);
    expect(at(CUE.enter).x).toBeCloseTo(-0.2);
    for (const t of [CUE.land, CUE.stop, CUE.leap - 0.001]) expect(at(t).y).toBeCloseTo(0, 1);
    // From the floor to the middle of the logo, without a jump in the picture.
    const before = at(CUE.hit - 0.001);
    expect(before.x).toBeCloseTo(0.5, 1);
    expect(before.y + (VEX * before.near * before.tall) / 2).toBeCloseTo(0.36 + 0.02, 0);
    expect(at(CUE.hit).stuck).toBe(true);
    // Two whole turns, so it faces us again before it falls.
    expect(Math.cos(at(CUE.spun).yaw)).toBeCloseTo(1);
    expect(at(CUE.hit - 0.01).goo).toBe(0);
    expect(at(CUE.spun).goo).toBeGreaterThan(1.7);
    expect(at(CUE.thud).fall).toBeGreaterThan(1.4);
    expect(at(CUE.thud).seen).toBe(false);
  });

  it('leaves the logo where it is when somebody skips', () => {
    const { show } = film(1.6);
    show.cut();
    expect(show.t).toBe(CUE.slime);
    show.step(1 / 60);
    expect(show.look.act.yaw).toBe(0);
    expect(show.look.goo).toBe(0);
    expect(show.look.slime).not.toBeNull();
  });

  it('has room in the shader for everything that sticks to the glass', () => {
    expect(SLIME_FS).toContain(`uBlobs[${BLOBS}]`);
  });
});
