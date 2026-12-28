import { voiceOf } from '../src/audio/AudioEngine';
import type { EnemyType } from '../src/world/Entities';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BANK, LOOPS } from '../src/audio/Bank.generated';
import { TRACKS } from '../src/audio/Tracks.generated';
import { SoundBank, shiftOf, type SoundName, type Take } from '../src/audio/SoundBank';
import { MATTER } from '../src/world/Foes';

const names = Object.values(BANK).flatMap((g) => Object.keys(g));

describe('the sound banks', () => {
  it('has a file for every group, loop and song, and every name once', () => {
    for (const f of [...Object.keys(BANK), ...LOOPS]) expect(existsSync(`public/audio/bank/${f}.mp3`), f).toBe(true);
    for (const f of Object.keys(TRACKS)) expect(existsSync(`public/audio/music/${f}.mp3`), f).toBe(true);
    expect(new Set(names).size).toBe(names.length);
  });

  it('gives every monster and boss a voice for each thing that happens to it', () => {
    for (const type of Object.keys(MATTER) as EnemyType[]) for (const what of ['call', 'hurt', 'die'] as const) expect(names, `${type}-${what}`).toContain(voiceOf(type, what));
    for (const boss of ['borr', 'kryo', 'kolos', 'smed', 'seraf', 'eye']) for (const what of ['roar', 'attack', 'hurt', 'die']) expect(names).toContain(`${boss}-${what}`);
  });

  it('keeps the marks in order and inside the file', () => {
    for (const [group, sounds] of Object.entries(BANK)) {
      let end = 0.1;
      for (const marks of Object.values(sounds) as (readonly number[])[]) {
        expect(marks.length % 2).toBe(0);
        for (let i = 0; i < marks.length; i += 2) {
          expect(marks[i], group).toBeGreaterThan(end);
          expect(marks[i + 1]).toBeGreaterThan(0.03);
          end = marks[i] + marks[i + 1];
        }
      }
      // 96 kbit a second.
      expect(readFileSync(`public/audio/bank/${group}.mp3`).length / 12000).toBeGreaterThan(end - 0.1);
    }
  });

  it('plays every take before any comes back, and never one twice in a row', () => {
    const bank = new SoundBank();
    (bank as any).ready.set('foe-bat', { buffer: {}, shift: 0, used: 0 });
    const out = {} as Take;
    const n = BANK['foe-bat']['bat-hurt'].length / 2;
    let last = -1;
    for (let round = 0; round < 30; round++) {
      const heard = new Set<number>();
      for (let i = 0; i < n; i++) {
        expect(bank.take('bat-hurt' as SoundName, out)).toBe(true);
        expect(out.start).not.toBe(last);
        last = out.start;
        heard.add(last);
      }
      expect(heard.size).toBe(n);
    }
  });

  it('finds the tick at the start however much silence a browser puts before it', () => {
    for (const late of [0, 0.013, 0.0251, 0.052]) {
      const sampleRate = 44100;
      const data = new Float32Array(sampleRate);
      const at = Math.round((0.05 + late) * sampleRate);
      for (let i = 0; i < 90; i++) data[at + i] = 0.9 * Math.sin(i * 0.9) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / 89));
      expect(shiftOf({ sampleRate, getChannelData: () => data })).toBeCloseTo(late, 2);
    }
  });
});
