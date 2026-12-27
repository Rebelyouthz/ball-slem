import { existsSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { wipeDisk } from '../tools/balance/browser';
import { GameSimulation } from '../src/game/GameSimulation';
import { PEOPLE_AT } from '../src/game/home/Layout';
import { ROOMS } from '../src/rendering/living/rooms';
import { STAGES, STORY_PICTURES } from '../src/rendering/living/story';
import { STORY } from '../src/rpg/catalog/Story';
import { beatsOf, LOOKS, type Tone, toneOf } from '../src/ui/Mood';
import { Ear, Reader } from '../src/ui/face/Lips';
import { PORTRAITS } from '../src/ui/face/Mouths';

vi.mock('../src/ui/Portraits', () => ({ lookPortrait: (id: string) => id }));

beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
});

describe('paintings that live', () => {
  it('has a painting, a map and eyes in pairs for every moment', () => {
    for (const p of [...Object.values(STORY_PICTURES), ...Object.values(ROOMS)]) {
      expect(existsSync(`src/assets/art/scenes/${p.id}.webp`), p.id).toBe(true);
      expect(existsSync(`src/assets/art/scenes/${p.id}-life.webp`), p.id).toBe(true);
      const eyes = 'eyes' in p ? p.eyes ?? [] : [];
      expect(eyes.length % 2, p.id).toBe(0);
      for (const e of eyes) expect(e[7]).toBeLessThan(2);
    }
  });

  it('shows one behind every chapter, down there and at home', () => {
    for (const s of STORY) for (const key of [`${s.id}!`, s.id]) expect(STAGES[key], key).toBeTruthy();
    expect(STAGES.intro).toBe('h01');
  });
});

describe('faces', () => {
  it('reads the mood off a line, in both languages', () => {
    expect(toneOf('Hallå? Är det någon där?')).toBe('ask');
    expect(toneOf('Hello? Anybody there?')).toBe('ask');
    expect(toneOf('Förlåt. Jag skulle ha sagt det.')).toBe('sad');
    expect(toneOf('Sorry. I should have told you.')).toBe('sad');
    expect(toneOf('Hissen! Hoppa in!')).toBe('shout');
    expect(toneOf('Tack. Du kom.')).toBe('glad');
    expect(toneOf('…')).toBe('weary');
  });

  it('changes face in the middle of a line, where the sentence starts', () => {
    const line = 'Ha! Jag har slagit på den här väggen i elva dagar. Ta hammaren, så tar jag rörposten efter.';
    const beats = beatsOf(line, 'glad', null);
    expect(beats[0]).toEqual({ at: 0, tone: 'laugh' });
    expect(beats[1].tone).toBe('glad');
    expect(beats[1].at).toBeGreaterThan(0);
    expect(beats[1].at).toBeLessThan(0.1);
  });

  it('has a mouth to speak with for every mood, inside its own picture', () => {
    for (const [who, p] of Object.entries(PORTRAITS)) {
      for (const tone of Object.keys(LOOKS) as Tone[]) {
        const m = p.mouths[p.speaks?.[tone] ?? LOOKS[tone][1]];
        expect(m, `${who} ${tone}`).toBeDefined();
        const [lx, ly, rx, ry, top, bottom, , chin] = m;
        const mid = (ly + ry) / 2;
        expect(rx, `${who} ${tone}`).toBeGreaterThan(lx + 0.06);
        expect(top, `${who} ${tone}`).toBeLessThanOrEqual(mid + 0.02);
        expect(bottom, `${who} ${tone}`).toBeGreaterThanOrEqual(mid - 0.02);
        expect(bottom, `${who} ${tone}`).toBeGreaterThan(top + 0.02);
        expect(chin, `${who} ${tone}`).toBeGreaterThan(bottom + 0.02);
        expect(chin).toBeLessThan(1);
      }
    }
  });

  it('hears an open vowel as an open mouth, a dark one as a round one, and a hiss as teeth', () => {
    const say = (peaks: readonly (readonly [hz: number, loud: number])[]) => {
      const node = {
        fftSize: 1024, frequencyBinCount: 512, smoothingTimeConstant: 0, context: { sampleRate: 48000 },
        getFloatTimeDomainData: (a: Float32Array) => a.fill(0.2),
        getByteFrequencyData: (a: Uint8Array) => a.forEach((_, i) => (a[i] = Math.min(255, peaks.reduce((n, [hz, loud]) => n + 255 * loud * Math.exp(-(((i * 46.9 - hz) / (hz * 0.28)) ** 2)), 0)))),
      };
      return { ...new Ear(node as unknown as AnalyserNode).hear() };
    };
    const a = say([[800, 1], [1250, 0.8]]);
    const o = say([[330, 1], [700, 0.45]]);
    const e = say([[420, 0.9], [2300, 0.95]]);
    const s = say([[6500, 1], [8000, 1]]);
    expect(a.open).toBeGreaterThan(o.open);
    expect(a.open).toBeGreaterThan(0.8);
    expect(o.wide).toBeLessThan(0.86);
    expect(e.wide).toBeGreaterThan(o.wide + 0.2);
    expect(s.open).toBeLessThan(0.45);
  });

  it('reads with the mouth when nobody has recorded the line: m is shut and a is wide open', () => {
    const r = new Reader();
    r.begin('ma');
    expect(r.step(0.001).open).toBe(0);
    expect(r.step(0.08).open).toBe(1);
  });
});

describe('the people in Randen', () => {
  it('walk about, never far from their own door, and stop when Vex comes', () => {
    saveStore.data.runsPlayed = 9;
    saveStore.data.story = { step: 5, told: ['intro', 'key', 'key+', 'smith', 'smith+', 'radio', 'radio+', 'engineer', 'engineer+', 'nova', 'nova+'], chats: {} };
    const sim = new GameSimulation();
    sim.goHome();
    sim.mode = 'playing';
    const h = sim.home!;
    const steps = new Map<string, number>();
    const acts = new Set<string>();
    for (let i = 0; i < 120 * 60; i++) {
      sim.fixedUpdate(1 / 120);
      for (const v of h.folk) {
        acts.add(v.act);
        steps.set(v.who, v.step);
        expect(Math.abs(v.off)).toBeLessThan(46);
        const spot = h.spots.find((s) => s.kind === 'person' && s.who === v.who);
        if (spot) expect(spot.x).toBeCloseTo(PEOPLE_AT.find((o) => o.who === v.who)!.x + v.off);
      }
    }
    // Where they go is a matter of taste. That they go is not.
    expect(steps.get('smith')).toBeGreaterThan(8);
    expect(steps.get('engineer')).toBeGreaterThan(8);
    for (const a of ['walk', 'work', 'look', 'laugh']) expect(acts).toContain(a);
    const rost = h.folk.find((v) => v.who === 'smith')!;
    const at = PEOPLE_AT.find((o) => o.who === 'smith')!.x;
    for (let i = 0; i < 60; i++) {
      sim.player.x = h.left + at + rost.off + 60;
      sim.player.vx = 0;
      sim.fixedUpdate(1 / 120);
    }
    expect(rost.dir).toBe(1);
    expect(['greet', 'stand', 'work', 'laugh', 'look', 'stretch']).toContain(rost.act);
    const { off } = rost;
    for (let i = 0; i < 240; i++) {
      sim.player.x = h.left + at + rost.off + 60;
      sim.fixedUpdate(1 / 120);
    }
    expect(rost.off).toBe(off);
  });
});
