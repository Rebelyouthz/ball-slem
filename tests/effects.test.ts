import '../tools/balance/browser';
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { effects, sfx, keyCues, AudioEngine } from '../src/audio/AudioEngine';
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

it('credits both original sources for each pair of touch cues in playback order',()=>{
  const {generations,keycaps}=JSON.parse(readFileSync('public/audio/credits.json','utf8'));
  expect(Object.keys(keycaps.pairs)).toEqual(keyCues);
  expect(keycaps.slotMs).toBe(250);
  expect(readFileSync('public/audio/keycaps.mp3').length).toBeGreaterThan(30000);
  for(const name of keyCues)for(const source of keycaps.pairs[name]){
    expect(generations[source+'0']).toBeTruthy();
    expect(generations[source+'1']).toBeTruthy();
  }
});

it('keeps touch pops separate from gameplay sounds and silent during dialogue, heavy action and mute',()=>{
  const mixer=new AudioEngine();
  const start=vi.fn();
  const ctx={
    currentTime:0,state:'running',
    createBufferSource:()=>({playbackRate:{},connect:(x:unknown)=>x,start}),
    createGain:()=>({gain:{},connect:()=>{}}),
  };
  const clips=new Map<string,object>();
  Object.assign(mixer,{ctx,clips,sfxBus:{}});
  mixer.playKey('jump','press');
  expect(start).not.toHaveBeenCalled();
  clips.set('keycaps',{});
  clips.set('jump0',{});
  mixer.playKey('jump','press');
  mixer.playKey('jump','press');
  mixer.playJump();
  expect(start.mock.calls).toEqual([[0,0,.21],[]]);
  ctx.currentTime=.1;
  mixer.playKey('jump','press');
  mixer.playKey('dash','press');
  mixer.playKey('grapple','press');
  mixer.playKey('chrono','press');
  mixer.playKey('chrono','blocked');
  mixer.playKey('grapple','release');
  expect(start.mock.calls.slice(2).map(c=>c[1])).toEqual([.25,.5,1,1.5,2,2.5]);
  ctx.currentTime=.5;
  for(const opts of [{muted:true},{muted:false,effectsVolume:0},{effectsVolume:1,speech:{}},{speech:undefined,active:10}]){
    Object.assign(mixer,opts);
    mixer.playKey('jump','press');
  }
  expect(start).toHaveBeenCalledTimes(8);
});
