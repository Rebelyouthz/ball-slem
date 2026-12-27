import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BANK } from '../src/audio/Bank.generated';
import { TRACKS } from '../src/audio/Tracks.generated';
import { LENGTH, SHOTS, type Stage } from '../src/story/film/shots';

describe('the film', () => {
  it('has every painting with its map, and every voice in both languages', () => {
    for (const s of SHOTS) {
      if (s.pic) for (const end of ['', '-life']) expect(existsSync(`src/assets/art/scenes/${s.pic.id}${end}.webp`), s.pic.id + end).toBe(true);
      for (const l of s.lines ?? []) for (const lang of ['sv', 'en']) expect(existsSync(`public/audio/lines/${lang}/film-${l.n}.mp3`), `${lang} ${l.n}`).toBe(true);
    }
  });
  it('is one and a half minutes at the most, and nobody is cut off', () => {
    expect(LENGTH).toBeGreaterThan(70);
    expect(LENGTH).toBeLessThan(90);
    for (const s of SHOTS) for (const l of s.lines ?? []) expect(l.at).toBeLessThan(s.secs - 0.8);
  });
  it('only asks for sounds, songs and pictures that are there, within its shot', () => {
    const names = JSON.stringify(BANK);
    const asked: string[] = [];
    const stage = {
      sound: (n) => asked.push(n),
      music: (n) => n && expect(Object.keys(TRACKS)).toContain(n),
      limb: (id) => expect(existsSync(`src/assets/art/items/${id}.webp`), id).toBe(true),
      shake() {}, flash() {}, splat() {}, blade() {}, lost() {}, crack() {}, burst() {}, eyes() {},
    } as Stage;
    for (const s of SHOTS) for (const [t, cue] of s.on ?? []) {
      expect(t).toBeLessThan(s.secs);
      cue(stage);
    }
    expect(asked.length).toBeGreaterThan(40);
    for (const n of asked) expect(names, n).toContain(`"${n}"`);
  });
});
