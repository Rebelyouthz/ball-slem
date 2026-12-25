import '../tools/balance/browser';
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { effects, sfx } from '../src/audio/AudioEngine';
import { GameSimulation } from '../src/game/GameSimulation';
import { updatePatch } from '../src/game/dive/Ground';
import { sharp, SPIKE_WARN } from '../src/world/Ground';
import type { Platform } from '../src/world/Entities';

it('ships unique, credited effect takes and the music files the mixer requests', () => {
  const { generations } = JSON.parse(readFileSync('public/audio/credits.json', 'utf8'));
  const ids = new Set<string>();
  const names = effects.flatMap(name => name === 'shotgun' || name === 'dash' ? [name + '0'] : [name + '0', name + '1']);
  expect(names).toHaveLength(84);
  for (const name of [...names, 'home', 'boss', 'dive']) {
    expect(readFileSync(`public/audio/${name}.mp3`).length).toBeGreaterThan(700);
    expect(generations[name]).toBeTruthy();
    expect(ids.has(generations[name])).toBe(false);
    ids.add(generations[name]);
  }
});

it.each([30, 60, 120])('warns once before the spike strike at %i Hz', hz => {
  const sim = new GameSimulation();
  const patch = { kind: 'spikes' as const, t: 0.25, rest: 1, out: 1, w: 100, rx: 0 };
  const platform = { x: 120, y: sim.player.y, w: 100, patch } as Platform;
  const calls: number[] = [];
  const sound = vi.spyOn(sfx, 'playSpikes').mockImplementation((x, armed) => {
    expect(x).toBe(170);
    expect(sharp(patch)).toBe(!armed);
    calls.push(patch.t);
  });
  try {
    for (let frame = 0; frame < hz * 2; frame++) updatePatch(sim, platform, 1/hz);
    expect(calls).toHaveLength(2);
    expect(calls[1] - calls[0]).toBeGreaterThanOrEqual(SPIKE_WARN);
    expect(calls[1] - calls[0]).toBeLessThan(SPIKE_WARN + .08);
    platform.y += 300;
    patch.t = .25;
    for (let frame = 0; frame < hz * 2; frame++) updatePatch(sim, platform, 1/hz);
    expect(calls).toHaveLength(2);
  } finally {
    sound.mockRestore();
  }
});
