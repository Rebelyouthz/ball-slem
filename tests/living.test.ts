import { SeededRNG } from '../src/core/SeededRNG';
import { refreshHome } from '../src/game/home/Home';
import { existsSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { wipeDisk } from '../tools/balance/browser';
import { GameSimulation } from '../src/game/GameSimulation';
import { PEOPLE_AT } from '../src/game/home/Layout';
import { ROOMS } from '../src/rendering/living/rooms';
import { STAGES, STORY_PICTURES } from '../src/rendering/living/story';
import { STORY } from '../src/rpg/catalog/Story';
import { SHEETS, toneOf, VEX_MOOD } from '../src/ui/Mood';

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
    expect(toneOf('…')).toBe('think');
    for (const tone of Object.keys(VEX_MOOD)) for (const n of SHEETS.one!.faces[tone as keyof typeof VEX_MOOD]) expect(n).toBeLessThan(16);
  });
});

describe('the people in Randen', () => {
  it('walk about, never far from their own door, and stop when Vex comes', ({ onTestFinished }) => {
    const rng = new SeededRNG('home-animation');
    const random = vi.spyOn(Math, 'random').mockImplementation(() => rng.next());
    onTestFinished(() => random.mockRestore());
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
    expect(steps.get('smith')).toBeGreaterThan(20);
    expect(steps.get('engineer')).toBeGreaterThan(20);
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
    rost.off = 35;
    refreshHome(sim);
    const spot = h.spots.find(s => s.kind === 'person' && s.who === 'smith');
    expect(spot?.x).toBe(at + 35);
    rost.off = -27;
    expect(spot?.x).toBe(at - 27);
  });
});
