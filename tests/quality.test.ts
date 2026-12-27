import { beforeEach, describe, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { deal, SeededRNG } from '../src/core/SeededRNG';
import { guessLang } from '../src/i18n/choice';
import { guess, Keeper, STEPS } from '../src/platform/Quality';
import { newSave, saveStore } from '../src/rpg/SaveStore';

const TOP = STEPS.length - 1;
beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
});
/** So many seconds of frames of this length. Counts how often the picture changed. */
const play = (k: Keeper, raw: number, seconds: number, busy = 0.004): number => {
  let n = 0;
  for (let t = 0; t < seconds; t += raw) if (k.frame(raw, busy)) n++;
  return n;
};

describe('the picture and the machine', () => {
  it('knows a strong handheld from a weak phone by name', () => {
    expect(guess('ANGLE (AMD, AMD Radeon 890M Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', true)).toBe(TOP);
    expect(guess('ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', true)).toBe(TOP);
    expect(guess('Apple GPU', true)).toBeGreaterThanOrEqual(4);
    expect(guess('Adreno (TM) 740', true)).toBeGreaterThanOrEqual(4);
    expect(guess('Adreno (TM) 506', true)).toBeLessThanOrEqual(1);
    expect(guess('Mali-G52 MC2', true)).toBeLessThanOrEqual(1);
    expect(guess('Mali-G715', true)).toBeGreaterThanOrEqual(4);
    expect(guess('PowerVR Rogue GE8320', true)).toBeLessThanOrEqual(1);
    expect(guess('Google SwiftShader', false)).toBe(0);
    expect(guess('', true)).toBe(4);
  });

  it('goes down when frames are late, stays there, and remembers it', () => {
    const k = new Keeper();
    k.begin('Adreno (TM) 740', true);
    const from = k.step;
    // A machine that manages two steps less.
    for (let i = 0; i < 1500; i++) k.frame(k.step > from - 1 ? 1 / 34 : k.step > from - 2 ? 1 / 43 : 1 / 60, 0.004);
    expect(k.step).toBe(from - 2);
    const now = k.step;
    expect(play(k, 1 / 60, 20)).toBe(0);
    const later = new Keeper();
    later.begin('Adreno (TM) 740', true);
    expect(later.step).toBe(now);
  });

  it('does not mind a single hiccup', () => {
    const k = new Keeper();
    k.begin('Apple GPU', true);
    const from = k.step;
    for (let i = 0; i < 40; i++) {
      k.frame(0.09, 0.004);
      play(k, 1 / 60, 1.5);
    }
    expect(k.step).toBe(from);
  });

  it('gives the picture back when it was the phone that saved its battery', () => {
    const k = new Keeper();
    k.begin('Apple GPU', true);
    const from = k.step;
    // Thirty frames a second whatever is drawn.
    play(k, 1 / 30, 60);
    expect(k.step).toBe(from);
  });

  it('stays low when it is the work itself that takes too long', () => {
    const k = new Keeper();
    k.begin('Mali-G715', true);
    play(k, 1 / 25, 60, 0.034);
    expect(k.step).toBe(0);
  });

  it('tries something finer between dives, and never twice what has failed twice', () => {
    const k = new Keeper();
    k.begin('Mali-G52', true);
    const from = k.step;
    expect(k.rest()).toBe(false);
    play(k, 1 / 60, 90, 0.003);
    expect(k.rest()).toBe(true);
    expect(k.step).toBe(from + 1);
    play(k, 1 / 40, 5);
    expect(k.step).toBe(from);
    play(k, 1 / 60, 90, 0.003);
    expect(k.rest()).toBe(true);
    play(k, 1 / 40, 5);
    play(k, 1 / 60, 90, 0.003);
    expect(k.rest()).toBe(false);
  });

  it('leaves whoever has chosen alone', () => {
    const k = new Keeper();
    k.begin('Adreno (TM) 506', true);
    saveStore.data.settings.quality = 'max';
    expect(k.now).toBe(STEPS[TOP]);
    expect(play(k, 1 / 20, 20)).toBe(0);
    expect(k.now).toBe(STEPS[TOP]);
  });
});

describe('the first language', () => {
  it('is the one the phone speaks, and English for everybody else', () => {
    expect(guessLang(['sv-SE', 'en-US'])).toBe('sv');
    expect(guessLang(['en-GB', 'sv'])).toBe('en');
    expect(guessLang(['de-DE', 'sv-SE', 'en'])).toBe('sv');
    expect(guessLang(['ja'])).toBe('en');
    expect(guessLang([])).toBe('en');
  });
});

describe('dealing cards', () => {
  it('gives every card the same chance, and the same seed the same hand', () => {
    const deck = Array.from({ length: 8 }, (_, i) => i);
    const first = new Array(8).fill(0);
    const rng = new SeededRNG('fair');
    for (let i = 0; i < 16000; i++) for (const c of deal(deck, 3, () => rng.next())) first[c]++;
    for (const n of first) expect(Math.abs(n - 6000)).toBeLessThan(260);
    const hand = () => {
      const r = new SeededRNG('DAILY-20261227-cards');
      return deal(deck, 3, () => r.next());
    };
    expect(hand()).toEqual(hand());
    expect(new Set(hand()).size).toBe(3);
    expect(deck).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('puts everything back when the disk is full in the middle of a change of saves', () => {
    saveStore.data.gold = 11;
    saveStore.startOver(true);
    saveStore.data.gold = 22;
    saveStore.save();
    const set = localStorage.setItem;
    const disk = localStorage as { setItem: (k: string, v: string) => void };
    let n = 0;
    disk.setItem = (k, v) => {
      if (k === 'abyssal_slime_roguelite_v5' && ++n === 2) throw new Error('full');
      set(k, v);
    };
    saveStore.bringBack();
    disk.setItem = set;
    expect(saveStore.data.gold).toBe(22);
    saveStore.bringBack();
    expect(saveStore.data.gold).toBe(11);
    saveStore.bringBack();
    expect(saveStore.data.gold).toBe(22);
  });
});
