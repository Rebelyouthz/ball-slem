import '../tools/balance/browser';
import '../src/rpg/SaveStore';
import { beforeEach, describe, expect, it } from 'vitest';
import { SlimeDrops, type Landing } from '../src/core/SlimeDrops';
import { chunks, PIECES, shatter, shatterVex } from '../src/game/dive/Chunks';
import type { Enemy, Platform } from '../src/world/Entities';
import { MATTER } from '../src/world/Foes';
import { GEL, INKS, inkOf } from '../src/world/Inks';
import { SlimeSheet } from '../src/world/SlimeSheet';

const foe = (type: string) => ({ type, x: 600, y: 300, r: 21, vx: 0, vy: 0 }) as unknown as Enemy;
const deck = { x: 300, y: 500, w: 600, h: 40, angle: 0, broken: false } as unknown as Platform;
beforeEach(() => chunks.clear());

describe('liquids', () => {
  it('knows everything that can run out of somebody', () => {
    for (const [type, m] of Object.entries(MATTER)) if (m.spill) expect(inkOf(m.spill), type).toBeGreaterThan(0);
    expect(INKS[GEL]).toBe('#ffffff');
  });

  it('keeps its colour from the drop through the splash to the puddle and back into a drop', () => {
    const drops = new SlimeDrops(64);
    const floor: Landing = { x: 0, y: 100, w: 400, broken: false };
    const landed: number[] = [];
    drops.spawn(200, 40, 0, 900, 5, -1, 2, 3);
    for (let i = 0; i < 200; i++) drops.update(1 / 120, { platforms: [floor], wallL: -999, wallR: 999, onFloor: (_p, _x, _r, _s, ink) => landed.push(ink), onWall: () => {} });
    expect(landed.length).toBeGreaterThan(1);
    expect(new Set(landed)).toEqual(new Set([3]));

    const sheet = new SlimeSheet(() => 0.9).lay(160);
    sheet.pour(80, 900, 20, 1);
    const drips: number[] = [];
    for (let i = 0; i < 900; i++) sheet.step(1 / 120, 0.2, (_x, _d, _r, _v, ink) => drips.push(ink));
    expect(sheet.tinted).toBe(true);
    expect(drips.length).toBeGreaterThan(0);
    expect(drips.every((i) => i === 1)).toBe(true);
    expect(sheet.lay(160).tinted).toBe(false);
  });
});

describe('what is left of somebody', () => {
  it('cuts every kind of enemy in pieces, and all of them are gone after a while', () => {
    for (const type of Object.keys(MATTER)) {
      chunks.clear();
      shatter(foe(type), 1, 1);
      const cut = chunks.all.filter((c) => c.live && c.of === type);
      expect(cut, type).toHaveLength(PIECES.burst);
      for (let i = 0; i < 60 * 5; i++) chunks.update(1 / 60, [deck]);
      expect(chunks.alive, type).toBe(0);
    }
  });

  it('never has more than there is room for, and counts them right', () => {
    for (let i = 0; i < 40; i++) shatter(foe('mech'), i % 2 ? 1 : -1, 1.4);
    expect(chunks.alive).toBe(chunks.all.length);
    expect(chunks.all.filter((c) => c.live)).toHaveLength(chunks.alive);
  });

  it('lets the teeth run away, and puts the thumb up when he was flattened', () => {
    shatterVex(600, 480, 24, 0, 'pancake');
    expect(chunks.all.some((c) => c.live && c.of === 'vex')).toBe(false);
    expect(chunks.all.some((c) => c.live && c.part === 'thumb' && c.act === 'sink')).toBe(true);
    const teeth = chunks.all.find((c) => c.live && c.part === 'teeth')!;
    for (let i = 0; i < 180 && !teeth.rest; i++) chunks.update(1 / 60, [deck]);
    expect(teeth.rest).toBe(deck);
    const at = teeth.x;
    for (let i = 0; i < 20; i++) chunks.update(1 / 60, [deck]);
    expect(Math.abs(teeth.x - at)).toBeGreaterThan(20);
  });
});
