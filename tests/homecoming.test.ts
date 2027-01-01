import '../tools/balance/browser';
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BODIES, UP, Upward } from '../src/game/detours/Upward';
import { ACT_SECONDS } from '../src/story/ActSeconds';
import { TALES_OF } from '../src/story/Tales';

const run = (u: Upward, each: () => void = () => {}): void => {
  for (let t = 0; t < 400 && !u.over; t += 1 / 60) {
    each();
    u.update(1 / 60);
  }
};

describe('the last four scenes', () => {
  it('have a recording in both languages of everything somebody says', () => {
    for (const [id, lines] of Object.entries(TALES_OF(5))) lines.forEach((l, i) => {
      if (!l.who) return;
      for (const lang of ['sv', 'en'] as const) {
        expect(existsSync(`public/audio/lines/${lang}/tale-${id}-${i}.mp3`), `${lang} ${id} ${i}`).toBe(true);
        expect(ACT_SECONDS[lang][`tale-${id}-${i}`], `${lang} ${id} ${i}`).toBeGreaterThan(0.2);
      }
    });
  });
});

describe('the way up with Elva', () => {
  it('always gets there, also for somebody who does nothing at all', () => {
    const u = new Upward();
    run(u);
    expect(u.over).toBe(true);
    expect(u.used).toBeGreaterThan(3);
  });

  it('has one free way through every row, next to the one before', () => {
    for (let n = 0; n < 20; n++) {
      let free = [0, 1, 2];
      for (const r of new Upward().rows) {
        free = [0, 1, 2].filter((l) => (!r.what[l] || r.what[l] === 'lamp') && free.some((f) => Math.abs(f - l) <= 1));
        expect(free.length).toBeGreaterThan(0);
      }
    }
  });

  it('can be climbed without a scratch, and One knows how', () => {
    const u = new Upward();
    u.auto = true;
    run(u);
    expect(u.used).toBeLessThanOrEqual(1);
    expect(u.lamps).toBeGreaterThan(8);
    expect(u.metresLeft).toBe(0);
    expect(UP.metres).toBe(4350);
  });
});

describe('the last scenes', () => {
  it('have a painting to begin with, faces that exist and nothing without words', () => {
    for (const lines of Object.values(TALES_OF(43))) {
      expect(existsSync(`src/assets/art/scenes/${lines[0].art}.webp`)).toBe(true);
      for (const l of lines) {
        expect(l.text.length).toBeGreaterThan(0);
        if (l.art) expect(existsSync(`src/assets/art/scenes/${l.art}.webp`), l.art).toBe(true);
        if (l.who === 'elva') expect(existsSync(`src/assets/art/items/elva_${l.face ?? 0}.webp`)).toBe(true);
      }
    }
    for (const b of BODIES) expect(existsSync(`src/assets/art/deaths/body_${b}.webp`)).toBe(true);
  });
});
