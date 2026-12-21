import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RunScreen, RunScreenQueue, resolveRunMode } from '../src/ui/RunFlow';
import { FixedLoop } from '../src/core/FixedLoop';

const reward = (title: string): RunScreen => ({
  kind: 'reward',
  payload: { category: '', title, subtitle: '', svgHtml: '', accentColor: '#fff', stats: [] },
});

describe('run mode', () => {
  it('is paused exactly while a blocking screen is open', () => {
    expect(resolveRunMode('playing', true)).toBe('paused');
    expect(resolveRunMode('paused', true)).toBe('paused');
    expect(resolveRunMode('paused', false)).toBe('playing');
    expect(resolveRunMode('playing', false)).toBe('playing');
  });

  it('never revives a finished run or starts one from the title', () => {
    for (const mode of ['title', 'gameover', 'victory'] as const) {
      expect(resolveRunMode(mode, true)).toBe(mode);
      expect(resolveRunMode(mode, false)).toBe(mode);
    }
  });
});

describe('RunScreenQueue', () => {
  it('shows loot, then level-ups in order, then the outpost, then the end report', () => {
    const q = new RunScreenQueue();
    q.push({ kind: 'end', result: 'victory' });
    q.push({ kind: 'outpost' });
    q.push({ kind: 'levelup', level: 2 });
    q.push({ kind: 'levelup', level: 3 });
    q.push(reward('a'));
    const order: string[] = [];
    for (let s = q.next(); s; s = q.next()) order.push(s.kind === 'levelup' ? `levelup${s.level}` : s.kind);
    expect(order).toEqual(['reward', 'levelup2', 'levelup3', 'outpost', 'end']);
  });

  it('keeps one draft per level gained', () => {
    const q = new RunScreenQueue();
    q.push({ kind: 'levelup', level: 2 });
    q.push({ kind: 'levelup', level: 3 });
    expect(q.count('levelup')).toBe(2);
  });

  it('drops pending level-ups on death and ends the run only once', () => {
    const q = new RunScreenQueue();
    q.push({ kind: 'levelup', level: 2 });
    q.push({ kind: 'end', result: 'gameover' });
    q.push({ kind: 'end', result: 'gameover' });
    expect(q.count('levelup')).toBe(0);
    expect(q.count('end')).toBe(1);
  });
});

describe('FixedLoop', () => {
  let frames: FrameRequestCallback[] = [];
  beforeEach(() => {
    frames = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
    vi.spyOn(performance, 'now').mockReturnValue(0);
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('keeps running, and keeps the menus alive, when the simulation throws', () => {
    let ui = 0;
    let render = 0;
    const loop = new FixedLoop({
      pollInput: () => {},
      fixedUpdate: () => {
        throw new Error('boom');
      },
      uiUpdate: () => ui++,
      render: () => render++,
    });
    loop.start();
    for (let i = 1; i <= 5; i++) frames.shift()!(i * 20);
    expect(ui).toBe(5);
    expect(render).toBe(5);
    expect(frames.length).toBe(1);
    expect(console.error).toHaveBeenCalledTimes(1);
  });
});
